
import { BlockType, Biome, Recipe } from './types';

export const CHUNK_SIZE = 16;
export const CHUNK_HEIGHT = 128;
export const VIEW_DISTANCE = 4;

export const BLOCK_COLORS: Record<BlockType, string> = {
  [BlockType.AIR]: 'rgba(0,0,0,0)',
  [BlockType.GRASS]: '#4e9431',
  [BlockType.DIRT]: '#79553a',
  [BlockType.STONE]: '#808080',
  [BlockType.SAND]: '#e3d081',
  [BlockType.SNOW]: '#ffffff',
  [BlockType.WOOD]: '#5d4037',
  [BlockType.LEAVES]: '#2e7d32',
  [BlockType.COAL]: '#212121',
  [BlockType.IRON]: '#d7ccc8',
  [BlockType.GOLD]: '#ffd600',
  [BlockType.DIAMOND]: '#00e5ff',
  [BlockType.FURNACE]: '#424242', 
  [BlockType.COBBLESTONE]: '#616161',
  [BlockType.IRON_INGOT]: '#f5f5f5',
  [BlockType.GOLD_INGOT]: '#ffea00',
  [BlockType.DIAMOND_GEM]: '#b2ebf2',
  [BlockType.STICK]: '#8B5A2B',
  [BlockType.STONE_PICKAXE]: '#9e9e9e',
  [BlockType.WORKBENCH]: '#A67B5B',
  [BlockType.RAW_MEAT]: '#FF6B6B',
  [BlockType.HELMET]: '#cfd8dc',
  [BlockType.CHESTPLATE]: '#cfd8dc',
  [BlockType.LEGGINGS]: '#cfd8dc',
  [BlockType.BOOTS]: '#cfd8dc'
};

export const RECIPES: Recipe[] = [
  {
    id: 'workbench',
    name: 'Bancada de Trabalho',
    input: [BlockType.WOOD, BlockType.WOOD, BlockType.WOOD, BlockType.WOOD],
    is3x3: false,
    output: { id: BlockType.WORKBENCH, count: 1 }
  },
  {
    id: 'sticks',
    name: 'Gravetos',
    input: [BlockType.WOOD, null, BlockType.WOOD, null],
    is3x3: false,
    output: { id: BlockType.STICK, count: 4 }
  },
  {
    id: 'pickaxe',
    name: 'Picareta de Pedra',
    input: [
        BlockType.COBBLESTONE, BlockType.COBBLESTONE, BlockType.COBBLESTONE,
        null, BlockType.STICK, null,
        null, BlockType.STICK, null
    ],
    is3x3: true,
    output: { id: BlockType.STONE_PICKAXE, count: 1 }
  }
];

export const BIOMES: Record<string, Biome> = {
  PLAINS: {
    name: 'Plains',
    surfaceBlock: BlockType.GRASS,
    subSurfaceBlock: BlockType.DIRT,
    heightOffset: 30,
    heightScale: 8,
    treeFrequency: 0.01,
    color: '#4e9431'
  },
  DESERT: {
    name: 'Desert',
    surfaceBlock: BlockType.SAND,
    subSurfaceBlock: BlockType.SAND,
    heightOffset: 25,
    heightScale: 4,
    treeFrequency: 0.0,
    color: '#e3d081'
  },
  MOUNTAINS: {
    name: 'Mountains',
    surfaceBlock: BlockType.SNOW,
    subSurfaceBlock: BlockType.STONE,
    heightOffset: 50,
    heightScale: 25,
    treeFrequency: 0.005,
    color: '#ffffff'
  },
  FOREST: {
    name: 'Forest',
    surfaceBlock: BlockType.GRASS,
    subSurfaceBlock: BlockType.DIRT,
    heightOffset: 35,
    heightScale: 12,
    treeFrequency: 0.04,
    color: '#2e7d32'
  }
};
