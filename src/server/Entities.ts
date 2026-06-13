// src/server/Entities.ts

import { MobType } from "../common/NetworkProtocol";
import { Vector3, AABB } from "../common/Math";
import { moveEntity } from "../common/Physics";
import { BlockType } from "../common/Blocks";
import { VillagerProfession, VillagerState, VillagerSystem } from "./VillagerSystem";
import { BossType, BossState, BossSystem } from "./BossSystem";

export interface PlayerUpdateState {
    position: Vector3;
    dead: boolean;
    takeDamage?: (amount: number) => void;
}

export abstract class Entity {
    public id: string;
    public type: MobType;
    public position: Vector3;
    public velocity: Vector3 = new Vector3(0, 0, 0);
    public yaw: number = 0;
    public pitch: number = 0;
    public health: number;
    public maxHealth: number;
    public size: Vector3;
    public onGround: boolean = false;
    public dead: boolean = false;
    public dimension: "overworld" | "nether" | "end" = "overworld";
    public isOnFire: boolean = false;

    constructor(id: string, type: MobType, pos: Vector3, maxHealth: number, size: Vector3) {
        this.id = id;
        this.type = type;
        this.position = pos.clone();
        this.maxHealth = maxHealth;
        this.health = maxHealth;
        this.size = size.clone();
    }

    takeDamage(amount: number): void {
        this.health -= amount;
        if (this.health <= 0) {
            this.health = 0;
            this.dead = true;
        }
    }

    abstract update(
        tickCount: number,
        getBlock: (x: number, y: number, z: number) => BlockType,
        players: Map<string, PlayerUpdateState>,
        spawnProjectile: (e: Entity) => void,
        lightLevel: number,
        worldTime: number
    ): void;

    /**
     * Standard physics integration with voxel bounds
     */
    applyPhysics(getBlock: (x: number, y: number, z: number) => BlockType): void {
        if (this.dead) return;

        // Apply gravity
        this.velocity.y -= 0.08; // blocks/tick^2
        if (this.velocity.y < -0.8) this.velocity.y = -0.8; // terminal velocity

        // Integrate movement using swept collision
        const res = moveEntity(this.position, this.velocity, this.size, getBlock);
        this.position.copy(res.newPosition);
        this.velocity.copy(res.newVelocity);
        this.onGround = res.onGround;
    }
}

/**
 * Passive Sheep Mob
 */
export class Sheep extends Entity {
    private wanderTimer: number = 0;

    constructor(id: string, pos: Vector3) {
        super(id, MobType.SHEEP, pos, 8, new Vector3(0.9, 1.3, 0.9));
    }

    update(
        tickCount: number,
        getBlock: (x: number, y: number, z: number) => BlockType,
        players: Map<string, PlayerUpdateState>,
        spawnProjectile: (e: Entity) => void,
        lightLevel: number,
        worldTime: number
    ): void {
        this.applyPhysics(getBlock);

        // Wander AI
        this.wanderTimer--;
        if (this.wanderTimer <= 0) {
            this.wanderTimer = 40 + Math.floor(Math.random() * 80);
            if (Math.random() > 0.4) {
                // Change direction
                this.yaw = Math.random() * Math.PI * 2;
                const speed = 0.05;
                this.velocity.x = Math.cos(this.yaw) * speed;
                this.velocity.z = Math.sin(this.yaw) * speed;

                // Occasional jump
                if (this.onGround && Math.random() > 0.7) {
                    this.velocity.y = 0.35;
                }
            } else {
                this.velocity.x = 0;
                this.velocity.z = 0;
            }
        }
    }
}

/**
 * Hostile Zombie Mob
 */
export class Zombie extends Entity {
    constructor(id: string, pos: Vector3) {
        super(id, MobType.ZOMBIE, pos, 20, new Vector3(0.6, 1.8, 0.6));
    }

