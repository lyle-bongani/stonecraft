// src/server/WorldGenerator.ts

import { SimplexNoise, Vector3 } from "../common/Math";
import { BlockType } from "../common/Blocks";

export enum BiomeType {
    PLAINS = 0,
    DESERT = 1,
    FOREST = 2,
    MOUNTAINS = 3,
    OCEAN = 4
}

export class WorldGenerator {
    private noise: SimplexNoise;
    public seaLevel = 50;
    public maxHeight = 128;

    constructor(seed: string = "stonecraft") {
        this.noise = new SimplexNoise(seed);
    }

    /**
     * Determines the biome type at 2D coordinates
     */
    getBiome(x: number, z: number): BiomeType {
        // Biome scale is wide to allow large zones
        const temp = this.noise.noise2D(x * 0.005, z * 0.005);
        const humidity = this.noise.noise2D(x * 0.005 + 500, z * 0.005 + 500);

        // Height-based override for oceans
        const elevationNoise = this.noise.fBm2D(x * 0.004, z * 0.004, 3, 0.4, 2.0);
        if (elevationNoise < -0.2) {
            return BiomeType.OCEAN;
        }

        if (elevationNoise > 0.4) {
            return BiomeType.MOUNTAINS;
        }

        if (temp > 0.2 && humidity < -0.1) {
            return BiomeType.DESERT;
        }

        if (humidity > 0.1) {
            return BiomeType.FOREST;
        }

        return BiomeType.PLAINS;
    }

    /**
     * Returns the height of the terrain surface at (x, z)
     */
    getSurfaceHeight(x: number, z: number, biome: BiomeType): number {
        const n1 = this.noise.noise2D(x * 0.01, z * 0.01);
        const n2 = this.noise.fBm2D(x * 0.03, z * 0.03, 3, 0.5, 2.0);

        switch (biome) {
            case BiomeType.OCEAN:
                // Depressed floor
                return Math.floor(this.seaLevel + n1 * 10 - 8);
            case BiomeType.DESERT:
                // Rolling dunes
                return Math.floor(62 + n1 * 8 + n2 * 3);
            case BiomeType.MOUNTAINS:
                // High peaks
                const peak = Math.max(0, this.noise.fBm2D(x * 0.008, z * 0.008, 5, 0.55, 2.1));
                return Math.floor(70 + peak * 45 + n2 * 5);
            case BiomeType.FOREST:
                // Rolling hills
                return Math.floor(62 + n1 * 5 + n2 * 4);
            case BiomeType.PLAINS:
            default:
                // Flat lands
                return Math.floor(60 + n1 * 3 + n2 * 1.5);
        }
    }

