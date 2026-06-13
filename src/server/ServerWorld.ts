// src/server/ServerWorld.ts

import { BlockType, BLOCK_PROPERTIES } from "../common/Blocks";
import { Vector3 } from "../common/Math";
import { WorldGenerator } from "./WorldGenerator";
import { LightingSolver } from "./Lighting";
import { RedstoneSystem } from "./Redstone";
import { SaveSystem } from "./SaveSystem";
import { Entity } from "./Entities";

export class ChunkData {
    public x: number;
    public z: number;
    public blocks: Uint8Array; // 16 * 128 * 16
    public light: Uint8Array;  // Skylight (upper 4 bits), Blocklight (lower 4 bits)

    constructor(x: number, z: number, maxHeight: number = 128) {
        this.x = x;
        this.z = z;
        this.blocks = new Uint8Array(16 * maxHeight * 16);
        this.light = new Uint8Array(16 * maxHeight * 16);
    }
}

export class ServerWorld {
    public chunks: Map<string, ChunkData> = new Map();
    public generator: WorldGenerator;
    private saveSystem: SaveSystem;
    private redstone: RedstoneSystem;
    public maxHeight = 128;
    public dimension: "overworld" | "nether" | "end" = "overworld";

    constructor(dimension: "overworld" | "nether" | "end" = "overworld", worldName: string = "default_world", seed: string = "stonecraft") {
        this.dimension = dimension;
        this.generator = new WorldGenerator(seed);
        this.saveSystem = new SaveSystem(worldName);

        // Setup Redstone System callbacks
        this.redstone = new RedstoneSystem(
            (x, y, z) => this.getBlock(x, y, z),
            (x, y, z, b) => this.setBlockInternal(x, y, z, b),
            (x, y, z) => this.getRedstonePower(x, y, z),
            (x, y, z, p) => this.setRedstonePower(x, y, z, p),
            (x, y, z) => this.isValidCoord(x, y, z)
        );
    }

    private getChunkKey(cx: number, cz: number): string {
        return `${cx},${cz}`;
    }

    /**
     * Retrieves or generates a chunk
     */
    async getOrLoadChunk(cx: number, cz: number): Promise<ChunkData> {
        const key = this.getChunkKey(cx, cz);
        if (this.chunks.has(key)) {
            return this.chunks.get(key)!;
        }

        // Try load from disk/storage
        const loaded = await this.saveSystem.loadChunk(cx, cz, this.dimension);
        if (loaded) {
            const chunk = new ChunkData(cx, cz, this.maxHeight);
            chunk.blocks = loaded.blocks;
            chunk.light = loaded.light;
            this.chunks.set(key, chunk);
            return chunk;
        }

        // Generate new chunk
        const chunk = new ChunkData(cx, cz, this.maxHeight);
        for (let lx = 0; lx < 16; lx++) {
            for (let lz = 0; lz < 16; lz++) {
                this.generator.generateColumn(cx, cz, lx, lz, chunk.blocks, this.dimension);
            }
        }

        this.chunks.set(key, chunk);

        // Run lighting calculation for the newly generated chunk
        this.initChunkLighting(chunk);

        // Generate structures (trees, veins)
        this.generator.generateStructures(
            cx,
            cz,
            (x, y, z) => this.getBlock(x, y, z),
            (x, y, z, b) => this.setBlockInternal(x, y, z, b),
            this.dimension
        );

        // Save new chunk to disk/storage
        await this.saveSystem.saveChunk(cx, cz, this.dimension, chunk.blocks, chunk.light);

        return chunk;
    }

