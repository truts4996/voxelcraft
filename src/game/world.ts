import { fbm2D, hash2, hash3, noise3D } from './math';
import { BLOCK_TEX, IS_EMISSIVE, IS_OPAQUE } from './registry';
import { BLOCK, Chunk, MeshBuffer, TEX } from './types';

export const CHUNK_X = 16;
export const CHUNK_Y = 96;
export const CHUNK_Z = 16;
export const SEA_LEVEL = 28;

export function chunkKey(cx: number, cz: number): number {
  return (cx + 32768) * 65536 + (cz + 32768);
}

export function getBiomeAt(wx: number, wz: number): string {
  const temp = fbm2D(wx * 0.004 + 100, wz * 0.004 + 100, 2);
  const mountain = fbm2D(wx * 0.006 - 200, wz * 0.006 - 200, 3);
  if (mountain > 0.64) return 'Montanhas';
  if (temp > 0.6) return 'Deserto';
  if (temp < 0.36) return 'Taiga Nevada';
  return 'Planície';
}

export function generateChunkData(cx: number, cz: number): Uint8Array {
  const data = new Uint8Array(CHUNK_X * CHUNK_Y * CHUNK_Z);
  const heights = new Uint8Array(CHUNK_X * CHUNK_Z);
  const wx0 = cx * CHUNK_X;
  const wz0 = cz * CHUNK_Z;

  for (let z = 0; z < CHUNK_Z; z++) {
    const wz = wz0 + z;
    for (let x = 0; x < CHUNK_X; x++) {
      const wx = wx0 + x;
      const biome = getBiomeAt(wx, wz);

      const baseN = fbm2D(wx * 0.012, wz * 0.012, 4);
      const detailN = fbm2D(wx * 0.045 + 50, wz * 0.045 + 50, 2);
      let h = Math.floor(24 + baseN * 24 + detailN * 6);
      if (biome === 'Montanhas') h += Math.floor((fbm2D(wx * 0.02, wz * 0.02, 3) - 0.3) * 26);
      if (biome === 'Deserto') h = Math.floor(26 + baseN * 12 + detailN * 3);
      h = Math.max(6, Math.min(CHUNK_Y - 12, h));
      heights[z * 16 + x] = h;

      for (let y = 0; y < CHUNK_Y; y++) {
        const idx = (y << 8) | (z << 4) | x;
        if (y === 0) {
          data[idx] = BLOCK.BEDROCK;
          continue;
        }

        if (y > h) {
          if (y <= SEA_LEVEL) data[idx] = BLOCK.WATER;
          continue;
        }

        if (y > 2 && y < h - 1) {
          const cave = noise3D(wx * 0.075, y * 0.095, wz * 0.075);
          if (cave > 0.72) continue;
        }

        if (y === h) {
          if (y < SEA_LEVEL + 2) data[idx] = BLOCK.SAND;
          else if (biome === 'Deserto') data[idx] = BLOCK.SAND;
          else if (biome === 'Montanhas' && y > 47) data[idx] = BLOCK.SNOW;
          else if (biome === 'Taiga Nevada') data[idx] = BLOCK.SNOW;
          else data[idx] = BLOCK.GRASS;
        } else if (y > h - 4) {
          data[idx] = biome === 'Deserto' || y < SEA_LEVEL + 2 ? BLOCK.SAND : BLOCK.DIRT;
        } else {
          const oreR = hash3(wx, y, wz);
          if (y < 16 && oreR > 0.992) data[idx] = BLOCK.DIAMOND_ORE;
          else if (y < 24 && oreR > 0.986) data[idx] = BLOCK.GOLD_ORE;
          else if (y < 42 && oreR > 0.976) data[idx] = BLOCK.IRON_ORE;
          else if (oreR > 0.962) data[idx] = BLOCK.COAL_ORE;
          else data[idx] = BLOCK.STONE;
        }
      }
    }
  }

  for (let z = 2; z < CHUNK_Z - 2; z++) {
    for (let x = 2; x < CHUNK_X - 2; x++) {
      const wx = wx0 + x;
      const wz = wz0 + z;
      const h = heights[z * 16 + x];
      if (h <= SEA_LEVEL + 1 || h >= CHUNK_Y - 10) continue;
      const topIdx = (h << 8) | (z << 4) | x;
      const topB = data[topIdx];

      const r = hash2(wx * 13 + 7, wz * 17 + 11);
      if ((topB === BLOCK.GRASS || topB === BLOCK.SNOW) && r > 0.978) {
        const treeH = 4 + Math.floor(hash2(wx, wz) * 3);
        for (let ly = h + treeH - 2; ly <= h + treeH + 1; ly++) {
          const rad = ly >= h + treeH + 1 ? 1 : 2;
          for (let lz = z - rad; lz <= z + rad; lz++) {
            for (let lx = x - rad; lx <= x + rad; lx++) {
              if (Math.abs(lx - x) === 2 && Math.abs(lz - z) === 2 && ly === h + treeH) continue;
              const lidx = (ly << 8) | (lz << 4) | lx;
              if (data[lidx] === BLOCK.AIR) data[lidx] = BLOCK.LEAVES;
            }
          }
        }
        for (let ty = 1; ty <= treeH; ty++) {
          data[((h + ty) << 8) | (z << 4) | x] = BLOCK.LOG;
        }
      } else if (topB === BLOCK.SAND && r > 0.988) {
        const ch = 2 + Math.floor(hash2(wx, wz) * 2);
        for (let ty = 1; ty <= ch; ty++) {
          data[((h + ty) << 8) | (z << 4) | x] = BLOCK.CACTUS;
        }
      }
    }
  }
  return data;
}

