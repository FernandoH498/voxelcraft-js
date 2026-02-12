
import * as THREE from 'three';
import { World } from './World';
import { BlockType } from '../types';

export class PlayerController {
  public camera: THREE.PerspectiveCamera;
  private world: World;
  public velocity = new THREE.Vector3(0, 0, 0);
  private keys: Record<string, boolean> = {};
  private raycaster = new THREE.Raycaster();
  
  public isLocked = false;
  public selectedBlock: BlockType = BlockType.AIR;
  
  // Dimensões do Jogador (AABB)
  private radius = 0.3; 
  private height = 1.7;
  private eyeHeight = 1.6; // Distância dos pés até a câmera
  
  // Constantes de Física
  private gravity = 35.0;
  private jumpImpulse = 10.5;
  private walkSpeed = 5.0;
  private sprintSpeed = 8.5;
  private friction = 10.0;

  // Mineração
  private breakingBlock: { x: number, y: number, z: number, progress: number, type: BlockType } | null = null;
  private isMouseDown = false;

  constructor(camera: THREE.PerspectiveCamera, world: World) {
    this.camera = camera;
    this.world = world;
    this.setupEvents();
    // Inicializa o player em uma posição segura
    this.camera.position.set(0, 90, 0); 
  }

  private setupEvents() {
    window.addEventListener('keydown', (e) => this.keys[e.code] = true);
    window.addEventListener('keyup', (e) => this.keys[e.code] = false);
    window.addEventListener('mousedown', (e) => { if(e.button === 0) this.isMouseDown = true; });
    window.addEventListener('mouseup', (e) => { if(e.button === 0) { this.isMouseDown = false; this.breakingBlock = null; } });
  }

  // Verifica se o item pode ser colocado como bloco
  private isPlaceableBlock(type: BlockType): boolean {
    const nonPlaceable = [
      BlockType.AIR, 
      BlockType.IRON_INGOT, 
      BlockType.GOLD_INGOT, 
      BlockType.DIAMOND_GEM, 
      BlockType.STICK, 
      BlockType.RAW_MEAT,
      BlockType.STONE_PICKAXE // Ferramentas não são colocadas como blocos
    ];
    return type !== BlockType.AIR && !nonPlaceable.includes(type);
  }

  private checkCollision(pos: THREE.Vector3): boolean {
    const minX = pos.x - this.radius;
    const maxX = pos.x + this.radius;
    const minY = pos.y - this.eyeHeight;
    const maxY = pos.y + 0.1; // Margem acima da cabeça
    const minZ = pos.z - this.radius;
    const maxZ = pos.z + this.radius;

    // Checa todos os blocos no volume ocupado pelo jogador
    for (let x = Math.floor(minX); x <= Math.floor(maxX); x++) {
      for (let y = Math.floor(minY); y <= Math.floor(maxY); y++) {
        for (let z = Math.floor(minZ); z <= Math.floor(maxZ); z++) {
          if (this.world.getBlock(x, y, z) !== BlockType.AIR) {
            return true;
          }
        }
      }
    }
    return false;
  }

  private getBlockHardness(type: BlockType): number {
    switch(type) {
      case BlockType.GRASS:
      case BlockType.DIRT:
      case BlockType.SAND: return 0.25;
      case BlockType.LEAVES: return 0.1;
      case BlockType.WOOD: return 0.7;
      case BlockType.STONE:
      case BlockType.COBBLESTONE: return 1.2;
      case BlockType.WORKBENCH: return 0.6;
      default: return 0.5;
    }
  }

  public getBreakProgress(): number {
    if (!this.breakingBlock) return 0;
    const hardness = this.getBlockHardness(this.breakingBlock.type);
    return Math.min(this.breakingBlock.progress / hardness, 1);
  }

  private updateSelectionBox() {
    if (!this.isLocked) {
      this.world.selectionBox.visible = false;
      return;
    }

    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const chunks = Array.from(this.world.chunks.values()).map(c => c.mesh);
    const intersects = this.raycaster.intersectObjects(chunks);

    if (intersects.length > 0 && intersects[0].distance < 5) {
      const intersect = intersects[0];
      const pos = intersect.point.clone().sub(intersect.face!.normal.clone().multiplyScalar(0.01));
      
      const bx = Math.floor(pos.x);
      const by = Math.floor(pos.y);
      const bz = Math.floor(pos.z);

      this.world.selectionBox.visible = true;
      this.world.selectionBox.position.set(bx + 0.5, by + 0.5, bz + 0.5);
    } else {
      this.world.selectionBox.visible = false;
    }
  }