    update(
        tickCount: number,
        getBlock: (x: number, y: number, z: number) => BlockType,
        players: Map<string, PlayerUpdateState>,
        spawnProjectile: (e: Entity) => void,
        lightLevel: number,
        worldTime: number
    ): void {
        if (this.dead) return;
        this.applyPhysics(getBlock);

        // Sunlight burning logic
        const skylight = (lightLevel >> 4) & 0x0F;
        const isDay = worldTime >= 0 && worldTime < 12000;
        const currentBlock = getBlock(Math.floor(this.position.x), Math.floor(this.position.y), Math.floor(this.position.z));
        if (this.dimension === "overworld" && isDay && skylight >= 10 && currentBlock !== BlockType.WATER) {
            this.isOnFire = true;
            if (tickCount % 20 === 0) {
                this.takeDamage(1);
            }
        } else {
            this.isOnFire = false;
        }

        // Find nearest player
        let target: Vector3 | null = null;
        let minDist = 16.0; // detection range

        for (const [_, p] of players) {
            if (p.dead) continue;
            const dist = this.position.distance(p.position);
            if (dist < minDist) {
                minDist = dist;
                target = p.position;
            }
        }

        if (target) {
            // Path towards target
            const dirX = target.x - this.position.x;
            const dirZ = target.z - this.position.z;
            this.yaw = Math.atan2(dirZ, dirX);

            const speed = 0.08;
            this.velocity.x = Math.cos(this.yaw) * speed;
            this.velocity.z = Math.sin(this.yaw) * speed;

            // Jump if hitting a wall/obstacle
            if (this.onGround) {
                // Check if block in front is solid
                const frontX = Math.floor(this.position.x + Math.cos(this.yaw) * 0.8);
                const frontZ = Math.floor(this.position.z + Math.sin(this.yaw) * 0.8);
                const frontY = Math.floor(this.position.y);
                const blockAhead = getBlock(frontX, frontY, frontZ);
                const blockAbove = getBlock(frontX, frontY + 1, frontZ);

                if (blockAhead !== BlockType.AIR && blockAbove === BlockType.AIR) {
                    this.velocity.y = 0.35; // jump up 1 block
                }
            }
        } else {
            // Idle wander
            if (Math.random() < 0.02) {
                this.yaw = Math.random() * Math.PI * 2;
                this.velocity.x = Math.cos(this.yaw) * 0.03;
                this.velocity.z = Math.sin(this.yaw) * 0.03;
            }
        }
    }
}

/**
 * Hostile Shooting Skeleton
 */
export class Skeleton extends Entity {
    private shootCooldown: number = 0;

    constructor(id: string, pos: Vector3) {
        super(id, MobType.SKELETON, pos, 20, new Vector3(0.6, 1.8, 0.6));
    }

    update(
        tickCount: number,
        getBlock: (x: number, y: number, z: number) => BlockType,
        players: Map<string, PlayerUpdateState>,
        spawnProjectile: (e: Entity) => void,
        lightLevel: number,
        worldTime: number
    ): void {
        if (this.dead) return;
        this.applyPhysics(getBlock);

        // Sunlight burning logic
        const skylight = (lightLevel >> 4) & 0x0F;
        const isDay = worldTime >= 0 && worldTime < 12000;
        const currentBlock = getBlock(Math.floor(this.position.x), Math.floor(this.position.y), Math.floor(this.position.z));
        if (this.dimension === "overworld" && isDay && skylight >= 10 && currentBlock !== BlockType.WATER) {
            this.isOnFire = true;
            if (tickCount % 20 === 0) {
                this.takeDamage(1);
            }
        } else {
            this.isOnFire = false;
        }

        let target: Vector3 | null = null;
        let minDist = 18.0;

        for (const [_, p] of players) {
            if (p.dead) continue;
            const dist = this.position.distance(p.position);
            if (dist < minDist) {
                minDist = dist;
                target = p.position;
            }
        }

        if (target) {
            const dirX = target.x - this.position.x;
            const dirY = target.y - this.position.y;
            const dirZ = target.z - this.position.z;
            const dist2D = Math.sqrt(dirX * dirX + dirZ * dirZ);
            this.yaw = Math.atan2(dirZ, dirX);
            this.pitch = -Math.atan2(dirY, dist2D);

            const speed = 0.06;

            if (minDist > 10) {
                // Get closer
                this.velocity.x = Math.cos(this.yaw) * speed;
                this.velocity.z = Math.sin(this.yaw) * speed;
            } else if (minDist < 6) {
                // Back away
                this.velocity.x = -Math.cos(this.yaw) * speed;
                this.velocity.z = -Math.sin(this.yaw) * speed;
            } else {
                // Stand ground and shoot
                this.velocity.x = 0;
                this.velocity.z = 0;
            }

            // Shoot arrow
            if (this.shootCooldown > 0) {
                this.shootCooldown--;
            } else {
                this.shootCooldown = 40 + Math.floor(Math.random() * 20); // ~2-3 seconds
                const arrowPos = new Vector3(this.position.x, this.position.y + 1.4, this.position.z);
                const arrowVel = new Vector3(
                    Math.cos(this.yaw) * 0.4,
                    -Math.sin(this.pitch) * 0.4 + 0.05, // slightly upwards
                    Math.sin(this.yaw) * 0.4
                );
                const arrow = new ArrowProjectile(
                    `arrow_${Date.now()}_${Math.random()}`,
                    arrowPos,
                    arrowVel
                );
                spawnProjectile(arrow);
            }
        }
    }
}

