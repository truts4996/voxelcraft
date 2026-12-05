export const BLOCK = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  COBBLE: 4,
  LOG: 5,
  LEAVES: 6,
  PLANKS: 7,
  SAND: 8,
  WATER: 9,
  BEDROCK: 10,
  COAL_ORE: 11,
  IRON_ORE: 12,
  GOLD_ORE: 13,
  DIAMOND_ORE: 14,
  GLASS: 15,
  BRICKS: 16,
  GLOWSTONE: 17,
  CRAFT_TABLE: 18,
  SNOW: 19,
  CACTUS: 20,
} as const;

export const ITEM = {
  STICK: 101,
  COAL: 102,
  IRON_INGOT: 103,
  DIAMOND: 104,
  WOOD_PICK: 105,
  STONE_PICK: 106,
  IRON_PICK: 107,
  DIAMOND_PICK: 108,
  WOOD_AXE: 109,
  WOOD_SHOVEL: 110,
} as const;

export const TEX = {
  GRASS_TOP: 0,
  GRASS_SIDE: 1,
  DIRT: 2,
  STONE: 3,
  COBBLE: 4,
  LOG_SIDE: 5,
  LOG_TOP: 6,
  LEAVES: 7,
  PLANKS: 8,
  SAND: 9,
  WATER: 10,
  BEDROCK: 11,
  COAL_ORE: 12,
  IRON_ORE: 13,
  GOLD_ORE: 14,
  DIAMOND_ORE: 15,
  GLASS: 16,
  BRICKS: 17,
  GLOWSTONE: 18,
  CRAFT_TOP: 19,
  CRAFT_SIDE: 20,
  SNOW: 21,
  CACTUS_SIDE: 22,
  CACTUS_TOP: 23,
} as const;

export const NUM_TEX_LAYERS = 24;

export type ToolCategory = 'pick' | 'axe' | 'shovel' | 'any';

export interface ItemDef {
  name: string;
  block: boolean;
  opaque?: boolean;
  cutout?: boolean;
  fluid?: boolean;
  emissive?: boolean;
  hard?: number;
  tool?: ToolCategory;
  drop?: number;
  tex?: [number, number, number];
  col?: string;
  maxStack?: number;
  icon?: 'stick' | 'coal' | 'iron' | 'diamond' | 'pick' | 'axe' | 'shovel';
  toolType?: 'pick' | 'axe' | 'shovel';
  speed?: number;
  color?: string;
}

export interface Recipe {
  out: number;
  count: number;
  req: Array<[number, number]>;
  pattern: number[][];
}

export interface InventorySlot {
  id: number;
  count: number;
}

export interface MeshBuffer {
  vao: WebGLVertexArrayObject;
  vbo: WebGLBuffer;
  ibo: WebGLBuffer;
  count: number;
}

export interface Chunk {
  cx: number;
  cz: number;
  data: Uint8Array;
  dirty: boolean;
  solidMesh: MeshBuffer | null;
  waterMesh: MeshBuffer | null;
}

export interface DroppedItem {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  id: number;
  age: number;
}

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  g: number;
  b: number;
  life: number;
}

export interface RaycastHit {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  block: number;
}

export interface HudStats {
  fps: number;
  visibleChunks: number;
  loadedChunks: number;
  posX: number;
  posY: number;
  posZ: number;
  biome: string;
  targetName: string;
}