  public handleInteraction(place: boolean, onBlockPlaced?: () => void, onOpenWorkbench?: () => void) {
    if (!this.isLocked) return;
    
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    
    // 1. Interação com Entidades (Mobs)
    if (!place) {
      const mobMeshes = this.world.mobs.map(m => m.mesh);
      const mobInt = this.raycaster.intersectObjects(mobMeshes, true);
      if (mobInt.length > 0 && mobInt[0].distance < 4) {
        let target = mobInt[0].object;
        while (target.parent && !target.userData.mob) target = target.parent;
        if (target.userData.mob) { target.userData.mob.takeDamage(); return; }
      }
    }

    // 2. Interação com Blocos
    const chunks = Array.from(this.world.chunks.values()).map(c => c.mesh);
    const intersects = this.raycaster.intersectObjects(chunks);

    if (intersects.length > 0) {
      const intersect = intersects[0];
      if (intersect.distance > 5) { this.breakingBlock = null; return; }

      const normal = intersect.face!.normal.clone();
      
      // Correção de posicionamento: offset pequeno para entrar/sair do bloco
      const pos = intersect.point.clone();
      if (place) pos.add(normal.clone().multiplyScalar(0.1));
      else pos.sub(normal.clone().multiplyScalar(0.1));

      const bx = Math.floor(pos.x);
      const by = Math.floor(pos.y);
      const bz = Math.floor(pos.z);

      if (!place) {
        const type = this.world.getBlock(bx, by, bz);
        if (type === BlockType.WORKBENCH && onOpenWorkbench) { onOpenWorkbench(); return; }
        if (type !== BlockType.AIR) {
          if (!this.breakingBlock || this.breakingBlock.x !== bx || this.breakingBlock.y !== by || this.breakingBlock.z !== bz) {
            // Fix: Change 'bz' to 'z' to match the property defined in the breakingBlock type.
            this.breakingBlock = { x: bx, y: by, z: bz, progress: 0, type };
          }
        }
      } else {
        if (this.isPlaceableBlock(this.selectedBlock)) {
          // Checa se o bloco não colidiria com o jogador
          const playerMin = this.camera.position.clone().sub(new THREE.Vector3(this.radius, this.eyeHeight, this.radius));
          const playerMax = this.camera.position.clone().add(new THREE.Vector3(this.radius, 0.1, this.radius));
          
          const intersectsPlayer = (
            bx >= Math.floor(playerMin.x) && bx <= Math.floor(playerMax.x) &&
            by >= Math.floor(playerMin.y) && by <= Math.floor(playerMax.y) &&
            bz >= Math.floor(playerMin.z) && bz <= Math.floor(playerMax.z)
          );

          if (!intersectsPlayer) {
            this.world.setBlock(bx, by, bz, this.selectedBlock);
            if (onBlockPlaced) onBlockPlaced();
          }
        }
      }
    } else {
      this.breakingBlock = null;
    }
  }

  update(delta: number, onCollect: (type: BlockType) => void) {
    if (!this.isLocked) return;

    // Atualiza a SelectionBox (destaque visual do bloco)
    this.updateSelectionBox();

    // --- Entrada de Movimento ---
    const sprint = this.keys['ShiftLeft'] || this.keys['ShiftRight'];
    const speed = sprint ? this.sprintSpeed : this.walkSpeed;
    const forward = (this.keys['KeyW'] ? 1 : 0) - (this.keys['KeyS'] ? 1 : 0);
    const side = (this.keys['KeyD'] ? 1 : 0) - (this.keys['KeyA'] ? 1 : 0);
    
    const moveDir = new THREE.Vector3(side, 0, -forward).applyQuaternion(this.camera.quaternion);
    moveDir.y = 0; 
    if (moveDir.length() > 0) moveDir.normalize();

    this.velocity.x = moveDir.x * speed;
    this.velocity.z = moveDir.z * speed;

    // --- Física Vertical ---
    const grounded = this.onGround();
    this.velocity.y -= this.gravity * delta;
    
    if (this.keys['Space'] && grounded) {
      this.velocity.y = this.jumpImpulse;
    }

    // --- Resolução de Colisão por Eixo ---
    
    // Eixo Y
    const nextY = this.camera.position.y + this.velocity.y * delta;
    const tempPos = this.camera.position.clone();
    tempPos.y = nextY;
    
    if (!this.checkCollision(tempPos)) {
      this.camera.position.y = nextY;
    } else {
      if (this.velocity.y < 0) {
        this.camera.position.y = Math.floor(this.camera.position.y - this.eyeHeight) + this.eyeHeight + 0.001;
      }
      this.velocity.y = 0;
    }

    // Eixo X
    const nextX = this.camera.position.x + this.velocity.x * delta;
    tempPos.copy(this.camera.position);
    tempPos.x = nextX;
    if (!this.checkCollision(tempPos)) {
      this.camera.position.x = nextX;
    } else {
      this.velocity.x = 0;
    }

    // Eixo Z
    const nextZ = this.camera.position.z + this.velocity.z * delta;
    tempPos.copy(this.camera.position);
    tempPos.z = nextZ;
    if (!this.checkCollision(tempPos)) {
      this.camera.position.z = nextZ;
    } else {
      this.velocity.z = 0;
    }

    // --- Interações ---
    if (this.isMouseDown) {
      this.handleInteraction(false); 
      if (this.breakingBlock) {
        this.breakingBlock.progress += delta;
        if (Math.random() > 0.7) {
            this.world.spawnBreakParticles(this.breakingBlock.x, this.breakingBlock.y, this.breakingBlock.z, this.breakingBlock.type, 1);
        }
        if (this.breakingBlock.progress >= this.getBlockHardness(this.breakingBlock.type)) {
          const { x, y, z, type } = this.breakingBlock;
          this.world.spawnBreakParticles(x, y, z, type, 15);
          this.world.dropItem(x + 0.5, y + 0.5, z + 0.5, type);
          this.world.setBlock(x, y, z, BlockType.AIR);
          this.breakingBlock = null;
        }
      }
    }

    if (this.camera.position.y < -10) { 
        this.camera.position.set(0, 90, 0); 
        this.velocity.set(0, 0, 0); 
    }

    this.world.checkCollection(this.camera.position, onCollect);
    this.world.update(this.camera.position, delta);
  }

  private onGround(): boolean {
    const checkPos = this.camera.position.clone();
    checkPos.y -= 0.1; 
    return this.checkCollision(checkPos);
  }
}
