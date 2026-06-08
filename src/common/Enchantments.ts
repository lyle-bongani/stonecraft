// src/common/Enchantments.ts

export enum EnchantmentType {
    EFFICIENCY = "efficiency",
    FORTUNE = "fortune",
    SILK_TOUCH = "silk_touch",
    UNBREAKING = "unbreaking",
    MENDING = "mending",
    SHARPNESS = "sharpness",
    PROTECTION = "protection",
    FIRE_PROTECTION = "fire_protection",
    FEATHER_FALLING = "feather_falling",
    POWER = "power",
    INFINITY = "infinity"
}

export interface Enchantment {
    type: EnchantmentType;
    level: number;
}

export interface EnchantmentOption {
    enchantment: Enchantment;
    xpCost: number;
    levelRequirement: number;
}

export class EnchantmentSystem {
    /**
     * Calculates three random enchantment options based on player XP level and surrounding bookshelves count (0-15).
     */
    static getEnchantmentOptions(bookshelves: number, seed: number): EnchantmentOption[] {
        const options: EnchantmentOption[] = [];
        const maxLevel = Math.min(30, 5 + bookshelves * 2); // 15 bookshelves = Level 30 max
        
        // Option 1: Low level (Level 1 - 10)
        options.push(this.generateOption(1, Math.floor(maxLevel / 3), seed));
        
        // Option 2: Mid level (Level 10 - 20)
        options.push(this.generateOption(Math.floor(maxLevel / 3), Math.floor((maxLevel * 2) / 3), seed + 1));
        
        // Option 3: High level (Level 20 - 30)
        options.push(this.generateOption(Math.floor((maxLevel * 2) / 3), maxLevel, seed + 2));
        
        return options;
    }

    private static generateOption(minLevel: number, maxLevel: number, seed: number): EnchantmentOption {
        const levelReq = Math.max(1, Math.min(30, Math.floor(minLevel + (seed % (maxLevel - minLevel + 1)))));
        const xpCost = Math.max(1, Math.floor(levelReq / 10) + 1);

        const types = Object.values(EnchantmentType);
        const randIndex = Math.floor(seed) % types.length;
        const type = types[randIndex];

        // Max level depends on the enchantment and cost
        let level = 1;
        if (levelReq > 20) level = 3;
        else if (levelReq > 10) level = 2;

        // Cap certain enchantments
        if (type === EnchantmentType.MENDING || type === EnchantmentType.SILK_TOUCH || type === EnchantmentType.INFINITY) {
            level = 1;
        }

        return {
            enchantment: { type, level },
            xpCost,
            levelRequirement: levelReq
        };
    }

    /**
     * Applies an enchantment to an item and returns the updated item descriptor
     */
    static enchantItem(item: { type: string | number; enchantments?: Enchantment[] }, option: EnchantmentOption): any {
        const enchantments = item.enchantments || [];
        // Prevent duplicate enchantments
        const index = enchantments.findIndex(e => e.type === option.enchantment.type);
        if (index !== -1) {
            enchantments[index].level = Math.max(enchantments[index].level, option.enchantment.level);
        } else {
            enchantments.push(option.enchantment);
        }
        return {
            ...item,
            enchantments
        };
    }
}
