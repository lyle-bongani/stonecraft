// src/common/Recipes.ts

import { BlockType } from "./Blocks";

export type ItemType = BlockType | string;

export interface InventoryItem {
    type: ItemType;
    count: number;
    durability?: number;
    maxDurability?: number;
}

// Custom (non-block) Items Registry
export const ITEMS = {
    STICK: "stick",
    COAL: "coal",
    IRON_INGOT: "iron_ingot",
    GOLD_INGOT: "gold_ingot",
    DIAMOND: "diamond",
    REDSTONE_DUST: "redstone_dust",
    SLIMEBALL: "slimeball",
    WHEAT_SEED: "wheat_seed",
    WHEAT: "wheat",
    BREAD: "bread",
    SUGAR: "sugar",
    NETHER_WART: "nether_wart",
    LEATHER: "leather",
    WOOL: "wool",
    FEATHER: "feather",
    STRING: "string",
    GOLD_NUGGET: "gold_nugget",
    IRON_NUGGET: "iron_nugget",

    // Tools
    WOOD_PICKAXE: "wood_pickaxe",
    WOOD_SWORD: "wood_sword",
    WOOD_AXE: "wood_axe",
    WOOD_SHOVEL: "wood_shovel",
    WOOD_HOE: "wood_hoe",

    STONE_PICKAXE: "stone_pickaxe",
    STONE_SWORD: "stone_sword",
    STONE_AXE: "stone_axe",
    STONE_SHOVEL: "stone_shovel",
    STONE_HOE: "stone_hoe",

    IRON_PICKAXE: "iron_pickaxe",
    IRON_SWORD: "iron_sword",
    IRON_AXE: "iron_axe",
    IRON_SHOVEL: "iron_shovel",
    IRON_HOE: "iron_hoe",

    GOLD_PICKAXE: "gold_pickaxe",
    GOLD_SWORD: "gold_sword",
    GOLD_AXE: "gold_axe",
    GOLD_SHOVEL: "gold_shovel",
    GOLD_HOE: "gold_hoe",

    DIAMOND_PICKAXE: "diamond_pickaxe",
    DIAMOND_SWORD: "diamond_sword",
    DIAMOND_AXE: "diamond_axe",
    DIAMOND_SHOVEL: "diamond_shovel",
    DIAMOND_HOE: "diamond_hoe",

    // Armor
    LEATHER_HELMET: "leather_helmet",
    LEATHER_CHESTPLATE: "leather_chestplate",
    LEATHER_LEGGINGS: "leather_leggings",
    LEATHER_BOOTS: "leather_boots",

    IRON_HELMET: "iron_helmet",
    IRON_CHESTPLATE: "iron_chestplate",
    IRON_LEGGINGS: "iron_leggings",
    IRON_BOOTS: "iron_boots",

    GOLD_HELMET: "gold_helmet",
    GOLD_CHESTPLATE: "gold_chestplate",
    GOLD_LEGGINGS: "gold_leggings",
    GOLD_BOOTS: "gold_boots",

    DIAMOND_HELMET: "diamond_helmet",
    DIAMOND_CHESTPLATE: "diamond_chestplate",
    DIAMOND_LEGGINGS: "diamond_leggings",
    DIAMOND_BOOTS: "diamond_boots",

    // Utility
    COMPASS: "compass",
    CLOCK: "clock",
    FISHING_ROD: "fishing_rod",
    SHEARS: "shears",
    SHIELD: "shield",
    BED: "bed",
    BUCKET: "bucket",
    LADDER: "ladder",
    FENCE: "fence",
    FENCE_GATE: "fence_gate",
    SIGN: "sign",
    ITEM_FRAME: "item_frame",

    // Food
    APPLE: "apple",
    CARROT: "carrot",
    POTATO: "potato",
    BAKED_POTATO: "baked_potato",
    STEAK: "steak",
    COOKED_CHICKEN: "cooked_chicken",
    FISH: "fish",
    GOLDEN_APPLE: "golden_apple",
    GOLDEN_CARROT: "golden_carrot",

    // Potions & Reagents
    GLASS_BOTTLE: "glass_bottle",
    WATER_BOTTLE: "water_bottle",
    AWKWARD_POTION: "awkward_potion",
    HEALING_POTION: "healing_potion",
    STRENGTH_POTION: "strength_potion",
    SPEED_POTION: "speed_potion",
    NIGHT_VISION_POTION: "night_vision_potion",
    FIRE_RESISTANCE_POTION: "fire_resistance_potion",
    WATER_BREATHING_POTION: "water_breathing_potion",
    REGENERATION_POTION: "regeneration_potion"
};

