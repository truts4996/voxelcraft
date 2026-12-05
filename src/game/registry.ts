import { hash3 } from './math';
import { BLOCK, ITEM, ItemDef, NUM_TEX_LAYERS, Recipe, TEX } from './types';

export const ITEMS_DEF: Record<number, ItemDef> = {
  [BLOCK.GRASS]: { name: 'Bloco de Grama', block: true, opaque: true, hard: 0.65, tool: 'shovel', drop: BLOCK.DIRT, tex: [TEX.GRASS_TOP, TEX.DIRT, TEX.GRASS_SIDE], col: '#5a9e38' },
  [BLOCK.DIRT]: { name: 'Terra', block: true, opaque: true, hard: 0.55, tool: 'shovel', tex: [TEX.DIRT, TEX.DIRT, TEX.DIRT], col: '#866043' },
  [BLOCK.STONE]: { name: 'Pedra', block: true, opaque: true, hard: 2.2, tool: 'pick', drop: BLOCK.COBBLE, tex: [TEX.STONE, TEX.STONE, TEX.STONE], col: '#7d7d7d' },
  [BLOCK.COBBLE]: { name: 'Pedregulho', block: true, opaque: true, hard: 2.4, tool: 'pick', tex: [TEX.COBBLE, TEX.COBBLE, TEX.COBBLE], col: '#696969' },
  [BLOCK.LOG]: { name: 'Tronco de Madeira', block: true, opaque: true, hard: 1.4, tool: 'axe', tex: [TEX.LOG_TOP, TEX.LOG_TOP, TEX.LOG_SIDE], col: '#6b5133' },
  [BLOCK.LEAVES]: { name: 'Folhas', block: true, opaque: false, cutout: true, hard: 0.25, tool: 'any', tex: [TEX.LEAVES, TEX.LEAVES, TEX.LEAVES], col: '#3d7a28' },
  [BLOCK.PLANKS]: { name: 'Tábuas de Madeira', block: true, opaque: true, hard: 1.1, tool: 'axe', tex: [TEX.PLANKS, TEX.PLANKS, TEX.PLANKS], col: '#b88b58' },
  [BLOCK.SAND]: { name: 'Areia', block: true, opaque: true, hard: 0.55, tool: 'shovel', tex: [TEX.SAND, TEX.SAND, TEX.SAND], col: '#dcd09c' },
  [BLOCK.WATER]: { name: 'Água', block: true, opaque: false, fluid: true, hard: 999, tool: 'any', tex: [TEX.WATER, TEX.WATER, TEX.WATER], col: '#2d6cdf' },
  [BLOCK.BEDROCK]: { name: 'Rocha Matriz', block: true, opaque: true, hard: 99999, tool: 'any', tex: [TEX.BEDROCK, TEX.BEDROCK, TEX.BEDROCK], col: '#2b2b2b' },
  [BLOCK.COAL_ORE]: { name: 'Minério de Carvão', block: true, opaque: true, hard: 2.5, tool: 'pick', drop: ITEM.COAL, tex: [TEX.COAL_ORE, TEX.COAL_ORE, TEX.COAL_ORE], col: '#3b3b3b' },
  [BLOCK.IRON_ORE]: { name: 'Minério de Ferro', block: true, opaque: true, hard: 2.8, tool: 'pick', tex: [TEX.IRON_ORE, TEX.IRON_ORE, TEX.IRON_ORE], col: '#c7a48c' },
  [BLOCK.GOLD_ORE]: { name: 'Minério de Ouro', block: true, opaque: true, hard: 3.0, tool: 'pick', tex: [TEX.GOLD_ORE, TEX.GOLD_ORE, TEX.GOLD_ORE], col: '#f2c94c' },
  [BLOCK.DIAMOND_ORE]: { name: 'Minério de Diamante', block: true, opaque: true, hard: 3.6, tool: 'pick', drop: ITEM.DIAMOND, tex: [TEX.DIAMOND_ORE, TEX.DIAMOND_ORE, TEX.DIAMOND_ORE], col: '#56e3e3' },
  [BLOCK.GLASS]: { name: 'Vidro', block: true, opaque: false, cutout: true, hard: 0.35, tool: 'any', tex: [TEX.GLASS, TEX.GLASS, TEX.GLASS], col: '#a8e1f0' },
  [BLOCK.BRICKS]: { name: 'Tijolos', block: true, opaque: true, hard: 2.2, tool: 'pick', tex: [TEX.BRICKS, TEX.BRICKS, TEX.BRICKS], col: '#a34c3a' },
  [BLOCK.GLOWSTONE]: { name: 'Pedra Luminosa', block: true, opaque: true, emissive: true, hard: 0.5, tool: 'any', tex: [TEX.GLOWSTONE, TEX.GLOWSTONE, TEX.GLOWSTONE], col: '#fcd34d' },
  [BLOCK.CRAFT_TABLE]: { name: 'Bancada de Trabalho', block: true, opaque: true, hard: 1.2, tool: 'axe', tex: [TEX.CRAFT_TOP, TEX.PLANKS, TEX.CRAFT_SIDE], col: '#9c6e44' },
  [BLOCK.SNOW]: { name: 'Neve', block: true, opaque: true, hard: 0.45, tool: 'shovel', tex: [TEX.SNOW, TEX.SNOW, TEX.SNOW], col: '#f1f5f9' },
  [BLOCK.CACTUS]: { name: 'Cacto', block: true, opaque: true, hard: 0.5, tool: 'any', tex: [TEX.CACTUS_TOP, TEX.CACTUS_TOP, TEX.CACTUS_SIDE], col: '#2f7a2f' },

  [ITEM.STICK]: { name: 'Graveto', block: false, maxStack: 64, icon: 'stick' },
  [ITEM.COAL]: { name: 'Carvão', block: false, maxStack: 64, icon: 'coal' },
  [ITEM.IRON_INGOT]: { name: 'Barra de Ferro', block: false, maxStack: 64, icon: 'iron' },
  [ITEM.DIAMOND]: { name: 'Diamante', block: false, maxStack: 64, icon: 'diamond' },
  [ITEM.WOOD_PICK]: { name: 'Picareta de Madeira', block: false, maxStack: 1, toolType: 'pick', speed: 3.0, icon: 'pick', color: '#b88b58' },
  [ITEM.STONE_PICK]: { name: 'Picareta de Pedra', block: false, maxStack: 1, toolType: 'pick', speed: 5.0, icon: 'pick', color: '#8c8c8c' },
  [ITEM.IRON_PICK]: { name: 'Picareta de Ferro', block: false, maxStack: 1, toolType: 'pick', speed: 8.0, icon: 'pick', color: '#e2e8f0' },
  [ITEM.DIAMOND_PICK]: { name: 'Picareta de Diamante', block: false, maxStack: 1, toolType: 'pick', speed: 13.0, icon: 'pick', color: '#38bdf8' },
  [ITEM.WOOD_AXE]: { name: 'Machado de Madeira', block: false, maxStack: 1, toolType: 'axe', speed: 3.5, icon: 'axe', color: '#b88b58' },
  [ITEM.WOOD_SHOVEL]: { name: 'Pá de Madeira', block: false, maxStack: 1, toolType: 'shovel', speed: 3.5, icon: 'shovel', color: '#b88b58' },
};

