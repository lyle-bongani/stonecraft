// src/client/ChunkGeometry.ts

import { BlockType, BLOCK_PROPERTIES } from "../common/Blocks";

export interface MeshData {
    positions: number[];
    indices: number[];
    colors: number[];
    normals: number[];
    uvs: number[];
}

export function getTileCoords(blockType: BlockType, faceName: string): { tx: number; ty: number } {
    switch (blockType) {
        case BlockType.GRASS:
            if (faceName === "py") return { tx: 0, ty: 0 }; // top
            if (faceName === "ny") return { tx: 2, ty: 0 }; // bottom
            return { tx: 1, ty: 0 }; // side
        case BlockType.DIRT:
            return { tx: 2, ty: 0 };
        case BlockType.STONE:
            return { tx: 3, ty: 0 };
        case BlockType.SAND:
            return { tx: 4, ty: 0 };
        case BlockType.OAK_LOG:
            if (faceName === "py" || faceName === "ny") return { tx: 6, ty: 0 }; // rings top/bottom
            return { tx: 5, ty: 0 }; // bark sides
        case BlockType.OAK_LEAVES:
            return { tx: 7, ty: 0 };
        case BlockType.GRAVEL:
            return { tx: 8, ty: 0 };
            
        case BlockType.COBBLESTONE:
            return { tx: 0, ty: 1 };
        case BlockType.PLANKS:
            return { tx: 1, ty: 1 };
        case BlockType.BEDROCK:
            return { tx: 2, ty: 1 };
        case BlockType.GLASS:
            return { tx: 3, ty: 1 };
        case BlockType.COAL_ORE:
            return { tx: 4, ty: 1 };
        case BlockType.IRON_ORE:
            return { tx: 5, ty: 1 };
        case BlockType.DIAMOND_ORE:
            return { tx: 6, ty: 1 };
        case BlockType.REDSTONE_ORE:
        case BlockType.REDSTONE_LAMP:
            return { tx: 7, ty: 1 };
        case BlockType.GOLD_ORE:
            return { tx: 8, ty: 1 };
        case BlockType.EMERALD_ORE:
            return { tx: 9, ty: 1 };
        case BlockType.REDSTONE_WIRE:
            return { tx: 10, ty: 1 };
        case BlockType.SANDSTONE:
            return { tx: 14, ty: 1 };
        case BlockType.CLAY:
            return { tx: 15, ty: 1 };
            
        case BlockType.WATER:
            return { tx: 0, ty: 2 };
        case BlockType.LAVA:
            return { tx: 1, ty: 2 };
        case BlockType.GLOWSTONE:
            return { tx: 2, ty: 2 };
        case BlockType.OBSIDIAN:
            return { tx: 3, ty: 2 };
        case BlockType.NETHERRACK:
            return { tx: 4, ty: 2 };
        case BlockType.END_STONE:
            return { tx: 5, ty: 2 };
        case BlockType.CACTUS:
            if (faceName === "py" || faceName === "ny") return { tx: 8, ty: 2 };
            return { tx: 7, ty: 2 };
        case BlockType.BRICKS:
            return { tx: 10, ty: 2 };
        case BlockType.STONE_BRICKS:
            return { tx: 11, ty: 2 };
        case BlockType.SNOW:
            return { tx: 13, ty: 2 };
        case BlockType.ICE:
            return { tx: 14, ty: 2 };
        case BlockType.TALL_GRASS:
            return { tx: 11, ty: 0 };
        case BlockType.POPPY:
            return { tx: 14, ty: 3 };
            
        case BlockType.WHEAT_CROPS:
            return { tx: 13, ty: 3 };
        case BlockType.CRAFTING_TABLE:
            if (faceName === "py") return { tx: 0, ty: 3 };
            if (faceName === "ny") return { tx: 1, ty: 1 };
            return { tx: 1, ty: 3 };
        case BlockType.FURNACE:
            if (faceName === "py" || faceName === "ny") return { tx: 3, ty: 3 };
            if (faceName === "nz" || faceName === "px") return { tx: 4, ty: 3 };
            return { tx: 5, ty: 3 };
        case BlockType.CHEST:
            if (faceName === "py" || faceName === "ny") return { tx: 9, ty: 3 };
            if (faceName === "nz") return { tx: 7, ty: 3 };
            return { tx: 8, ty: 3 };
            
        default:
            return { tx: 2, ty: 0 }; // default dirt
    }
}