/**
 * Hostile Exploding Creeper Mob
 */
export class Creeper extends Entity {
    public fuseCount: number = 0;
    public isHissing: boolean = false;

    constructor(id: string, pos: Vector3) {
        super(id, MobType.CREEPER, pos, 20, new Vector3(0.6, 1.8, 0.6));
    }

    update(
        tickCount: number,
        getBlock: (x: number, y: number, z: number) => BlockType,
        players: Map<string, PlayerUpdateState>,
        spawnProjectile: (e: Entity) => void,
        lightLevel: number,
        worldTime: number
    ): void {
        if (this.dead) return;
        this.applyPhysics(getBlock);

        let target: Vector3 | null = null;
        let minDist = 16.0;

        for (const [_, p] of players) {
            if (p.dead) continue;
            const dist = this.position.distance(p.position);
            if (dist < minDist) {
                minDist = dist;
                target = p.position;
            }
        }

        if (target) {
            const dirX = target.x - this.position.x;
            const dirZ = target.z - this.position.z;
            this.yaw = Math.atan2(dirZ, dirX);

            if (minDist > 2.5) {
                this.isHissing = false;
                if (this.fuseCount > 0) this.fuseCount--;

                // Move closer
                const speed = 0.08;
                this.velocity.x = Math.cos(this.yaw) * speed;
                this.velocity.z = Math.sin(this.yaw) * speed;
            } else {
                // Lock and detonate
                this.velocity.x = 0;
                this.velocity.z = 0;
                this.isHissing = true;
                this.fuseCount++;
            }
        } else {
            this.isHissing = false;
            if (this.fuseCount > 0) this.fuseCount--;
        }
    }
}

/**
 * Gravity-affected arrow projectile
 */
export class ArrowProjectile extends Entity {
    private lifeTicks = 200; // 10s lifetime

    constructor(id: string, pos: Vector3, vel: Vector3) {
        super(id, MobType.ARROW_PROJECTILE, pos, 1, new Vector3(0.3, 0.3, 0.3));
        this.velocity.copy(vel);
    }

    update(
        tickCount: number,
        getBlock: (x: number, y: number, z: number) => BlockType,
        players: Map<string, PlayerUpdateState>,
        spawnProjectile: (e: Entity) => void,
        lightLevel: number,
        worldTime: number
    ): void {
        this.lifeTicks--;
        if (this.lifeTicks <= 0) {
            this.dead = true;
            return;
        }

        // Projectiles use simple gravity
        this.velocity.y -= 0.03;

        // Swept collisons
        const res = moveEntity(this.position, this.velocity, this.size, getBlock);
        this.position.copy(res.newPosition);
        this.velocity.copy(res.newVelocity);

        // Check if stuck in a wall or hit the ground
        if (res.collidedX || res.collidedZ || res.onGround) {
            this.dead = true; // arrow breaks/drops
            return;
        }

        // Check player hits
        for (const [_, p] of players) {
            if (p.dead) continue;
            const dist = this.position.distance(p.position);
            if (dist < 1.0) {
                // Hit player!
                p.takeDamage?.(4); // 2 hearts
                this.dead = true;
                break;
            }
        }
    }
}

/**
 * Passive Pig Mob (supports breeding)
 */
export class Pig extends Entity {
    private wanderTimer: number = 0;
    public loveTimer: number = 0; // timer for breeding
    public isBaby: boolean = false;
    public growthTimer: number = 0;

    constructor(id: string, pos: Vector3, isBaby: boolean = false) {
        super(id, MobType.PIG, pos, 10, isBaby ? new Vector3(0.45, 0.45, 0.45) : new Vector3(0.9, 0.9, 0.9));
        this.isBaby = isBaby;
    }

