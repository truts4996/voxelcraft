import { extractFrustum, isBoxInFrustum, Mat4 } from './math';
import { ensureTexturesGenerated, IS_SOLID, ITEMS_DEF, RECIPES, TEX_DATA } from './registry';
import { Sound } from './sound';
import {
  BLOCK,
  Chunk,
  DroppedItem,
  HudStats,
  InventorySlot,
  ITEM,
  NUM_TEX_LAYERS,
  Particle,
  RaycastHit,
  Recipe,
  TEX,
} from './types';
import { buildChunkMesh, CHUNK_Y, chunkKey, generateChunkData, getBiomeAt, SEA_LEVEL } from './world';

const MAX_PARTICLES = 180;

export interface EngineCallbacks {
  onHudUpdate: (stats: HudStats) => void;
  onBreakProgress: (progress: number | null) => void;
  onInventoryChange: (inv: Array<InventorySlot | null>, selectedSlot: number) => void;
  onCraftGridChange: (grid: Array<InventorySlot | null>) => void;
  onItemLabel: (label: string) => void;
  onPauseChange: (paused: boolean) => void;
  onInvOpenChange: (open: boolean) => void;
  onModeChange: (creative: boolean) => void;
  onContextError: (message: string) => void;
}

export class VoxelEngine {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private cb: EngineCallbacks;

  private chunkProgram!: WebGLProgram;
  private lineProgram!: WebGLProgram;
  private particleProgram!: WebGLProgram;
  private texArray!: WebGLTexture;
  private boxLinesVAO!: WebGLVertexArrayObject;
  private itemCubeVAO!: WebGLVertexArrayObject;
  private itemCubeVBO!: WebGLBuffer;
  private particleVAO!: WebGLVertexArrayObject;
  private particleVBO!: WebGLBuffer;

  private U!: {
    projView: WebGLUniformLocation | null;
    offset: WebGLUniformLocation | null;
    time: WebGLUniformLocation | null;
    isWater: WebGLUniformLocation | null;
    tex: WebGLUniformLocation | null;
    fogColor: WebGLUniformLocation | null;
    fogStart: WebGLUniformLocation | null;
    fogEnd: WebGLUniformLocation | null;
    lProjView: WebGLUniformLocation | null;
    lPos: WebGLUniformLocation | null;
    lScale: WebGLUniformLocation | null;
    lColor: WebGLUniformLocation | null;
    pProjView: WebGLUniformLocation | null;
    pSize: WebGLUniformLocation | null;
  };

  private chunks = new Map<number, Chunk>();
  private droppedItems: DroppedItem[] = [];
  private particles: Particle[] = [];
  private particleBuf = new Float32Array(MAX_PARTICLES * 6);
  private itemCubeScratch = new Float32Array(24 * 6);

  public inventory: Array<InventorySlot | null> = Array.from({ length: 36 }, () => null);
  public craftGrid: Array<InventorySlot | null> = Array.from({ length: 9 }, () => null);
  public selectedSlot = 0;
  public creativeMode = false;
  public renderDistance = 6;
  public mouseSensitivity = 1.0;

  private isPaused = true;
  private invOpen = false;
  private contextLost = false;

  private keys: Record<string, boolean> = {};
  private mouseDownLeft = false;
  private miningTarget: { x: number; y: number; z: number } | null = null;
  private miningProgress = 0;
  private placeCooldown = 0;

  private player = {
    x: 8.5,
    y: 50,
    z: 8.5,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: -0.2,
    onGround: false,
    inWater: false,
    flying: false,
    walkDist: 0,
    lastStepDist: 0,
  };

  private projMat = Mat4.create();
  private viewMat = Mat4.create();
  private projViewMat = Mat4.create();

  private rafId = 0;
  private lastTime = performance.now();
  private fpsAcc = 0;
  private fpsFrames = 0;
  private currentFps = 0;
  private totalTime = 0;
  private lastTargetName = '';

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    this.cb = callbacks;

