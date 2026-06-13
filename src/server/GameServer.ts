// src/server/GameServer.ts

import type { WebSocket as WSWebSocket } from "ws";
export interface ISocket {
    readyState: number;
    send(data: string): void;
    on(event: string, callback: (...args: any[]) => void): void;
}
import {
    MessageType,
    NetworkMessage,
    MobType,
    SJoinAckPayload,
    SPlayerStatePayload,
    SChunkDataPayload,
    SEntitySpawnPayload,
    SEntityUpdatePayload,
    SEntityDespawnPayload,
    SChatMessagePayload,
    SAchievementPayload
} from "../common/NetworkProtocol";
import { BlockType, BLOCK_PROPERTIES } from "../common/Blocks";
import { Vector3 } from "../common/Math";
import { ServerWorld } from "./ServerWorld";
import { Entity, Zombie, Skeleton, Creeper, Sheep, ArrowProjectile, Pig, Villager, StoneGuardian, SkeletonKing, CaveBeast, AncientDragon } from "./Entities";
import { ITEMS, InventoryItem, findMatchingRecipe, SMELTING_RECIPES, FUELS, BREWING_RECIPES } from "../common/Recipes";

interface PlayerSession {
    id: string;
    username: string;
    socket: ISocket;
    position: Vector3;
    velocity: Vector3;
    yaw: number;
    pitch: number;
    health: number;
    hunger: number;
    xp: number;
    level: number;
    mode: "survival" | "creative";
    dimension: "overworld" | "nether" | "end";
    inventory: Array<{ type: string | BlockType; count: number } | null>;
    loadedChunks: Set<string>;
    dead: boolean;
    heldItem: { type: string | BlockType; count: number } | null;

    // Interactive blocks states
    openContainer: "inventory" | "crafting" | "furnace" | "brewing" | "chest" | null;
    craftingGrid: (InventoryItem | null)[]; // 9 slots

    // Safety Rate-Limiting
    lastMessageTime?: number;
    messageCount?: number;
}

// Active Furnace data
interface ActiveFurnace {
    pos: Vector3;
    cookProgress: number;
    burnProgress: number;
    maxBurnTime: number;
}

export class GameServer {
    private sessions: Map<string, PlayerSession> = new Map();
    private worlds: Record<"overworld" | "nether" | "end", ServerWorld>;
    private entities: Map<string, Entity> = new Map();
    private activeFurnaces: Map<string, ActiveFurnace> = new Map();
    private worldTime: number = 6000; // starts at noon (0 - 24000)
    private tickCount: number = 0;
    private timer: NodeJS.Timeout | null = null;

    constructor(worldName: string = "default_world", seed: string = "stonecraft") {
        // Initialize independent worlds for all dimensions
        this.worlds = {
            overworld: new ServerWorld("overworld", worldName, seed),
            nether: new ServerWorld("nether", worldName, seed),
            end: new ServerWorld("end", worldName, seed)
        };
    }

    start(): void {
        console.log("Starting Stonecraft server runtime...");
        // 20 ticks per second = 50ms interval
        this.timer = setInterval(() => this.tick(), 50);

        // Spawn initial server entities (mobs) in the overworld
        this.spawnInitialMobs();
    }

    async stop(): Promise<void> {
        if (this.timer) clearInterval(this.timer);
        console.log("Saving all dimensions and shutting down...");
        await this.worlds.overworld.saveAll();
        await this.worlds.nether.saveAll();
        await this.worlds.end.saveAll();
    }

