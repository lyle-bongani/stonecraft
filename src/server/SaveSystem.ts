// src/server/SaveSystem.ts

import * as fs from "fs";
import * as path from "path";
import { BlockType } from "../common/Blocks";

export class SaveSystem {
    private worldDir: string;

    constructor(worldName: string = "default_world") {
        // Create save directory under workspace
        this.worldDir = path.join(process.cwd(), "saves", worldName);
        this.ensureDirectories();
    }

    private ensureDirectories(): void {
        const savesDir = path.join(process.cwd(), "saves");
        if (!fs.existsSync(savesDir)) {
            fs.mkdirSync(savesDir);
        }
        if (!fs.existsSync(this.worldDir)) {
            fs.mkdirSync(this.worldDir);
        }
    }

    private getChunkPath(x: number, z: number, dimension: string): string {
        return path.join(this.worldDir, `chunk_${dimension}_${x}_${z}.dat`);
    }

    /**
     * Saves chunk data to disk.
     * Blocks and lighting are Uint8Arrays.
     */
    saveChunk(
        x: number,
        z: number,
        dimension: string,
        blocks: Uint8Array,
        light: Uint8Array
    ): void {
        const chunkPath = this.getChunkPath(x, z, dimension);

        // Header: 8 bytes for length details
        // Blocks: blocks.length
        // Light: light.length
        const totalSize = 8 + blocks.length + light.length;
        const buffer = Buffer.alloc(totalSize);

        buffer.writeUInt32LE(blocks.length, 0);
        buffer.writeUInt32LE(light.length, 4);

        let offset = 8;
        Buffer.from(blocks.buffer, blocks.byteOffset, blocks.byteLength).copy(buffer, offset);
        offset += blocks.length;

        Buffer.from(light.buffer, light.byteOffset, light.byteLength).copy(buffer, offset);

        fs.writeFileSync(chunkPath, buffer);
    }

    /**
     * Loads chunk data from disk. Returns null if file doesn't exist.
     */
    loadChunk(
        x: number,
        z: number,
        dimension: string
    ): { blocks: Uint8Array; light: Uint8Array } | null {
        const chunkPath = this.getChunkPath(x, z, dimension);

        if (!fs.existsSync(chunkPath)) {
            return null;
        }

        try {
            const buffer = fs.readFileSync(chunkPath);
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

            // Return deep copies so we don't hold references to raw file buffer
            return {
                blocks: new Uint8Array(blocks),
                light: new Uint8Array(light)
            };
        } catch (e) {
            console.error(`Error loading chunk ${x},${z}:`, e);
            return null;
        }
    }

    /**
     * Saves global world metadata (e.g. time, player spawn points)
     */
    saveWorldMeta(meta: any): void {
        const metaPath = path.join(this.worldDir, "world.json");
        fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));
    }

    /**
     * Loads world metadata
     */
    loadWorldMeta(): any | null {
        const metaPath = path.join(this.worldDir, "world.json");
        if (fs.existsSync(metaPath)) {
            try {
                return JSON.parse(fs.readFileSync(metaPath, "utf-8"));
            } catch (e) {
                console.error("Error loading world metadata:", e);
            }
        }
        return null;
    }
}