    update(
        tickCount: number,
        getBlock: (x: number, y: number, z: number) => BlockType,
        players: Map<string, PlayerUpdateState>,
        spawnProjectile: (e: Entity) => void,
        lightLevel: number,
        worldTime: number
    ): void {
        this.applyPhysics(getBlock);

        if (this.isBaby) {
            this.growthTimer++;
            if (this.growthTimer > 6000) { // grows up in 5 minutes
                this.isBaby = false;
                this.size.set(0.9, 0.9, 0.9);
            }
        }

        if (this.loveTimer > 0) this.loveTimer--;

        // Wander AI
        this.wanderTimer--;
        if (this.wanderTimer <= 0) {
            this.wanderTimer = 60 + Math.floor(Math.random() * 80);
            if (Math.random() > 0.3) {
                this.yaw = Math.random() * Math.PI * 2;
                const speed = this.isBaby ? 0.08 : 0.04; // babies run faster
                this.velocity.x = Math.cos(this.yaw) * speed;
                this.velocity.z = Math.sin(this.yaw) * speed;
                if (this.onGround && Math.random() > 0.8) {
                    this.velocity.y = 0.35;
                }
            } else {
                this.velocity.x = 0;
                this.velocity.z = 0;
            }
        }
    }
}

/**
 * Passive Villager Mob
 */
export class Villager extends Entity {
    public profession: VillagerProfession;
    public reputation: number = 0;
    public homePos: Vector3;
    public workstationPos: Vector3;
    public schedule: "sleep" | "work" | "wander" = "wander";
    public tradeOffers: any[] = [];
    private wanderTimer: number = 0;

    constructor(id: string, pos: Vector3, profession: VillagerProfession = VillagerProfession.FARMER) {
        super(id, MobType.VILLAGER, pos, 20, new Vector3(0.6, 1.8, 0.6));
        this.profession = profession;
        this.homePos = pos.clone();
        this.workstationPos = pos.clone().add(new Vector3(3, 0, 3));
        const state = VillagerSystem.createVillager(id, profession, pos);
        this.tradeOffers = state.tradeOffers;
    }

    update(
        tickCount: number,
        getBlock: (x: number, y: number, z: number) => BlockType,
        players: Map<string, PlayerUpdateState>,
        spawnProjectile: (e: Entity) => void,
        lightLevel: number,
        worldTime: number
    ): void {
        this.applyPhysics(getBlock);

        // Run villager schedule using current server time approximation
        // (approximate time of day using tickCount % 24000)
        const timeOfDay = tickCount % 24000;
        
        if (timeOfDay > 12000 && timeOfDay < 23000) {
            this.schedule = "sleep";
            // Head home
            const dir = this.homePos.clone().sub(this.position);
            if (dir.length() > 1) {
                const scaledDir = dir.normalize().scale(0.06);
                this.velocity.x = scaledDir.x;
                this.velocity.z = scaledDir.z;
                this.yaw = Math.atan2(scaledDir.z, scaledDir.x);
            } else {
                this.velocity.x = 0;
                this.velocity.z = 0;
            }
        } else if (timeOfDay >= 2000 && timeOfDay < 9000) {
            this.schedule = "work";
            // Head to workstation
            const dir = this.workstationPos.clone().sub(this.position);
            if (dir.length() > 1) {
                const scaledDir = dir.normalize().scale(0.05);
                this.velocity.x = scaledDir.x;
                this.velocity.z = scaledDir.z;
                this.yaw = Math.atan2(scaledDir.z, scaledDir.x);
            } else {
                this.velocity.x = 0;
                this.velocity.z = 0;
            }
        } else {
            this.schedule = "wander";
            // Wander AI
            this.wanderTimer--;
            if (this.wanderTimer <= 0) {
                this.wanderTimer = 80 + Math.floor(Math.random() * 80);
                if (Math.random() > 0.4) {
                    this.yaw = Math.random() * Math.PI * 2;
                    this.velocity.x = Math.cos(this.yaw) * 0.04;
                    this.velocity.z = Math.sin(this.yaw) * 0.04;
                } else {
                    this.velocity.x = 0;
                    this.velocity.z = 0;
                }
            }
        }
    }
}

/**
 * Stone Guardian Mini Boss
 */
export class StoneGuardian extends Entity {
    public phase: number = 1;
    private attackCooldown: number = 0;

    constructor(id: string, pos: Vector3) {
        super(id, MobType.STONE_GUARDIAN, pos, 100, new Vector3(1.2, 2.4, 1.2)); // Large size
    }