    /**
     * Generates a column of blocks inside a chunk at x, z.
     * Fill the block column from y = 0 to y = maxHeight.
     */
    generateColumn(
        chunkX: number,
        chunkZ: number,
        localX: number,
        localZ: number,
        blocks: Uint8Array,
        dimension: "overworld" | "nether" | "end" = "overworld"
    ): void {
        const worldX = chunkX * 16 + localX;
        const worldZ = chunkZ * 16 + localZ;

        // Index in 1D array of chunk coordinates (x * 16 * maxHeight + z * maxHeight + y)
        const getIdx = (x: number, z: number, y: number) => {
            return x * 16 * this.maxHeight + z * this.maxHeight + y;
        };

        if (dimension === "nether") {
            this.generateNetherColumn(worldX, worldZ, localX, localZ, blocks, getIdx);
            return;
        }

        if (dimension === "end") {
            this.generateEndColumn(worldX, worldZ, localX, localZ, blocks, getIdx);
            return;
        }

        // --- OVERWORLD GENERATION ---
        const biome = this.getBiome(worldX, worldZ);
        const surfaceY = this.getSurfaceHeight(worldX, worldZ, biome);

        // Bedrock bottom layer
        blocks[getIdx(localX, localZ, 0)] = BlockType.BEDROCK;
        if (this.noise.noise2D(worldX, worldZ) > 0.0) {
            blocks[getIdx(localX, localZ, 1)] = BlockType.BEDROCK;
        }

        for (let y = 1; y < this.maxHeight; y++) {
            const idx = getIdx(localX, localZ, y);

            if (y > surfaceY) {
                // Ocean water filling
                if (y <= this.seaLevel && biome === BiomeType.OCEAN) {
                    blocks[idx] = BlockType.WATER;
                } else {
                    blocks[idx] = BlockType.AIR;
                }
                continue;
            }

            // Cave Carving check (3D Noise)
            // Skip cave checks near bedrock (y < 5) and too high (y > 90)
            let isCave = false;
            if (y > 5 && y < 90) {
                const caveNoise = this.noise.noise3D(worldX * 0.04, y * 0.08, worldZ * 0.04);
                if (caveNoise > 0.45) {
                    isCave = true;
                }
            }

            if (isCave) {
                if (y <= 12) {
                    blocks[idx] = BlockType.LAVA; // Lava lakes deep down
                } else {
                    blocks[idx] = BlockType.AIR;
                }
                continue;
            }

            // Fill blocks based on biome and depth
            if (y === surfaceY) {
                if (biome === BiomeType.OCEAN) {
                    blocks[idx] = BlockType.SAND;
                } else if (biome === BiomeType.DESERT) {
                    blocks[idx] = BlockType.SAND;
                } else if (y <= this.seaLevel + 1) {
                    blocks[idx] = BlockType.SAND; // Sand beaches near water
                } else if (biome === BiomeType.MOUNTAINS) {
                    if (y > 95) {
                        blocks[idx] = BlockType.STONE; // Stone tops
                    } else {
                        blocks[idx] = BlockType.GRASS;
                    }
                } else {
                    blocks[idx] = BlockType.GRASS;
                }
            } else if (y > surfaceY - 4) {
                // Soil layers
                if (biome === BiomeType.DESERT || biome === BiomeType.OCEAN || surfaceY <= this.seaLevel + 1) {
                    blocks[idx] = BlockType.SAND;
                } else {
                    blocks[idx] = BlockType.DIRT;
                }
            } else {
                // Deep stone & ores
                let block = BlockType.STONE;

                // Ore generation probability
                const oreNoise = this.noise.noise3D(worldX * 0.2, y * 0.2, worldZ * 0.2);
                if (oreNoise > 0.6) {
                    if (y < 16 && oreNoise > 0.72) {
                        block = BlockType.DIAMOND_ORE;
                    } else if (y < 32 && oreNoise > 0.68) {
                        block = BlockType.REDSTONE_ORE;
                    } else if (y < 60 && oreNoise > 0.64) {
                        block = BlockType.IRON_ORE;
                    } else {
                        block = BlockType.COAL_ORE;
                    }
                }

                blocks[idx] = block;
            }
        }
    }

    private generateNetherColumn(
        worldX: number,
        worldZ: number,
        localX: number,
        localZ: number,
        blocks: Uint8Array,
        getIdx: (x: number, z: number, y: number) => number
    ): void {
        const netherCeiling = 120;
        const lavaLevel = 32;

        blocks[getIdx(localX, localZ, 0)] = BlockType.BEDROCK;
        blocks[getIdx(localX, localZ, netherCeiling)] = BlockType.BEDROCK;

        for (let y = 1; y < this.maxHeight; y++) {
            const idx = getIdx(localX, localZ, y);
            if (y > netherCeiling) {
                blocks[idx] = BlockType.AIR;
                continue;
            }

            // Nether generation uses a 3D noise to create chaotic sponge-like caves
            const terrainNoise = this.noise.noise3D(worldX * 0.02, y * 0.04, worldZ * 0.02) * 1.5
                + this.noise.noise3D(worldX * 0.05, y * 0.08, worldZ * 0.05) * 0.5;

            // Base threshold increases at ceiling/floor to close them off
            let threshold = 0.0;
            if (y < 15) threshold = -0.5 + (15 - y) * 0.1;
            if (y > 105) threshold = -0.5 + (y - 105) * 0.15;

            if (terrainNoise > threshold) {
                // Solid rock
                const glowstoneCheck = this.noise.noise3D(worldX * 0.1, y * 0.1, worldZ * 0.1);
                if (glowstoneCheck > 0.7 && y > 70) {
                    blocks[idx] = BlockType.GLOWSTONE;
                } else if (glowstoneCheck < -0.6 && y < 40) {
                    blocks[idx] = BlockType.SOUL_SAND;
                } else {
                    blocks[idx] = BlockType.NETHERRACK;
                }
            } else {
                // Empty space / Lava
                if (y <= lavaLevel) {
                    blocks[idx] = BlockType.LAVA;
                } else {
                    blocks[idx] = BlockType.AIR;
                }
            }
        }
    }