export class ChunkGeometryBuilder {
    /**
     * Builds culled mesh buffers for a chunk
     */
    static buildChunkGeometry(
        cx: number,
        cz: number,
        blocks: Uint8Array,
        light: Uint8Array,
        maxHeight: number,
        getNeighborBlock: (x: number, y: number, z: number) => BlockType,
        getNeighborLight: (x: number, y: number, z: number) => number
    ): MeshData {
        const positions: number[] = [];
        const indices: number[] = [];
        const colors: number[] = [];
        const normals: number[] = [];
        const uvs: number[] = [];

        let indexOffset = 0;

        const getBlockAt = (lx: number, ly: number, lz: number): BlockType => {
            if (lx < 0 || lx >= 16 || lz < 0 || lz >= 16 || ly < 0 || ly >= maxHeight) {
                return getNeighborBlock(cx * 16 + lx, ly, cz * 16 + lz);
            }
            return blocks[lx * 16 * maxHeight + lz * maxHeight + ly];
        };

        const getLightAt = (lx: number, ly: number, lz: number): number => {
            if (lx < 0 || lx >= 16 || lz < 0 || lz >= 16 || ly < 0 || ly >= maxHeight) {
                return getNeighborLight(cx * 16 + lx, ly, cz * 16 + lz);
            }
            return light[lx * 16 * maxHeight + lz * maxHeight + ly];
        };

        const faceDirections = [
            { dir: [1, 0, 0], name: "px", normal: [1, 0, 0] },
            { dir: [-1, 0, 0], name: "nx", normal: [-1, 0, 0] },
            { dir: [0, 1, 0], name: "py", normal: [0, 1, 0] },
            { dir: [0, -1, 0], name: "ny", normal: [0, -1, 0] },
            { dir: [0, 0, 1], name: "pz", normal: [0, 0, 1] },
            { dir: [0, 0, -1], name: "nz", normal: [0, 0, -1] }
        ];

        for (let x = 0; x < 16; x++) {
            for (let z = 0; z < 16; z++) {
                for (let y = 0; y < maxHeight; y++) {
                    const blockType = getBlockAt(x, y, z);
                    if (blockType === BlockType.AIR) continue;

                    const props = BLOCK_PROPERTIES[blockType];

                    for (const { dir, name, normal } of faceDirections) {
                        const nx = x + dir[0];
                        const ny = y + dir[1];
                        const nz = z + dir[2];

                        const neighborBlock = getBlockAt(nx, ny, nz);
                        const neighborProps = BLOCK_PROPERTIES[neighborBlock];

                        let shouldRenderFace = false;
                        if (!neighborProps || neighborProps.id === BlockType.AIR) {
                            shouldRenderFace = true;
                        } else if (neighborProps.isTransparent) {
                            if (props.id === neighborProps.id) {
                                shouldRenderFace = false;
                            } else {
                                shouldRenderFace = true;
                            }
                        }

                        if (shouldRenderFace) {
                            const nbLight = getLightAt(nx, ny, nz);
                            const skylight = (nbLight >> 4) & 0x0F;
                            const blocklight = nbLight & 0x0F;
                            const maxLight = Math.max(skylight, blocklight);

                            // Shading multiplier representing the light level
                            const lightFactor = 0.12 + 0.88 * (maxLight / 15);

                            // Textures colors are in atlas. Vertices color represents light values
                            const r = lightFactor;
                            const g = lightFactor;
                            const b = lightFactor;

                            const localX = x;
                            const localY = y;
                            const localZ = z;

                            let v0 = [0, 0, 0], v1 = [0, 0, 0], v2 = [0, 0, 0], v3 = [0, 0, 0];

                            switch (name) {
                                case "px":
                                    v0 = [localX + 1, localY,     localZ];
                                    v1 = [localX + 1, localY + 1, localZ];
                                    v2 = [localX + 1, localY + 1, localZ + 1];
                                    v3 = [localX + 1, localY,     localZ + 1];
                                    break;
                                case "nx":
                                    v0 = [localX,     localY,     localZ + 1];
                                    v1 = [localX,     localY + 1, localZ + 1];
                                    v2 = [localX,     localY + 1, localZ];
                                    v3 = [localX,     localY,     localZ];
                                    break;
                                case "py":
                                    v0 = [localX,     localY + 1, localZ + 1];
                                    v1 = [localX + 1, localY + 1, localZ + 1];
                                    v2 = [localX + 1, localY + 1, localZ];
                                    v3 = [localX,     localY + 1, localZ];
                                    break;
                                case "ny":
                                    v0 = [localX,     localY,     localZ];
                                    v1 = [localX + 1, localY,     localZ];
                                    v2 = [localX + 1, localY,     localZ + 1];
                                    v3 = [localX,     localY,     localZ + 1];
                                    break;
                                case "pz":
                                    v0 = [localX,     localY,     localZ + 1];
                                    v1 = [localX + 1, localY,     localZ + 1];
                                    v2 = [localX + 1, localY + 1, localZ + 1];
                                    v3 = [localX,     localY + 1, localZ + 1];
                                    break;
                                case "nz":
                                    v0 = [localX + 1, localY,     localZ];
                                    v1 = [localX,     localY,     localZ];
                                    v2 = [localX,     localY + 1, localZ];
                                    v3 = [localX + 1, localY + 1, localZ];
                                    break;
                            }

                            // Calculate Ambient Occlusion (AO) per vertex
                            const ao0 = ChunkGeometryBuilder.getVertexAO(localX, localY, localZ, name, 0, getBlockAt);
                            const ao1 = ChunkGeometryBuilder.getVertexAO(localX, localY, localZ, name, 1, getBlockAt);
                            const ao2 = ChunkGeometryBuilder.getVertexAO(localX, localY, localZ, name, 2, getBlockAt);
                            const ao3 = ChunkGeometryBuilder.getVertexAO(localX, localY, localZ, name, 3, getBlockAt);

                            positions.push(...v0, ...v1, ...v2, ...v3);
                            normals.push(...normal, ...normal, ...normal, ...normal);

                            // Calculate texture coordinates in the 16x16 atlas
                            const tile = getTileCoords(blockType, name);
                            const uMin = tile.tx / 16;
                            const uMax = (tile.tx + 1) / 16;
                            const vMin = (15 - tile.ty) / 16;
                            const vMax = (16 - tile.ty) / 16;

                            uvs.push(
                                uMin, vMin,
                                uMax, vMin,
                                uMax, vMax,
                                uMin, vMax
                            );

                            colors.push(
                                r * ao0, g * ao0, b * ao0,
                                r * ao1, g * ao1, b * ao1,
                                r * ao2, g * ao2, b * ao2,
                                r * ao3, g * ao3, b * ao3
                            );

                            indices.push(
                                indexOffset, indexOffset + 1, indexOffset + 2,
                                indexOffset, indexOffset + 2, indexOffset + 3
                            );

                            indexOffset += 4;
                        }
                    }
                }
            }
        }

        return { positions, indices, colors, normals, uvs };
    }

