// src/common/Modding.ts

export interface ModdedBlock {
    id: number;
    name: string;
    colorTop: [number, number, number];
    isSolid: boolean;
    isTransparent: boolean;
    lightEmission?: number;
}

export interface ModdedItem {
    id: string;
    name: string;
    isFood?: boolean;
    durability?: number;
}

export class ModLoaderAPI {
    private static registeredBlocks: Map<number, ModdedBlock> = new Map();
    private static registeredItems: Map<string, ModdedItem> = new Map();
    private static registeredRecipes: any[] = [];

    static registerBlock(block: ModdedBlock): void {
        console.log(`[ModLoader] Registering custom block: ${block.name} (ID: ${block.id})`);
        this.registeredBlocks.set(block.id, block);
    }

    static registerItem(item: ModdedItem): void {
        console.log(`[ModLoader] Registering custom item: ${item.name} (ID: ${item.id})`);
        this.registeredItems.set(item.id, item);
    }

    static registerRecipe(recipe: any): void {
        console.log(`[ModLoader] Registering custom recipe for output: ${recipe.result?.type}`);
        this.registeredRecipes.push(recipe);
    }

    static getCustomBlocks(): ModdedBlock[] {
        return Array.from(this.registeredBlocks.values());
    }

    static getCustomItems(): ModdedItem[] {
        return Array.from(this.registeredItems.values());
    }

    static getCustomRecipes(): any[] {
        return this.registeredRecipes;
    }

    /**
     * Simulates loading a zip/json mod bundle from a manifest URL
     */
    static async loadModPack(url: string): Promise<boolean> {
        try {
            console.log(`[ModLoader] Connecting to mod repository: ${url}`);
            // In a production client, we would fetch JSON and parse blocks/recipes
            const response = await fetch(url);
            const data = await response.json();
            
            if (data.blocks) {
                data.blocks.forEach((b: ModdedBlock) => this.registerBlock(b));
            }
            if (data.items) {
                data.items.forEach((i: ModdedItem) => this.registerItem(i));
            }
            
            return true;
        } catch (e) {
            console.warn(`[ModLoader] Could not fetch modpack. Running in native sandbox mode.`, e);
            return false;
        }
    }
}