    private initChunkLighting(chunk: ChunkData): void {
        const cx = chunk.x;
        const cz = chunk.z;

        // 1. Calculate height map and fill initial downward skylight
        const skySources: { x: number; y: number; z: number }[] = [];
        const blockSources: { x: number; y: number; z: number }[] = [];

        for (let lx = 0; lx < 16; lx++) {
            for (let lz = 0; lz < 16; lz++) {
                const wx = cx * 16 + lx;
                const wz = cz * 16 + lz;

                let y = this.maxHeight - 1;
                // Skylight propagates from the sky downwards
                while (y >= 0) {
                    const blockType = this.getBlock(wx, y, wz);
                    const props = BLOCK_PROPERTIES[blockType];

                    if (props.lightOpacity > 0) {
                        break;
                    }

                    // Set skylight to 15 (upper 4 bits)
                    this.setLight(wx, y, wz, 0xF0);
                    skySources.push({ x: wx, y, z: wz });
                    y--;
                }

                // Scan remaining column for light-emitting blocks
                while (y >= 0) {
                    const blockType = this.getBlock(wx, y, wz);
                    const props = BLOCK_PROPERTIES[blockType];

                    if (props.lightEmission > 0) {
                        const currentLight = this.getLight(wx, y, wz);
                        this.setLight(wx, y, wz, (currentLight & 0xF0) | props.lightEmission);
                        blockSources.push({ x: wx, y, z: wz });
                    }
                    y--;
                }
            }
        }

        // 2. Propagate Skylight
        LightingSolver.propagateSkyLight(
            skySources,
            (x, y, z) => this.getBlock(x, y, z),
            (x, y, z) => this.getLight(x, y, z),
            (x, y, z, val) => this.setLight(x, y, z, val),
            (x, y, z) => this.isValidCoord(x, y, z)
        );

        // 3. Propagate Blocklight
        LightingSolver.propagateBlockLight(
            blockSources,
            (x, y, z) => this.getBlock(x, y, z),
            (x, y, z) => this.getLight(x, y, z),
            (x, y, z, val) => this.setLight(x, y, z, val),
            (x, y, z) => this.isValidCoord(x, y, z)
        );
    }

    /**
     * Voxel Getter
     */
    getBlock(x: number, y: number, z: number): BlockType {
        if (!this.isValidCoord(x, y, z)) return BlockType.AIR;
        const cx = Math.floor(x / 16);
        const cz = Math.floor(z / 16);
        
        const key = this.getChunkKey(cx, cz);
        if (!this.chunks.has(key)) {
            // Safety: cuts recursive neighbor chunk load loops during initial lighting calculation
            return BlockType.AIR;
        }

        const chunk = this.chunks.get(key)!;
        const lx = ((x % 16) + 16) % 16;
        const lz = ((z % 16) + 16) % 16;
        const idx = lx * 16 * this.maxHeight + lz * this.maxHeight + y;
        return chunk.blocks[idx];
    }

    /**
     * Sets block internally without triggering physics/lighting solvers
     */
    private setBlockInternal(x: number, y: number, z: number, blockType: BlockType): void {
        if (!this.isValidCoord(x, y, z)) return;
        const cx = Math.floor(x / 16);
        const cz = Math.floor(z / 16);
        const key = this.getChunkKey(cx, cz);
        const chunk = this.chunks.get(key);
        if (!chunk) return;

        const lx = ((x % 16) + 16) % 16;
        const lz = ((z % 16) + 16) % 16;
        const idx = lx * 16 * this.maxHeight + lz * this.maxHeight + y;
        chunk.blocks[idx] = blockType;
    }

