
import * as THREE from 'three';
import { EntityType, BlockType } from '../types';
import { World } from './World';

export class Mob {
  public mesh: THREE.Group;
  public velocity = new THREE.Vector3(0, 0, 0);
  public type: EntityType;
  public health = 3;
  private world: World;
  private changeDirTimer = 0;
  private moveSpeed = 1.5;
  private gravity = 28.0;
  private flashTimer = 0;

  constructor(type: EntityType, x: number, y: number, z: number, world: World) {
    this.type = type;
    this.world = world;
    this.mesh = new THREE.Group();
    this.createModel();
    this.mesh.position.set(x, y, z);
    // User data for raycasting
    this.mesh.userData = { mob: this };
  }

  private createModel() {
    const color = this.type === EntityType.PIG ? 0xffafaf : 0x4b3621;
    
    // Body
    const bodyGeom = new THREE.BoxGeometry(0.6, 0.6, 1.0);
    const bodyMat = new THREE.MeshLambertMaterial({ color });
    const body = new THREE.Mesh(bodyGeom, bodyMat);
    body.position.y = 0.6;
    this.mesh.add(body);

    // Head
    const headGeom = new THREE.BoxGeometry(0.4, 0.4, 0.4);
    const head = new THREE.Mesh(headGeom, bodyMat);
    head.position.set(0, 0.8, 0.6);
    this.mesh.add(head);

    // Legs
    const legGeom = new THREE.BoxGeometry(0.15, 0.4, 0.15);
    const legMat = new THREE.MeshLambertMaterial({ color: color === 0xffafaf ? 0xff8f8f : 0x3b2611 });
    
    const legPositions = [
      [0.2, 0.2, 0.35], [-0.2, 0.2, 0.35],
      [0.2, 0.2, -0.35], [-0.2, 0.2, -0.35]
    ];

    legPositions.forEach(pos => {
      const leg = new THREE.Mesh(legGeom, legMat);
      leg.position.set(pos[0], pos[1], pos[2]);
      this.mesh.add(leg);
    });
  }

  public takeDamage() {
    this.health--;
    this.flashTimer = 0.2;
    // Push back
    this.velocity.y = 4;
    if (this.health <= 0) {
        this.die();
    }
  }

  private die() {
    this.world.dropItem(this.mesh.position.x, this.mesh.position.y + 0.5, this.mesh.position.z, BlockType.RAW_MEAT);
    this.world.removeMob(this);
  }

  update(delta: number) {
    if (this.flashTimer > 0) {
        this.flashTimer -= delta;
        this.mesh.traverse(obj => {
            if (obj instanceof THREE.Mesh) obj.material.emissive.setHex(0xff0000);
        });
    } else {
        this.mesh.traverse(obj => {
            if (obj instanceof THREE.Mesh) obj.material.emissive.setHex(0x000000);
        });
    }

    this.changeDirTimer -= delta;
    if (this.changeDirTimer <= 0) {
      if (Math.random() > 0.4) {
        const angle = Math.random() * Math.PI * 2;
        this.velocity.x = Math.cos(angle) * this.moveSpeed;
        this.velocity.z = Math.sin(angle) * this.moveSpeed;
        this.mesh.rotation.y = -angle + Math.PI / 2;
      } else {
        this.velocity.x = 0;
        this.velocity.z = 0;
      }
      this.changeDirTimer = 1 + Math.random() * 4;
    }

    this.velocity.y -= this.gravity * delta;

    // Colisões simplificadas
    const nextX = this.mesh.position.x + this.velocity.x * delta;
    const nextY = this.mesh.position.y + this.velocity.y * delta;
    const nextZ = this.mesh.position.z + this.velocity.z * delta;

    if (!this.checkCollision(nextX, this.mesh.position.y, this.mesh.position.z)) {
        this.mesh.position.x = nextX;
    } else {
        this.velocity.y = 7; // Pular se bater em bloco
    }

    if (!this.checkCollision(this.mesh.position.x, nextY, this.mesh.position.z)) {
        this.mesh.position.y = nextY;
    } else {
        if (this.velocity.y < 0) this.velocity.y = 0;
    }

    if (!this.checkCollision(this.mesh.position.x, this.mesh.position.y, nextZ)) {
        this.mesh.position.z = nextZ;
    }
  }

  private checkCollision(x: number, y: number, z: number): boolean {
    return this.world.getBlock(Math.floor(x), Math.floor(y), Math.floor(z)) !== BlockType.AIR;
  }
}
