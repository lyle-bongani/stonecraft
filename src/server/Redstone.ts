// src/server/Redstone.ts

import { BlockType } from "../common/Blocks";
import { Vector3 } from "../common/Math";

interface BlockUpdate {
    pos: Vector3;
    type: BlockType;
    tickDelay: number;
}

export class RedstoneSystem {
    private updateQueue: BlockUpdate[] = [];

    constructor(
        private getBlock: (x: number, y: number, z: number) => BlockType,
        private setBlock: (x: number, y: number, z: number, b: BlockType) => void,
        private getRedstonePower: (x: number, y: number, z: number) => number,
        private setRedstonePower: (x: number, y: number, z: number, p: number) => void,
        private isValidCoord: (x: number, y: number, z: number) => boolean
    ) {}

    /**
     * Called every server tick (typically 20 ticks per second, ~50ms per tick)
     */
    tick(): void {
        const remaining: BlockUpdate[] = [];

        // Sort out updates to run this tick
        for (const update of this.updateQueue) {
            update.tickDelay--;
            if (update.tickDelay <= 0) {
                this.executeUpdate(update);
            } else {
                remaining.push(update);
            }
        }

        this.updateQueue = remaining;
    }

    private executeUpdate(update: BlockUpdate): void {
        const { x, y, z } = update.pos;
        const currentBlock = this.getBlock(x, y, z);

        if (update.type === BlockType.REDSTONE_TORCH) {
            // Torch toggle inversion: check if block underneath or behind is powered
            const isPowered = this.isBlockIndirectlyPowered(x, y - 1, z);
            if (isPowered && currentBlock === BlockType.REDSTONE_TORCH) {
                // Extinguish torch (emit 0 power, change appearance/light level if needed)
                this.setRedstonePower(x, y, z, 0);
            } else if (!isPowered && currentBlock === BlockType.REDSTONE_TORCH) {
                this.setRedstonePower(x, y, z, 15);
            }
        } else if (update.type === BlockType.PISTON || update.type === BlockType.STICKY_PISTON) {
            const shouldExtend = this.isBlockIndirectlyPowered(x, y, z);
            this.handlePistonToggle(x, y, z, update.type, shouldExtend);
        }

        this.updateNeighbors(x, y, z);
    }

    /**
     * Recalculate redstone networks starting from a changed block
     */
    onBlockChanged(x: number, y: number, z: number): void {
        const block = this.getBlock(x, y, z);

        if (block === BlockType.REDSTONE_WIRE) {
            this.recalculateWire(x, y, z);
        } else if (block === BlockType.REDSTONE_TORCH) {
            this.setRedstonePower(x, y, z, 15);
            this.updateNeighbors(x, y, z);
        } else if (block === BlockType.LEVER) {
            // Levers state stored in metadata/power level
            this.updateNeighbors(x, y, z);
        } else if (block === BlockType.REDSTONE_LAMP) {
            this.updateLamp(x, y, z);
        } else if (block === BlockType.PISTON || block === BlockType.STICKY_PISTON) {
            this.queueUpdate(x, y, z, block, 1);
        } else {
            // Normal solid blocks could cut wire or carry indirect power
            this.updateNeighbors(x, y, z);
        }
    }

    private queueUpdate(x: number, y: number, z: number, type: BlockType, delay: number): void {
        const pos = new Vector3(x, y, z);
        // Avoid duplicate updates for same position
        if (!this.updateQueue.some(u => u.pos.equals(pos))) {
            this.updateQueue.push({ pos, type, tickDelay: delay });
        }
    }

    private recalculateWire(x: number, y: number, z: number): void {
        const maxIncomingPower = this.calculateWirePower(x, y, z);
        const currentPower = this.getRedstonePower(x, y, z);

        if (maxIncomingPower !== currentPower) {
            this.setRedstonePower(x, y, z, maxIncomingPower);

            // Propagate wire changes to surrounding wire blocks
            const dirs = [
                [1, 0, 0], [-1, 0, 0],
                [0, 1, 0], [0, -1, 0],
                [0, 0, 1], [0, 0, -1]
            ];

            for (const [dx, dy, dz] of dirs) {
                const nx = x + dx;
                const ny = y + dy;
                const nz = z + dz;
                if (!this.isValidCoord(nx, ny, nz)) continue;

                if (this.getBlock(nx, ny, nz) === BlockType.REDSTONE_WIRE) {
                    this.recalculateWire(nx, ny, nz);
                } else {
                    this.updateNeighbors(nx, ny, nz);
                }
            }
        }
    }

    private calculateWirePower(x: number, y: number, z: number): number {
        let maxPower = 0;
        const dirs = [
            [1, 0, 0], [-1, 0, 0],
            [0, 1, 0], [0, -1, 0],
            [0, 0, 1], [0, 0, -1]
        ];

        for (const [dx, dy, dz] of dirs) {
            const nx = x + dx;
            const ny = y + dy;
            const nz = z + dz;
            if (!this.isValidCoord(nx, ny, nz)) continue;

            const bType = this.getBlock(nx, ny, nz);
            const power = this.getRedstonePower(nx, ny, nz);

            if (bType === BlockType.REDSTONE_WIRE) {
                maxPower = Math.max(maxPower, power - 1);
            } else if (this.isPowerSource(bType, nx, ny, nz)) {
                maxPower = Math.max(maxPower, power);
            }
        }

        return maxPower;
    }