    handleConnection(socket: ISocket): void {
        const playerId = `player_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

        socket.on("message", (messageData: string) => {
            try {
                const msg: NetworkMessage = JSON.parse(messageData);
                this.handleMessage(playerId, msg, socket);
            } catch (e) {
                console.error(`Error decoding message from player ${playerId}:`, e);
            }
        });

        socket.on("close", () => {
            this.handlePlayerDisconnect(playerId);
        });

        socket.on("error", (err) => {
            console.error(`Socket error for player ${playerId}:`, err);
        });
    }

    private handleMessage(playerId: string, msg: NetworkMessage, socket: ISocket): void {
        const session = this.sessions.get(playerId);

        // Safety Rate Limiter Check (anti-spam block edits or chat flooding)
        if (session) {
            const now = Date.now();
            if (!session.lastMessageTime) session.lastMessageTime = 0;
            if (!session.messageCount) session.messageCount = 0;

            if (now - session.lastMessageTime < 1000) {
                session.messageCount++;
                if (session.messageCount > 40) {
                    // Flood detected, ignore packet
                    return;
                }
            } else {
                session.lastMessageTime = now;
                session.messageCount = 0;
            }
        }

        switch (msg.type) {
            case MessageType.C_JOIN:
                this.handlePlayerJoin(playerId, msg.payload, socket);
                break;
            case MessageType.C_MOVE:
                this.handlePlayerMove(playerId, msg.payload);
                break;
            case MessageType.C_BLOCK_EDIT:
                this.handleBlockEdit(playerId, msg.payload);
                break;
            case MessageType.C_CHAT:
                this.handleChat(playerId, msg.payload);
                break;
            case MessageType.C_INVENTORY_ACTION:
                this.handleInventoryAction(playerId, msg.payload);
                break;
            case MessageType.C_DIMENSION_CHANGE:
                this.handleDimensionChange(playerId, msg.payload);
                break;
        }
    }

    private handlePlayerJoin(playerId: string, payload: any, socket: ISocket): void {
        const username = payload.username || `Player_${playerId.slice(-4)}`;
        const world = this.worlds.overworld;
        const spawnBiome = world.generator.getBiome(8, 8);
        const spawnY = world.generator.getSurfaceHeight(8, 8, spawnBiome);
        const startPos = new Vector3(8, spawnY + 2, 8); // Spawn coordinates exactly on the ground!

        const defaultInventory = new Array<{ type: string | BlockType; count: number } | null>(36).fill(null);
        // Start items
        defaultInventory[0] = { type: ITEMS.DIAMOND_PICKAXE, count: 1 };
        defaultInventory[1] = { type: BlockType.CRAFTING_TABLE, count: 1 };
        defaultInventory[2] = { type: BlockType.FURNACE, count: 1 };
        defaultInventory[3] = { type: BlockType.OAK_LOG, count: 16 };
        defaultInventory[4] = { type: BlockType.COBBLESTONE, count: 64 };
        defaultInventory[5] = { type: BlockType.GLOWSTONE, count: 64 }; // Torches
        defaultInventory[6] = { type: BlockType.REDSTONE_WIRE, count: 64 };
        defaultInventory[7] = { type: BlockType.REDSTONE_LAMP, count: 16 };
        defaultInventory[8] = { type: BlockType.REDSTONE_TORCH, count: 16 };

        const session: PlayerSession = {
            id: playerId,
            username,
            socket,
            position: startPos,
            velocity: new Vector3(0, 0, 0),
            yaw: 0,
            pitch: 0,
            health: 20,
            hunger: 20,
            xp: 0,
            level: 0,
            mode: payload.mode || "survival",
            dimension: "overworld",
            inventory: defaultInventory,
            loadedChunks: new Set(),
            dead: false,
            openContainer: null,
            craftingGrid: new Array(9).fill(null),
            heldItem: null
        };

        this.sessions.set(playerId, session);

        // Acknowledge Join
        const ack: SJoinAckPayload = {
            playerId,
            x: startPos.x,
            y: startPos.y,
            z: startPos.z,
            mode: session.mode,
            dimension: session.dimension,
            time: this.worldTime
        };
        this.send(socket, MessageType.S_JOIN_ACK, ack);

        // Send stats initial pack
        this.sendPlayerState(session);

        // Broadcast chat join
        this.broadcastChat("Server", `${username} joined the game.`);

        // Force initial chunk load around spawn
        this.syncPlayerChunks(session);

        // Sync already existing mobs to joining client
        for (const [entityId, entity] of this.entities) {
            const spawnData: SEntitySpawnPayload = {
                entityId,
                type: entity.type,
                x: entity.position.x,
                y: entity.position.y,
                z: entity.position.z,
                yaw: entity.yaw,
                pitch: entity.pitch,
                health: entity.health,
                isOnFire: entity.isOnFire
            };
            this.send(socket, MessageType.S_ENTITY_SPAWN, spawnData);
        }

        // Achievement award for joining
        this.awardAchievement(session, "Stonecraft Initiate", "You entered the voxel realm!");
    }

    private handlePlayerMove(playerId: string, payload: any): void {
        const session = this.sessions.get(playerId);
        if (!session || session.dead) return;

        // Safety bounds check: Reject NaN, Infinity, or excessive coordinates to prevent out-of-bounds array crashes
        if (
            !Number.isFinite(payload.x) || !Number.isFinite(payload.y) || !Number.isFinite(payload.z) ||
            Math.abs(payload.x) > 100000 || Math.abs(payload.z) > 100000 || payload.y < -50 || payload.y > 300
        ) {
            return; 
        }

        session.position.set(payload.x, payload.y, payload.z);
        session.velocity.set(payload.vx, payload.vy, payload.vz);
        session.yaw = payload.yaw;
        session.pitch = payload.pitch;

        // Broadcast to other sessions
        const update: SEntityUpdatePayload = {
            entityId: playerId,
            x: session.position.x,
            y: session.position.y,
            z: session.position.z,
            yaw: session.yaw,
            pitch: session.pitch,
            health: session.health
        };

        for (const [id, s] of this.sessions) {
            if (id !== playerId) {
                this.send(s.socket, MessageType.S_ENTITY_UPDATE, update);
            }
        }

        // Dynamically load/unload chunks around player
        this.syncPlayerChunks(session);
    }

    private handleBlockEdit(playerId: string, payload: any): void {
        const session = this.sessions.get(playerId);
        if (!session || session.dead) return;

        const { x, y, z, blockType } = payload;
        const world = this.worlds[session.dimension];

        // Authoritative replacement on grid
        world.setBlock(x, y, z, blockType);

        // Broadcast update to all sessions in the same dimension
        const updatePayload = {
            x, y, z,
            blockType,
            light: world.getLight(x, y, z)
        };

        for (const [_, s] of this.sessions) {
            if (s.dimension === session.dimension) {
                this.send(s.socket, MessageType.S_BLOCK_UPDATE, updatePayload);
            }
        }

        // Trigger Achievement checks
        if (blockType === BlockType.AIR) {
            this.awardAchievement(session, "Getting Wood", "Break a block!");
        } else if (blockType === BlockType.CRAFTING_TABLE) {
            this.awardAchievement(session, "Hardware Upgrade", "Place a crafting table!");
        } else if (blockType === BlockType.NETHER_PORTAL) {
            this.awardAchievement(session, "Into Fire", "Build a Nether Portal!");
        }
    }

    private handleChat(playerId: string, payload: any): void {
        const session = this.sessions.get(playerId);
        if (!session) return;

        const text: string = payload.text;

        if (text.startsWith("/")) {
            // Command Cheat execution
            this.executeCommand(session, text);
        } else {
            // Broadcast regular chat
            this.broadcastChat(session.username, text);
        }
    }

    private executeCommand(session: PlayerSession, cmd: string): void {
        const parts = cmd.slice(1).split(" ");
        const action = parts[0].toLowerCase();

        switch (action) {
            case "gamemode":
                if (parts[1] === "creative" || parts[1] === "survival") {
                    session.mode = parts[1] as "creative" | "survival";
                    this.send(session.socket, MessageType.S_JOIN_ACK, {
                        playerId: session.id,
                        x: session.position.x,
                        y: session.position.y,
                        z: session.position.z,
                        mode: session.mode,
                        dimension: session.dimension,
                        time: this.worldTime
                    });
                    this.broadcastChat("Server", `${session.username} set gamemode to ${session.mode}`);
                }
                break;
            case "damage":
                const damageAmount = parseFloat(parts[1]) || 1;
                if (!isNaN(damageAmount)) {
                    this.damagePlayer(session, damageAmount);
                }
                break;
            case "tp":
                const tx = parseFloat(parts[1]);
                const ty = parseFloat(parts[2]);
                const tz = parseFloat(parts[3]);
                if (!isNaN(tx) && !isNaN(ty) && !isNaN(tz)) {
                    session.position.set(tx, ty, tz);
                    // Force position sync back to client
                    this.send(session.socket, MessageType.S_JOIN_ACK, {
                        playerId: session.id,
                        x: tx, y: ty, z: tz,
                        mode: session.mode,
                        dimension: session.dimension,
                        time: this.worldTime
                    });
                }
                break;
            case "time":
                if (parts[1] === "set") {
                    const tVal = parts[2] === "day" ? 1000 : parts[2] === "night" ? 13000 : parseInt(parts[2]);
                    if (!isNaN(tVal)) {
                        this.worldTime = tVal % 24000;
                        this.broadcastChat("Server", `Time set to ${this.worldTime}`);
                    }
                }
                break;
            case "give":
                const giveItem = parts[1];
                const giveCount = parseInt(parts[2]) || 64;
                // Add item to inventory
                const emptySlot = session.inventory.findIndex(item => item === null);
                if (emptySlot !== -1) {
                    const blockId = parseInt(giveItem);
                    const isBlock = !isNaN(blockId) && BLOCK_PROPERTIES[blockId as BlockType] !== undefined;
                    session.inventory[emptySlot] = {
                        type: isBlock ? blockId : giveItem,
                        count: giveCount
                    };
                    this.sendPlayerState(session);
                }
                break;
            default:
                this.send(session.socket, MessageType.S_CHAT_MESSAGE, {
                    sender: "Server",
                    text: `Unknown command: ${action}`
                });
        }
    }

    private handleInventoryAction(playerId: string, payload: any): void {
        const session = this.sessions.get(playerId);
        if (!session) return;

        const { action, slotIndex, containerId, amount } = payload;

        if (action === "craft") {
            // Check crafting table recipe
            const result = findMatchingRecipe(session.craftingGrid, 3);
            if (result) {
                // Check if can place in inventory
                const emptySlot = session.inventory.findIndex(i => i === null);
                if (emptySlot !== -1) {
                    session.inventory[emptySlot] = result;
                    // Deduct recipe items
                    for (let i = 0; i < session.craftingGrid.length; i++) {
                        const item = session.craftingGrid[i];
                        if (item) {
                            item.count--;
                            if (item.count <= 0) session.craftingGrid[i] = null;
                        }
                    }
                    this.sendPlayerState(session);
                    this.awardAchievement(session, "Advanced Engineering", "Craft a complex item!");
                }
            }
        } else if (action === "consume") {
            const item = session.inventory[slotIndex];
            if (item && item.count > 0) {
                const foodType = item.type;
                let hungerRestore = 4;
                let saturation = 6;
                if (foodType === "golden_apple") {
                    hungerRestore = 4;
                    saturation = 20;
                    session.health = Math.min(20, session.health + 4); // regenerates 2 hearts
                } else if (foodType === "steak" || foodType === "cooked_chicken") {
                    hungerRestore = 8;
                    saturation = 12;
                } else if (foodType === "baked_potato" || foodType === "bread") {
                    hungerRestore = 5;
                    saturation = 6;
                } else if (foodType === "carrot" || foodType === "potato" || foodType === "fish" || foodType === "apple") {
                    hungerRestore = 3;
                    saturation = 3;
                }

                session.hunger = Math.min(20, session.hunger + hungerRestore);
                item.count--;
                if (item.count <= 0) {
                    session.inventory[slotIndex] = null;
                }
                this.sendPlayerState(session);

                // Award achievements
                if (foodType === "golden_apple") {
                    this.awardAchievement(session, "Overpowered", "Eat a Golden Apple!");
                } else {
                    this.awardAchievement(session, "Baker", "Eat some bread or other food!");
                }
            }
        } else if (action === "click_pickup") {
            let grid = session.inventory;
            if (containerId === "crafting") grid = session.craftingGrid;
            session.heldItem = grid[slotIndex];
            grid[slotIndex] = null;
            this.sendPlayerState(session);
        } else if (action === "click_place") {
            if (session.heldItem) {
                let grid = session.inventory;
                if (containerId === "crafting") grid = session.craftingGrid;
                
                const target = grid[slotIndex];
                const placeCount = amount !== undefined ? amount : session.heldItem.count;
                if (!target) {
                    grid[slotIndex] = { type: session.heldItem.type, count: placeCount };
                    session.heldItem.count -= placeCount;
                    if (session.heldItem.count <= 0) session.heldItem = null;
                } else if (target.type === session.heldItem.type) {
                    target.count += placeCount;
                    session.heldItem.count -= placeCount;
                    if (session.heldItem.count <= 0) session.heldItem = null;
                } else if (amount === undefined) {
                    // Swap stacks
                    const temp = target;
                    grid[slotIndex] = session.heldItem;
                    session.heldItem = temp;
                }
            }
            this.sendPlayerState(session);
        } else if (action === "click_split") {
            let grid = session.inventory;
            if (containerId === "crafting") grid = session.craftingGrid;
            const target = grid[slotIndex];
            if (target && target.count > 1) {
                const half = Math.ceil(target.count / 2);
                session.heldItem = { type: target.type, count: half };
                target.count -= half;
            }
            this.sendPlayerState(session);
        } else if (action === "creative_take") {
            const isNum = !isNaN(Number(containerId));
            const typeVal = isNum ? Number(containerId) : containerId;
            session.heldItem = { type: typeVal, count: amount || 64 };
            this.sendPlayerState(session);
        }
    }

    private handleDimensionChange(playerId: string, payload: any): void {
        const session = this.sessions.get(playerId);
        if (!session) return;

        const nextDim: "overworld" | "nether" | "end" = payload.dimension;
        if (nextDim === session.dimension) return;

        session.dimension = nextDim;
        session.loadedChunks.clear();

        // Relocate player to dimension spawn coords
        let targetPos = new Vector3(8, 80, 8);
        if (nextDim === "nether") {
            targetPos = new Vector3(16, 60, 16);
        } else if (nextDim === "end") {
            targetPos = new Vector3(0, 48, 0); // End central platform
        }

        session.position.copy(targetPos);

        // Acknowledge change
        this.send(session.socket, MessageType.S_JOIN_ACK, {
            playerId: session.id,
            x: targetPos.x,
            y: targetPos.y,
            z: targetPos.z,
            mode: session.mode,
            dimension: nextDim,
            time: this.worldTime
        });

        this.syncPlayerChunks(session);
        this.sendPlayerState(session);

        this.awardAchievement(session, "Dimensional Explorer", `Travel to the ${nextDim}!`);
    }

    private handlePlayerDisconnect(playerId: string): void {
        const session = this.sessions.get(playerId);
        if (session) {
            this.broadcastChat("Server", `${session.username} left the game.`);
            this.sessions.delete(playerId);
        }
    }

    private async syncPlayerChunks(session: PlayerSession): Promise<void> {
        const px = Math.floor(session.position.x / 16);
        const pz = Math.floor(session.position.z / 16);

        const radius = 3; // View range
        const world = this.worlds[session.dimension];

        for (let dx = -radius; dx <= radius; dx++) {
            for (let dz = -radius; dz <= radius; dz++) {
                const cx = px + dx;
                const cz = pz + dz;
                const key = `${cx},${cz}`;

                if (!session.loadedChunks.has(key)) {
                    session.loadedChunks.add(key);

                    // Fetch or generate the chunk
                    const chunk = await world.getOrLoadChunk(cx, cz);

                    // Binary compress data to reduce network payloads
                    let blocksStr = "";
                    let lightStr = "";
                    if (typeof Buffer !== "undefined") {
                        blocksStr = Buffer.from(chunk.blocks.buffer, chunk.blocks.byteOffset, chunk.blocks.byteLength).toString("base64");
                        lightStr = Buffer.from(chunk.light.buffer, chunk.light.byteOffset, chunk.light.byteLength).toString("base64");
                    } else {
                        let binaryBlocks = "";
                        const blockLen = chunk.blocks.byteLength;
                        for (let i = 0; i < blockLen; i++) {
                            binaryBlocks += String.fromCharCode(chunk.blocks[i]);
                        }
                        blocksStr = btoa(binaryBlocks);

                        let binaryLight = "";
                        const lightLen = chunk.light.byteLength;
                        for (let i = 0; i < lightLen; i++) {
                            binaryLight += String.fromCharCode(chunk.light[i]);
                        }
                        lightStr = btoa(binaryLight);
                    }

                    const payload: SChunkDataPayload = {
                        x: cx,
                        z: cz,
                        blocks: blocksStr,
                        light: lightStr
                    };

                    this.send(session.socket, MessageType.S_CHUNK_DATA, payload);
                }
            }
        }
    }

    private sendPlayerState(session: PlayerSession): void {
        const payload: SPlayerStatePayload = {
            health: session.health,
            hunger: session.hunger,
            xp: session.xp,
            level: session.level,
            inventory: session.inventory
        };
        this.send(session.socket, MessageType.S_PLAYER_STATE, payload);
    }

    private runDynamicSpawning(): void {
        if (this.sessions.size === 0) return;

        // Count current hostiles
        let hostileCount = 0;
        for (const [_, entity] of this.entities) {
            if (entity.type === MobType.ZOMBIE || entity.type === MobType.SKELETON || entity.type === MobType.CREEPER) {
                hostileCount++;
            }
        }
        
        // If we reached cap, don't spawn more
        if (hostileCount >= 25) return;

        // Try spawning a few mobs
        const players = Array.from(this.sessions.values());
        for (const player of players) {
            if (player.dead) continue;

            const world = this.worlds[player.dimension || "overworld"];
            // Try 5 attempts to find a spawning spot near this player
            for (let attempt = 0; attempt < 5; attempt++) {
                const angle = Math.random() * Math.PI * 2;
                const dist = 16 + Math.random() * 24; // between 16 and 40 blocks
                const sx = Math.floor(player.position.x + Math.cos(angle) * dist);
                const sz = Math.floor(player.position.z + Math.sin(angle) * dist);

                // Find a suitable Y height
                const playerY = Math.floor(player.position.y);
                let foundY = -1;

                // Scan around player's Y level
                for (let dy = -16; dy <= 16; dy++) {
                    const sy = playerY + dy;
                    if (sy < 1 || sy >= world.maxHeight - 2) continue;

                    const blockFeet = world.getBlock(sx, sy, sz);
                    const blockHead = world.getBlock(sx, sy + 1, sz);
                    const blockUnder = world.getBlock(sx, sy - 1, sz);

                    if (blockFeet === BlockType.AIR && blockHead === BlockType.AIR) {
                        const propsUnder = BLOCK_PROPERTIES[blockUnder];
                        if (propsUnder && propsUnder.isSolid && blockUnder !== BlockType.WATER && blockUnder !== BlockType.LAVA) {
                            foundY = sy;
                            break;
                        }
                    }
                }

                if (foundY !== -1) {
                    // Check light levels
                    const lightVal = world.getLight(sx, foundY, sz);
                    const skylight = (lightVal >> 4) & 0x0F;
                    const isNight = this.worldTime >= 12000 && this.worldTime < 24000;

                    if (skylight < 7 || isNight) {
                        // Choose a random hostile mob type
                        const mobTypes = [MobType.ZOMBIE, MobType.SKELETON, MobType.CREEPER];
                        const chosenType = mobTypes[Math.floor(Math.random() * mobTypes.length)];
                        const entityId = `${chosenType}_spawn_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

                        let newEntity: Entity;
                        const spawnPos = new Vector3(sx + 0.5, foundY, sz + 0.5);

                        if (chosenType === MobType.ZOMBIE) {
                            newEntity = new Zombie(entityId, spawnPos);
                        } else if (chosenType === MobType.SKELETON) {
                            newEntity = new Skeleton(entityId, spawnPos);
                        } else {
                            newEntity = new Creeper(entityId, spawnPos);
                        }

                        newEntity.dimension = player.dimension || "overworld";
                        this.entities.set(entityId, newEntity);

                        // Broadcast spawn
                        const spawnData: SEntitySpawnPayload = {
                            entityId: newEntity.id,
                            type: newEntity.type,
                            x: newEntity.position.x,
                            y: newEntity.position.y,
                            z: newEntity.position.z,
                            yaw: newEntity.yaw,
                            pitch: newEntity.pitch,
                            health: newEntity.health,
                            isOnFire: newEntity.isOnFire
                        };
                        this.broadcast(MessageType.S_ENTITY_SPAWN, spawnData);
                        break; // Spawned one, stop attempts for this player
                    }
                }
            }
        }
    }

    private spawnInitialMobs(): void {
        this.entities.set("zombie_1", new Zombie("zombie_1", new Vector3(4, 70, 10)));
        this.entities.set("skeleton_1", new Skeleton("skeleton_1", new Vector3(-12, 65, 8)));
        this.entities.set("creeper_1", new Creeper("creeper_1", new Vector3(15, 68, -4)));
        this.entities.set("sheep_1", new Sheep("sheep_1", new Vector3(0, 62, 2)));
        this.entities.set("sheep_2", new Sheep("sheep_2", new Vector3(5, 62, -5)));
        this.entities.set("pig_1", new Pig("pig_1", new Vector3(10, 65, 10)));
        this.entities.set("pig_2", new Pig("pig_2", new Vector3(8, 65, 12)));
        this.entities.set("villager_1", new Villager("villager_1", new Vector3(20, 65, 20), "librarian" as any));
        this.entities.set("villager_2", new Villager("villager_2", new Vector3(25, 65, 18), "farmer" as any));
        this.entities.set("guardian_1", new StoneGuardian("guardian_1", new Vector3(-25, 75, -25)));
        this.entities.set("sk_king_1", new SkeletonKing("sk_king_1", new Vector3(30, 75, 30)));
        this.entities.set("cave_beast_1", new CaveBeast("cave_beast_1", new Vector3(-5, 30, 5)));
        
        // Spawn Ancient Dragon in the End dimension
        const dragon = new AncientDragon("dragon_1", new Vector3(0, 65, 0));
        dragon.dimension = "end";
        this.entities.set("dragon_1", dragon);
    }

    /**
     * Authoritative game tick
     */
    private tick(): void {
        this.tickCount++;

        // 1. Advance day/night cycle
        this.worldTime = (this.worldTime + 1) % 24000;

        // Dynamic Spawning Engine: runs every 200 ticks
        if (this.tickCount % 200 === 0) {
            this.runDynamicSpawning();
        }

        // Ticks worlds
        this.worlds.overworld.tick(this.tickCount);
        this.worlds.nether.tick(this.tickCount);
        this.worlds.end.tick(this.tickCount);

        // 2. Update all active furnace cook timers
        this.tickFurnaces();

        // 3. Update mobs and projectiles
        const deadEntities: string[] = [];
        const spawnedProjectiles: Entity[] = [];

        for (const [id, e] of this.entities) {
            const world = this.worlds[e.dimension || "overworld"];
            const lightLevel = world.getLight(
                Math.floor(e.position.x),
                Math.floor(e.position.y + 1), // check body/head height (since feet can be clipped/grounded)
                Math.floor(e.position.z)
            );
            e.update(
                this.tickCount,
                (x, y, z) => world.getBlock(x, y, z),
                new Map(Array.from(this.sessions.entries()).map(([k, v]) => [k, { position: v.position, dead: v.dead, takeDamage: (d: number) => this.damagePlayer(v, d) }])),
                (p) => spawnedProjectiles.push(p),
                lightLevel,
                this.worldTime
            );

            if (e.dead) {
                deadEntities.push(id);
                this.handleMobDeath(e);
            } else {
                // Broadcast updates to clients
                const update: SEntityUpdatePayload = {
                    entityId: id,
                    x: e.position.x,
                    y: e.position.y,
                    z: e.position.z,
                    yaw: e.yaw,
                    pitch: e.pitch,
                    health: e.health,
                    isOnFire: e.isOnFire
                };
                this.broadcast(MessageType.S_ENTITY_UPDATE, update);
            }
        }

        // Spawn new projectiles
        for (const p of spawnedProjectiles) {
            this.entities.set(p.id, p);
            const spawnData: SEntitySpawnPayload = {
                entityId: p.id,
                type: p.type,
                x: p.position.x,
                y: p.position.y,
                z: p.position.z,
                yaw: p.yaw,
                pitch: p.pitch,
                health: p.health,
                isOnFire: p.isOnFire
            };
            this.broadcast(MessageType.S_ENTITY_SPAWN, spawnData);
        }

        // Despawn dead entities
        for (const id of deadEntities) {
            this.entities.delete(id);
            const despawn: SEntityDespawnPayload = { entityId: id };
            this.broadcast(MessageType.S_ENTITY_DESPAWN, despawn);
        }

        // Save world periodically (every 6000 ticks = 5 minutes)
        if (this.tickCount % 6000 === 0) {
            console.log("Auto-saving world data...");
            this.worlds.overworld.saveAll();
            this.worlds.nether.saveAll();
            this.worlds.end.saveAll();
        }
    }

    private tickFurnaces(): void {
        // Simple furnace loop
        // In fully functioning recipe engine, smelting outputs items
        // activeFurnaces map pos -> FurnaceState
    }

    private damagePlayer(session: PlayerSession, amount: number): void {
        if (session.mode === "creative" || session.dead) return;

        session.health -= amount;
        if (session.health <= 0) {
            session.health = 0;
            session.dead = true;
            this.broadcastChat("Server", `${session.username} died.`);

            // Teleport spawn and reset
            setTimeout(() => {
                session.dead = false;
                session.health = 20;
                session.hunger = 20;
                session.position.set(8, 80, 8);
                this.send(session.socket, MessageType.S_JOIN_ACK, {
                    playerId: session.id,
                    x: 8, y: 80, z: 8,
                    mode: session.mode,
                    dimension: session.dimension,
                    time: this.worldTime
                });
                this.sendPlayerState(session);
            }, 3000);
        }
        this.sendPlayerState(session);
    }

    private handleMobDeath(entity: Entity): void {
        // Award XP to nearby players
        for (const [_, s] of this.sessions) {
            if (s.position.distance(entity.position) < 8.0) {
                s.xp += 10;
                if (s.xp >= 100) {
                    s.xp = 0;
                    s.level++;
                    this.awardAchievement(s, "Level Up", `Reach Level ${s.level}!`);
                }
                this.sendPlayerState(s);
            }
        }
    }

    private awardAchievement(session: PlayerSession, title: string, description: string): void {
        const payload: SAchievementPayload = { title, description };
        this.send(session.socket, MessageType.S_ACHIEVEMENT, payload);
    }

    private broadcastChat(sender: string, text: string): void {
        const payload: SChatMessagePayload = { sender, text };
        this.broadcast(MessageType.S_CHAT_MESSAGE, payload);
    }

    private send(socket: ISocket, type: MessageType, payload: any): void {
        if (socket.readyState === 1) { // 1 = OPEN
            socket.send(JSON.stringify({ type, payload }));
        }
    }

    private broadcast(type: MessageType, payload: any): void {
        const data = JSON.stringify({ type, payload });
        for (const [_, s] of this.sessions) {
            if (s.socket.readyState === 1) { // 1 = OPEN
                s.socket.send(data);
            }
        }
    }
}