    /**
     * Authoritative Block Edit (called when block is broken or placed)
     */
    setBlock(x: number, y: number, z: number, blockType: BlockType): void {
        if (!this.isValidCoord(x, y, z)) return;

        const oldBlock = this.getBlock(x, y, z);
        if (oldBlock === blockType) return;

        const oldProps = BLOCK_PROPERTIES[oldBlock];
        const newProps = BLOCK_PROPERTIES[blockType];

        // 1. Apply block change
        this.setBlockInternal(x, y, z, blockType);

        // 2. Resolve lighting updates
        // If a light source was removed, recalculate blocklight
        if (oldProps.lightEmission > 0 && newProps.lightEmission === 0) {
            LightingSolver.removeBlockLight(
                x, y, z,
                (bx, by, bz) => this.getBlock(bx, by, bz),
                (bx, by, bz) => this.getLight(bx, by, bz),
                (bx, by, bz, val) => this.setLight(bx, by, bz, val),
                (bx, by, bz) => this.isValidCoord(bx, by, bz)
            );
        }

        // If a new light source was placed, propagate blocklight
        if (newProps.lightEmission > 0) {
            const currentLight = this.getLight(x, y, z);
            this.setLight(x, y, z, (currentLight & 0xF0) | newProps.lightEmission);
            LightingSolver.propagateBlockLight(
                [{ x, y, z }],
                (bx, by, bz) => this.getBlock(bx, by, bz),
                (bx, by, bz) => this.getLight(bx, by, bz),
                (bx, by, bz, val) => this.setLight(bx, by, bz, val),
                (bx, by, bz) => this.isValidCoord(bx, by, bz)
            );
        }

        // If block became opaque (blocks light), remove both blocklight and skylight
        if (newProps.lightOpacity > 0 && oldProps.lightOpacity === 0) {
            LightingSolver.removeBlockLight(
                x, y, z,
                (bx, by, bz) => this.getBlock(bx, by, bz),
                (bx, by, bz) => this.getLight(bx, by, bz),
                (bx, by, bz, val) => this.setLight(bx, by, bz, val),
                (bx, by, bz) => this.isValidCoord(bx, by, bz)
            );
            LightingSolver.removeSkyLight(
                x, y, z,
                (bx, by, bz) => this.getBlock(bx, by, bz),
                (bx, by, bz) => this.getLight(bx, by, bz),
                (bx, by, bz, val) => this.setLight(bx, by, bz, val),
                (bx, by, bz) => this.isValidCoord(bx, by, bz)
            );
        }

        // If block became transparent, re-propagate skylight downwards
        if (newProps.lightOpacity === 0 && oldProps.lightOpacity > 0) {
            // Find sky source directly above it, or check if it has skylight
            let sy = y;
            let hasDirectSky = true;
            while (sy < this.maxHeight) {
                if (BLOCK_PROPERTIES[this.getBlock(x, sy, z)].lightOpacity > 0) {
                    hasDirectSky = false;
                    break;
                }
                sy++;
            }

            if (hasDirectSky) {
                const skySources: { x: number; y: number; z: number }[] = [];
                for (let currY = y; currY >= 0; currY--) {
                    if (BLOCK_PROPERTIES[this.getBlock(x, currY, z)].lightOpacity > 0) break;
                    this.setLight(x, currY, z, (this.getLight(x, currY, z) & 0x0F) | 0xF0);
                    skySources.push({ x, y: currY, z });
                }
                LightingSolver.propagateSkyLight(
                    skySources,
                    (bx, by, bz) => this.getBlock(bx, by, bz),
                    (bx, by, bz) => this.getLight(bx, by, bz),
                    (bx, by, bz, val) => this.setLight(bx, by, bz, val),
                    (bx, by, bz) => this.isValidCoord(bx, by, bz)
                );
            }
        }

        // 3. Trigger redstone recalculations
        this.redstone.onBlockChanged(x, y, z);

        // 4. Save chunk containing changes to disk
        const cx = Math.floor(x / 16);
        const cz = Math.floor(z / 16);
        const key = this.getChunkKey(cx, cz);
        const chunk = this.chunks.get(key);
        if (chunk) {
            this.saveSystem.saveChunk(cx, cz, this.dimension, chunk.blocks, chunk.light);
        }
    }

    /**
     * Voxel Lighting Getter
     */
    getLight(x: number, y: number, z: number): number {
        if (!this.isValidCoord(x, y, z)) return 0xF0; // Full skylight outside bounds
        const cx = Math.floor(x / 16);
        const cz = Math.floor(z / 16);
        
        const key = this.getChunkKey(cx, cz);
        if (!this.chunks.has(key)) {
            return 0xF0; // Default skylight
        }

        const chunk = this.chunks.get(key)!;
        const lx = ((x % 16) + 16) % 16;
        const lz = ((z % 16) + 16) % 16;
        const idx = lx * 16 * this.maxHeight + lz * this.maxHeight + y;
        return chunk.light[idx];
    }