const MASK = new Int32Array(16 * 96);
const SCRATCH_SOL_V = new Float32Array(240000);
const SCRATCH_SOL_I = new Uint32Array(120000);
const SCRATCH_WAT_V = new Float32Array(48000);
const SCRATCH_WAT_I = new Uint32Array(24000);

const DIRS = [
  { dir: 0, sMax: CHUNK_Y, uMax: 16, vMax: 16, nx: 0, ny: 1, nz: 0, ux: 1, uy: 0, uz: 0, vx: 0, vy: 0, vz: -1 },
  { dir: 1, sMax: CHUNK_Y, uMax: 16, vMax: 16, nx: 0, ny: -1, nz: 0, ux: 1, uy: 0, uz: 0, vx: 0, vy: 0, vz: 1 },
  { dir: 2, sMax: 16, uMax: 16, vMax: CHUNK_Y, nx: 1, ny: 0, nz: 0, ux: 0, uy: 0, uz: -1, vx: 0, vy: 1, vz: 0 },
  { dir: 3, sMax: 16, uMax: 16, vMax: CHUNK_Y, nx: -1, ny: 0, nz: 0, ux: 0, uy: 0, uz: 1, vx: 0, vy: 1, vz: 0 },
  { dir: 4, sMax: 16, uMax: 16, vMax: CHUNK_Y, nx: 0, ny: 0, nz: 1, ux: 1, uy: 0, uz: 0, vx: 0, vy: 1, vz: 0 },
  { dir: 5, sMax: 16, uMax: 16, vMax: CHUNK_Y, nx: 0, ny: 0, nz: -1, ux: -1, uy: 0, uz: 0, vx: 0, vy: 1, vz: 0 },
];