export const IS_OPAQUE = new Uint8Array(256);
export const IS_SOLID = new Uint8Array(256);
export const IS_EMISSIVE = new Uint8Array(256);
export const BLOCK_TEX = new Uint8Array(256 * 6);

for (const [idStr, def] of Object.entries(ITEMS_DEF)) {
  const id = Number(idStr);
  if (id < 256 && def.block && def.tex) {
    IS_OPAQUE[id] = def.opaque ? 1 : 0;
    IS_SOLID[id] = def.fluid ? 0 : 1;
    IS_EMISSIVE[id] = def.emissive ? 1 : 0;
    BLOCK_TEX[id * 6 + 0] = def.tex[0];
    BLOCK_TEX[id * 6 + 1] = def.tex[1];
    for (let d = 2; d < 6; d++) {
      BLOCK_TEX[id * 6 + d] = def.tex[2];
    }
  }
}

export const RECIPES: Recipe[] = [
  { out: BLOCK.PLANKS, count: 4, req: [[BLOCK.LOG, 1]], pattern: [[BLOCK.LOG]] },
  { out: ITEM.STICK, count: 4, req: [[BLOCK.PLANKS, 2]], pattern: [[BLOCK.PLANKS], [BLOCK.PLANKS]] },
  { out: BLOCK.CRAFT_TABLE, count: 1, req: [[BLOCK.PLANKS, 4]], pattern: [[BLOCK.PLANKS, BLOCK.PLANKS], [BLOCK.PLANKS, BLOCK.PLANKS]] },
  { out: ITEM.WOOD_PICK, count: 1, req: [[BLOCK.PLANKS, 3], [ITEM.STICK, 2]], pattern: [[BLOCK.PLANKS, BLOCK.PLANKS, BLOCK.PLANKS], [0, ITEM.STICK, 0], [0, ITEM.STICK, 0]] },
  { out: ITEM.STONE_PICK, count: 1, req: [[BLOCK.COBBLE, 3], [ITEM.STICK, 2]], pattern: [[BLOCK.COBBLE, BLOCK.COBBLE, BLOCK.COBBLE], [0, ITEM.STICK, 0], [0, ITEM.STICK, 0]] },
  { out: ITEM.IRON_INGOT, count: 2, req: [[BLOCK.IRON_ORE, 1], [ITEM.COAL, 1]], pattern: [[BLOCK.IRON_ORE, ITEM.COAL]] },
  { out: ITEM.IRON_PICK, count: 1, req: [[ITEM.IRON_INGOT, 3], [ITEM.STICK, 2]], pattern: [[ITEM.IRON_INGOT, ITEM.IRON_INGOT, ITEM.IRON_INGOT], [0, ITEM.STICK, 0], [0, ITEM.STICK, 0]] },
  { out: ITEM.DIAMOND_PICK, count: 1, req: [[ITEM.DIAMOND, 3], [ITEM.STICK, 2]], pattern: [[ITEM.DIAMOND, ITEM.DIAMOND, ITEM.DIAMOND], [0, ITEM.STICK, 0], [0, ITEM.STICK, 0]] },
  { out: ITEM.WOOD_AXE, count: 1, req: [[BLOCK.PLANKS, 3], [ITEM.STICK, 2]], pattern: [[BLOCK.PLANKS, BLOCK.PLANKS], [BLOCK.PLANKS, ITEM.STICK], [0, ITEM.STICK]] },
  { out: ITEM.WOOD_SHOVEL, count: 1, req: [[BLOCK.PLANKS, 1], [ITEM.STICK, 2]], pattern: [[BLOCK.PLANKS], [ITEM.STICK], [ITEM.STICK]] },
  { out: BLOCK.GLASS, count: 4, req: [[BLOCK.SAND, 2], [ITEM.COAL, 1]], pattern: [[BLOCK.SAND, BLOCK.SAND], [ITEM.COAL, 0]] },
  { out: BLOCK.BRICKS, count: 4, req: [[BLOCK.COBBLE, 4]], pattern: [[BLOCK.COBBLE, BLOCK.COBBLE], [BLOCK.COBBLE, BLOCK.COBBLE]] },
  { out: BLOCK.GLOWSTONE, count: 2, req: [[BLOCK.GLASS, 2], [ITEM.COAL, 1]], pattern: [[BLOCK.GLASS, ITEM.COAL], [BLOCK.GLASS, 0]] },
];