    ensureTexturesGenerated();

    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      throw new Error('WebGL2 não suportado neste navegador.');
    }
    this.gl = gl;

    this.initGL();
    this.initStarterInventory();
    this.ensureInitialSpawn();
    this.attachEvents();

    this.cb.onInventoryChange([...this.inventory], this.selectedSlot);
    this.cb.onCraftGridChange([...this.craftGrid]);
    this.rafId = requestAnimationFrame(this.tick);
  }

  private compileShader(type: number, src: string): WebGLShader {
    const { gl } = this;
    const s = gl.createShader(type);
    if (!s) throw new Error('Falha ao criar shader.');
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(s) || 'Erro de compilação do shader.');
    }
    return s;
  }

  private createProgram(vsSrc: string, fsSrc: string): WebGLProgram {
    const { gl } = this;
    const p = gl.createProgram();
    if (!p) throw new Error('Falha ao criar programa WebGL.');
    gl.attachShader(p, this.compileShader(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(p, this.compileShader(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(p) || 'Erro de linkagem do programa WebGL.');
    }
    return p;
  }

  private initGL(): void {
    const { gl } = this;

    this.chunkProgram = this.createProgram(
      `#version 300 es
      layout(location = 0) in vec3 aPos;
      layout(location = 1) in vec2 aUV;
      layout(location = 2) in float aData;

      uniform mat4 uProjView;
      uniform vec3 uOffset;
      uniform float uTime;
      uniform float uIsWater;

      out vec2 vUV;
      flat out float vTexLayer;
      out float vLight;
      flat out float vEmissive;
      out float vDist;

      void main() {
        vec3 worldPos = aPos + uOffset;
        if (uIsWater > 0.5) {
          worldPos.y -= 0.14 + sin(worldPos.x * 1.4 + uTime * 2.4) * 0.035 + cos(worldPos.z * 1.4 + uTime * 2.0) * 0.035;
        }
        gl_Position = uProjView * vec4(worldPos, 1.0);
        vUV = aUV;

        int d = int(aData + 0.5);
        vTexLayer = float(d & 63);
        int ao = (d >> 6) & 3;
        int dir = (d >> 8) & 7;
        int sky = (d >> 11) & 1;
        int emissive = (d >> 12) & 1;

        float aoFactor = 0.48 + float(ao) * 0.173;
        float dirShade = 1.0;
        if (dir == 1) dirShade = 0.54;
        else if (dir == 2 || dir == 3) dirShade = 0.78;
        else if (dir == 4 || dir == 5) dirShade = 0.88;

        float skyFactor = (sky == 1) ? 1.0 : 0.62;
        vEmissive = float(emissive);
        vLight = (emissive == 1) ? 1.05 : (aoFactor * dirShade * skyFactor);
        vDist = gl_Position.w;
      }`,
      `#version 300 es
      precision highp float;
      precision highp sampler2DArray;

      in vec2 vUV;
      flat in float vTexLayer;
      in float vLight;
      flat in float vEmissive;
      in float vDist;

      uniform sampler2DArray uTex;
      uniform vec3 uFogColor;
      uniform float uFogStart;
      uniform float uFogEnd;
      uniform float uIsWater;

      out vec4 fragColor;

      void main() {
        vec4 tex = texture(uTex, vec3(vUV, floor(vTexLayer + 0.5)));
        if (uIsWater < 0.5 && tex.a < 0.5) discard;

        vec3 col = tex.rgb * vLight;
        float alpha = (uIsWater > 0.5) ? 0.76 : 1.0;

        float fogFactor = clamp((vDist - uFogStart) / max(1.0, uFogEnd - uFogStart), 0.0, 1.0);
        fogFactor = fogFactor * fogFactor;
        col = mix(col, uFogColor, fogFactor);
        fragColor = vec4(col, alpha);
      }`
    );

    this.lineProgram = this.createProgram(
      `#version 300 es
      layout(location = 0) in vec3 aPos;
      uniform mat4 uProjView;
      uniform vec3 uPos;
      uniform float uScale;
      void main() {
        gl_Position = uProjView * vec4(aPos * uScale + uPos, 1.0);
      }`,
      `#version 300 es
      precision mediump float;
      uniform vec4 uColor;
      out vec4 fragColor;
      void main() { fragColor = uColor; }`
    );

    this.particleProgram = this.createProgram(
      `#version 300 es
      layout(location = 0) in vec3 aPos;
      layout(location = 1) in vec3 aColor;
      uniform mat4 uProjView;
      uniform float uSize;
      out vec3 vColor;
      void main() {
        gl_Position = uProjView * vec4(aPos, 1.0);
        gl_PointSize = clamp(uSize / max(0.5, gl_Position.w), 2.0, 22.0);
        vColor = aColor;
      }`,
      `#version 300 es
      precision mediump float;
      in vec3 vColor;
      out vec4 fragColor;
      void main() { fragColor = vec4(vColor, 1.0); }`
    );

    const tex = gl.createTexture();
    if (!tex) throw new Error('Falha ao criar textura WebGL.');
    this.texArray = tex;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texArray);
    gl.texImage3D(
      gl.TEXTURE_2D_ARRAY,
      0,
      gl.RGBA8,
      16,
      16,
      NUM_TEX_LAYERS,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      TEX_DATA
    );
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);

    this.boxLinesVAO = gl.createVertexArray()!;
    gl.bindVertexArray(this.boxLinesVAO);
    const boxVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, boxVBO);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([
        0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0,
        0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0,
        0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 1, 1, 0, 0, 1, 0, 1, 1,
      ]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

    this.itemCubeVAO = gl.createVertexArray()!;
    gl.bindVertexArray(this.itemCubeVAO);
    this.itemCubeVBO = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.itemCubeVBO);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 24, 20);
    const itemCubeIBO = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, itemCubeIBO);
    gl.bufferData(
      gl.ELEMENT_ARRAY_BUFFER,
      new Uint16Array([
        0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11,
        12, 13, 14, 12, 14, 15, 16, 17, 18, 16, 18, 19, 20, 21, 22, 20, 22, 23,
      ]),
      gl.STATIC_DRAW
    );

    this.particleVAO = gl.createVertexArray()!;
    gl.bindVertexArray(this.particleVAO);
    this.particleVBO = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.particleVBO);
    gl.bufferData(gl.ARRAY_BUFFER, this.particleBuf.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);

    this.U = {
      projView: gl.getUniformLocation(this.chunkProgram, 'uProjView'),
      offset: gl.getUniformLocation(this.chunkProgram, 'uOffset'),
      time: gl.getUniformLocation(this.chunkProgram, 'uTime'),
      isWater: gl.getUniformLocation(this.chunkProgram, 'uIsWater'),
      tex: gl.getUniformLocation(this.chunkProgram, 'uTex'),
      fogColor: gl.getUniformLocation(this.chunkProgram, 'uFogColor'),
      fogStart: gl.getUniformLocation(this.chunkProgram, 'uFogStart'),
      fogEnd: gl.getUniformLocation(this.chunkProgram, 'uFogEnd'),
      lProjView: gl.getUniformLocation(this.lineProgram, 'uProjView'),
      lPos: gl.getUniformLocation(this.lineProgram, 'uPos'),
      lScale: gl.getUniformLocation(this.lineProgram, 'uScale'),
      lColor: gl.getUniformLocation(this.lineProgram, 'uColor'),
      pProjView: gl.getUniformLocation(this.particleProgram, 'uProjView'),
      pSize: gl.getUniformLocation(this.particleProgram, 'uSize'),
    };
  }

  private initStarterInventory(): void {
    this.inventory[0] = { id: ITEM.WOOD_PICK, count: 1 };
    this.inventory[1] = { id: ITEM.WOOD_AXE, count: 1 };
    this.inventory[2] = { id: ITEM.WOOD_SHOVEL, count: 1 };
    this.inventory[3] = { id: BLOCK.PLANKS, count: 16 };
    this.inventory[4] = { id: BLOCK.GLOWSTONE, count: 8 };
    this.inventory[5] = { id: BLOCK.GLASS, count: 16 };
  }

  private getBlock(wx: number, wy: number, wz: number): number {
    if (wy < 0) return BLOCK.STONE;
    if (wy >= CHUNK_Y) return BLOCK.AIR;
    const cx = wx >> 4;
    const cz = wz >> 4;
    const c = this.chunks.get(chunkKey(cx, cz));
    if (!c) return BLOCK.AIR;
    return c.data[(wy << 8) | ((wz & 15) << 4) | (wx & 15)];
  }

  private setBlock(wx: number, wy: number, wz: number, id: number): boolean {
    if (wy < 1 || wy >= CHUNK_Y) return false;
    const cx = wx >> 4;
    const cz = wz >> 4;
    const c = this.chunks.get(chunkKey(cx, cz));
    if (!c) return false;
    const lx = wx & 15;
    const lz = wz & 15;
    c.data[(wy << 8) | (lz << 4) | lx] = id;
    c.dirty = true;
    if (lx === 0) this.markDirty(cx - 1, cz);
    if (lx === 15) this.markDirty(cx + 1, cz);
    if (lz === 0) this.markDirty(cx, cz - 1);
    if (lz === 15) this.markDirty(cx, cz + 1);
    return true;
  }

  private markDirty(cx: number, cz: number): void {
    const c = this.chunks.get(chunkKey(cx, cz));
    if (c) c.dirty = true;
  }

  private ensureInitialSpawn(): void {
    for (let cz = -2; cz <= 2; cz++) {
      for (let cx = -2; cx <= 2; cx++) {
        this.chunks.set(chunkKey(cx, cz), {
          cx,
          cz,
          data: generateChunkData(cx, cz),
          dirty: true,
          solidMesh: null,
          waterMesh: null,
        });
      }
    }
    let sx = 8;
    let sz = 8;
    let sy = 60;
    search: for (let r = 0; r < 24; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          const tx = 8 + dx;
          const tz = 8 + dz;
          for (let y = CHUNK_Y - 5; y > SEA_LEVEL + 1; y--) {
            const b = this.getBlock(tx, y, tz);
            if (b !== BLOCK.AIR && b !== BLOCK.WATER && b !== BLOCK.LEAVES) {
              sx = tx + 0.5;
              sy = y + 1.1;
              sz = tz + 0.5;
              break search;
            }
          }
        }
      }
    }
    this.player.x = sx;
    this.player.y = sy;
    this.player.z = sz;
    for (const c of this.chunks.values()) {
      buildChunkMesh(this.gl, this.chunks, c);
    }
  }

  public addToInventory(id: number, count = 1): boolean {
    const maxS = ITEMS_DEF[id]?.maxStack || 64;
    for (let i = 0; i < 36 && count > 0; i++) {
      const slot = this.inventory[i];
      if (slot && slot.id === id && slot.count < maxS) {
        const add = Math.min(count, maxS - slot.count);
        slot.count += add;
        count -= add;
      }
    }
    for (let i = 0; i < 36 && count > 0; i++) {
      if (!this.inventory[i]) {
        const add = Math.min(count, maxS);
        this.inventory[i] = { id, count: add };
        count -= add;
      }
    }
    this.cb.onInventoryChange([...this.inventory], this.selectedSlot);
    return count === 0;
  }

  public countItemInInv(id: number): number {
    let total = 0;
    for (let i = 0; i < 36; i++) {
      if (this.inventory[i]?.id === id) total += this.inventory[i]!.count;
    }
    return total;
  }

  public consumeItemInInv(id: number, qty: number): void {
    for (let i = 0; i < 36 && qty > 0; i++) {
      const slot = this.inventory[i];
      if (slot?.id === id) {
        const take = Math.min(qty, slot.count);
        slot.count -= take;
        qty -= take;
        if (slot.count <= 0) this.inventory[i] = null;
      }
    }
  }

  public matchCraftGrid(): Recipe | null {
    let minR = 3;
    let maxR = -1;
    let minC = 3;
    let maxC = -1;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        if (this.craftGrid[r * 3 + c]) {
          minR = Math.min(minR, r);
          maxR = Math.max(maxR, r);
          minC = Math.min(minC, c);
          maxC = Math.max(maxC, c);
        }
      }
    }
    if (maxR < 0) return null;
    const h = maxR - minR + 1;
    const w = maxC - minC + 1;

    for (const rec of RECIPES) {
      const p = rec.pattern;
      if (p.length !== h || p[0].length !== w) continue;
      let match = true;
      for (let r = 0; r < h && match; r++) {
        for (let c = 0; c < w; c++) {
          const slot = this.craftGrid[(minR + r) * 3 + (minC + c)];
          const reqId = p[r][c];
          if ((slot ? slot.id : 0) !== reqId) {
            match = false;
            break;
          }
        }
      }
      if (match) return rec;
    }
    return null;
  }

  public notifyInventoryUpdated(): void {
    this.cb.onInventoryChange([...this.inventory], this.selectedSlot);
    this.cb.onCraftGridChange([...this.craftGrid]);
  }

  public craftQuickRecipe(rec: Recipe): void {
    const can = rec.req.every(([id, q]) => this.countItemInInv(id) >= q);
    if (!can) return;
    for (const [id, q] of rec.req) this.consumeItemInInv(id, q);
    this.addToInventory(rec.out, rec.count);
    Sound.craft();
  }

  public takeCreativeItem(id: number): void {
    const def = ITEMS_DEF[id];
    if (!def) return;
    this.addToInventory(id, def.maxStack === 1 ? 1 : 64);
    Sound.pickup();
  }

  public toggleCreativeMode(): void {
    this.creativeMode = !this.creativeMode;
    if (!this.creativeMode) this.player.flying = false;
    if (this.creativeMode) {
      const starterBlocks = [
        BLOCK.GRASS,
        BLOCK.STONE,
        BLOCK.PLANKS,
        BLOCK.LOG,
        BLOCK.BRICKS,
        BLOCK.GLASS,
        BLOCK.GLOWSTONE,
        BLOCK.SAND,
        BLOCK.COBBLE,
      ];
      for (let i = 0; i < 9; i++) {
        if (!this.inventory[i]) this.inventory[i] = { id: starterBlocks[i], count: 64 };
      }
    }
    this.cb.onModeChange(this.creativeMode);
    this.cb.onInventoryChange([...this.inventory], this.selectedSlot);
  }

  public setRenderDistance(val: number): void {
    this.renderDistance = val;
  }

  public setMouseSensitivity(val: number): void {
    this.mouseSensitivity = val;
  }

  public setSoundEnabled(val: boolean): void {
    Sound.enabled = val;
  }

  public requestPlay(): void {
    try {
      const res = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      if (res && typeof res.catch === 'function') {
        res.catch(() => {
          // Fallback if pointer lock is blocked or rapidly toggled
          this.isPaused = false;
          this.cb.onPauseChange(false);
        });
      }
    } catch {
      this.isPaused = false;
      this.cb.onPauseChange(false);
    }
  }

  public toggleInventory(): void {
    this.invOpen = !this.invOpen;
    if (this.invOpen) {
      this.mouseDownLeft = false;
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock();
      }
      this.cb.onInvOpenChange(true);
    } else {
      for (let i = 0; i < 9; i++) {
        const slot = this.craftGrid[i];
        if (slot) {
          this.addToInventory(slot.id, slot.count);
          this.craftGrid[i] = null;
        }
      }
      this.cb.onCraftGridChange([...this.craftGrid]);
      this.cb.onInvOpenChange(false);
      this.requestPlay();
    }
  }

  private spawnDroppedItem(wx: number, wy: number, wz: number, id: number): void {
    this.droppedItems.push({
      x: wx + 0.5,
      y: wy + 0.5,
      z: wz + 0.5,
      vx: (Math.random() - 0.5) * 2.4,
      vy: 2.6 + Math.random() * 1.2,
      vz: (Math.random() - 0.5) * 2.4,
      id,
      age: 0,
    });
  }

  private spawnBreakParticles(wx: number, wy: number, wz: number, blockId: number): void {
    const hex = ITEMS_DEF[blockId]?.col || '#aaaaaa';
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    for (let i = 0; i < 16; i++) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      this.particles.push({
        x: wx + 0.2 + Math.random() * 0.6,
        y: wy + 0.2 + Math.random() * 0.6,
        z: wz + 0.2 + Math.random() * 0.6,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 1.5 + Math.random() * 3.5,
        vz: (Math.random() - 0.5) * 4.5,
        r: r * (0.8 + Math.random() * 0.3),
        g: g * (0.8 + Math.random() * 0.3),
        b: b * (0.8 + Math.random() * 0.3),
        life: 0.45 + Math.random() * 0.3,
      });
    }
  }

  private collidesAt(px: number, py: number, pz: number): boolean {
    const hw = 0.29;
    const h = 1.78;
    const minX = Math.floor(px - hw);
    const maxX = Math.floor(px + hw);
    const minY = Math.floor(py);
    const maxY = Math.floor(py + h);
    const minZ = Math.floor(pz - hw);
    const maxZ = Math.floor(pz + hw);
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (IS_SOLID[this.getBlock(x, y, z)]) return true;
        }
      }
    }
    return false;
  }

  private raycastVoxel(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist = 5.5
  ): RaycastHit | null {
    let x = Math.floor(ox);
    let y = Math.floor(oy);
    let z = Math.floor(oz);
    const stepX = dx >= 0 ? 1 : -1;
    const stepY = dy >= 0 ? 1 : -1;
    const stepZ = dz >= 0 ? 1 : -1;
    const tDeltaX = dx === 0 ? 1e9 : Math.abs(1 / dx);
    const tDeltaY = dy === 0 ? 1e9 : Math.abs(1 / dy);
    const tDeltaZ = dz === 0 ? 1e9 : Math.abs(1 / dz);
    let tMaxX = dx === 0 ? 1e9 : (dx > 0 ? x + 1 - ox : ox - x) * tDeltaX;
    let tMaxY = dy === 0 ? 1e9 : (dy > 0 ? y + 1 - oy : oy - y) * tDeltaY;
    let tMaxZ = dz === 0 ? 1e9 : (dz > 0 ? z + 1 - oz : oz - z) * tDeltaZ;

    let nx = 0;
    let ny = 0;
    let nz = 0;
    let dist = 0;
    while (dist <= maxDist) {
      const b = this.getBlock(x, y, z);
      if (b !== BLOCK.AIR && b !== BLOCK.WATER) {
        return { x, y, z, nx, ny, nz, block: b };
      }
      if (tMaxX < tMaxY) {
        if (tMaxX < tMaxZ) {
          dist = tMaxX;
          tMaxX += tDeltaX;
          x += stepX;
          nx = -stepX;
          ny = 0;
          nz = 0;
        } else {
          dist = tMaxZ;
          tMaxZ += tDeltaZ;
          z += stepZ;
          nx = 0;
          ny = 0;
          nz = -stepZ;
        }
      } else {
        if (tMaxY < tMaxZ) {
          dist = tMaxY;
          tMaxY += tDeltaY;
          y += stepY;
          nx = 0;
          ny = -stepY;
          nz = 0;
        } else {
          dist = tMaxZ;
          tMaxZ += tDeltaZ;
          z += stepZ;
          nx = 0;
          ny = 0;
          nz = -stepZ;
        }
      }
    }
    return null;
  }

  private getLookDir(): [number, number, number] {
    const cp = Math.cos(this.player.pitch);
    const sp = Math.sin(this.player.pitch);
    const cy = Math.cos(this.player.yaw);
    const sy = Math.sin(this.player.yaw);
    return [-sy * cp, sp, -cy * cp];
  }

  private tryPlaceBlock(): void {
    if (this.placeCooldown > 0) return;
    const slot = this.inventory[this.selectedSlot];
    if (!slot || !ITEMS_DEF[slot.id]?.block) return;

    const [dx, dy, dz] = this.getLookDir();
    const hit = this.raycastVoxel(this.player.x, this.player.y + 1.62, this.player.z, dx, dy, dz);
    if (!hit) return;

    const px = hit.x + hit.nx;
    const py = hit.y + hit.ny;
    const pz = hit.z + hit.nz;
    const hw = 0.29;
    if (
      px + 1 > this.player.x - hw &&
      px < this.player.x + hw &&
      pz + 1 > this.player.z - hw &&
      pz < this.player.z + hw &&
      py + 1 > this.player.y &&
      py < this.player.y + 1.78
    ) {
      return;
    }

    if (this.setBlock(px, py, pz, slot.id)) {
      Sound.placeBlock();
      this.placeCooldown = 0.16;
      if (!this.creativeMode) {
        slot.count--;
        if (slot.count <= 0) this.inventory[this.selectedSlot] = null;
        this.cb.onInventoryChange([...this.inventory], this.selectedSlot);
      }
    }
  }

  private finishMining(hit: RaycastHit): void {
    const b = hit.block;
    if (b === BLOCK.BEDROCK && !this.creativeMode) return;
    if (this.setBlock(hit.x, hit.y, hit.z, BLOCK.AIR)) {
      Sound.breakBlock();
      this.spawnBreakParticles(hit.x, hit.y, hit.z, b);
      if (!this.creativeMode) {
        const dropId = ITEMS_DEF[b]?.drop || b;
        if (b === BLOCK.LEAVES) {
          if (Math.random() < 0.25) this.spawnDroppedItem(hit.x, hit.y, hit.z, ITEM.STICK);
        } else {
          this.spawnDroppedItem(hit.x, hit.y, hit.z, dropId);
        }
      }
    }
  }

  private streamChunks(): void {
    const { gl } = this;
    const pcx = this.player.x >> 4;
    const pcz = this.player.z >> 4;
    const rd = this.renderDistance;

    const toGenerate: Array<{ cx: number; cz: number; d2: number }> = [];
    for (let dz = -rd; dz <= rd; dz++) {
      for (let dx = -rd; dx <= rd; dx++) {
        if (dx * dx + dz * dz > rd * rd + 2) continue;
        const cx = pcx + dx;
        const cz = pcz + dz;
        if (!this.chunks.has(chunkKey(cx, cz))) {
          toGenerate.push({ cx, cz, d2: dx * dx + dz * dz });
        }
      }
    }
    toGenerate.sort((a, b) => a.d2 - b.d2);

    for (let i = 0; i < Math.min(2, toGenerate.length); i++) {
      const { cx, cz } = toGenerate[i];
      this.chunks.set(chunkKey(cx, cz), {
        cx,
        cz,
        data: generateChunkData(cx, cz),
        dirty: true,
        solidMesh: null,
        waterMesh: null,
      });
      this.markDirty(cx - 1, cz);
      this.markDirty(cx + 1, cz);
      this.markDirty(cx, cz - 1);
      this.markDirty(cx, cz + 1);
    }

    const dirtyList: Array<{ c: Chunk; d2: number }> = [];
    for (const c of this.chunks.values()) {
      const dx = c.cx - pcx;
      const dz = c.cz - pcz;
      if (dx * dx + dz * dz > (rd + 2) * (rd + 2)) {
        if (c.solidMesh) {
          gl.deleteVertexArray(c.solidMesh.vao);
          gl.deleteBuffer(c.solidMesh.vbo);
          gl.deleteBuffer(c.solidMesh.ibo);
          c.solidMesh = null;
        }
        if (c.waterMesh) {
          gl.deleteVertexArray(c.waterMesh.vao);
          gl.deleteBuffer(c.waterMesh.vbo);
          gl.deleteBuffer(c.waterMesh.ibo);
          c.waterMesh = null;
        }
        c.dirty = true;
        continue;
      }
      if (c.dirty && dx * dx + dz * dz <= rd * rd + 2) {
        dirtyList.push({ c, d2: dx * dx + dz * dz });
      }
    }
    dirtyList.sort((a, b) => a.d2 - b.d2);
    for (let i = 0; i < Math.min(3, dirtyList.length); i++) {
      buildChunkMesh(gl, this.chunks, dirtyList[i].c);
    }
  }

  private drawItemCube(wx: number, wy: number, wz: number, scale: number, angle: number, id: number): void {
    const { gl } = this;
    const def = ITEMS_DEF[id];
    const topTex = def?.block && def.tex ? def.tex[0] : TEX.PLANKS;
    const sideTex = def?.block && def.tex ? def.tex[2] : TEX.LOG_SIDE;
    const c = Math.cos(angle) * scale;
    const s = Math.sin(angle) * scale;
    const hs = scale;

    const pts = [
      [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
      [1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1],
      [1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1],
      [-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1],
      [-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1],
      [-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1],
    ];
    const uvs = [0, 1, 1, 1, 1, 0, 0, 0];
    let idx = 0;
    for (let f = 0; f < 6; f++) {
      const tex = f === 4 ? topTex : f === 5 ? (def?.block && def.tex ? def.tex[1] : sideTex) : sideTex;
      const dir = f === 4 ? 0 : f === 5 ? 1 : f < 2 ? 4 : 2;
      const dataVal = tex | (3 << 6) | (dir << 8) | (1 << 11);
      for (let v = 0; v < 4; v++) {
        const [px, py, pz] = pts[f * 4 + v];
        this.itemCubeScratch[idx++] = wx + (px * c - pz * s) * 0.5;
        this.itemCubeScratch[idx++] = wy + py * hs * 0.5;
        this.itemCubeScratch[idx++] = wz + (px * s + pz * c) * 0.5;
        this.itemCubeScratch[idx++] = uvs[v * 2];
        this.itemCubeScratch[idx++] = uvs[v * 2 + 1];
        this.itemCubeScratch[idx++] = dataVal;
      }
    }
    gl.bindVertexArray(this.itemCubeVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.itemCubeVBO);
    gl.bufferData(gl.ARRAY_BUFFER, this.itemCubeScratch, gl.DYNAMIC_DRAW);
    gl.uniform3f(this.U.offset, 0, 0, 0);
    gl.uniform1f(this.U.isWater, 0);
    gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0);
  }

  private resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.floor(window.innerWidth * dpr);
    const h = Math.floor(window.innerHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.gl.viewport(0, 0, w, h);
    }
  }

  private tick = (now: number): void => {
    this.rafId = requestAnimationFrame(this.tick);
    if (this.contextLost) return;
    this.resize();

    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.totalTime += dt;

    this.fpsAcc += dt;
    this.fpsFrames++;
    let updateHud = false;
    if (this.fpsAcc >= 0.4) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAcc);
      this.fpsAcc = 0;
      this.fpsFrames = 0;
      updateHud = true;
    }

    if (this.placeCooldown > 0) this.placeCooldown -= dt;

    if (!this.isPaused && !this.invOpen) {
      const p = this.player;
      const eyeBlock = this.getBlock(Math.floor(p.x), Math.floor(p.y + 1.55), Math.floor(p.z));
      const feetBlock = this.getBlock(Math.floor(p.x), Math.floor(p.y + 0.2), Math.floor(p.z));
      p.inWater = feetBlock === BLOCK.WATER || eyeBlock === BLOCK.WATER;

      const sneak = !!(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
      const sprint = !!this.keys['KeyR'] && !sneak;
      let speed = p.flying ? 13.0 : sneak ? 2.4 : sprint ? 7.2 : 4.6;
      if (p.inWater && !p.flying) speed *= 0.58;

      let mx = 0;
      let mz = 0;
      const sinY = Math.sin(p.yaw);
      const cosY = Math.cos(p.yaw);
      if (this.keys['KeyW']) { mx -= sinY; mz -= cosY; }
      if (this.keys['KeyS']) { mx += sinY; mz += cosY; }
      if (this.keys['KeyA']) { mx -= cosY; mz += sinY; }
      if (this.keys['KeyD']) { mx += cosY; mz -= sinY; }
      const mLen = Math.hypot(mx, mz);
      if (mLen > 0) {
        mx /= mLen;
        mz /= mLen;
      }

      p.vx = mx * speed;
      p.vz = mz * speed;

      if (p.flying) {
        p.vy = 0;
        if (this.keys['Space']) p.vy = 9.0;
        if (sneak) p.vy = -9.0;
      } else if (p.inWater) {
        p.vy -= 9.5 * dt;
        if (this.keys['Space']) p.vy = 4.2;
        p.vy = Math.max(-4.5, Math.min(5.0, p.vy));
      } else {
        p.vy -= 26.0 * dt;
        if (this.keys['Space'] && p.onGround) {
          p.vy = 8.4;
          p.onGround = false;
        }
      }

      const prevX = p.x;
      const prevZ = p.z;
      const nx = p.x + p.vx * dt;
      if (!this.collidesAt(nx, p.y, p.z)) {
        if (sneak && p.onGround && !p.flying && !this.collidesAt(nx, p.y - 0.15, p.z)) {
          p.vx = 0;
        } else {
          p.x = nx;
        }
      }
      const nz = p.z + p.vz * dt;
      if (!this.collidesAt(p.x, p.y, nz)) {
        if (sneak && p.onGround && !p.flying && !this.collidesAt(p.x, p.y - 0.15, nz)) {
          p.vz = 0;
        } else {
          p.z = nz;
        }
      }

      const ny = p.y + p.vy * dt;
      if (this.collidesAt(p.x, ny, p.z)) {
        if (p.vy < 0) p.onGround = true;
        p.vy = 0;
      } else {
        p.y = ny;
        p.onGround = false;
      }
      if (p.y < -10) {
        p.y = 75;
        p.vy = 0;
      }

      const moved = Math.hypot(p.x - prevX, p.z - prevZ);
      if (p.onGround && !p.flying && moved > 0.001) {
        p.walkDist += moved;
        if (p.walkDist - p.lastStepDist > 2.2) {
          p.lastStepDist = p.walkDist;
          Sound.step();
        }
      }
    }

    const [ldx, ldy, ldz] = this.getLookDir();
    const eyeH = this.keys['ShiftLeft'] && !this.player.flying && !this.isPaused ? 1.44 : 1.62;
    const hit =
      !this.isPaused && !this.invOpen
        ? this.raycastVoxel(this.player.x, this.player.y + eyeH, this.player.z, ldx, ldy, ldz)
        : null;

    if (this.mouseDownLeft && hit && !this.isPaused && !this.invOpen) {
      if (
        !this.miningTarget ||
        this.miningTarget.x !== hit.x ||
        this.miningTarget.y !== hit.y ||
        this.miningTarget.z !== hit.z
      ) {
        this.miningTarget = { x: hit.x, y: hit.y, z: hit.z };
        this.miningProgress = 0;
      }
      if (this.creativeMode) {
        this.finishMining(hit);
        this.mouseDownLeft = false;
        this.cb.onBreakProgress(null);
      } else {
        const def = ITEMS_DEF[hit.block];
        const heldSlot = this.inventory[this.selectedSlot];
        const held = heldSlot ? ITEMS_DEF[heldSlot.id] : null;
        let mult = 1.0;
        if (held?.toolType && (def?.tool === held.toolType || def?.tool === 'any')) {
          mult = held.speed || 1.0;
        }
        const hard = def?.hard || 1.0;
        this.miningProgress += (dt * mult) / hard;
        this.cb.onBreakProgress(Math.min(100, this.miningProgress * 100));
        if (this.miningProgress >= 1.0) {
          this.finishMining(hit);
          this.miningProgress = 0;
          this.miningTarget = null;
          this.cb.onBreakProgress(null);
        }
      }
    } else if (this.miningProgress > 0) {
      this.miningProgress = 0;
      this.cb.onBreakProgress(null);
    }

    for (let i = this.droppedItems.length - 1; i >= 0; i--) {
      const it = this.droppedItems[i];
      it.age += dt;
      it.vy -= 18 * dt;
      const nx = it.x + it.vx * dt;
      const nz = it.z + it.vz * dt;
      const ny = it.y + it.vy * dt;
      if (!IS_SOLID[this.getBlock(Math.floor(nx), Math.floor(it.y), Math.floor(it.z))]) it.x = nx;
      else it.vx *= -0.3;
      if (!IS_SOLID[this.getBlock(Math.floor(it.x), Math.floor(it.y), Math.floor(nz))]) it.z = nz;
      else it.vz *= -0.3;
      if (!IS_SOLID[this.getBlock(Math.floor(it.x), Math.floor(ny - 0.18), Math.floor(it.z))]) it.y = ny;
      else {
        it.vy = 0;
        it.vx *= 0.8;
        it.vz *= 0.8;
      }

      const dx = this.player.x - it.x;
      const dy = this.player.y + 0.8 - it.y;
      const dz = this.player.z - it.z;
      const dist = Math.hypot(dx, dy, dz);
      if (it.age > 0.35 && dist < 2.4) {
        it.x += (dx / dist) * 7.5 * dt;
        it.y += (dy / dist) * 7.5 * dt;
        it.z += (dz / dist) * 7.5 * dt;
        if (dist < 0.75) {
          if (this.addToInventory(it.id, 1)) {
            Sound.pickup();
            this.droppedItems.splice(i, 1);
            continue;
          }
        }
      }
      if (it.age > 90) this.droppedItems.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 16 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }

    this.streamChunks();

    const { gl } = this;
    const underwater =
      this.getBlock(Math.floor(this.player.x), Math.floor(this.player.y + eyeH), Math.floor(this.player.z)) ===
      BLOCK.WATER;
    const fogR = underwater ? 0.12 : 0.62;
    const fogG = underwater ? 0.34 : 0.8;
    const fogB = underwater ? 0.62 : 0.96;
    const fogEnd = underwater ? 22.0 : this.renderDistance * 16 - 8;
    const fogStart = underwater ? 3.0 : fogEnd * 0.52;

    gl.clearColor(fogR, fogG, fogB, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);

    const bobY =
      this.player.onGround && !this.player.flying && !this.isPaused
        ? Math.sin(this.player.walkDist * 2.5) * 0.04 * (Math.hypot(this.player.vx, this.player.vz) > 0.1 ? 1 : 0)
        : 0;
    Mat4.perspective(
      this.projMat,
      ((this.keys['KeyR'] ? 78 : 72) * Math.PI) / 180,
      this.canvas.width / Math.max(1, this.canvas.height),
      0.1,
      this.renderDistance * 16 + 32
    );
    Mat4.lookFPS(
      this.viewMat,
      this.player.x,
      this.player.y + eyeH + bobY,
      this.player.z,
      this.player.yaw,
      this.player.pitch
    );
    Mat4.multiply(this.projViewMat, this.projMat, this.viewMat);
    extractFrustum(this.projViewMat);

    gl.useProgram(this.chunkProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texArray);
    gl.uniform1i(this.U.tex, 0);
    gl.uniformMatrix4fv(this.U.projView, false, this.projViewMat);
    gl.uniform1f(this.U.time, this.totalTime);
    gl.uniform3f(this.U.fogColor, fogR, fogG, fogB);
    gl.uniform1f(this.U.fogStart, fogStart);
    gl.uniform1f(this.U.fogEnd, fogEnd);

    const visibleChunks: Chunk[] = [];
    const pcx = this.player.x >> 4;
    const pcz = this.player.z >> 4;
    for (const c of this.chunks.values()) {
      if (!c.solidMesh && !c.waterMesh) continue;
      if (Math.abs(c.cx - pcx) > this.renderDistance + 1 || Math.abs(c.cz - pcz) > this.renderDistance + 1) continue;
      const wx = c.cx * 16;
      const wz = c.cz * 16;
      if (isBoxInFrustum(wx, 0, wz, wx + 16, CHUNK_Y, wz + 16)) {
        visibleChunks.push(c);
      }
    }

    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.uniform1f(this.U.isWater, 0);
    for (let i = 0; i < visibleChunks.length; i++) {
      const c = visibleChunks[i];
      if (!c.solidMesh) continue;
      gl.uniform3f(this.U.offset, c.cx * 16, 0, c.cz * 16);
      gl.bindVertexArray(c.solidMesh.vao);
      gl.drawElements(gl.TRIANGLES, c.solidMesh.count, gl.UNSIGNED_INT, 0);
    }

    for (let i = 0; i < this.droppedItems.length; i++) {
      const it = this.droppedItems[i];
      const bob = Math.sin(this.totalTime * 3.5 + it.age) * 0.08;
      this.drawItemCube(it.x, it.y + bob, it.z, 0.24, it.age * 2.2, it.id);
    }

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.uniform1f(this.U.isWater, 1);
    for (let i = 0; i < visibleChunks.length; i++) {
      const c = visibleChunks[i];
      if (!c.waterMesh) continue;
      gl.uniform3f(this.U.offset, c.cx * 16, 0, c.cz * 16);
      gl.bindVertexArray(c.waterMesh.vao);
      gl.drawElements(gl.TRIANGLES, c.waterMesh.count, gl.UNSIGNED_INT, 0);
    }
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.BLEND);

    if (this.particles.length > 0) {
      let pi = 0;
      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];
        this.particleBuf[pi++] = pt.x;
        this.particleBuf[pi++] = pt.y;
        this.particleBuf[pi++] = pt.z;
        this.particleBuf[pi++] = pt.r;
        this.particleBuf[pi++] = pt.g;
        this.particleBuf[pi++] = pt.b;
      }
      gl.useProgram(this.particleProgram);
      gl.uniformMatrix4fv(this.U.pProjView, false, this.projViewMat);
      gl.uniform1f(this.U.pSize, 180.0);
      gl.bindVertexArray(this.particleVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.particleVBO);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.particleBuf.subarray(0, pi));
      gl.drawArrays(gl.POINTS, 0, this.particles.length);
    }

    if (hit) {
      gl.useProgram(this.lineProgram);
      gl.uniformMatrix4fv(this.U.lProjView, false, this.projViewMat);
      gl.uniform3f(this.U.lPos, hit.x - 0.002, hit.y - 0.002, hit.z - 0.002);
      gl.uniform1f(this.U.lScale, 1.004);
      gl.uniform4f(this.U.lColor, 0, 0, 0, 0.85);
      gl.bindVertexArray(this.boxLinesVAO);
      gl.drawArrays(gl.LINES, 0, 24);
    }

    const targetName = hit ? ITEMS_DEF[hit.block]?.name || 'Nenhum' : 'Nenhum';
    if (updateHud || targetName !== this.lastTargetName) {
      this.lastTargetName = targetName;
      this.cb.onHudUpdate({
        fps: this.currentFps,
        visibleChunks: visibleChunks.length,
        loadedChunks: this.chunks.size,
        posX: this.player.x,
        posY: this.player.y,
        posZ: this.player.z,
        biome: getBiomeAt(Math.floor(this.player.x), Math.floor(this.player.z)),
        targetName,
      });
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys[e.code] = true;
    if (e.code === 'KeyE' && !this.isPaused) {
      e.preventDefault();
      this.toggleInventory();
      return;
    }
    if (e.code === 'Escape' && this.invOpen) {
      this.toggleInventory();
      return;
    }
    if (this.isPaused || this.invOpen) return;

    if (e.code >= 'Digit1' && e.code <= 'Digit9') {
      this.selectedSlot = Number(e.code.slice(5)) - 1;
      this.cb.onInventoryChange([...this.inventory], this.selectedSlot);
      const slot = this.inventory[this.selectedSlot];
      if (slot && ITEMS_DEF[slot.id]) {
        this.cb.onItemLabel(ITEMS_DEF[slot.id].name);
      }
    }
    if (e.code === 'KeyF' && this.creativeMode) {
      this.player.flying = !this.player.flying;
      this.player.vy = 0;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private onWheel = (e: WheelEvent) => {
    if (this.isPaused || this.invOpen) return;
    this.selectedSlot = (this.selectedSlot + (e.deltaY > 0 ? 1 : 8)) % 9;
    this.cb.onInventoryChange([...this.inventory], this.selectedSlot);
    const slot = this.inventory[this.selectedSlot];
    if (slot && ITEMS_DEF[slot.id]) {
      this.cb.onItemLabel(ITEMS_DEF[slot.id].name);
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.invOpen || this.isPaused) return;
    if (document.pointerLockElement !== this.canvas) return;
    this.player.yaw -= e.movementX * 0.0022 * this.mouseSensitivity;
    this.player.pitch -= e.movementY * 0.0022 * this.mouseSensitivity;
    this.player.pitch = Math.max(-1.55, Math.min(1.55, this.player.pitch));
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.isPaused || this.invOpen) return;
    if (document.pointerLockElement !== this.canvas) {
      this.requestPlay();
      return;
    }
    if (e.button === 0) this.mouseDownLeft = true;
    if (e.button === 2) this.tryPlaceBlock();
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.mouseDownLeft = false;
      this.miningProgress = 0;
      this.cb.onBreakProgress(null);
    }
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onPointerLockChange = () => {
    const locked = document.pointerLockElement === this.canvas;
    if (!locked && !this.invOpen) {
      this.isPaused = true;
      this.mouseDownLeft = false;
      this.cb.onBreakProgress(null);
      this.cb.onPauseChange(true);
    } else if (locked) {
      this.isPaused = false;
      this.cb.onPauseChange(false);
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    this.cb.onContextError('Contexto WebGL2 perdido. Tentando restaurar...');
  };

  private onContextRestored = () => {
    this.contextLost = false;
    this.initGL();
    for (const c of this.chunks.values()) {
      c.solidMesh = null;
      c.waterMesh = null;
      c.dirty = true;
    }
    this.cb.onContextError('');
  };

  private attachEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('wheel', this.onWheel);
    window.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.canvas.addEventListener('webglcontextlost', this.onContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);

    for (const c of this.chunks.values()) {
      if (c.solidMesh) {
        this.gl.deleteVertexArray(c.solidMesh.vao);
        this.gl.deleteBuffer(c.solidMesh.vbo);
        this.gl.deleteBuffer(c.solidMesh.ibo);
      }
      if (c.waterMesh) {
        this.gl.deleteVertexArray(c.waterMesh.vao);
        this.gl.deleteBuffer(c.waterMesh.vbo);
        this.gl.deleteBuffer(c.waterMesh.ibo);
      }
    }
  }
}
