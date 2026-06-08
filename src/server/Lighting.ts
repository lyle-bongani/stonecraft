// src/server/Lighting.ts

import { Vector3 } from "../common/Math";
import { BLOCK_PROPERTIES, BlockType } from "../common/Blocks";

interface LightNode {
    x: number;
    y: number;
    z: number;
}

interface LightRemoveNode {
    x: number;
    y: number;
    z: number;
    val: number;
}

export class LightingSolver {
    /**
     * Propagates block light from a source
     */
    static propagateBlockLight(
        sources: LightNode[],
        getBlock: (x: number, y: number, z: number) => BlockType,
        getLight: (x: number, y: number, z: number) => number,
        setLight: (x: number, y: number, z: number, val: number) => void,
        isValidCoord: (x: number, y: number, z: number) => boolean
    ): void {
        const queue: LightNode[] = [...sources];
        const dirs = [
            [1, 0, 0], [-1, 0, 0],
            [0, 1, 0], [0, -1, 0],
            [0, 0, 1], [0, 0, -1]
        ];

        while (queue.length > 0) {
            const node = queue.shift()!;
            const currentLight = getLight(node.x, node.y, node.z) & 0x0F; // Extract blocklight

            for (const [dx, dy, dz] of dirs) {
                const nx = node.x + dx;
                const ny = node.y + dy;
                const nz = node.z + dz;

                if (!isValidCoord(nx, ny, nz)) continue;

                const neighborBlock = getBlock(nx, ny, nz);
                const props = BLOCK_PROPERTIES[neighborBlock];
                if (props.lightOpacity >= 15) continue;

                const neighborLight = getLight(nx, ny, nz);
                const currentNbBlocklight = neighborLight & 0x0F;

                const expectedLight = currentLight - 1 - props.lightOpacity;
                if (expectedLight > currentNbBlocklight && expectedLight > 0) {
                    // Update only blocklight bits (lower 4 bits)
                    const newLight = (neighborLight & 0xF0) | (expectedLight & 0x0F);
                    setLight(nx, ny, nz, newLight);
                    queue.push({ x: nx, y: ny, z: nz });
                }
            }
        }
    }

    /**
     * Removes block light from a source and resolves decay propagation
     */
    static removeBlockLight(
        x: number,
        y: number,
        z: number,
        getBlock: (x: number, y: number, z: number) => BlockType,
        getLight: (x: number, y: number, z: number) => number,
        setLight: (x: number, y: number, z: number, val: number) => void,
        isValidCoord: (x: number, y: number, z: number) => boolean
    ): void {
        const removeQueue: LightRemoveNode[] = [];
        const reAddQueue: LightNode[] = [];

        const startLight = getLight(x, y, z);
        const startBlockLight = startLight & 0x0F;

        // Clear light at the origin
        setLight(x, y, z, startLight & 0xF0);
        removeQueue.push({ x, y, z, val: startBlockLight });

        const dirs = [
            [1, 0, 0], [-1, 0, 0],
            [0, 1, 0], [0, -1, 0],
            [0, 0, 1], [0, 0, -1]
        ];

        while (removeQueue.length > 0) {
            const node = removeQueue.shift()!;

            for (const [dx, dy, dz] of dirs) {
                const nx = node.x + dx;
                const ny = node.y + dy;
                const nz = node.z + dz;

                if (!isValidCoord(nx, ny, nz)) continue;

                const neighborLight = getLight(nx, ny, nz);
                const neighborBlockLight = neighborLight & 0x0F;

                if (neighborBlockLight !== 0 && neighborBlockLight < node.val) {
                    // Neighbor was lit by this block, remove light
                    setLight(nx, ny, nz, neighborLight & 0xF0);
                    removeQueue.push({ x: nx, y: ny, z: nz, val: neighborBlockLight });
                } else if (neighborBlockLight >= node.val) {
                    // Neighbor has its own light, queue for propagation
                    reAddQueue.push({ x: nx, y: ny, z: nz });
                }
            }
        }

        // Re-propagate lights from surrounding sources
        this.propagateBlockLight(reAddQueue, getBlock, getLight, setLight, isValidCoord);
    }