    update(
        tickCount: number,
        getBlock: (x: number, y: number, z: number) => BlockType,
        players: Map<string, PlayerUpdateState>,
        spawnProjectile: (e: Entity) => void,
        lightLevel: number,
        worldTime: number
    ): void {
        this.applyPhysics(getBlock);

        // Phase check
        if (this.health < this.maxHealth * 0.5 && this.phase === 1) {
            this.phase = 2;
            console.log("[Boss] Stone Guardian entered Phase 2! Attacks deal double knockback and move faster.");
        }

        // AI targets nearest player
        let target: PlayerUpdateState | null = null;
        let minDist = 20.0;

        for (const [_, p] of players) {
            if (p.dead) continue;
            const dist = this.position.distance(p.position);
            if (dist < minDist) {
                minDist = dist;
                target = p;
            }
        }

        if (target) {
            const dirX = target.position.x - this.position.x;
            const dirZ = target.position.z - this.position.z;
            this.yaw = Math.atan2(dirZ, dirX);

            const speed = this.phase === 2 ? 0.06 : 0.03; // moves faster in Phase 2
            this.velocity.x = Math.cos(this.yaw) * speed;
            this.velocity.z = Math.sin(this.yaw) * speed;

            // Attack player
            if (this.attackCooldown > 0) {
                this.attackCooldown--;
            } else if (minDist < 2.2) {
                this.attackCooldown = this.phase === 2 ? 30 : 50; // faster attacks in Phase 2
                target.takeDamage?.(this.phase === 2 ? 8 : 5);
            }
        } else {
            this.velocity.x = 0;
            this.velocity.z = 0;
        }
    }
}

/**
 * Skeleton King Mini Boss
 */
export class SkeletonKing extends Entity {
    public phase: number = 1;
    private attackCooldown: number = 0;
    private summonCooldown: number = 200;

    constructor(id: string, pos: Vector3) {
        super(id, MobType.SKELETON_KING, pos, 200, new Vector3(0.8, 2.2, 0.8));
    }

    update(
        tickCount: number,
        getBlock: (x: number, y: number, z: number) => BlockType,
        players: Map<string, PlayerUpdateState>,
        spawnProjectile: (e: Entity) => void,
        lightLevel: number,
        worldTime: number
    ): void {
        this.applyPhysics(getBlock);

        if (this.health < this.maxHealth * 0.5 && this.phase === 1) {
            this.phase = 2;
            console.log("[Boss] Skeleton King entered Phase 2! Shoots faster and summons reinforcements.");
        }

        let target: PlayerUpdateState | null = null;
        let minDist = 25.0;

        for (const [_, p] of players) {
            if (p.dead) continue;
            const dist = this.position.distance(p.position);
            if (dist < minDist) {
                minDist = dist;
                target = p;
            }
        }

        if (target) {
            const dirX = target.position.x - this.position.x;
            const dirY = target.position.y - this.position.y;
            const dirZ = target.position.z - this.position.z;
            this.yaw = Math.atan2(dirZ, dirX);
            this.pitch = -Math.atan2(dirY, Math.sqrt(dirX*dirX + dirZ*dirZ));

            // Keep distance and shoot
            if (minDist > 12) {
                this.velocity.x = Math.cos(this.yaw) * 0.05;
                this.velocity.z = Math.sin(this.yaw) * 0.05;
            } else if (minDist < 6) {
                this.velocity.x = -Math.cos(this.yaw) * 0.05;
                this.velocity.z = -Math.sin(this.yaw) * 0.05;
            } else {
                this.velocity.x = 0;
                this.velocity.z = 0;
            }

            // Shoot arrows
            if (this.attackCooldown > 0) {
                this.attackCooldown--;
            } else {
                this.attackCooldown = this.phase === 2 ? 20 : 35;
                const arrowPos = new Vector3(this.position.x, this.position.y + 1.6, this.position.z);
                const arrowVel = new Vector3(
                    Math.cos(this.yaw) * 0.45,
                    -Math.sin(this.pitch) * 0.45 + 0.05,
                    Math.sin(this.yaw) * 0.45
                );
                const arrow = new ArrowProjectile(`sk_arrow_${Date.now()}_${Math.random()}`, arrowPos, arrowVel);
                spawnProjectile(arrow);
            }
        } else {
            this.velocity.x = 0;
            this.velocity.z = 0;
        }
    }
}

/**
 * Cave Beast Mini Boss
 */
export class CaveBeast extends Entity {
    public phase: number = 1;
    private attackCooldown: number = 0;

    constructor(id: string, pos: Vector3) {
        super(id, MobType.CAVE_BEAST, pos, 120, new Vector3(1.0, 1.4, 1.0));
    }

