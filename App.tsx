
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import { World } from './engine/World';
import { PlayerController } from './engine/PlayerController';
import { NetworkManager, PacketType } from './engine/NetworkManager';
import { BlockType, InventoryItem } from './types';
import HUD from './components/HUD';
import InventoryUI from './components/InventoryUI';

const SESI_SERVER_ID = 'SESI-GLOBAL-WORLD';

class RemotePlayerModel {
    public mesh: THREE.Group;
    constructor(scene: THREE.Scene) {
        this.mesh = new THREE.Group();
        const headGeom = new THREE.BoxGeometry(0.4, 0.4, 0.4);
        const headMat = new THREE.MeshLambertMaterial({ color: 0xFFDBAC });
        const head = new THREE.Mesh(headGeom, headMat);
        head.position.y = 1.6;
        
        const bodyGeom = new THREE.BoxGeometry(0.6, 0.8, 0.3);
        const bodyMat = new THREE.MeshLambertMaterial({ color: 0x3d4d5d });
        const body = new THREE.Mesh(bodyGeom, bodyMat);
        body.position.y = 1.0;

        const legGeom = new THREE.BoxGeometry(0.25, 0.6, 0.25);
        const legMat = new THREE.MeshLambertMaterial({ color: 0x222222 });
        const lLeg = new THREE.Mesh(legGeom, legMat);
        lLeg.position.set(-0.15, 0.3, 0);
        const rLeg = new THREE.Mesh(legGeom, legMat);
        rLeg.position.set(0.15, 0.3, 0);

        this.mesh.add(head, body, lLeg, rLeg);
        scene.add(this.mesh);
    }
    update(pos: THREE.Vector3, rot: THREE.Euler) {
        this.mesh.position.copy(pos).y -= 1.6;
        this.mesh.rotation.y = rot.y;
    }
    destroy(scene: THREE.Scene) {
        scene.remove(this.mesh);
    }
}

