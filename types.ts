
export enum BlockType {
  AIR = 0,
  GRASS = 1,
  DIRT = 2,
  STONE = 3,
  SAND = 4,
  SNOW = 5,
  WOOD = 6,
  LEAVES = 7,
  COAL = 8,
  IRON = 9,
  GOLD = 10,
  DIAMOND = 11,
  FURNACE = 12,
  COBBLESTONE = 13,
  IRON_INGOT = 14,
  GOLD_INGOT = 15,
  DIAMOND_GEM = 16,
  STICK = 17,
  STONE_PICKAXE = 18,
  WORKBENCH = 19,
  RAW_MEAT = 20,
  HELMET = 100,
  CHESTPLATE = 101,
  LEGGINGS = 102,
  BOOTS = 103
}

export enum EntityType {
  PIG = 'PIG',
  COW = 'COW'
}

export interface InventoryItem {
  id: BlockType;
  count: number;
}

export interface ArmorSlots {
  helmet: InventoryItem | null;
  chestplate: InventoryItem | null;
  leggings: InventoryItem | null;
  boots: InventoryItem | null;
}

export interface DroppedItem {
  id: string;
  type: BlockType;
  position: [number, number, number];
  velocity: [number, number, number];
  mesh: any;
}

export interface Biome {
  name: string;
  surfaceBlock: BlockType;
  subSurfaceBlock: BlockType;
  heightOffset: number;
  heightScale: number;
  treeFrequency: number;
  color: string;
}

export interface Recipe {
  id: string;
  name: string;
  input: (BlockType | null)[]; // 2x2 or 3x3 grid
  is3x3: boolean;
  output: InventoryItem;
}
