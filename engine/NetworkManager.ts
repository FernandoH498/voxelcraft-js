
import { Peer, DataConnection } from 'peerjs';
import * as THREE from 'three';
import { BlockType } from '../types';

export enum PacketType {
    HANDSHAKE = 'HANDSHAKE',
    MOVE = 'MOVE',
    BLOCK_UPDATE = 'BLOCK_UPDATE',
    CHAT = 'CHAT'
}

interface Packet {
    type: PacketType;
    payload: any;
}

export class NetworkManager {
    public peer: Peer | null = null;
    private connections: Map<string, DataConnection> = new Map();
    public isHost: boolean = false;
    public myId: string = '';
    public currentSeed: string = '';
    
    // Callbacks
    public onPlayerMove?: (id: string, pos: THREE.Vector3, rot: THREE.Euler) => void;
    public onBlockUpdate?: (x: number, y: number, z: number, type: BlockType) => void;
    public onHandshake?: (seed: string) => void;
    public onPlayerDisconnect?: (id: string) => void;
    public onConnectionError?: (err: any) => void;

    constructor(customId?: string) {
        this.initPeer(customId);
    }

    public initPeer(customId?: string) {
        if (this.peer) this.peer.destroy();
        
        const id = customId || Math.random().toString(36).substring(2, 8).toUpperCase();
        this.peer = new Peer(id);
        
        this.peer.on('open', (id) => {
            this.myId = id;
            console.log('ID de rede:', id);
        });

        this.peer.on('connection', (conn) => {
            // Limite de 5 jogadores para o servidor SESI (Host + 4 clientes)
            if (this.connections.size >= 4 && this.myId === 'SESI-GLOBAL-WORLD') {
                conn.on('open', () => {
                    conn.send({ type: PacketType.CHAT, payload: 'Servidor SESI lotado!' });
                    setTimeout(() => conn.close(), 500);
                });
                return;
            }
            this.handleConnection(conn);
        });

        this.peer.on('error', (err) => {
            if (this.onConnectionError) this.onConnectionError(err);
        });
    }

    public async createRoom(seed: string): Promise<string> {
        this.isHost = true;
        this.currentSeed = seed;
        return new Promise((resolve) => {
            if (this.myId) resolve(this.myId);
            else this.peer?.on('open', resolve);
        });
    }

    public joinRoom(roomId: string) {
        this.isHost = false;
        const conn = this.peer!.connect(roomId.toUpperCase());
        this.handleConnection(conn);
    }

    private handleConnection(conn: DataConnection) {
        conn.on('open', () => {
            console.log('Conectado a:', conn.peer);
            this.connections.set(conn.peer, conn);
            
            // Se for host, envia a seed imediatamente
            if (this.isHost) {
                conn.send({
                    type: PacketType.HANDSHAKE,
                    payload: { seed: this.currentSeed }
                });
            }
        });

        conn.on('data', (data: any) => {
            const packet = data as Packet;
            switch(packet.type) {
                case PacketType.HANDSHAKE:
                    if (this.onHandshake) this.onHandshake(packet.payload.seed);
                    break;
                case PacketType.MOVE:
                    if (this.onPlayerMove) {
                        const { x, y, z, rx, ry, rz } = packet.payload;
                        this.onPlayerMove(conn.peer, new THREE.Vector3(x, y, z), new THREE.Euler(rx, ry, rz));
                    }
                    break;
                case PacketType.BLOCK_UPDATE:
                    if (this.onBlockUpdate) {
                        const { x, y, z, type } = packet.payload;
                        this.onBlockUpdate(x, y, z, type);
                    }
                    // Se for host, retransmite para os outros clientes
                    if (this.isHost) {
                        this.broadcastToOthers(conn.peer, packet);
                    }
                    break;
                case PacketType.CHAT:
                    console.log(`[CHAT] ${conn.peer}: ${packet.payload}`);
                    break;
            }
        });

        conn.on('close', () => {
            this.connections.delete(conn.peer);
            if (this.onPlayerDisconnect) this.onPlayerDisconnect(conn.peer);
        });
    }

    public broadcast(packet: Packet) {
        this.connections.forEach(conn => {
            if (conn.open) conn.send(packet);
        });
    }

    public broadcastToOthers(excludePeerId: string, packet: Packet) {
        this.connections.forEach((conn, id) => {
            if (conn.open && id !== excludePeerId) conn.send(packet);
        });
    }
}