const App: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<World | null>(null);
  const playerRef = useRef<PlayerController | null>(null);
  const controlsRef = useRef<PointerLockControls | null>(null);
  const networkRef = useRef<NetworkManager | null>(null);
  const remotePlayersRef = useRef<Map<string, RemotePlayerModel>>(new Map());
  
  const [isLocked, setIsLocked] = useState(false);
  const [showInventory, setShowInventory] = useState(false);
  const [isWorkbench, setIsWorkbench] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [gameState, setGameState] = useState<'MENU' | 'PLAYING'>('MENU');
  const [roomCode, setRoomCode] = useState('');
  const [joinInput, setJoinInput] = useState('');
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [saveIndicator, setSaveIndicator] = useState(false);
  
  const [activeSlot, setActiveSlot] = useState(0);
  const [playerPosition, setPlayerPosition] = useState({ x: 0, y: 0, z: 0 });
  const [breakProgress, setBreakProgress] = useState(0);
  
  const [inventory, setInventory] = useState<InventoryItem[]>(
    Array(36).fill(null).map(() => ({ id: BlockType.AIR, count: 0 }))
  );

  useEffect(() => {
    console.log("[VoxelCraft] App Montado - Estado Atual:", gameState);
  }, [gameState]);

  const copyInviteLink = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomCode);
    navigator.clipboard.writeText(url.toString());
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 2000);
  };

  const startSesiServer = () => {
    setIsLoading(true);
    const network = new NetworkManager();
    networkRef.current = network;

    network.onConnectionError = (err) => {
        if (err.type === 'peer-unavailable') {
            network.initPeer(SESI_SERVER_ID);
            setTimeout(() => startGame('SESI-MAP-SEED', true, network), 500);
        }
    };

    setTimeout(() => {
        network.joinRoom(SESI_SERVER_ID);
        setTimeout(() => {
            if (!worldRef.current && gameState === 'MENU') {
                startGame('SESI-MAP-SEED', false, network);
            }
        }, 3000);
    }, 500);
  };

  const startGame = (seed?: string, isHost: boolean = true, existingNetwork?: NetworkManager) => {
    console.log("[VoxelCraft] Iniciando Jogo...");
    setIsLoading(true);
    setGameState('PLAYING');

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87ceeb);
    scene.fog = new THREE.FogExp2(0x87ceeb, 0.012);

    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    
    if (containerRef.current) {
        containerRef.current.innerHTML = ''; 
        containerRef.current.appendChild(renderer.domElement);
    }

    const network = existingNetwork || new NetworkManager();
    networkRef.current = network;
    (window as any).networkManager = network;

    const world = new World(scene, seed);
    worldRef.current = world;

    network.onPlayerMove = (id, pos, rot) => {
        if (!remotePlayersRef.current.has(id)) {
            remotePlayersRef.current.set(id, new RemotePlayerModel(scene));
        }
        remotePlayersRef.current.get(id)?.update(pos, rot);
    };

    network.onBlockUpdate = (x, y, z, type) => {
        world.setBlock(x, y, z, type, false);
    };

    network.onPlayerDisconnect = (id) => {
        remotePlayersRef.current.get(id)?.destroy(scene);
        remotePlayersRef.current.delete(id);
    };

    const player = new PlayerController(camera, world);
    const controls = new PointerLockControls(camera, renderer.domElement);
    playerRef.current = player;
    controlsRef.current = controls;

    controls.addEventListener('lock', () => { setIsLocked(true); player.isLocked = true; });
    controls.addEventListener('unlock', () => { setIsLocked(false); player.isLocked = false; });

    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xffffff, 1.0);
    sun.position.set(50, 100, 50);
    scene.add(sun);

    const onCollect = (type: BlockType) => {
        setInventory(prev => {
          const next = [...prev];
          const stackIdx = next.findIndex(item => item.id === type && item.count < 64);
          if (stackIdx !== -1) { next[stackIdx] = { ...next[stackIdx], count: next[stackIdx].count + 1 }; return next; }
          const emptyIdx = next.findIndex(item => item.id === BlockType.AIR);
          if (emptyIdx !== -1) { next[emptyIdx] = { id: type, count: 1 }; return next; }
          return prev;
        });
    };

    const init = async () => {
      if (!existingNetwork) {
          if (isHost) {
              const code = await network.createRoom(world.generator.seed);
              setRoomCode(code);
          } else {
              network.joinRoom(joinInput);
          }
      } else if (isHost) {
          await network.createRoom(world.generator.seed);
          setRoomCode('SERVIDOR SESI');
      }

      for (let x = -1; x <= 1; x++) {
        for (let z = -1; z <= 1; z++) world.update(new THREE.Vector3(x * 16, 0, z * 16), 0);
      }
      
      let spawnY = 80;
      for (let y = 120; y > 0; y--) {
        if (world.getBlock(0, y, 0) !== BlockType.AIR) { spawnY = y + 2.5; break; }
      }
      camera.position.set(0, spawnY, 0);
      setIsLoading(false);
    };

    init();

    let lastTime = performance.now();
    let networkTimer = 0;
    let autoSaveTimer = 0;

    const animate = () => {
      requestAnimationFrame(animate);
      const time = performance.now();
      const delta = Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time;

      if (player) {
        player.update(delta, onCollect);
        setBreakProgress(player.getBreakProgress());
      }
      
      if (controls.isLocked) {
        setPlayerPosition({ x: camera.position.x, y: camera.position.y, z: camera.position.z });
        
        networkTimer += delta;
        if (networkTimer > 0.05) {
            network.broadcast({
                type: PacketType.MOVE,
                payload: {
                    x: camera.position.x, y: camera.position.y, z: camera.position.z,
                    rx: camera.rotation.x, ry: camera.rotation.y, rz: camera.rotation.z
                }
            });
            networkTimer = 0;
        }

        if (network.isHost) {
            autoSaveTimer += delta;
            if (autoSaveTimer > 30) {
                world.saveToStorage();
                setSaveIndicator(true);
                setTimeout(() => setSaveIndicator(false), 3000);
                autoSaveTimer = 0;
            }
        }
      }
      renderer.render(scene, camera);
    };
    animate();

    const handleMouseDown = (e: MouseEvent) => {
      if (!controls.isLocked) return;
      if (e.button === 2) {
        player.handleInteraction(true, () => {
            setInventory(prev => {
              const next = [...prev];
              const currentItem = next[activeSlot];
              if (currentItem.count > 1) next[activeSlot] = { ...currentItem, count: currentItem.count - 1 };
              else next[activeSlot] = { id: BlockType.AIR, count: 0 };
              return next;
            });
        }, () => { setIsWorkbench(true); setShowInventory(true); controls.unlock(); });
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyE') {
        if (controls.isLocked) { controls.unlock(); setIsWorkbench(false); setShowInventory(true); }
        else if (showInventory) { controls.lock(); setShowInventory(false); }
      }
      if (e.code.startsWith('Digit')) {
        const slot = parseInt(e.code.replace('Digit', '')) - 1;
        if (slot >= 0 && slot < 9) setActiveSlot(slot);
      }
    };

    const handleResize = () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);

    return () => {
        window.removeEventListener('mousedown', handleMouseDown);
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('resize', handleResize);
        renderer.dispose();
    };
  };

  useEffect(() => {
    if (playerRef.current) playerRef.current.selectedBlock = inventory[activeSlot]?.id || BlockType.AIR;
  }, [activeSlot, inventory]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black text-white">
      <div ref={containerRef} className="absolute inset-0 z-0" />
      
      {gameState === 'MENU' && (
        <div className="absolute inset-0 z-[100] flex items-center justify-center bg-[url('https://www.minecraft.net/content/dam/games/minecraft/key-art/Games_Subnav_Minecraft-Wild-Update_600x338.jpg')] bg-cover bg-center">
            <div className="absolute inset-0 bg-black/70 backdrop-blur-xl" />
            <div className="relative z-10 flex flex-col items-center gap-6 p-10 bg-black/50 border-4 border-white/10 rounded-sm shadow-2xl max-w-lg w-full">
                <div className="text-center mb-4">
                    <h1 className="text-6xl minecraft-font text-white drop-shadow-[0_6px_0_rgba(0,0,0,0.9)] tracking-tighter">VOXELCRAFT</h1>
                    <div className="bg-red-600 inline-block px-3 py-1 rotate-[-5deg] mt-2 border-2 border-black shadow-lg">
                        <span className="text-white minecraft-font text-xs uppercase font-bold">ALPHA MULTIPLAYER</span>
                    </div>
                </div>
                
                <div className="w-full space-y-3">
                    <button className="mc-button w-full py-5 text-2xl minecraft-font uppercase bg-gradient-to-r from-red-800 to-red-600 border-red-950" onClick={startSesiServer}>Servidor SESI</button>
                    <button className="mc-button w-full py-4 text-lg minecraft-font uppercase" onClick={() => startGame(undefined, true)}>Single Player</button>
                    
                    <div className="flex gap-2">
                        <button className="mc-button flex-1 py-4 text-sm minecraft-font uppercase bg-blue-900/40" onClick={() => startGame(undefined, true)}>Criar Sala</button>
                        <div className="flex-[1.5] flex flex-col gap-1">
                            <input 
                                type="text" 
                                placeholder="CÓDIGO" 
                                className="w-full bg-black/60 border-2 border-white/20 p-3 minecraft-font text-center text-white focus:border-yellow-400 outline-none uppercase text-sm"
                                value={joinInput}
                                onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                            />
                            <button className="mc-button w-full py-2 text-xs minecraft-font uppercase bg-green-900/40" onClick={() => startGame(undefined, false)}>Entrar</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
      )}

      {gameState === 'PLAYING' && (
        <>
            {saveIndicator && (
                <div className="absolute bottom-24 right-4 bg-black/60 px-3 py-1 border border-white/10 rounded-full flex items-center gap-2 animate-bounce z-50">
                    <i className="fa-solid fa-floppy-disk text-green-400 text-xs"></i>
                    <span className="text-white/80 text-[10px] minecraft-font uppercase">Mundo Salvo</span>
                </div>
            )}

            {roomCode && (
                <div className="absolute top-4 right-4 flex flex-col items-end gap-2 z-50">
                    <div className="bg-black/80 p-4 border-2 border-white/10 rounded-sm minecraft-font text-xs shadow-xl backdrop-blur-md min-w-[180px]">
                        <div className="text-white/40 uppercase mb-1 flex items-center justify-between">
                            <span>Status: Online</span>
                            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                        </div>
                        <div className="text-yellow-400 text-2xl tracking-[0.2em] font-black mb-2">{roomCode}</div>
                        
                        {roomCode !== 'SERVIDOR SESI' && (
                            <button 
                                onClick={copyInviteLink}
                                className={`w-full py-2 text-[10px] minecraft-font uppercase border transition-colors ${copyFeedback ? 'bg-green-600 border-green-400 text-white' : 'bg-white/5 border-white/20 text-white/60 hover:bg-white/10'}`}
                            >
                                {copyFeedback ? 'Link Copiado!' : 'Copiar Link Convite'}
                            </button>
                        )}
                    </div>
                </div>
            )}

            {isLocked && (
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none select-none flex items-center justify-center z-50">
                    <div className="text-white/40 text-4xl font-bold drop-shadow-lg">+</div>
                    {breakProgress > 0 && (
                        <svg className="absolute w-14 h-14 -rotate-90">
                            <circle cx="28" cy="28" r="22" fill="none" stroke="rgba(0,0,0,0.5)" strokeWidth="6" />
                            <circle cx="28" cy="28" r="22" fill="none" stroke="#fff" strokeWidth="6" 
                                strokeDasharray={2 * Math.PI * 22} 
                                strokeDashoffset={2 * Math.PI * 22 * (1 - breakProgress)} 
                                strokeLinecap="round"
                            />
                        </svg>
                    )}
                </div>
            )}
            
            {!isLoading && <HUD inventory={inventory.slice(0, 9)} activeSlot={activeSlot} health={100} hunger={100} position={playerPosition} />}

            {showInventory && (
                <InventoryUI 
                    inventory={inventory} 
                    setInventory={setInventory}
                    armor={{helmet: null, chestplate: null, leggings: null, boots: null}}
                    setArmor={() => {}}
                    isWorkbench={isWorkbench}
                    onClose={() => { setShowInventory(false); controlsRef.current?.lock(); }} 
                />
            )}

            {isLoading && (
                <div className="absolute inset-0 bg-[#000] flex flex-col items-center justify-center z-[200]">
                    <div className="w-96 h-2 bg-gray-900 rounded-full overflow-hidden mb-6 border border-white/10">
                        <div className="h-full bg-red-600 animate-[loading_1.5s_ease-in-out_infinite] shadow-[0_0_20px_rgba(220,38,38,0.8)]"></div>
                    </div>
                    <h2 className="minecraft-font text-white text-3xl uppercase tracking-widest animate-pulse">Carregando Mundo...</h2>
                </div>
            )}

            {!isLocked && !showInventory && !isLoading && (
                <div className="absolute inset-0 bg-black/80 flex items-center justify-center backdrop-blur-md z-[150]">
                    <div className="bg-[#2c2c2c] p-10 border-4 border-[#555] rounded-sm text-center max-w-sm w-full shadow-[0_0_100px_rgba(0,0,0,0.9)]">
                        <h1 className="text-3xl minecraft-font mb-10 text-white uppercase tracking-widest">PAUSADO</h1>
                        <button className="mc-button w-full py-5 text-xl minecraft-font uppercase mb-4" onClick={() => controlsRef.current?.lock()}>Continuar</button>
                        <button className="mc-button w-full py-4 text-sm minecraft-font uppercase bg-red-900/60 border-red-950" onClick={() => window.location.reload()}>Sair</button>
                    </div>
                </div>
            )}
        </>
      )}

      <style>{`
        @keyframes loading { 0% { transform: translateX(-100%); } 100% { transform: translateX(100%); } }
      `}</style>
    </div>
  );
};

export default App;