export interface CraftingRecipe {
    grid: (ItemType | null)[]; // 9-element array (3x3 grid) or 4-element array (2x2)
    gridWidth: number;          // 2 or 3
    result: InventoryItem;
}

export const CRAFTING_RECIPES: CraftingRecipe[] = [
    // --- BASIC ---
    {
        grid: [BlockType.OAK_LOG],
        gridWidth: 1,
        result: { type: BlockType.PLANKS, count: 4 }
    },
    {
        grid: [BlockType.PLANKS, BlockType.PLANKS],
        gridWidth: 1,
        result: { type: ITEMS.STICK, count: 4 }
    },
    {
        grid: [
            BlockType.PLANKS, BlockType.PLANKS,
            BlockType.PLANKS, BlockType.PLANKS
        ],
        gridWidth: 2,
        result: { type: BlockType.CRAFTING_TABLE, count: 1 }
    },
    {
        grid: [
            BlockType.COBBLESTONE, BlockType.COBBLESTONE, BlockType.COBBLESTONE,
            BlockType.COBBLESTONE, null,                 BlockType.COBBLESTONE,
            BlockType.COBBLESTONE, BlockType.COBBLESTONE, BlockType.COBBLESTONE
        ],
        gridWidth: 3,
        result: { type: BlockType.FURNACE, count: 1 }
    },
    {
        grid: [
            BlockType.PLANKS, BlockType.PLANKS, BlockType.PLANKS,
            BlockType.PLANKS, null,             BlockType.PLANKS,
            BlockType.PLANKS, BlockType.PLANKS, BlockType.PLANKS
        ],
        gridWidth: 3,
        result: { type: BlockType.CHEST, count: 1 }
    },
    {
        grid: [
            ITEMS.COAL,
            ITEMS.STICK
        ],
        gridWidth: 1,
        result: { type: BlockType.GLOWSTONE, count: 4 } // Glowstone doubles as torch block
    },
    {
        grid: [
            ITEMS.STICK, null,        ITEMS.STICK,
            ITEMS.STICK, ITEMS.STICK, ITEMS.STICK,
            ITEMS.STICK, null,        ITEMS.STICK
        ],
        gridWidth: 3,
        result: { type: ITEMS.LADDER, count: 3 }
    },
    {
        grid: [
            BlockType.PLANKS, ITEMS.STICK, BlockType.PLANKS,
            BlockType.PLANKS, ITEMS.STICK, BlockType.PLANKS
        ],
        gridWidth: 3,
        result: { type: ITEMS.FENCE, count: 3 }
    },
    {
        grid: [
            ITEMS.STICK, BlockType.PLANKS, ITEMS.STICK,
            ITEMS.STICK, BlockType.PLANKS, ITEMS.STICK
        ],
        gridWidth: 3,
        result: { type: ITEMS.FENCE_GATE, count: 1 }
    },
    {
        grid: [
            BlockType.PLANKS, BlockType.PLANKS, BlockType.PLANKS,
            BlockType.PLANKS, BlockType.PLANKS, BlockType.PLANKS,
            null,             ITEMS.STICK,      null
        ],
        gridWidth: 3,
        result: { type: ITEMS.SIGN, count: 3 }
    },
    {
        grid: [
            ITEMS.STICK, ITEMS.STICK,   ITEMS.STICK,
            ITEMS.STICK, ITEMS.LEATHER, ITEMS.STICK,
            ITEMS.STICK, ITEMS.STICK,   ITEMS.STICK
        ],
        gridWidth: 3,
        result: { type: ITEMS.ITEM_FRAME, count: 1 }
    },

    // --- WOODEN SET ---
    {
        grid: [
            BlockType.PLANKS, BlockType.PLANKS, BlockType.PLANKS,
            null,             ITEMS.STICK,      null,
            null,             ITEMS.STICK,      null
        ],
        gridWidth: 3,
        result: { type: ITEMS.WOOD_PICKAXE, count: 1, durability: 60, maxDurability: 60 }
    },
    {
        grid: [
            BlockType.PLANKS,
            BlockType.PLANKS,
            ITEMS.STICK
        ],
        gridWidth: 1,
        result: { type: ITEMS.WOOD_SWORD, count: 1, durability: 60, maxDurability: 60 }
    },
    {
        grid: [
            BlockType.PLANKS, BlockType.PLANKS,
            BlockType.PLANKS, ITEMS.STICK,
            null,             ITEMS.STICK
        ],
        gridWidth: 2,
        result: { type: ITEMS.WOOD_AXE, count: 1, durability: 60, maxDurability: 60 }
    },
    {
        grid: [
            BlockType.PLANKS,
            ITEMS.STICK,
            ITEMS.STICK
        ],
        gridWidth: 1,
        result: { type: ITEMS.WOOD_SHOVEL, count: 1, durability: 60, maxDurability: 60 }
    },
    {
        grid: [
            BlockType.PLANKS, BlockType.PLANKS,
            null,             ITEMS.STICK,
            null,             ITEMS.STICK
        ],
        gridWidth: 2,
        result: { type: ITEMS.WOOD_HOE, count: 1, durability: 60, maxDurability: 60 }
    },

    // --- STONE SET ---
    {
        grid: [
            BlockType.COBBLESTONE, BlockType.COBBLESTONE, BlockType.COBBLESTONE,
            null,                  ITEMS.STICK,           null,
            null,                  ITEMS.STICK,           null
        ],
        gridWidth: 3,
        result: { type: ITEMS.STONE_PICKAXE, count: 1, durability: 131, maxDurability: 131 }
    },
    {
        grid: [
            BlockType.COBBLESTONE,
            BlockType.COBBLESTONE,
            ITEMS.STICK
        ],
        gridWidth: 1,
        result: { type: ITEMS.STONE_SWORD, count: 1, durability: 131, maxDurability: 131 }
    },
    {
        grid: [
            BlockType.COBBLESTONE, BlockType.COBBLESTONE,
            BlockType.COBBLESTONE, ITEMS.STICK,
            null,                  ITEMS.STICK
        ],
        gridWidth: 2,
        result: { type: ITEMS.STONE_AXE, count: 1, durability: 131, maxDurability: 131 }
    },
    {
        grid: [
            BlockType.COBBLESTONE,
            ITEMS.STICK,
            ITEMS.STICK
        ],
        gridWidth: 1,
        result: { type: ITEMS.STONE_SHOVEL, count: 1, durability: 131, maxDurability: 131 }
    },
    {
        grid: [
            BlockType.COBBLESTONE, BlockType.COBBLESTONE,
            null,                  ITEMS.STICK,
            null,                  ITEMS.STICK
        ],
        gridWidth: 2,
        result: { type: ITEMS.STONE_HOE, count: 1, durability: 131, maxDurability: 131 }
    },

    // --- IRON SET ---
    {
        grid: [
            ITEMS.IRON_INGOT, ITEMS.IRON_INGOT, ITEMS.IRON_INGOT,
            null,             ITEMS.STICK,      null,
            null,             ITEMS.STICK,      null
        ],
        gridWidth: 3,
        result: { type: ITEMS.IRON_PICKAXE, count: 1, durability: 250, maxDurability: 250 }
    },
    {
        grid: [
            ITEMS.IRON_INGOT,
            ITEMS.IRON_INGOT,
            ITEMS.STICK
        ],
        gridWidth: 1,
        result: { type: ITEMS.IRON_SWORD, count: 1, durability: 250, maxDurability: 250 }
    },
    {
        grid: [
            ITEMS.IRON_INGOT, ITEMS.IRON_INGOT,
            ITEMS.IRON_INGOT, ITEMS.STICK,
            null,             ITEMS.STICK
        ],
        gridWidth: 2,
        result: { type: ITEMS.IRON_AXE, count: 1, durability: 250, maxDurability: 250 }
    },
    {
        grid: [
            ITEMS.IRON_INGOT,
            ITEMS.STICK,
            ITEMS.STICK
        ],
        gridWidth: 1,
        result: { type: ITEMS.IRON_SHOVEL, count: 1, durability: 250, maxDurability: 250 }
    },
    {
        grid: [
            ITEMS.IRON_INGOT, ITEMS.IRON_INGOT,
            null,             ITEMS.STICK,
            null,             ITEMS.STICK
        ],
        gridWidth: 2,
        result: { type: ITEMS.IRON_HOE, count: 1, durability: 250, maxDurability: 250 }
    },

    // --- GOLD SET ---
    {
        grid: [
            ITEMS.GOLD_INGOT, ITEMS.GOLD_INGOT, ITEMS.GOLD_INGOT,
            null,             ITEMS.STICK,      null,
            null,             ITEMS.STICK,      null
        ],
        gridWidth: 3,
        result: { type: ITEMS.GOLD_PICKAXE, count: 1, durability: 32, maxDurability: 32 }
    },
    {
        grid: [
            ITEMS.GOLD_INGOT,
            ITEMS.GOLD_INGOT,
            ITEMS.STICK
        ],
        gridWidth: 1,
        result: { type: ITEMS.GOLD_SWORD, count: 1, durability: 32, maxDurability: 32 }
    },
    {
        grid: [
            ITEMS.GOLD_INGOT, ITEMS.GOLD_INGOT,
            ITEMS.GOLD_INGOT, ITEMS.STICK,
            null,             ITEMS.STICK
        ],
        gridWidth: 2,
        result: { type: ITEMS.GOLD_AXE, count: 1, durability: 32, maxDurability: 32 }
    },
    {
        grid: [
            ITEMS.GOLD_INGOT,
            ITEMS.STICK,
            ITEMS.STICK
        ],
        gridWidth: 1,
        result: { type: ITEMS.GOLD_SHOVEL, count: 1, durability: 32, maxDurability: 32 }
    },
    {
        grid: [
            ITEMS.GOLD_INGOT, ITEMS.GOLD_INGOT,
            null,             ITEMS.STICK,
            null,             ITEMS.STICK
        ],
        gridWidth: 2,
        result: { type: ITEMS.GOLD_HOE, count: 1, durability: 32, maxDurability: 32 }
    },

    // --- DIAMOND SET ---
    {
        grid: [
            ITEMS.DIAMOND, ITEMS.DIAMOND, ITEMS.DIAMOND,
            null,          ITEMS.STICK,   null,
            null,          ITEMS.STICK,   null
        ],
        gridWidth: 3,
        result: { type: ITEMS.DIAMOND_PICKAXE, count: 1, durability: 1561, maxDurability: 1561 }
    },
    {
        grid: [
            ITEMS.DIAMOND,
            ITEMS.DIAMOND,
            ITEMS.STICK
        ],
        gridWidth: 1,
        result: { type: ITEMS.DIAMOND_SWORD, count: 1, durability: 1561, maxDurability: 1561 }
    },
    {
        grid: [
            ITEMS.DIAMOND, ITEMS.DIAMOND,
            ITEMS.DIAMOND, ITEMS.STICK,
            null,          ITEMS.STICK
        ],
        gridWidth: 2,
        result: { type: ITEMS.DIAMOND_AXE, count: 1, durability: 1561, maxDurability: 1561 }
    },
    {
        grid: [
            ITEMS.DIAMOND,
            ITEMS.STICK,
            ITEMS.STICK
        ],
        gridWidth: 1,
        result: { type: ITEMS.DIAMOND_SHOVEL, count: 1, durability: 1561, maxDurability: 1561 }
    },
    {
        grid: [
            ITEMS.DIAMOND, ITEMS.DIAMOND,
            null,          ITEMS.STICK,
            null,          ITEMS.STICK
        ],
        gridWidth: 2,
        result: { type: ITEMS.DIAMOND_HOE, count: 1, durability: 1561, maxDurability: 1561 }
    },

    // --- LEATHER ARMOR ---
    {
        grid: [
            ITEMS.LEATHER, ITEMS.LEATHER, ITEMS.LEATHER,
            ITEMS.LEATHER, null,          ITEMS.LEATHER
        ],
        gridWidth: 3,
        result: { type: ITEMS.LEATHER_HELMET, count: 1, durability: 55, maxDurability: 55 }
    },
    {
        grid: [
            ITEMS.LEATHER, null,          ITEMS.LEATHER,
            ITEMS.LEATHER, ITEMS.LEATHER, ITEMS.LEATHER,
            ITEMS.LEATHER, ITEMS.LEATHER, ITEMS.LEATHER
        ],
        gridWidth: 3,
        result: { type: ITEMS.LEATHER_CHESTPLATE, count: 1, durability: 80, maxDurability: 80 }
    },
    {
        grid: [
            ITEMS.LEATHER, ITEMS.LEATHER, ITEMS.LEATHER,
            ITEMS.LEATHER, null,          ITEMS.LEATHER,
            ITEMS.LEATHER, null,          ITEMS.LEATHER
        ],
        gridWidth: 3,
        result: { type: ITEMS.LEATHER_LEGGINGS, count: 1, durability: 75, maxDurability: 75 }
    },
    {
        grid: [
            ITEMS.LEATHER, null,          ITEMS.LEATHER,
            ITEMS.LEATHER, null,          ITEMS.LEATHER
        ],
        gridWidth: 3,
        result: { type: ITEMS.LEATHER_BOOTS, count: 1, durability: 65, maxDurability: 65 }
    },

    // --- IRON ARMOR ---
    {
        grid: [
            ITEMS.IRON_INGOT, ITEMS.IRON_INGOT, ITEMS.IRON_INGOT,
            ITEMS.IRON_INGOT, null,             ITEMS.IRON_INGOT
        ],
        gridWidth: 3,
        result: { type: ITEMS.IRON_HELMET, count: 1, durability: 165, maxDurability: 165 }
    },
    {
        grid: [
            ITEMS.IRON_INGOT, null,             ITEMS.IRON_INGOT,
            ITEMS.IRON_INGOT, ITEMS.IRON_INGOT, ITEMS.IRON_INGOT,
            ITEMS.IRON_INGOT, ITEMS.IRON_INGOT, ITEMS.IRON_INGOT
        ],
        gridWidth: 3,
        result: { type: ITEMS.IRON_CHESTPLATE, count: 1, durability: 240, maxDurability: 240 }
    },
    {
        grid: [
            ITEMS.IRON_INGOT, ITEMS.IRON_INGOT, ITEMS.IRON_INGOT,
            ITEMS.IRON_INGOT, null,             ITEMS.IRON_INGOT,
            ITEMS.IRON_INGOT, null,             ITEMS.IRON_INGOT
        ],
        gridWidth: 3,
        result: { type: ITEMS.IRON_LEGGINGS, count: 1, durability: 225, maxDurability: 225 }
    },
    {
        grid: [
            ITEMS.IRON_INGOT, null,             ITEMS.IRON_INGOT,
            ITEMS.IRON_INGOT, null,             ITEMS.IRON_INGOT
        ],
        gridWidth: 3,
        result: { type: ITEMS.IRON_BOOTS, count: 1, durability: 195, maxDurability: 195 }
    },

    // --- GOLD ARMOR ---
    {
        grid: [
            ITEMS.GOLD_INGOT, ITEMS.GOLD_INGOT, ITEMS.GOLD_INGOT,
            ITEMS.GOLD_INGOT, null,             ITEMS.GOLD_INGOT
        ],
        gridWidth: 3,
        result: { type: ITEMS.GOLD_HELMET, count: 1, durability: 77, maxDurability: 77 }
    },
    {
        grid: [
            ITEMS.GOLD_INGOT, null,             ITEMS.GOLD_INGOT,
            ITEMS.GOLD_INGOT, ITEMS.GOLD_INGOT, ITEMS.GOLD_INGOT,
            ITEMS.GOLD_INGOT, ITEMS.GOLD_INGOT, ITEMS.GOLD_INGOT
        ],
        gridWidth: 3,
        result: { type: ITEMS.GOLD_CHESTPLATE, count: 1, durability: 112, maxDurability: 112 }
    },
    {
        grid: [
            ITEMS.GOLD_INGOT, ITEMS.GOLD_INGOT, ITEMS.GOLD_INGOT,
            ITEMS.GOLD_INGOT, null,             ITEMS.GOLD_INGOT,
            ITEMS.GOLD_INGOT, null,             ITEMS.GOLD_INGOT
        ],
        gridWidth: 3,
        result: { type: ITEMS.GOLD_LEGGINGS, count: 1, durability: 105, maxDurability: 105 }
    },
    {
        grid: [
            ITEMS.GOLD_INGOT, null,             ITEMS.GOLD_INGOT,
            ITEMS.GOLD_INGOT, null,             ITEMS.GOLD_INGOT
        ],
        gridWidth: 3,
        result: { type: ITEMS.GOLD_BOOTS, count: 1, durability: 91, maxDurability: 91 }
    },

    // --- DIAMOND ARMOR ---
    {
        grid: [
            ITEMS.DIAMOND, ITEMS.DIAMOND, ITEMS.DIAMOND,
            ITEMS.DIAMOND, null,          ITEMS.DIAMOND
        ],
        gridWidth: 3,
        result: { type: ITEMS.DIAMOND_HELMET, count: 1, durability: 363, maxDurability: 363 }
    },
    {
        grid: [
            ITEMS.DIAMOND, null,          ITEMS.DIAMOND,
            ITEMS.DIAMOND, ITEMS.DIAMOND, ITEMS.DIAMOND,
            ITEMS.DIAMOND, ITEMS.DIAMOND, ITEMS.DIAMOND
        ],
        gridWidth: 3,
        result: { type: ITEMS.DIAMOND_CHESTPLATE, count: 1, durability: 528, maxDurability: 528 }
    },
    {
        grid: [
            ITEMS.DIAMOND, ITEMS.DIAMOND, ITEMS.DIAMOND,
            ITEMS.DIAMOND, null,          ITEMS.DIAMOND,
            ITEMS.DIAMOND, null,          ITEMS.DIAMOND
        ],
        gridWidth: 3,
        result: { type: ITEMS.DIAMOND_LEGGINGS, count: 1, durability: 495, maxDurability: 495 }
    },
    {
        grid: [
            ITEMS.DIAMOND, null,          ITEMS.DIAMOND,
            ITEMS.DIAMOND, null,          ITEMS.DIAMOND
        ],
        gridWidth: 3,
        result: { type: ITEMS.DIAMOND_BOOTS, count: 1, durability: 429, maxDurability: 429 }
    },

    // --- UTILITY ---
    {
        grid: [
            ITEMS.IRON_INGOT, null,             ITEMS.IRON_INGOT,
            null,             ITEMS.IRON_INGOT, null
        ],
        gridWidth: 3,
        result: { type: ITEMS.BUCKET, count: 1 }
    },
    {
        grid: [
            null,              ITEMS.IRON_INGOT,  null,
            ITEMS.IRON_INGOT,  ITEMS.REDSTONE_DUST, ITEMS.IRON_INGOT,
            null,              ITEMS.IRON_INGOT,  null
        ],
        gridWidth: 3,
        result: { type: ITEMS.COMPASS, count: 1 }
    },
    {
        grid: [
            null,              ITEMS.GOLD_INGOT,  null,
            ITEMS.GOLD_INGOT,  ITEMS.REDSTONE_DUST, ITEMS.GOLD_INGOT,
            null,              ITEMS.GOLD_INGOT,  null
        ],
        gridWidth: 3,
        result: { type: ITEMS.CLOCK, count: 1 }
    },
    {
        grid: [
            null,        null,        ITEMS.STICK,
            null,        ITEMS.STICK, ITEMS.STRING,
            ITEMS.STICK, null,        ITEMS.STRING
        ],
        gridWidth: 3,
        result: { type: ITEMS.FISHING_ROD, count: 1 }
    },
    {
        grid: [
            ITEMS.IRON_INGOT, null,
            null,             ITEMS.IRON_INGOT
        ],
        gridWidth: 2,
        result: { type: ITEMS.SHEARS, count: 1, durability: 238, maxDurability: 238 }
    },
    {
        grid: [
            BlockType.PLANKS, ITEMS.IRON_INGOT, BlockType.PLANKS,
            BlockType.PLANKS, BlockType.PLANKS, BlockType.PLANKS,
            null,             BlockType.PLANKS, null
        ],
        gridWidth: 3,
        result: { type: ITEMS.SHIELD, count: 1, durability: 337, maxDurability: 337 }
    },
    {
        grid: [
            ITEMS.WOOL,       ITEMS.WOOL,       ITEMS.WOOL,
            BlockType.PLANKS, BlockType.PLANKS, BlockType.PLANKS
        ],
        gridWidth: 3,
        result: { type: ITEMS.BED, count: 1 }
    },

    // --- FOODS ---
    {
        grid: [ITEMS.WHEAT, ITEMS.WHEAT, ITEMS.WHEAT],
        gridWidth: 3,
        result: { type: ITEMS.BREAD, count: 1 }
    },
    {
        grid: [
            ITEMS.GOLD_NUGGET, ITEMS.GOLD_NUGGET, ITEMS.GOLD_NUGGET,
            ITEMS.GOLD_NUGGET, ITEMS.APPLE,       ITEMS.GOLD_NUGGET,
            ITEMS.GOLD_NUGGET, ITEMS.GOLD_NUGGET, ITEMS.GOLD_NUGGET
        ],
        gridWidth: 3,
        result: { type: ITEMS.GOLDEN_APPLE, count: 1 }
    }
];

