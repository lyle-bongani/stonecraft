// src/common/Quests.ts

export interface Quest {
    id: string;
    title: string;
    description: string;
    rewardXp: number;
    rewardEmeralds: number;
    rewardItem?: string;
    targetCount: number;
    currentCount: number;
    completed: boolean;
}

export interface LoreEntry {
    id: string;
    title: string;
    content: string;
    author: string;
}

export const LORE_BOOKS: LoreEntry[] = [
    {
        id: "lost_miner_journal",
        title: "Lost Miner's Journal",
        content: "Day 47: The caves run deeper than I ever imagined. The stone arches look like they were carved by hands, but not by ours. I found a blue crystal vein today. It hums when I get close. If I don't make it out, let my map guide the next explorer.",
        author: "Unknown Miner"
    },
    {
        id: "ancient_realm_chronicle",
        title: "Chronicles of the Ancient Realm",
        content: "Before the oceans filled, there was only the stone and the light. The Great Keep stood in the center of the world, guarding the gateway. Beware the Stone Guardian; it was built to keep the portal shut until the dragon's return.",
        author: "High Scholar Kael"
    },
    {
        id: "dragon_prophecy",
        title: "Liturgy of the Dragon",
        content: "When the sky turns obsidian and the portals flare crimson, the Ancient Dragon will awake. Only those clad in diamond armor and wielding enchanted bows can hope to withstand its fire. It hovers in the Void Realm, waiting.",
        author: "Void Priestess Vespera"
    }
];

export class QuestSystem {
    static getInitialQuests(): Quest[] {
        return [
            {
                id: "explore_caves",
                title: "Deep Descent",
                description: "Delve deep into the cave networks and mine 16 iron ores.",
                rewardXp: 100,
                rewardEmeralds: 5,
                targetCount: 16,
                currentCount: 0,
                completed: false
            },
            {
                id: "kill_monsters",
                title: "Village Shield",
                description: "Protect the villagers by defeating 10 hostile zombies.",
                rewardXp: 200,
                rewardEmeralds: 10,
                targetCount: 10,
                currentCount: 0,
                completed: false
            },
            {
                id: "defeat_guardian",
                title: "Ancient Guardian Slayer",
                description: "Locate the Ruins and destroy the Stone Guardian mini-boss.",
                rewardXp: 500,
                rewardEmeralds: 20,
                rewardItem: "diamond_sword",
                targetCount: 1,
                currentCount: 0,
                completed: false
            },
            {
                id: "village_trading",
                title: "Librarian's Request",
                description: "Complete 3 successful trades with a Librarian villager.",
                rewardXp: 150,
                rewardEmeralds: 8,
                targetCount: 3,
                currentCount: 0,
                completed: false
            }
        ];
    }

    static updateQuestProgress(quests: Quest[], questId: string, count: number): void {
        const quest = quests.find(q => q.id === questId);
        if (quest && !quest.completed) {
            quest.currentCount = Math.min(quest.targetCount, quest.currentCount + count);
            if (quest.currentCount >= quest.targetCount) {
                quest.completed = true;
            }
        }
    }
}
