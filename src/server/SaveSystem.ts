// src/server/SaveSystem.ts

import { StorageDriver } from "./StorageDriver";

let activeDriver: StorageDriver | null = null;

export function setStorageDriver(driver: StorageDriver): void {
    activeDriver = driver;
}

export function getStorageDriver(): StorageDriver {
    if (!activeDriver) {
        throw new Error("Storage driver not initialized. Please call setStorageDriver first.");
    }
    return activeDriver;
}

export class SaveSystem {
    private worldName: string;

    constructor(worldName: string = "default_world") {
        this.worldName = worldName;
    }

    async saveChunk(
        x: number,
        z: number,
        dimension: string,
        blocks: Uint8Array,
        light: Uint8Array
    ): Promise<void> {
        const driver = getStorageDriver();
        await driver.saveChunk(this.worldName, x, z, dimension, blocks, light);
    }

    async loadChunk(
        x: number,
        z: number,
        dimension: string
    ): Promise<{ blocks: Uint8Array; light: Uint8Array } | null> {
        const driver = getStorageDriver();
        return await driver.loadChunk(this.worldName, x, z, dimension);
    }

    async saveWorldMeta(meta: any): Promise<void> {
        const driver = getStorageDriver();
        await driver.saveWorldMeta(this.worldName, meta);
    }

    async loadWorldMeta(): Promise<any | null> {
        const driver = getStorageDriver();
        return await driver.loadWorldMeta(this.worldName);
    }
}
