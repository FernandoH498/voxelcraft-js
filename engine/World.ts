
import * as THREE from 'three';
import { Chunk } from './Chunk';
import { WorldGenerator } from './WorldGenerator';
import { BlockType, DroppedItem, EntityType } from '../types';
import { CHUNK_SIZE, CHUNK_HEIGHT, VIEW_DISTANCE, BLOCK_COLORS } from '../constants';
import { Mob } from './Mob';

interface Particle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
}

export class World {
  public chunks: Map<string, Chunk> = new Map();
  public generator: WorldGenerator;
  public scene: THREE.Scene;
  public droppedItems: DroppedItem[] = [];
  public mobs: Mob[] = [];
  private particles: Particle[] = [];
  public selectionBox: THREE.Mesh;
  public modifiedBlocks: Map<string, BlockType> = new Map();

  constructor(scene: THREE.Scene, seed?: string) {
    this.scene = scene;
    this.generator = new WorldGenerator(seed);
    
    const geometry = new THREE.BoxGeometry(1.01, 1.01, 1.01);
    const material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    });
    this.selectionBox = new THREE.Mesh(geometry, material);
    this.selectionBox.visible = false;
    this.scene.add(this.selectionBox);
    
    this.loadFromStorage();
  }

  getChunkKey(x: number, z: number): string {
    return `${x},${z}`;
  }

  getBlock(x: number, y: number, z: number): BlockType {
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.chunks.get(this.getChunkKey(cx, cz));
    if (!chunk) return BlockType.AIR;
    const lx = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((z % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return chunk.getBlock(lx, Math.floor(y), lz);
  }

  setBlock(x: number, y: number, z: number, type: BlockType, broadcast: boolean = true) {
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.chunks.get(this.getChunkKey(cx, cz));
    
    // Armazena a modificação para persistência
    this.modifiedBlocks.set(`${x},${Math.floor(y)},${z}`, type);
    
    if (chunk) {
      const lx = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      const lz = ((z % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      chunk.setBlock(lx, Math.floor(y), lz, type);
      chunk.updateMesh(this);
      
      if (lx === 0) this.updateChunkMesh(cx - 1, cz);
      if (lx === CHUNK_SIZE - 1) this.updateChunkMesh(cx + 1, cz);
      if (lz === 0) this.updateChunkMesh(cx, cz - 1);
      if (lz === CHUNK_SIZE - 1) this.updateChunkMesh(cx, cz + 1);
    }

    if (broadcast && (window as any).networkManager) {
        (window as any).networkManager.broadcast({
            type: 'BLOCK_UPDATE',
            payload: { x, y, z, type }
        });
    }
  }

  public saveToStorage() {
    const data = {
        seed: this.generator.seed,
        modified: Array.from(this.modifiedBlocks.entries())
    };
    localStorage.setItem(`voxelcraft_world_${this.generator.seed}`, JSON.stringify(data));
    console.log("Mundo salvo localmente!");
  }

  private loadFromStorage() {
    const saved = localStorage.getItem(`voxelcraft_world_${this.generator.seed}`);
    if (saved) {
        const data = JSON.parse(saved);
        this.modifiedBlocks = new Map(data.modified);
        console.log("Mundo carregado do storage!");
    }
  }

  private updateChunkMesh(cx: number, cz: number) {
    const chunk = this.chunks.get(this.getChunkKey(cx, cz));
    if (chunk) chunk.updateMesh(this);
  }

  public spawnBreakParticles(x: number, y: number, z: number, type: BlockType, count: number = 8) {
    const color = BLOCK_COLORS[type];
    if (!color || color === 'rgba(0,0,0,0)') return;
    const geometry = new THREE.BoxGeometry(0.15, 0.15, 0.15);
    const material = new THREE.MeshLambertMaterial({ color });

    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x + Math.random(), y + Math.random(), z + Math.random());
      this.scene.add(mesh);

      this.particles.push({
        mesh,
        velocity: new THREE.Vector3(
          (Math.random() - 0.5) * 4,
          Math.random() * 5,
          (Math.random() - 0.5) * 4
        ),
        life: 0.5 + Math.random() * 0.5
      });
    }
  }

  dropItem(x: number, y: number, z: number, type: BlockType) {
    if (type === BlockType.AIR) return;
    const geometry = new THREE.BoxGeometry(0.3, 0.3, 0.3);
    const material = new THREE.MeshLambertMaterial({ color: BLOCK_COLORS[type] });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.droppedItems.push({
      id: Math.random().toString(36),
      type: type,
      position: [x, y, z],
      velocity: [(Math.random() - 0.5) * 4, 5, (Math.random() - 0.5) * 4],
      mesh: mesh
    });
  }

  removeMob(mob: Mob) {
    this.scene.remove(mob.mesh);
    this.mobs = this.mobs.filter(m => m !== mob);
  }

  updateDrops(delta: number) {
    const gravity = 28.0;
    const time = performance.now() * 0.002;
    for (const item of this.droppedItems) {
      item.velocity[1] -= gravity * delta;
      const nx = item.mesh.position.x + item.velocity[0] * delta;
      const ny = item.mesh.position.y + item.velocity[1] * delta;
      const nz = item.mesh.position.z + item.velocity[2] * delta;
      if (this.getBlock(nx, ny - 0.15, nz) === BlockType.AIR) {
        item.mesh.position.set(nx, ny, nz);
      } else {
        item.velocity[1] = 0;
        item.mesh.position.y += Math.sin(time + item.mesh.position.x) * 0.005;
      }
      item.mesh.rotation.y += delta * 2;
    }
  }

  updateParticles(delta: number) {
    const gravity = 28.0;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= delta;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }

      p.velocity.y -= gravity * delta;
      p.mesh.position.add(p.velocity.clone().multiplyScalar(delta));
      p.mesh.rotation.x += delta * 10;
      p.mesh.scale.multiplyScalar(0.98);
    }
  }

  checkCollection(playerPos: THREE.Vector3, onCollect: (type: BlockType) => void) {
    for (let i = this.droppedItems.length - 1; i >= 0; i--) {
      const item = this.droppedItems[i];
      if (playerPos.distanceTo(item.mesh.position) < 1.5) {
        onCollect(item.type);
        this.scene.remove(item.mesh);
        this.droppedItems.splice(i, 1);
      }
    }
  }

  update(playerPosition: THREE.Vector3, delta: number) {
    const px = Math.floor(playerPosition.x / CHUNK_SIZE);
    const pz = Math.floor(playerPosition.z / CHUNK_SIZE);
    for (let x = px - VIEW_DISTANCE; x <= px + VIEW_DISTANCE; x++) {
      for (let z = pz - VIEW_DISTANCE; z <= pz + VIEW_DISTANCE; z++) {
        if (!this.chunks.has(this.getChunkKey(x, z))) this.generateChunk(x, z);
      }
    }
    this.mobs.forEach(mob => mob.update(delta));
    this.updateDrops(delta);
    this.updateParticles(delta);
  }

  private generateChunk(x: number, z: number) {
    const chunk = new Chunk(x, 0, z);
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const gx = x * CHUNK_SIZE + lx;
        const gz = z * CHUNK_SIZE + lz;
        for (let y = 0; y < CHUNK_HEIGHT; y++) {
            // Primeiro checa se há modificação salva para este bloco
            const key = `${gx},${y},${gz}`;
            if (this.modifiedBlocks.has(key)) {
                chunk.setBlock(lx, y, lz, this.modifiedBlocks.get(key)!);
            } else {
                chunk.setBlock(lx, y, lz, this.generator.generateVoxel(gx, y, gz));
            }
        }
      }
    }
    this.chunks.set(this.getChunkKey(x, z), chunk);
    chunk.updateMesh(this);
    this.scene.add(chunk.mesh);

    // Árvores e Mobs só spawnam se o bloco for o original (não modificado)
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const gx = x * CHUNK_SIZE + lx;
        const gz = z * CHUNK_SIZE + lz;
        
        const isModified = Array.from(this.modifiedBlocks.keys()).some(k => k.startsWith(`${gx},`) && k.endsWith(`,${gz}`));
        if (isModified) continue;

        if (this.generator.shouldSpawnTree(gx, gz)) {
          for (let y = CHUNK_HEIGHT - 1; y > 0; y--) {
            if (chunk.getBlock(lx, y, lz) === BlockType.GRASS) {
              this.spawnTree(chunk, lx, y + 1, lz);
              break;
            }
          }
        }
        if (Math.random() < 0.003) {
            for (let y = CHUNK_HEIGHT - 1; y > 0; y--) {
                if (chunk.getBlock(lx, y, lz) === BlockType.GRASS) {
                  const mob = new Mob(Math.random() > 0.5 ? EntityType.PIG : EntityType.COW, gx, y + 1, gz, this);
                  this.mobs.push(mob);
                  this.scene.add(mob.mesh);
                  break;
                }
            }
        }
      }
    }
  }

  private spawnTree(chunk: Chunk, x: number, y: number, z: number) {
    const trunkHeight = 5;
    for (let i = 0; i < trunkHeight; i++) {
        if (y+i < CHUNK_HEIGHT) chunk.setBlock(x, y + i, z, BlockType.WOOD);
    }
    for (let iy = 0; iy < 3; iy++) {
        for (let ix = -2; ix <= 2; ix++) {
            for (let iz = -2; iz <= 2; iz++) {
                if (Math.abs(ix) + Math.abs(iz) > 3) continue;
                const tx = x + ix; const ty = y + trunkHeight - 2 + iy; const tz = z + iz;
                if (tx >= 0 && tx < CHUNK_SIZE && tz >= 0 && tz < CHUNK_SIZE && ty < CHUNK_HEIGHT) {
                    if (chunk.getBlock(tx, ty, tz) === BlockType.AIR) chunk.setBlock(tx, ty, tz, BlockType.LEAVES);
                }
            }
        }
    }
  }
}