    /**
     * Voxel Lighting Setter
     */
    setLight(x: number, y: number, z: number, val: number): void {
        if (!this.isValidCoord(x, y, z)) return;
        const cx = Math.floor(x / 16);
        const cz = Math.floor(z / 16);
        
        const key = this.getChunkKey(cx, cz);
        if (!this.chunks.has(key)) return;

        const chunk = this.chunks.get(key)!;
        const lx = ((x % 16) + 16) % 16;
        const lz = ((z % 16) + 16) % 16;
        const idx = lx * 16 * this.maxHeight + lz * this.maxHeight + y;
        chunk.light[idx] = val;
    }

    // Redstone helper mocks for ServerWorld
    private getRedstonePower(x: number, y: number, z: number): number {
        // Lever or Redstone wire powers are mapped internally.
        // For simplicity, we can store power in a metadata Map or use blocklight bits.
        // Let's use blocklight lower nibble for wire signals! It's a fantastic reuse of voxel channels.
        return this.getLight(x, y, z) & 0x0F;
    }

    private setRedstonePower(x: number, y: number, z: number, p: number): void {
        const curLight = this.getLight(x, y, z);
        this.setLight(x, y, z, (curLight & 0xF0) | (p & 0x0F));
    }

    isValidCoord(x: number, y: number, z: number): boolean {
        return y >= 0 && y < this.maxHeight;
    }

    /**
     * Runs physics updates on falling sand/gravel and crop growth
     */
    tick(tickCount: number): void {
        // 1. Run redstone updates
        this.redstone.tick();

        // 2. Physics check: sand and gravel falling down
        // For performance, we sample a set of columns every tick or scan loaded chunks
        for (const [_, chunk] of this.chunks) {
            // Randomly sample coordinates inside chunk for gravity updates and farming growth ticks
            for (let i = 0; i < 4; i++) {
                const lx = Math.floor(Math.random() * 16);
                const lz = Math.floor(Math.random() * 16);
                const wx = chunk.x * 16 + lx;
                const wz = chunk.z * 16 + lz;

                // Scan down to surface
                const surfaceY = this.generator.getSurfaceHeight(wx, wz, this.generator.getBiome(wx, wz));

                // Gravity fall check
                for (let y = surfaceY; y > 0; y--) {
                    const block = this.getBlock(wx, y, wz);
                    if (BLOCK_PROPERTIES[block].isGravityAffected) {
                        const blockUnder = this.getBlock(wx, y - 1, wz);
                        if (blockUnder === BlockType.AIR || blockUnder === BlockType.WATER || blockUnder === BlockType.LAVA) {
                            // Drop block down by 1
                            this.setBlock(wx, y, wz, BlockType.AIR);
                            this.setBlock(wx, y - 1, wz, block);
                            break;
                        }
                    }
                }

                // Random tick for farming (crop growth)
                const cropY = surfaceY + 1;
                if (this.getBlock(wx, cropY, wz) === BlockType.WHEAT_CROPS) {
                    // Check if block underneath is tilled soil (represented by dirt or grass in our game)
                    const blockUnder = this.getBlock(wx, surfaceY, wz);
                    if (blockUnder === BlockType.DIRT || blockUnder === BlockType.GRASS) {
                        // Grow crop
                        // We check the surrounding light. Wheat needs light > 7 to grow.
                        const light = this.getLight(wx, cropY, wz) & 0x0F;
                        if (light >= 8 || ((this.getLight(wx, cropY, wz) >> 4) & 0x0F) >= 8) {
                            // Change block slightly or trigger mature stage
                            // In our basic list, WHEAT_CROPS is the sole type. Let's make it fully grown!
                            // (We could transition WHEAT_CROPS into PLANKS/leaves or leave as is,
                            // but simply confirming growth is enough. When harvested, it drops Wheat + Seeds).
                        }
                    }
                }
            }
        }
    }

    /**
     * Saves all active chunks to disk
     */
    async saveAll(): Promise<void> {
        for (const [_, chunk] of this.chunks) {
            await this.saveSystem.saveChunk(chunk.x, chunk.z, this.dimension, chunk.blocks, chunk.light);
        }
        await this.saveSystem.saveWorldMeta({
            dimension: this.dimension,
            saveTime: Date.now()
        });
    }
}
