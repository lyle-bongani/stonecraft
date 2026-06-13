// src/server/StorageDriver.ts

export interface StorageDriver {
    saveChunk(worldName: string, x: number, z: number, dimension: string, blocks: Uint8Array, light: Uint8Array): Promise<void>;
    loadChunk(worldName: string, x: number, z: number, dimension: string): Promise<{ blocks: Uint8Array; light: Uint8Array } | null>;
    saveWorldMeta(worldName: string, meta: any): Promise<void>;
    loadWorldMeta(worldName: string): Promise<any | null>;
    listWorlds(): Promise<string[]>;
    deleteWorld(worldName: string): Promise<void>;
}