    private isPowerSource(type: BlockType, x: number, y: number, z: number): boolean {
        return (
            type === BlockType.REDSTONE_TORCH ||
            type === BlockType.LEVER ||
            type === BlockType.STONE_BUTTON ||
            type === BlockType.WOOD_PRESSURE_PLATE
        );
    }

    private updateNeighbors(x: number, y: number, z: number): void {
        const dirs = [
            [1, 0, 0], [-1, 0, 0],
            [0, 1, 0], [0, -1, 0],
            [0, 0, 1], [0, 0, -1]
        ];

        for (const [dx, dy, dz] of dirs) {
            const nx = x + dx;
            const ny = y + dy;
            const nz = z + dz;
            if (!this.isValidCoord(nx, ny, nz)) continue;

            const b = this.getBlock(nx, ny, nz);
            if (b === BlockType.REDSTONE_LAMP) {
                this.updateLamp(nx, ny, nz);
            } else if (b === BlockType.PISTON || b === BlockType.STICKY_PISTON) {
                this.queueUpdate(nx, ny, nz, b, 1);
            } else if (b === BlockType.REDSTONE_TORCH) {
                this.queueUpdate(nx, ny, nz, b, 1);
            }
        }
    }

    private updateLamp(x: number, y: number, z: number): void {
        const isPowered = this.isBlockIndirectlyPowered(x, y, z);
        const lampBlock = this.getBlock(x, y, z);

        if (lampBlock === BlockType.REDSTONE_LAMP) {
            if (isPowered) {
                this.setBlock(x, y, z, BlockType.GLOWSTONE); // Make it glow!
            }
        } else if (lampBlock === BlockType.GLOWSTONE) {
            if (!isPowered) {
                // If it was originally a redstone lamp, switch it back
                this.setBlock(x, y, z, BlockType.REDSTONE_LAMP);
            }
        }
    }

    private isBlockIndirectlyPowered(x: number, y: number, z: number): boolean {
        const dirs = [
            [1, 0, 0], [-1, 0, 0],
            [0, 1, 0], [0, -1, 0],
            [0, 0, 1], [0, 0, -1]
        ];

        for (const [dx, dy, dz] of dirs) {
            const nx = x + dx;
            const ny = y + dy;
            const nz = z + dz;
            if (!this.isValidCoord(nx, ny, nz)) continue;

            // Direct power from neighbors
            const power = this.getRedstonePower(nx, ny, nz);
            if (power > 0) return true;
        }

        return false;
    }

    private handlePistonToggle(x: number, y: number, z: number, type: BlockType, shouldExtend: boolean): void {
        // Let's assume piston direction is facing UP for simplicity in voxel grid (y+1)
        // A fully featured piston would check facing metadata.
        const pistonDir = new Vector3(0, 1, 0);

        const checkX = x + pistonDir.x;
        const checkY = y + pistonDir.y;
        const checkZ = z + pistonDir.z;

        if (!this.isValidCoord(checkX, checkY, checkZ)) return;

        const frontBlock = this.getBlock(checkX, checkY, checkZ);

        if (shouldExtend) {
            // Push blocks forward up to 12 blocks limit
            if (frontBlock === BlockType.AIR) {
                // Piston head extends (we can represent this by moving a block or placing obstacle)
                // For simplicity, pistons push blocks in front of them by 1.
                // Let's do a push list builder:
                const pushList: Vector3[] = [];
                let currPos = new Vector3(checkX, checkY, checkZ);

                for (let i = 0; i < 12; i++) {
                    const b = this.getBlock(currPos.x, currPos.y, currPos.z);
                    if (b === BlockType.AIR) break;
                    if (b === BlockType.BEDROCK || b === BlockType.OBSIDIAN) {
                        pushList.length = 0; // cannot push bedrock
                        break;
                    }
                    pushList.push(currPos.clone());
                    currPos.y += pistonDir.y;
                }

                if (pushList.length > 0) {
                    // Push blocks back-to-front
                    for (let i = pushList.length - 1; i >= 0; i--) {
                        const pos = pushList[i];
                        const bToMove = this.getBlock(pos.x, pos.y, pos.z);
                        this.setBlock(pos.x + pistonDir.x, pos.y + pistonDir.y, pos.z + pistonDir.z, bToMove);
                        this.setRedstonePower(pos.x + pistonDir.x, pos.y + pistonDir.y, pos.z + pistonDir.z, this.getRedstonePower(pos.x, pos.y, pos.z));
                    }
                    this.setBlock(checkX, checkY, checkZ, BlockType.PLANKS); // Represent extended piston shaft
                } else if (frontBlock === BlockType.AIR) {
                    this.setBlock(checkX, checkY, checkZ, BlockType.PLANKS); // piston arm
                }
            }
        } else {
            // Retract
            if (frontBlock === BlockType.PLANKS) {
                this.setBlock(checkX, checkY, checkZ, BlockType.AIR); // Remove piston arm
                if (type === BlockType.STICKY_PISTON) {
                    // Pull block back
                    const pullX = checkX + pistonDir.x;
                    const pullY = checkY + pistonDir.y;
                    const pullZ = checkZ + pistonDir.z;
                    if (this.isValidCoord(pullX, pullY, pullZ)) {
                        const blockToPull = this.getBlock(pullX, pullY, pullZ);
                        if (blockToPull !== BlockType.AIR && blockToPull !== BlockType.BEDROCK) {
                            this.setBlock(checkX, checkY, checkZ, blockToPull);
                            this.setBlock(pullX, pullY, pullZ, BlockType.AIR);
                        }
                    }
                }
            }
        }
    }
}
