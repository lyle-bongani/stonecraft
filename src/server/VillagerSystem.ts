// src/server/VillagerSystem.ts

import { Vector3 } from "../common/Math";
import { BlockType } from "../common/Blocks";

export enum VillagerProfession {
    FARMER = "farmer",
    BLACKSMITH = "blacksmith",
    FISHERMAN = "fisherman",
    LIBRARIAN = "librarian",
    CLERIC = "cleric"
}

export interface TradeOffer {
    id: string;
    inputItem: string | BlockType;
    inputCount: number;
    outputItem: string | BlockType;
    outputCount: number;
    maxUses: number;
    uses: number;
}

export interface VillagerState {
    id: string;
    profession: VillagerProfession;
    position: Vector3;
    reputation: number;
    homePos: Vector3;
    workstationPos: Vector3;
    schedule: "sleep" | "work" | "wander";
    tradeOffers: TradeOffer[];
}

export class VillagerSystem {
    static createVillager(id: string, profession: VillagerProfession, home: Vector3): VillagerState {
        return {
            id,
            profession,
            position: home.clone(),
            reputation: 0,
            homePos: home.clone(),
            workstationPos: home.clone().add(new Vector3(4, 0, 4)),
            schedule: "wander",
            tradeOffers: this.generateTradeOffers(profession)
        };
    }

    private static generateTradeOffers(profession: VillagerProfession): TradeOffer[] {
        const offers: TradeOffer[] = [];
        switch (profession) {
            case VillagerProfession.FARMER:
                offers.push({ id: "t1", inputItem: "wheat", inputCount: 20, outputItem: "emerald", outputCount: 1, maxUses: 12, uses: 0 });
                offers.push({ id: "t2", inputItem: "emerald", inputCount: 1, outputItem: "bread", outputCount: 4, maxUses: 12, uses: 0 });
                break;
            case VillagerProfession.BLACKSMITH:
                offers.push({ id: "t1", inputItem: "coal", inputCount: 15, outputItem: "emerald", outputCount: 1, maxUses: 16, uses: 0 });
                offers.push({ id: "t2", inputItem: "emerald", inputCount: 8, outputItem: "iron_pickaxe", outputCount: 1, maxUses: 6, uses: 0 });
                break;
            case VillagerProfession.LIBRARIAN:
                offers.push({ id: "t1", inputItem: "paper", inputCount: 24, outputItem: "emerald", outputCount: 1, maxUses: 12, uses: 0 });
                offers.push({ id: "t2", inputItem: "emerald", inputCount: 5, outputItem: "book", outputCount: 1, maxUses: 12, uses: 0 });
                break;
            case VillagerProfession.FISHERMAN:
                offers.push({ id: "t1", inputItem: "fish", inputCount: 15, outputItem: "emerald", outputCount: 1, maxUses: 16, uses: 0 });
                break;
            case VillagerProfession.CLERIC:
                offers.push({ id: "t1", inputItem: "rotten_flesh", inputCount: 32, outputItem: "emerald", outputCount: 1, maxUses: 12, uses: 0 });
                offers.push({ id: "t2", inputItem: "emerald", inputCount: 3, outputItem: "redstone_dust", outputCount: 2, maxUses: 12, uses: 0 });
                break;
        }
        return offers;
    }

    static tickVillager(v: VillagerState, time: number): void {
        // Daily schedule based on server time (0 to 24000)
        // 0-12000 is day, 12000-24000 is night
        if (time > 12000 && time < 23000) {
            v.schedule = "sleep";
            v.position.copy(v.homePos); // go home to bed
        } else if (time >= 2000 && time < 9000) {
            v.schedule = "work";
            v.position.copy(v.workstationPos); // work at job site
        } else {
            v.schedule = "wander";
            // wander slightly around home
            const angle = Math.random() * Math.PI * 2;
            v.position.set(
                v.homePos.x + Math.cos(angle) * 3,
                v.homePos.y,
                v.homePos.z + Math.sin(angle) * 3
            );
        }
    }

    static getDiscountedPrice(offer: TradeOffer, reputation: number): number {
        // high reputation gives discount
        const discount = Math.min(offer.inputCount - 1, Math.floor(reputation / 10));
        return Math.max(1, offer.inputCount - discount);
    }
}
