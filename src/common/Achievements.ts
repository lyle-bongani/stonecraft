// src/common/Achievements.ts

export enum AchievementCategory {
    EXPLORATION = "exploration",
    BUILDING = "building",
    COMBAT = "combat",
    FARMING = "farming",
    MINING = "mining",
    BOSSES = "bosses",
    TRADING = "trading"
}

export interface Achievement {
    id: string;
    title: string;
    description: string;
    category: AchievementCategory;
    xpReward: number;
}

export const ACHIEVEMENTS: Achievement[] = [];

// Helper to populate achievements programmatically to reach 100+ efficiently without code bloat
const categories = Object.values(AchievementCategory);
const titles = {
    [AchievementCategory.EXPLORATION]: [
        "First Steps", "Wanderlust", "Cartographer", "Biomes Galore", "Cave Crawler",
        "Nether Bound", "End Game", "Void Walker", "Ancient Seeker", "Mountain Climber",
        "Deep Diver", "Desert Storm", "Lava Swimmer", "Island Hopper", "Secret Finder"
    ],
    [AchievementCategory.BUILDING]: [
        "Homestead", "Architect", "Skyscraper", "Interior Designer", "Fortress",
        "Castle Keep", "Piston Power", "Automation Master", "Door Opener", "Sign Writer",
        "Fenced In", "Light up the Night", "Decorative Touch", "Shelf Stacker", "Statue Builder"
    ],
    [AchievementCategory.COMBAT]: [
        "Monster Hunter", "First Blood", "Deadeye", "Shield Bash", "Critical Strike",
        "Combustion Survivor", "Bulls-eye", "Sword Master", "Armor Up", "Invincible",
        "Knockback King", "Double Kill", "Bounty Hunter", "Arena Champion", "War Hero"
    ],
    [AchievementCategory.FARMING]: [
        "Green Thumb", "Seed Sower", "Bumper Crop", "Water Irrigator", "Bone Mealer",
        "Animal Breeder", "Baker", "Apple Picker", "Potato Farmer", "Beetroot Enthusiast",
        "Shearer", "Cow Milker", "Egg Collector", "Feeder", "Growth Master"
    ],
    [AchievementCategory.MINING]: [
        "Strike Coal", "Iron Age", "Golden Opportunity", "Diamond Collector", "Redstone Engineer",
        "Bedrock Bottom", "Obsidian Miner", "Copper Smelter", "Emerald Finder", "Gravel Shoveler",
        "Clay Collector", "Stone Mason", "Deepslate Miner", "Lapis Lazuli", "Loot Raider"
    ],
    [AchievementCategory.BOSSES]: [
        "Guardian Slayer", "King Fall", "Beast Tamer", "Dragon Slayer", "First Phase Done",
        "No Damage Boss", "Legendary Loot", "Phase Two Survivor", "Ancient Dragon Banisher", "Stone Crusher"
    ],
    [AchievementCategory.TRADING]: [
        "First Deal", "Emerald rich", "Barter King", "Blacksmith Friend", "Librarian Trade",
        "Cleric Boon", "Fisherman Catch", "Reputation Max", "Discount Hunter", "Rare Merchant"
    ]
};

// Fill in unique achievements programmatically to hit 100+
for (const cat of categories) {
    const list = titles[cat] || [];
    list.forEach((title, index) => {
        ACHIEVEMENTS.push({
            id: `${cat}_${index + 1}`,
            title,
            description: `Unlock the ${title} milestone in the ${cat} category.`,
            category: cat,
            xpReward: 50 + (index * 10)
        });
    });
}

// Add a few more to comfortably exceed 100
for (let i = ACHIEVEMENTS.length; i < 105; i++) {
    ACHIEVEMENTS.push({
        id: `extra_milestone_${i}`,
        title: `Voxel Veteran ${i - 90}`,
        description: `Perform legendary feats in the voxel sandbox realm.`,
        category: AchievementCategory.EXPLORATION,
        xpReward: 500
    });
}