export const TEX_DATA = new Uint8Array(16 * 16 * NUM_TEX_LAYERS * 4);
export const ICON_CANVASES: Record<number, HTMLCanvasElement> = {};

let texturesGenerated = false;

export function ensureTexturesGenerated(): void {
  if (texturesGenerated) return;
  texturesGenerated = true;

  function setPx(layer: number, x: number, y: number, r: number, g: number, b: number, a = 255): void {
    const idx = (layer * 256 + y * 16 + x) * 4;
    TEX_DATA[idx] = r;
    TEX_DATA[idx + 1] = g;
    TEX_DATA[idx + 2] = b;
    TEX_DATA[idx + 3] = a;
  }

  function rgbJitter(r: number, g: number, b: number, amt: number, s: number): [number, number, number] {
    const j = (s - 0.5) * amt;
    return [
      Math.max(0, Math.min(255, r + j)),
      Math.max(0, Math.min(255, g + j)),
      Math.max(0, Math.min(255, b + j)),
    ];
  }

  const rng = (l: number, x: number, y: number) => hash3(l * 31 + x, y, 77);

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const r1 = rng(1, x, y);
      const r2 = rng(2, x, y);
      const r3 = rng(3, x, y);

      {
        const [r, g, b] = rgbJitter(95, 165, 58, 35, r1);
        setPx(TEX.GRASS_TOP, x, y, r, g, b);
      }
      {
        const [r, g, b] = rgbJitter(134, 96, 67, 34, r2);
        setPx(TEX.DIRT, x, y, r, g, b);
      }
      {
        const grassH = 3 + ((x * 7 + 3) % 3);
        if (y < grassH) {
          const [r, g, b] = rgbJitter(95, 165, 58, 30, r1);
          setPx(TEX.GRASS_SIDE, x, y, r, g, b);
        } else {
          const [r, g, b] = rgbJitter(134, 96, 67, 34, r2);
          setPx(TEX.GRASS_SIDE, x, y, r, g, b);
        }
      }
      {
        const [r, g, b] = rgbJitter(128, 128, 128, 30, r1);
        setPx(TEX.STONE, x, y, r, g, b);
      }
      {
        const border = x % 5 === 0 || y % 4 === 0 || (x + y) % 7 === 0;
        const base = border ? 82 : 122;
        const [r, g, b] = rgbJitter(base, base, base, 25, r1);
        setPx(TEX.COBBLE, x, y, r, g, b);
      }
      {
        const stripe = x % 3 === 0 ? -14 : 8;
        const [r, g, b] = rgbJitter(108 + stripe, 80 + stripe, 48 + stripe / 2, 18, r1);
        setPx(TEX.LOG_SIDE, x, y, r, g, b);
      }
      {
        const dx = Math.abs(x - 7.5);
        const dy = Math.abs(y - 7.5);
        const dist = Math.max(dx, dy);
        if (dist > 6.4) {
          const [r, g, b] = rgbJitter(95, 70, 40, 15, r1);
          setPx(TEX.LOG_TOP, x, y, r, g, b);
        } else {
          const ring = Math.floor(dist) % 2 === 0 ? 18 : -10;
          setPx(TEX.LOG_TOP, x, y, 178 + ring, 138 + ring, 88 + ring);
        }
      }
      {
        const hole = r1 < 0.22 && x > 1 && x < 14 && y > 1 && y < 14;
        const [r, g, b] = rgbJitter(56, 125, 38, 38, r2);
        setPx(TEX.LEAVES, x, y, r, g, b, hole ? 0 : 255);
      }
      {
        const line =
          y % 4 === 0 ||
          ((x === 0 || x === 8) && Math.floor(y / 4) % 2 === 0) ||
          ((x === 4 || x === 12) && Math.floor(y / 4) % 2 === 1);
        const base = line ? -32 : 0;
        const [r, g, b] = rgbJitter(184 + base, 140 + base, 88 + base, 18, r1);
        setPx(TEX.PLANKS, x, y, r, g, b);
      }
      {
        const [r, g, b] = rgbJitter(222, 206, 150, 24, r1);
        setPx(TEX.SAND, x, y, r, g, b);
      }
      {
        const wave = (x + y) % 6 === 0 ? 18 : 0;
        setPx(TEX.WATER, x, y, 42 + wave, 112 + wave, 224 + wave / 2, 200);
      }
      {
        const v = r1 < 0.35 ? 36 : r1 < 0.7 ? 62 : 90;
        setPx(TEX.BEDROCK, x, y, v, v, v);
      }
      {
        const [sr, sg, sb] = rgbJitter(126, 126, 126, 26, r1);
        const spot =
          x >= 2 &&
          x <= 13 &&
          y >= 2 &&
          y <= 13 &&
          ((x * 5 + y * 3) % 7 === 0 || (x * 3 + y * 7) % 11 === 0) &&
          r3 > 0.35;
        setPx(TEX.COAL_ORE, x, y, spot ? 30 : sr, spot ? 30 : sg, spot ? 32 : sb);
        setPx(TEX.IRON_ORE, x, y, spot ? 216 : sr, spot ? 175 : sg, spot ? 145 : sb);
        setPx(TEX.GOLD_ORE, x, y, spot ? 248 : sr, spot ? 212 : sg, spot ? 60 : sb);
        setPx(TEX.DIAMOND_ORE, x, y, spot ? 75 : sr, spot ? 235 : sg, spot ? 235 : sb);
      }
      {
        const edge = x === 0 || x === 15 || y === 0 || y === 15;
        const streak = (x + y === 6 || x + y === 7) && x >= 3 && x <= 6;
        if (edge) setPx(TEX.GLASS, x, y, 195, 235, 248, 255);
        else if (streak) setPx(TEX.GLASS, x, y, 235, 250, 255, 255);
        else setPx(TEX.GLASS, x, y, 180, 225, 240, 0);
      }
      {
        const mortar = y % 4 === 0 || x % 8 === (Math.floor(y / 4) % 2) * 4;
        if (mortar) setPx(TEX.BRICKS, x, y, 195, 190, 180);
        else {
          const [r, g, b] = rgbJitter(168, 76, 58, 28, r1);
          setPx(TEX.BRICKS, x, y, r, g, b);
        }
      }
      {
        const bright = r1 > 0.45;
        if (bright) setPx(TEX.GLOWSTONE, x, y, 255, 235, 140);
        else setPx(TEX.GLOWSTONE, x, y, 200, 140, 50);
      }
      {
        if (x === 0 || x === 15 || y === 0 || y === 15) setPx(TEX.CRAFT_TOP, x, y, 130, 88, 48);
        else if (x % 5 === 0 || y % 5 === 0) setPx(TEX.CRAFT_TOP, x, y, 90, 58, 30);
        else {
          const [r, g, b] = rgbJitter(186, 142, 92, 16, r1);
          setPx(TEX.CRAFT_TOP, x, y, r, g, b);
        }

        if (y < 3) setPx(TEX.CRAFT_SIDE, x, y, 135, 92, 52);
        else if (x >= 4 && x <= 11 && y >= 5 && y <= 12) {
          setPx(
            TEX.CRAFT_SIDE,
            x,
            y,
            x === 7 || y === 8 ? 190 : 85,
            x === 7 || y === 8 ? 195 : 65,
            x === 7 || y === 8 ? 205 : 45
          );
        } else {
          const [r, g, b] = rgbJitter(164, 120, 74, 16, r2);
          setPx(TEX.CRAFT_SIDE, x, y, r, g, b);
        }
      }
      {
        const [r, g, b] = rgbJitter(242, 248, 255, 12, r1);
        setPx(TEX.SNOW, x, y, r, g, b);
      }
      {
        const spike = x % 4 === 0 && y % 4 === 2;
        const rib = x % 4 === 1;
        if (spike) setPx(TEX.CACTUS_SIDE, x, y, 210, 225, 180);
        else setPx(TEX.CACTUS_SIDE, x, y, rib ? 35 : 52, rib ? 105 : 138, rib ? 35 : 45);
        setPx(TEX.CACTUS_TOP, x, y, 62, 148, 52);
      }
    }
  }

  for (const [idStr, def] of Object.entries(ITEMS_DEF)) {
    const id = Number(idStr);
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const ctx = c.getContext('2d');
    if (!ctx) continue;
    ctx.imageSmoothingEnabled = false;

    if (def.block && def.tex) {
      const topLayer = def.tex[0];
      const sideLayer = def.tex[2];
      const tmp = document.createElement('canvas');
      tmp.width = 16;
      tmp.height = 16;
      const tctx = tmp.getContext('2d');
      if (tctx) {
        const img = tctx.createImageData(16, 16);
        const offS = sideLayer * 1024;
        for (let i = 0; i < 1024; i++) img.data[i] = TEX_DATA[offS + i];
        tctx.putImageData(img, 0, 0);
        ctx.drawImage(tmp, 4, 10, 24, 20);

        const offT = topLayer * 1024;
        for (let i = 0; i < 1024; i++) img.data[i] = TEX_DATA[offT + i];
        tctx.putImageData(img, 0, 0);
        ctx.drawImage(tmp, 4, 3, 24, 9);
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.strokeRect(4, 3, 24, 27);
      }
    } else {
      if (def.icon === 'stick') {
        ctx.strokeStyle = '#9c6e3b';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(7, 25);
        ctx.lineTo(25, 7);
        ctx.stroke();
      } else if (def.icon === 'coal') {
        ctx.fillStyle = '#27272a';
        ctx.beginPath();
        ctx.arc(16, 16, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#52525b';
        ctx.fillRect(11, 11, 5, 4);
      } else if (def.icon === 'iron') {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(6, 11, 20, 10);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(8, 12, 16, 3);
      } else if (def.icon === 'diamond') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(16, 4);
        ctx.lineTo(27, 14);
        ctx.lineTo(16, 28);
        ctx.lineTo(5, 14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(13, 10, 6, 5);
      } else if (def.icon === 'pick') {
        ctx.strokeStyle = '#8b5a2b';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(6, 26);
        ctx.lineTo(23, 9);
        ctx.stroke();
        ctx.strokeStyle = def.color || '#ccc';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(10, 6);
        ctx.quadraticCurveTo(22, 6, 26, 21);
        ctx.stroke();
      } else if (def.icon === 'axe') {
        ctx.strokeStyle = '#8b5a2b';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(6, 26);
        ctx.lineTo(23, 9);
        ctx.stroke();
        ctx.fillStyle = def.color || '#ccc';
        ctx.fillRect(16, 5, 10, 11);
      } else if (def.icon === 'shovel') {
        ctx.strokeStyle = '#8b5a2b';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(6, 26);
        ctx.lineTo(20, 12);
        ctx.stroke();
        ctx.fillStyle = def.color || '#ccc';
        ctx.beginPath();
        ctx.arc(23, 9, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ICON_CANVASES[id] = c;
  }
}