    update(
        tickCount: number,
        getBlock: (x: number, y: number, z: number) => BlockType,
        players: Map<string, PlayerUpdateState>,
        spawnProjectile: (e: Entity) => void,
        lightLevel: number,
        worldTime: number
    ): void {
        this.applyPhysics(getBlock);

        if (this.health < this.maxHealth * 0.5 && this.phase === 1) {
            this.phase = 2;
            console.log("[Boss] Cave Beast entered Phase 2! Attacks and charges with absolute fury.");
        }

        let target: PlayerUpdateState | null = null;
        let minDist = 20.0;

        for (const [_, p] of players) {
            if (p.dead) continue;
            const dist = this.position.distance(p.position);
            if (dist < minDist) {
                minDist = dist;
                target = p;
            }
        }

        if (target) {
            const dirX = target.position.x - this.position.x;
            const dirZ = target.position.z - this.position.z;
            this.yaw = Math.atan2(dirZ, dirX);

            // Fast charge speed
            const speed = this.phase === 2 ? 0.12 : 0.08;
            this.velocity.x = Math.cos(this.yaw) * speed;
            this.velocity.z = Math.sin(this.yaw) * speed;

            // Attack player with heavy knockback
            if (this.attackCooldown > 0) {
                this.attackCooldown--;
            } else if (minDist < 2.0) {
                this.attackCooldown = 30;
                target.takeDamage?.(this.phase === 2 ? 10 : 6);
            }
        } else {
            this.velocity.x = 0;
            this.velocity.z = 0;
        }
    }
}

/**
 * Ancient Dragon Main Boss
 */
export class AncientDragon extends Entity {
    public phase: number = 1;
    private attackCooldown: number = 0;

    constructor(id: string, pos: Vector3) {
        super(id, MobType.ANCIENT_DRAGON, pos, 400, new Vector3(2.5, 2.5, 2.5));
        this.dimension = "end";
    }

    update(
        tickCount: number,
        getBlock: (x: number, y: number, z: number) => BlockType,
        players: Map<string, PlayerUpdateState>,
        spawnProjectile: (e: Entity) => void,
        lightLevel: number,
        worldTime: number
    ): void {
        // Flying entities ignore normal gravity and wall collisions
        if (this.health < this.maxHealth * 0.5 && this.phase === 1) {
            this.phase = 2;
            console.log("[Boss] Ancient Dragon entered Phase 2! Senses are hyper-reactive!");
        }

        let target: PlayerUpdateState | null = null;
        let minDist = 100.0;

        for (const [_, p] of players) {
            if (p.dead) continue;
            const dist = this.position.distance(p.position);
            if (dist < minDist) {
                minDist = dist;
                target = p;
            }
        }

        // Hover around the center End Island, periodically swooping down on the nearest player
        if (target) {
            const dest = target.position.clone();
            // In Phase 2, swoops much lower and attacks with dragon fireballs (simulated via projectiles)
            if (tickCount % 120 < 40) {
                dest.y += 12; // stay above
            }

            const dir = dest.sub(this.position);
            if (dir.length() > 0.1) {
                const scaledDir = dir.normalize().scale(this.phase === 2 ? 0.15 : 0.09);
                this.velocity.copy(scaledDir);
            }

            this.yaw = Math.atan2(this.velocity.z, this.velocity.x);
            this.pitch = -Math.atan2(this.velocity.y, Math.sqrt(this.velocity.x*this.velocity.x + this.velocity.z*this.velocity.z));

            // Move position directly (flying physics)
            this.position.copy(this.position.add(this.velocity));

            // Projectile/Explosive Fireballs
            if (this.attackCooldown > 0) {
                this.attackCooldown--;
            } else if (minDist < 30) {
                this.attackCooldown = this.phase === 2 ? 40 : 70;
                // Shoot a dragon fireball
                const arrowPos = new Vector3(this.position.x, this.position.y, this.position.z);
                const arrowVel = target.position.clone().sub(this.position).normalize().scale(0.4);
                const arrow = new ArrowProjectile(`dragon_fire_${Date.now()}_${Math.random()}`, arrowPos, arrowVel);
                spawnProjectile(arrow);
            }
        } else {
            // Circle center platform (0, 60, 0)
            const angle = (tickCount * 0.02) % (Math.PI * 2);
            const targetPos = new Vector3(Math.cos(angle) * 30, 65, Math.sin(angle) * 30);
            
            this.position.x += (targetPos.x - this.position.x) * 0.05;
            this.position.y += (targetPos.y - this.position.y) * 0.05;
            this.position.z += (targetPos.z - this.position.z) * 0.05;
            
            this.yaw = angle + Math.PI / 2;
        }
    }
}

