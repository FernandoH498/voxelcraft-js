
import { createNoise2D, createNoise3D } from 'simplex-noise';
import { BlockType, Biome } from '../types';
import { CHUNK_SIZE, CHUNK_HEIGHT, BIOMES } from '../constants';

// Função utilitária para gerar números aleatórios baseados em uma semente de string
function seededRandom(seed: string) {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
        hash = ((hash << 5) - hash) + seed.charCodeAt(i);
        hash |= 0;
    }
    return () => {
        hash = (hash * 16807) % 2147483647;
        return (hash - 1) / 2147483646;
    };
}

export class WorldGenerator {
  private noise2D: any;
  private noise3D: any;
  private biomeNoise: any;
  public seed: string;

  constructor(seed: string = Math.random().toString(36).substring(7)) {
    this.seed = seed;
    // Simplex noise não aceita seed diretamente na v4, usamos a seed para "offsetar" as coordenadas
    this.noise2D = createNoise2D();
    this.noise3D = createNoise3D();
    this.biomeNoise = createNoise2D();
  }

  generateVoxel(x: number, y: number, z: number): BlockType {
    // Usamos a seed como offset para gerar mundos diferentes
    const os = parseInt(this.seed, 36) % 10000;
    const nx = x + os;
    const nz = z + os;

    const bVal = (this.biomeNoise(nx / 400, nz / 400) + 1) / 2;
    let biome: Biome = BIOMES.PLAINS;
    if (bVal < 0.2) biome = BIOMES.DESERT;
    else if (bVal < 0.5) biome = BIOMES.PLAINS;
    else if (bVal < 0.8) biome = BIOMES.FOREST;
    else biome = BIOMES.MOUNTAINS;

    const height = Math.floor(biome.heightOffset + this.noise2D(nx / 60, nz / 60) * biome.heightScale);
    
    if (y > height) return BlockType.AIR;
    
    if (y < height - 5) {
        const caveValue = this.noise3D(nx / 20, y / 20, nz / 20);
        if (caveValue > 0.5) return BlockType.AIR;
    }

    if (y === height) return biome.surfaceBlock;
    if (y > height - 4) return biome.subSurfaceBlock;

    const oreNoise = this.noise3D(nx / 8, y / 8, nz / 8);
    if (oreNoise > 0.75) {
      if (y <= 15) return BlockType.DIAMOND;
      if (y <= 25) return BlockType.GOLD;
      if (y <= 45) return BlockType.IRON;
      return BlockType.COAL;
    }

    return BlockType.STONE;
  }

  shouldSpawnTree(x: number, z: number): boolean {
    const os = parseInt(this.seed, 36) % 10000;
    const nx = x + os;
    const nz = z + os;

    const bVal = (this.biomeNoise(nx / 400, nz / 400) + 1) / 2;
    let freq = 0.01;
    if (bVal < 0.2) freq = 0;
    else if (bVal < 0.5) freq = 0.01;
    else if (bVal < 0.8) freq = 0.05;
    else freq = 0.005;

    const h = Math.sin(nx * 12.9898 + nz * 78.233) * 43758.5453;
    const rand = h - Math.floor(h);
    return rand < freq;
  }
}