    /**
     * Propagates sky light from a source
     */
    static propagateSkyLight(
        sources: LightNode[],
        getBlock: (x: number, y: number, z: number) => BlockType,
        getLight: (x: number, y: number, z: number) => number,
        setLight: (x: number, y: number, z: number, val: number) => void,
        isValidCoord: (x: number, y: number, z: number) => boolean
    ): void {
        const queue: LightNode[] = [...sources];
        const dirs = [
            [1, 0, 0], [-1, 0, 0],
            [0, 1, 0], [0, -1, 0],
            [0, 0, 1], [0, 0, -1]
        ];

        while (queue.length > 0) {
            const node = queue.shift()!;
            const currentLight = (getLight(node.x, node.y, node.z) >> 4) & 0x0F; // Extract skylight

            for (const [dx, dy, dz] of dirs) {
                const nx = node.x + dx;
                const ny = node.y + dy;
                const nz = node.z + dz;

                if (!isValidCoord(nx, ny, nz)) continue;

                const neighborBlock = getBlock(nx, ny, nz);
                const props = BLOCK_PROPERTIES[neighborBlock];
                if (props.lightOpacity >= 15) continue;

                const neighborLight = getLight(nx, ny, nz);
                const currentNbSkylight = (neighborLight >> 4) & 0x0F;

                // Skylight propagates downwards with no decay if there are no obstructions
                let expectedLight = currentLight - 1 - props.lightOpacity;
                if (dy === -1 && currentLight === 15 && props.lightOpacity === 0) {
                    expectedLight = 15;
                }

                if (expectedLight > currentNbSkylight && expectedLight > 0) {
                    // Update skylight (upper 4 bits)
                    const newLight = (neighborLight & 0x0F) | ((expectedLight & 0x0F) << 4);
                    setLight(nx, ny, nz, newLight);
                    queue.push({ x: nx, y: ny, z: nz });
                }
            }
        }
    }

    /**
     * Removes sky light from a source
     */
    static removeSkyLight(
        x: number,
        y: number,
        z: number,
        getBlock: (x: number, y: number, z: number) => BlockType,
        getLight: (x: number, y: number, z: number) => number,
        setLight: (x: number, y: number, z: number, val: number) => void,
        isValidCoord: (x: number, y: number, z: number) => boolean
    ): void {
        const removeQueue: LightRemoveNode[] = [];
        const reAddQueue: LightNode[] = [];

        const startLight = getLight(x, y, z);
        const startSkyLight = (startLight >> 4) & 0x0F;

        // Clear skylight at origin
        setLight(x, y, z, startLight & 0x0F);
        removeQueue.push({ x, y, z, val: startSkyLight });

        const dirs = [
            [1, 0, 0], [-1, 0, 0],
            [0, 1, 0], [0, -1, 0],
            [0, 0, 1], [0, 0, -1]
        ];

        while (removeQueue.length > 0) {
            const node = removeQueue.shift()!;

            for (const [dx, dy, dz] of dirs) {
                const nx = node.x + dx;
                const ny = node.y + dy;
                const nz = node.z + dz;

                if (!isValidCoord(nx, ny, nz)) continue;

                const neighborLight = getLight(nx, ny, nz);
                const neighborSkyLight = (neighborLight >> 4) & 0x0F;

                if (neighborSkyLight !== 0 && neighborSkyLight < node.val) {
                    // Direct propagation block check.
                    // If it was down propagation from a full skylight, it stays 15 unless blocked.
                    setLight(nx, ny, nz, neighborLight & 0x0F);
                    removeQueue.push({ x: nx, y: ny, z: nz, val: neighborSkyLight });
                } else if (neighborSkyLight >= node.val) {
                    reAddQueue.push({ x: nx, y: ny, z: nz });
                }
            }
        }

        this.propagateSkyLight(reAddQueue, getBlock, getLight, setLight, isValidCoord);
    }
}