export function buildChunkMesh(
  gl: WebGL2RenderingContext,
  chunks: Map<number, Chunk>,
  chunk: Chunk
): void {
  const { cx, cz, data } = chunk;

  const n0 = chunks.get(chunkKey(cx - 1, cz))?.data || null;
  const n1 = chunks.get(chunkKey(cx + 1, cz))?.data || null;
  const n2 = chunks.get(chunkKey(cx, cz - 1))?.data || null;
  const n3 = chunks.get(chunkKey(cx, cz + 1))?.data || null;
  const n02 = chunks.get(chunkKey(cx - 1, cz - 1))?.data || null;
  const n12 = chunks.get(chunkKey(cx + 1, cz - 1))?.data || null;
  const n03 = chunks.get(chunkKey(cx - 1, cz + 1))?.data || null;
  const n13 = chunks.get(chunkKey(cx + 1, cz + 1))?.data || null;

  function getLocal(x: number, y: number, z: number): number {
    if (y < 0) return BLOCK.STONE;
    if (y >= CHUNK_Y) return BLOCK.AIR;
    if (x >= 0 && x < 16 && z >= 0 && z < 16) return data[(y << 8) | (z << 4) | x];
    let arr: Uint8Array | null = null;
    if (x < 0) arr = z < 0 ? n02 : z >= 16 ? n03 : n0;
    else if (x >= 16) arr = z < 0 ? n12 : z >= 16 ? n13 : n1;
    else arr = z < 0 ? n2 : n3;
    if (!arr) return BLOCK.STONE;
    return arr[(y << 8) | ((z & 15) << 4) | (x & 15)];
  }

  const skyHeight = new Uint8Array(256);
  for (let z = 0; z < 16; z++) {
    for (let x = 0; x < 16; x++) {
      let y = CHUNK_Y - 1;
      while (y > 0 && !IS_OPAQUE[data[(y << 8) | (z << 4) | x]]) y--;
      skyHeight[(z << 4) | x] = y;
    }
  }

  let svCount = 0;
  let siCount = 0;
  let wvCount = 0;
  let wiCount = 0;

  function calcAO(
    nx: number,
    ny: number,
    nz: number,
    ux: number,
    uy: number,
    uz: number,
    vx: number,
    vy: number,
    vz: number
  ): number {
    const s1 = IS_OPAQUE[getLocal(nx + ux, ny + uy, nz + uz)];
    const s2 = IS_OPAQUE[getLocal(nx + vx, ny + vy, nz + vz)];
    if (s1 && s2) return 0;
    const c = IS_OPAQUE[getLocal(nx + ux + vx, ny + uy + vy, nz + uz + vz)];
    return 3 - (s1 + s2 + c);
  }

  for (let pass = 0; pass < 2; pass++) {
    const isWaterPass = pass === 1;

    for (let dIdx = 0; dIdx < 6; dIdx++) {
      const D = DIRS[dIdx];
      const { dir, sMax, uMax, vMax, nx, ny, nz, ux, uy, uz, vx, vy, vz } = D;

      for (let s = 0; s < sMax; s++) {
        let hasAny = false;
        for (let v = 0; v < vMax; v++) {
          for (let u = 0; u < uMax; u++) {
            let x: number;
            let y: number;
            let z: number;
            if (dir < 2) {
              x = u;
              y = s;
              z = v;
            } else if (dir < 4) {
              x = s;
              y = v;
              z = u;
            } else {
              x = u;
              y = v;
              z = s;
            }

            const b = data[(y << 8) | (z << 4) | x];
            const mIdx = v * uMax + u;
            if (b === 0) {
              MASK[mIdx] = 0;
              continue;
            }

            if (isWaterPass) {
              if (b !== BLOCK.WATER) {
                MASK[mIdx] = 0;
                continue;
              }
              const nb = getLocal(x + nx, y + ny, z + nz);
              if (nb !== BLOCK.AIR) {
                MASK[mIdx] = 0;
                continue;
              }
              MASK[mIdx] = TEX.WATER | (3 << 6) | (3 << 8) | (3 << 10) | (3 << 12) | (dir << 14) | (1 << 17);
              hasAny = true;
            } else {
              if (b === BLOCK.WATER) {
                MASK[mIdx] = 0;
                continue;
              }
              const nb = getLocal(x + nx, y + ny, z + nz);
              let visible = false;
              if (IS_OPAQUE[b]) visible = !IS_OPAQUE[nb];
              else if (b === BLOCK.GLASS) visible = nb !== BLOCK.GLASS && !IS_OPAQUE[nb];
              else visible = !IS_OPAQUE[nb];
              if (!visible) {
                MASK[mIdx] = 0;
                continue;
              }

              const tex = BLOCK_TEX[b * 6 + dir];
              let ao0 = 3;
              let ao1 = 3;
              let ao2 = 3;
              let ao3 = 3;
              if (IS_OPAQUE[b] || b === BLOCK.LEAVES) {
                const bx = x + nx;
                const by = y + ny;
                const bz = z + nz;
                ao0 = calcAO(bx, by, bz, -ux, -uy, -uz, -vx, -vy, -vz);
                ao1 = calcAO(bx, by, bz, ux, uy, uz, -vx, -vy, -vz);
                ao2 = calcAO(bx, by, bz, ux, uy, uz, vx, vy, vz);
                ao3 = calcAO(bx, by, bz, -ux, -uy, -uz, vx, vy, vz);
              }
              const sx = Math.max(0, Math.min(15, x + nx));
              const sz = Math.max(0, Math.min(15, z + nz));
              const sky = y + ny >= skyHeight[(sz << 4) | sx] ? 1 : 0;
              const em = IS_EMISSIVE[b];
              MASK[mIdx] =
                (tex & 63) |
                (ao0 << 6) |
                (ao1 << 8) |
                (ao2 << 10) |
                (ao3 << 12) |
                (dir << 14) |
                (sky << 17) |
                (em << 18) |
                (1 << 19);
              hasAny = true;
            }
          }
        }
        if (!hasAny) continue;

        for (let v = 0; v < vMax; v++) {
          for (let u = 0; u < uMax; ) {
            const val = MASK[v * uMax + u];
            if (val === 0) {
              u++;
              continue;
            }

            let w = 1;
            while (u + w < uMax && MASK[v * uMax + u + w] === val) w++;

            let h = 1;
            outer: while (v + h < vMax) {
              for (let k = 0; k < w; k++) {
                if (MASK[(v + h) * uMax + u + k] !== val) break outer;
              }
              h++;
            }

            for (let l = 0; l < h; l++) {
              for (let k = 0; k < w; k++) MASK[(v + l) * uMax + u + k] = 0;
            }

            const V = isWaterPass ? SCRATCH_WAT_V : SCRATCH_SOL_V;
            const I = isWaterPass ? SCRATCH_WAT_I : SCRATCH_SOL_I;
            let vc = isWaterPass ? wvCount : svCount;
            let ic = isWaterPass ? wiCount : siCount;

            if (vc + 24 > V.length || ic + 6 > I.length) {
              u += w;
              continue;
            }

            const tex = val & 63;
            const ao0 = (val >> 6) & 3;
            const ao1 = (val >> 8) & 3;
            const ao2 = (val >> 10) & 3;
            const ao3 = (val >> 12) & 3;
            const sky = (val >> 17) & 1;
            const em = (val >> 18) & 1;

            const d0 = tex | (ao0 << 6) | (dir << 8) | (sky << 11) | (em << 12);
            const d1 = tex | (ao1 << 6) | (dir << 8) | (sky << 11) | (em << 12);
            const d2 = tex | (ao2 << 6) | (dir << 8) | (sky << 11) | (em << 12);
            const d3 = tex | (ao3 << 6) | (dir << 8) | (sky << 11) | (em << 12);

            let x0: number, y0: number, z0: number;
            let x1: number, y1: number, z1: number;
            let x2: number, y2: number, z2: number;
            let x3: number, y3: number, z3: number;

            if (dir === 0) {
              x0 = u; y0 = s + 1; z0 = v + h;
              x1 = u + w; y1 = s + 1; z1 = v + h;
              x2 = u + w; y2 = s + 1; z2 = v;
              x3 = u; y3 = s + 1; z3 = v;
            } else if (dir === 1) {
              x0 = u; y0 = s; z0 = v;
              x1 = u + w; y1 = s; z1 = v;
              x2 = u + w; y2 = s; z2 = v + h;
              x3 = u; y3 = s; z3 = v + h;
            } else if (dir === 2) {
              x0 = s + 1; y0 = v; z0 = u + w;
              x1 = s + 1; y1 = v; z1 = u;
              x2 = s + 1; y2 = v + h; z2 = u;
              x3 = s + 1; y3 = v + h; z3 = u + w;
            } else if (dir === 3) {
              x0 = s; y0 = v; z0 = u;
              x1 = s; y1 = v; z1 = u + w;
              x2 = s; y2 = v + h; z2 = u + w;
              x3 = s; y3 = v + h; z3 = u;
            } else if (dir === 4) {
              x0 = u; y0 = v; z0 = s + 1;
              x1 = u + w; y1 = v; z1 = s + 1;
              x2 = u + w; y2 = v + h; z2 = s + 1;
              x3 = u; y3 = v + h; z3 = s + 1;
            } else {
              x0 = u + w; y0 = v; z0 = s;
              x1 = u; y1 = v; z1 = s;
              x2 = u; y2 = v + h; z2 = s;
              x3 = u + w; y3 = v + h; z3 = s;
            }

            const baseV = vc / 6;
            V[vc++] = x0; V[vc++] = y0; V[vc++] = z0; V[vc++] = 0; V[vc++] = h; V[vc++] = d0;
            V[vc++] = x1; V[vc++] = y1; V[vc++] = z1; V[vc++] = w; V[vc++] = h; V[vc++] = d1;
            V[vc++] = x2; V[vc++] = y2; V[vc++] = z2; V[vc++] = w; V[vc++] = 0; V[vc++] = d2;
            V[vc++] = x3; V[vc++] = y3; V[vc++] = z3; V[vc++] = 0; V[vc++] = 0; V[vc++] = d3;

            if (ao0 + ao2 > ao1 + ao3) {
              I[ic++] = baseV; I[ic++] = baseV + 1; I[ic++] = baseV + 2;
              I[ic++] = baseV; I[ic++] = baseV + 2; I[ic++] = baseV + 3;
            } else {
              I[ic++] = baseV + 1; I[ic++] = baseV + 2; I[ic++] = baseV + 3;
              I[ic++] = baseV + 1; I[ic++] = baseV + 3; I[ic++] = baseV;
            }

            if (isWaterPass) {
              wvCount = vc;
              wiCount = ic;
            } else {
              svCount = vc;
              siCount = ic;
            }

            u += w;
          }
        }
      }
    }
  }

  function uploadMesh(
    meshObj: MeshBuffer | null,
    vData: Float32Array,
    vLen: number,
    iData: Uint32Array,
    iLen: number
  ): MeshBuffer | null {
    if (iLen === 0) {
      if (meshObj) {
        gl.deleteVertexArray(meshObj.vao);
        gl.deleteBuffer(meshObj.vbo);
        gl.deleteBuffer(meshObj.ibo);
      }
      return null;
    }
    if (!meshObj) {
      const vao = gl.createVertexArray();
      const vbo = gl.createBuffer();
      const ibo = gl.createBuffer();
      if (!vao || !vbo || !ibo) return null;
      meshObj = { vao, vbo, ibo, count: 0 };
      gl.bindVertexArray(meshObj.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, meshObj.vbo);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 12);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 24, 20);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, meshObj.ibo);
    } else {
      gl.bindVertexArray(meshObj.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, meshObj.vbo);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, meshObj.ibo);
    }
    gl.bufferData(gl.ARRAY_BUFFER, vData.subarray(0, vLen), gl.STATIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, iData.subarray(0, iLen), gl.STATIC_DRAW);
    meshObj.count = iLen;
    return meshObj;
  }

  chunk.solidMesh = uploadMesh(chunk.solidMesh, SCRATCH_SOL_V, svCount, SCRATCH_SOL_I, siCount);
  chunk.waterMesh = uploadMesh(chunk.waterMesh, SCRATCH_WAT_V, wvCount, SCRATCH_WAT_I, wiCount);
  chunk.dirty = false;
}