    private static getVertexAO(
        x: number,
        y: number,
        z: number,
        face: string,
        vertexIndex: number,
        getBlock: (lx: number, ly: number, lz: number) => BlockType
    ): number {
        let side1 = 0, side2 = 0, corner = 0;

        if (face === "py") {
            if (vertexIndex === 0) {
                side1 = BLOCK_PROPERTIES[getBlock(x - 1, y + 1, z)].isSolid ? 1 : 0;
                side2 = BLOCK_PROPERTIES[getBlock(x, y + 1, z + 1)].isSolid ? 1 : 0;
                corner = BLOCK_PROPERTIES[getBlock(x - 1, y + 1, z + 1)].isSolid ? 1 : 0;
            } else if (vertexIndex === 1) {
                side1 = BLOCK_PROPERTIES[getBlock(x + 1, y + 1, z)].isSolid ? 1 : 0;
                side2 = BLOCK_PROPERTIES[getBlock(x, y + 1, z + 1)].isSolid ? 1 : 0;
                corner = BLOCK_PROPERTIES[getBlock(x + 1, y + 1, z + 1)].isSolid ? 1 : 0;
            } else if (vertexIndex === 2) {
                side1 = BLOCK_PROPERTIES[getBlock(x + 1, y + 1, z)].isSolid ? 1 : 0;
                side2 = BLOCK_PROPERTIES[getBlock(x, y + 1, z - 1)].isSolid ? 1 : 0;
                corner = BLOCK_PROPERTIES[getBlock(x + 1, y + 1, z - 1)].isSolid ? 1 : 0;
            } else {
                side1 = BLOCK_PROPERTIES[getBlock(x - 1, y + 1, z)].isSolid ? 1 : 0;
                side2 = BLOCK_PROPERTIES[getBlock(x, y + 1, z - 1)].isSolid ? 1 : 0;
                corner = BLOCK_PROPERTIES[getBlock(x - 1, y + 1, z - 1)].isSolid ? 1 : 0;
            }
        } else if (face === "ny") {
            if (vertexIndex === 0) {
                side1 = BLOCK_PROPERTIES[getBlock(x - 1, y - 1, z)].isSolid ? 1 : 0;
                side2 = BLOCK_PROPERTIES[getBlock(x, y - 1, z - 1)].isSolid ? 1 : 0;
                corner = BLOCK_PROPERTIES[getBlock(x - 1, y - 1, z - 1)].isSolid ? 1 : 0;
            } else if (vertexIndex === 1) {
                side1 = BLOCK_PROPERTIES[getBlock(x + 1, y - 1, z)].isSolid ? 1 : 0;
                side2 = BLOCK_PROPERTIES[getBlock(x, y - 1, z - 1)].isSolid ? 1 : 0;
                corner = BLOCK_PROPERTIES[getBlock(x + 1, y - 1, z - 1)].isSolid ? 1 : 0;
            } else if (vertexIndex === 2) {
                side1 = BLOCK_PROPERTIES[getBlock(x + 1, y - 1, z)].isSolid ? 1 : 0;
                side2 = BLOCK_PROPERTIES[getBlock(x, y - 1, z + 1)].isSolid ? 1 : 0;
                corner = BLOCK_PROPERTIES[getBlock(x + 1, y - 1, z + 1)].isSolid ? 1 : 0;
            } else {
                side1 = BLOCK_PROPERTIES[getBlock(x - 1, y - 1, z)].isSolid ? 1 : 0;
                side2 = BLOCK_PROPERTIES[getBlock(x, y - 1, z + 1)].isSolid ? 1 : 0;
                corner = BLOCK_PROPERTIES[getBlock(x - 1, y - 1, z + 1)].isSolid ? 1 : 0;
            }
        } else {
            return 1.0;
        }

        if (side1 === 1 && side2 === 1) {
            return 0.55;
        }
        const sum = side1 + side2 + corner;
        if (sum === 2) return 0.70;
        if (sum === 1) return 0.85;
        return 1.0;
    }
}
