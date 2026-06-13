// src/server/DiskStorageDriver.ts

import * as fs from "fs";
import * as path from "path";
import { StorageDriver } from "./StorageDriver";

export class DiskStorageDriver implements StorageDriver {
    private savesDir: string;

    constructor() {
        this.savesDir = path.join(process.cwd(), "saves");
        this.ensureSavesDirectory();
    }

    private ensureSavesDirectory(): void {
        if (!fs.existsSync(this.savesDir)) {
            fs.mkdirSync(this.savesDir, { recursive: true });
        }
    }

    private getWorldDir(worldName: string): string {
        return path.join(this.savesDir, worldName);
    }

    private getChunkPath(worldName: string, x: number, z: number, dimension: string): string {
        return path.join(this.getWorldDir(worldName), `chunk_${dimension}_${x}_${z}.dat`);
    }

    async saveChunk(
        worldName: string,
        x: number,
        z: number,
        dimension: string,
        blocks: Uint8Array,
        light: Uint8Array
    ): Promise<void> {
        const worldDir = this.getWorldDir(worldName);
        if (!fs.existsSync(worldDir)) {
            fs.mkdirSync(worldDir, { recursive: true });
        }

        const chunkPath = this.getChunkPath(worldName, x, z, dimension);
        const totalSize = 8 + blocks.length + light.length;
        const buffer = Buffer.alloc(totalSize);

        buffer.writeUInt32LE(blocks.length, 0);
        buffer.writeUInt32LE(light.length, 4);

        let offset = 8;
        Buffer.from(blocks.buffer, blocks.byteOffset, blocks.byteLength).copy(buffer, offset);
        offset += blocks.length;

        Buffer.from(light.buffer, light.byteOffset, light.byteLength).copy(buffer, offset);

        await fs.promises.writeFile(chunkPath, buffer);
    }

    async loadChunk(
        worldName: string,
        x: number,
        z: number,
        dimension: string
    ): Promise<{ blocks: Uint8Array; light: Uint8Array } | null> {
        const chunkPath = this.getChunkPath(worldName, x, z, dimension);

        try {
            if (!fs.existsSync(chunkPath)) {
                return null;
            }
            const buffer = await fs.promises.readFile(chunkPath);
            const blocksLen = buffer.readUInt32LE(0);
            const lightLen = buffer.readUInt32LE(4);

            const blocks = new Uint8Array(
                buffer.buffer,
                buffer.byteOffset + 8,
                blocksLen
            );
            const light = new Uint8Array(
                buffer.buffer,
                buffer.byteOffset + 8 + blocksLen,
                lightLen
            );

            return {
                blocks: new Uint8Array(blocks),
                light: new Uint8Array(light)
            };
        } catch (e) {
            console.error(`Error loading chunk ${x},${z} for world ${worldName}:`, e);
            return null;
        }
    }

    async saveWorldMeta(worldName: string, meta: any): Promise<void> {
        const worldDir = this.getWorldDir(worldName);
        if (!fs.existsSync(worldDir)) {
            fs.mkdirSync(worldDir, { recursive: true });
        }
        const metaPath = path.join(worldDir, "world.json");
        await fs.promises.writeFile(metaPath, JSON.stringify(meta, null, 2));
    }

    async loadWorldMeta(worldName: string): Promise<any | null> {
        const metaPath = path.join(this.getWorldDir(worldName), "world.json");
        try {
            if (fs.existsSync(metaPath)) {
                const content = await fs.promises.readFile(metaPath, "utf-8");
                return JSON.parse(content);
            }
        } catch (e) {
            console.error(`Error loading world metadata for ${worldName}:`, e);
        }
        return null;
    }

    async listWorlds(): Promise<string[]> {
        try {
            this.ensureSavesDirectory();
            const entries = await fs.promises.readdir(this.savesDir, { withFileTypes: true });
            return entries
                .filter(entry => entry.isDirectory())
                .map(entry => entry.name);
        } catch (e) {
            console.error("Error listing worlds:", e);
            return [];
        }
    }

    async deleteWorld(worldName: string): Promise<void> {
        const worldDir = this.getWorldDir(worldName);
        try {
            if (fs.existsSync(worldDir)) {
                await fs.promises.rm(worldDir, { recursive: true, force: true });
            }
        } catch (e) {
            console.error(`Error deleting world ${worldName}:`, e);
        }
    }
}
