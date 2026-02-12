
import * as THREE from 'three';
import { BlockType } from '../types';
import { CHUNK_SIZE, CHUNK_HEIGHT, BLOCK_COLORS } from '../constants';

const FACE_CONFIG = [
  { dir: [1, 0, 0], corners: [[1, 1, 1], [1, 0, 1], [1, 1, 0], [1, 0, 0]], normal: [1, 0, 0], shade: 0.8 }, // Right
  { dir: [-1, 0, 0], corners: [[0, 1, 0], [0, 0, 0], [0, 1, 1], [0, 0, 1]], normal: [-1, 0, 0], shade: 0.8 }, // Left
  { dir: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [0, 1, 0], [1, 1, 0]], normal: [0, 1, 0], shade: 1.0 }, // Top (Brighter)
  { dir: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1]], normal: [0, -1, 0], shade: 0.5 }, // Bottom (Darker)
  { dir: [0, 0, 1], corners: [[0, 1, 1], [0, 0, 1], [1, 1, 1], [1, 0, 1]], normal: [0, 0, 1], shade: 0.9 }, // Front
  { dir: [0, 0, -1], corners: [[1, 1, 0], [1, 0, 0], [0, 1, 0], [0, 0, 0]], normal: [0, 0, -1], shade: 0.9 }, // Back
];

export class Chunk {
  public mesh: THREE.Mesh;
  public blocks: Uint8Array;
  public position: THREE.Vector3;
  private needsUpdate = true;

  constructor(x: number, y: number, z: number) {
    this.position = new THREE.Vector3(x, y, z);
    this.blocks = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
    
    const geometry = new THREE.BufferGeometry();
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.position.set(x * CHUNK_SIZE, 0, z * CHUNK_SIZE);
  }

  getIndex(x: number, y: number, z: number): number {
    return x + y * CHUNK_SIZE + z * CHUNK_SIZE * CHUNK_HEIGHT;
  }

  setBlock(x: number, y: number, z: number, type: BlockType) {
    this.blocks[this.getIndex(x, y, z)] = type;
    this.needsUpdate = true;
  }

  getBlock(x: number, y: number, z: number): BlockType {
    if (x < 0 || x >= CHUNK_SIZE || y < 0 || y >= CHUNK_HEIGHT || z < 0 || z >= CHUNK_SIZE) {
      return BlockType.AIR;
    }
    return this.blocks[this.getIndex(x, y, z)];
  }

  updateMesh(world: any) {
    if (!this.needsUpdate) return;

    const positions: number[] = [];
    const normals: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    let vertexCount = 0;

    for (let y = 0; y < CHUNK_HEIGHT; y++) {
      for (let z = 0; z < CHUNK_SIZE; z++) {
        for (let x = 0; x < CHUNK_SIZE; x++) {
          const blockType = this.getBlock(x, y, z);
          if (blockType === BlockType.AIR) continue;

          const baseColor = new THREE.Color(BLOCK_COLORS[blockType]);

          for (const face of FACE_CONFIG) {
            const nx = x + face.dir[0];
            const ny = y + face.dir[1];
            const nz = z + face.dir[2];

            // Culling check
            const neighborType = world.getBlock(
                this.position.x * CHUNK_SIZE + nx,
                ny,
                this.position.z * CHUNK_SIZE + nz
            );

            if (neighborType === BlockType.AIR) {
              // Aplicar sombreamento direcional para dar profundidade
              const faceColor = baseColor.clone().multiplyScalar(face.shade);

              for (const corner of face.corners) {
                positions.push(x + corner[0], y + corner[1], z + corner[2]);
                normals.push(...face.normal);
                colors.push(faceColor.r, faceColor.g, faceColor.b);
              }

              const offset = vertexCount;
              indices.push(offset, offset + 1, offset + 2, offset + 2, offset + 1, offset + 3);
              vertexCount += 4;
            }
          }
        }
      }
    }

    this.mesh.geometry.dispose();
    this.mesh.geometry = new THREE.BufferGeometry();
    this.mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    this.mesh.geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    this.mesh.geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    this.mesh.geometry.setIndex(indices);
    
    this.needsUpdate = false;
  }
}
