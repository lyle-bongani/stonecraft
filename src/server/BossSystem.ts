// src/server/BossSystem.ts

import { Vector3 } from "../common/Math";

export enum BossType {
    STONE_GUARDIAN = "stone_guardian",
    SKELETON_KING = "skeleton_king",
    CAVE_BEAST = "cave_beast",
    ANCIENT_DRAGON = "ancient_dragon"
}

export interface BossState {
    id: string;
    type: BossType;
    position: Vector3;
    health: number;
    maxHealth: number;
    phase: number;
    attackCooldown: number;
    dead: boolean;
}

export class BossSystem {
    static spawnBoss(id: string, type: BossType, pos: Vector3): BossState {
        let maxHealth = 100;
        if (type === BossType.ANCIENT_DRAGON) maxHealth = 400;
        else if (type === BossType.SKELETON_KING) maxHealth = 200;

        return {
            id,
            type,
            position: pos.clone(),
            health: maxHealth,
            maxHealth,
            phase: 1,
            attackCooldown: 0,
            dead: false
        };
    }

    static takeDamage(boss: BossState, damage: number): void {
        if (boss.dead) return;
        boss.health -= damage;
        if (boss.health <= 0) {
            boss.health = 0;
            boss.dead = true;
        } else {
            // Check phases
            const healthPct = boss.health / boss.maxHealth;
            if (healthPct < 0.5 && boss.phase === 1) {
                boss.phase = 2;
                console.log(`[BossSystem] ${boss.type} entered Phase 2!`);
            }
        }
    }

    static getAttackDamage(boss: BossState): number {
        let damage = 4;
        if (boss.type === BossType.ANCIENT_DRAGON) {
            damage = boss.phase === 2 ? 12 : 8; // higher damage in phase 2
        } else if (boss.type === BossType.SKELETON_KING) {
            damage = boss.phase === 2 ? 8 : 5;
        }
        return damage;
    }
}