export interface SmeltingRecipe {
    input: ItemType;
    result: InventoryItem;
    cookTime: number; // in ticks (20 ticks = 1s, furnace is 200 ticks = 10s)
}

export const SMELTING_RECIPES: SmeltingRecipe[] = [
    { input: BlockType.IRON_ORE, result: { type: ITEMS.IRON_INGOT, count: 1 }, cookTime: 200 },
    { input: BlockType.GOLD_ORE, result: { type: ITEMS.GOLD_INGOT, count: 1 }, cookTime: 200 },
    { input: BlockType.COBBLESTONE, result: { type: BlockType.STONE, count: 1 }, cookTime: 200 },
    { input: BlockType.OAK_LOG, result: { type: ITEMS.COAL, count: 1 }, cookTime: 200 }, // Charcoal
    { input: ITEMS.POTATO, result: { type: ITEMS.BAKED_POTATO, count: 1 }, cookTime: 200 }
];

export const FUELS: Record<string | number, number> = {
    [BlockType.PLANKS]: 300,  // burns for 15 seconds
    [BlockType.OAK_LOG]: 300,
    [ITEMS.STICK]: 100,       // burns for 5 seconds
    [ITEMS.COAL]: 1600,       // burns for 80 seconds
    [BlockType.LAVA]: 20000   // burns for 1000 seconds
};