    private generateEndColumn(
        worldX: number,
        worldZ: number,
        localX: number,
        localZ: number,
        blocks: Uint8Array,
        getIdx: (x: number, z: number, y: number) => number
    ): void {
        const distFromCenter = Math.sqrt(worldX * worldX + worldZ * worldZ);

        for (let y = 0; y < this.maxHeight; y++) {
            const idx = getIdx(localX, localZ, y);

            // The End consists of a central island (radius ~80)
            if (distFromCenter < 100) {
                const islandHeight = 45 + (100 - distFromCenter) * 0.15;
                const islandThickness = 15;

                // 3D noise to give the island a rough bottom
                const noiseVal = this.noise.noise3D(worldX * 0.05, y * 0.1, worldZ * 0.05) * 5;

                if (y >= islandHeight - islandThickness + noiseVal && y <= islandHeight) {
                    blocks[idx] = BlockType.END_STONE;
                } else {
                    blocks[idx] = BlockType.AIR;
                }
            } else {
                blocks[idx] = BlockType.AIR;
            }
        }
    }

    /**
     * Generates structures like trees and ore veins.
     * Structures are generated after adjacent chunks are filled to avoid chunk boundaries cutoffs.
     */
    generateStructures(
        chunkX: number,
        chunkZ: number,
        getBlock: (x: number, y: number, z: number) => BlockType,
        setBlock: (x: number, y: number, z: number, b: BlockType) => void,
        dimension: "overworld" | "nether" | "end" = "overworld"
    ): void {
        if (dimension !== "overworld") return;

        for (let lx = 0; lx < 16; lx++) {
            for (let lz = 0; lz < 16; lz++) {
                const wx = chunkX * 16 + lx;
                const wz = chunkZ * 16 + lz;

                const biome = this.getBiome(wx, wz);
                if (biome === BiomeType.OCEAN) continue;

                // Hash coordinates deterministically
                const hash = Math.abs((Math.sin(wx * 12.9898 + wz * 78.233) * 43758.5453) % 1);

                const surfaceY = this.getSurfaceHeight(wx, wz, biome);
                const blockAtSurface = getBlock(wx, surfaceY, wz);

                if (biome === BiomeType.DESERT) {
                    // Spawn Cactus (1.2% chance) on sand
                    if (blockAtSurface === BlockType.SAND) {
                        if (hash < 0.012) {
                            const cactusHeight = 2 + Math.floor(hash * 100) % 2; // height 2 or 3
                            for (let h = 0; h < cactusHeight; h++) {
                                setBlock(wx, surfaceY + 1 + h, wz, BlockType.CACTUS);
                            }
                        }
                    }
                    continue;
                }

                // --- PLAINS, FOREST, MOUNTAINS ---
                if (blockAtSurface === BlockType.GRASS) {
                    let treeChance = 0.01;
                    if (biome === BiomeType.FOREST) treeChance = 0.08;

                    if (hash < treeChance) {
                        this.generateTree(wx, surfaceY + 1, wz, setBlock);
                    } else if (hash < treeChance + 0.08) {
                        // Spawn Tall Grass (8% chance)
                        setBlock(wx, surfaceY + 1, wz, BlockType.TALL_GRASS);
                    } else if (hash < treeChance + 0.095) {
                        // Spawn Poppy (1.5% chance)
                        setBlock(wx, surfaceY + 1, wz, BlockType.POPPY);
                    }
                }
            }
        }
    }

    private generateTree(
        x: number,
        y: number,
        z: number,
        setBlock: (x: number, y: number, z: number, b: BlockType) => void
    ): void {
        const height = 5 + Math.floor(Math.random() * 3);

        // Trunk
        for (let i = 0; i < height; i++) {
            setBlock(x, y + i, z, BlockType.OAK_LOG);
        }

        // Leaves Canopy
        const leafRadius = 2;
        const leafStartY = y + height - 3;
        const leafEndY = y + height;

        for (let ly = leafStartY; ly <= leafEndY + 1; ly++) {
            const radius = ly > leafEndY ? 1 : leafRadius;
            for (let lx = -radius; lx <= radius; lx++) {
                for (let lz = -radius; lz <= radius; lz++) {
                    // Prevent replacing log blocks and cut corners
                    if (lx === 0 && lz === 0 && ly < leafEndY) continue;

                    // Rough sphere
                    if (Math.abs(lx) === radius && Math.abs(lz) === radius && Math.random() > 0.6) {
                        continue;
                    }

                    setBlock(x + lx, ly, z + lz, BlockType.OAK_LEAVES);
                }
            }
        }
    }
}
