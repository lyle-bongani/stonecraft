// src/common/NetworkProtocol.ts

import { BlockType } from "./Blocks";

export enum MessageType {
    // Client -> Server
    C_JOIN = "c_join",
    C_MOVE = "c_move",
    C_BLOCK_EDIT = "c_block_edit",
    C_CHAT = "c_chat",
    C_INVENTORY_ACTION = "c_inventory_action",
    C_DIMENSION_CHANGE = "c_dimension_change",

    // Server -> Client
    S_JOIN_ACK = "s_join_ack",
    S_PLAYER_STATE = "s_player_state",
    S_CHUNK_DATA = "s_chunk_data",
    S_BLOCK_UPDATE = "s_block_update",
    S_ENTITY_SPAWN = "s_entity_spawn",
    S_ENTITY_DESPAWN = "s_entity_despawn",
    S_ENTITY_UPDATE = "s_entity_update",
    S_CHAT_MESSAGE = "s_chat_message",
    S_ACHIEVEMENT = "s_achievement"
}

export interface NetworkMessage {
    type: MessageType;
    payload: any;
}

// Client payloads
export interface CJoinPayload {
    username: string;
    mode: "survival" | "creative";
}

export interface CMovePayload {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    vx: number;
    vy: number;
    vz: number;
}

export interface CBlockEditPayload {
    x: number;
    y: number;
    z: number;
    blockType: BlockType; // AIR means break, other means place
}

export interface CChatPayload {
    text: string;
}

export interface CInventoryActionPayload {
    action: "click" | "shift_click" | "drag" | "craft" | "smelt" | "brew";
    slotIndex: number;
    containerId: "inventory" | "crafting" | "furnace" | "brewing" | "chest";
    itemId?: string;
    amount?: number;
}

export interface CDimensionChangePayload {
    dimension: "overworld" | "nether" | "end";
}

// Server payloads
export interface SJoinAckPayload {
    playerId: string;
    x: number;
    y: number;
    z: number;
    mode: "survival" | "creative";
    dimension: "overworld" | "nether" | "end";
    time: number; // Day/night time (0 - 24000)
}

export interface SPlayerStatePayload {
    health: number;
    hunger: number;
    xp: number;
    level: number;
    inventory: Array<{ type: string | BlockType; count: number } | null>;
}

export interface SChunkDataPayload {
    x: number;
    z: number;
    // Chunk blocks and lighting are sent as base64-encoded strings or arrays
    blocks: string; 
    light: string;
}

export interface SBlockUpdatePayload {
    x: number;
    y: number;
    z: number;
    blockType: BlockType;
    light: number;
}

export enum MobType {
    ZOMBIE = "zombie",
    SKELETON = "skeleton",
    CREEPER = "creeper",
    SHEEP = "sheep",
    PIG = "pig",
    ENDER_DRAGON = "ender_dragon",
    ARROW_PROJECTILE = "arrow",
    VILLAGER = "villager",
    STONE_GUARDIAN = "stone_guardian",
    SKELETON_KING = "skeleton_king",
    CAVE_BEAST = "cave_beast",
    ANCIENT_DRAGON = "ancient_dragon"
}

export interface SEntitySpawnPayload {
    entityId: string;
    type: MobType;
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    health: number;
    isOnFire?: boolean;
}

export interface SEntityDespawnPayload {
    entityId: string;
}

export interface SEntityUpdatePayload {
    entityId: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    health: number;
    isOnFire?: boolean;
}

export interface SChatMessagePayload {
    sender: string;
    text: string;
}

export interface SAchievementPayload {
    title: string;
    description: string;
}