export interface BrewingRecipe {
    reagent: ItemType;
    inputPotion: ItemType;
    resultPotion: ItemType;
    brewTime: number; // in ticks (furnace-like, ~400 ticks)
}

export const BREWING_RECIPES: BrewingRecipe[] = [
    { reagent: ITEMS.NETHER_WART, inputPotion: ITEMS.WATER_BOTTLE, resultPotion: ITEMS.AWKWARD_POTION, brewTime: 400 },
    { reagent: ITEMS.SUGAR, inputPotion: ITEMS.AWKWARD_POTION, resultPotion: ITEMS.SPEED_POTION, brewTime: 400 },
    { reagent: ITEMS.GOLDEN_CARROT as any || "golden_carrot", inputPotion: ITEMS.AWKWARD_POTION, resultPotion: ITEMS.NIGHT_VISION_POTION, brewTime: 400 }
];

/**
 * Matches a crafting grid of items against known recipes.
 * Handles offsets within the crafting grid (e.g. 1x2 stick recipe inside a 3x3 grid).
 */
export function findMatchingRecipe(grid: (InventoryItem | null)[], width: number): InventoryItem | null {
    // 1. Build a simplified grid containing only type descriptors
    const height = grid.length / width;
    const typeGrid: (ItemType | null)[] = grid.map(item => item ? item.type : null);

    // 2. Find bounding box of actual items in the input grid
    let minX = width, maxX = -1, minY = height, maxY = -1;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (typeGrid[y * width + x] !== null) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
            }
        }
    }

    // Grid is completely empty
    if (maxX === -1) return null;

    // Crop the grid to only active bounds
    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    const croppedGrid: (ItemType | null)[] = [];
    for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
            croppedGrid.push(typeGrid[y * width + x]);
        }
    }

    // 3. Match against recipes
    for (const recipe of CRAFTING_RECIPES) {
        // Calculate recipe bounds
        const recW = recipe.gridWidth;
        const recH = recipe.grid.length / recW;

        if (recW !== cropW || recH !== cropH) continue;

        let match = true;
        for (let i = 0; i < recipe.grid.length; i++) {
            if (recipe.grid[i] !== croppedGrid[i]) {
                match = false;
                break;
            }
        }

        if (match) {
            // Clone the recipe result
            return { ...recipe.result };
        }
    }

    return null;
}
