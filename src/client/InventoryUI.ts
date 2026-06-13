// src/client/InventoryUI.ts

import { BlockType } from "../common/Blocks";
import { InventoryItem, ItemType } from "../common/Recipes";
import { getTileCoords } from "./ChunkGeometry";
import { TextureAtlasGenerator } from "./TextureAtlas";

const creativeItems: Array<{ type: string | BlockType; count: number }> = [
    // Blocks
    { type: BlockType.GRASS, count: 64 },
    { type: BlockType.DIRT, count: 64 },
    { type: BlockType.STONE, count: 64 },
    { type: BlockType.COBBLESTONE, count: 64 },
    { type: BlockType.PLANKS, count: 64 },
    { type: BlockType.SAND, count: 64 },
    { type: BlockType.GRAVEL, count: 64 },
    { type: BlockType.SANDSTONE, count: 64 },
    { type: BlockType.OAK_LOG, count: 64 },
    { type: BlockType.OAK_LEAVES, count: 64 },
    { type: BlockType.GLASS, count: 64 },
    { type: BlockType.BRICKS, count: 64 },
    { type: BlockType.STONE_BRICKS, count: 64 },
    { type: BlockType.CLAY, count: 64 },
    { type: BlockType.SNOW, count: 64 },
    { type: BlockType.ICE, count: 64 },
    { type: BlockType.OBSIDIAN, count: 64 },
    { type: BlockType.GLOWSTONE, count: 64 },
    { type: BlockType.NETHERRACK, count: 64 },
    { type: BlockType.END_STONE, count: 64 },
    { type: BlockType.CACTUS, count: 64 },
    { type: BlockType.TALL_GRASS, count: 64 },
    { type: BlockType.POPPY, count: 64 },
    
    // Ores
    { type: BlockType.COAL_ORE, count: 64 },
    { type: BlockType.IRON_ORE, count: 64 },
    { type: BlockType.GOLD_ORE, count: 64 },
    { type: BlockType.REDSTONE_ORE, count: 64 },
    { type: BlockType.DIAMOND_ORE, count: 64 },
    { type: BlockType.EMERALD_ORE, count: 64 },
    
    // Interactive / Redstone
    { type: BlockType.CRAFTING_TABLE, count: 64 },
    { type: BlockType.FURNACE, count: 64 },
    { type: BlockType.CHEST, count: 64 },
    { type: BlockType.REDSTONE_LAMP, count: 64 },
    { type: BlockType.REDSTONE_TORCH, count: 64 },
    { type: BlockType.REDSTONE_WIRE, count: 64 },
    { type: BlockType.REPEATER, count: 64 },
    { type: BlockType.LEVER, count: 64 },
    { type: BlockType.PISTON, count: 64 },
    { type: BlockType.STICKY_PISTON, count: 64 },
    { type: BlockType.WATER, count: 64 },
    { type: BlockType.LAVA, count: 64 },
    { type: BlockType.BEDROCK, count: 64 },

    // Tools
    { type: "diamond_pickaxe", count: 1 },
    { type: "iron_pickaxe", count: 1 },
    { type: "stone_pickaxe", count: 1 },
    { type: "wood_pickaxe", count: 1 },
    { type: "gold_pickaxe", count: 1 },
    { type: "diamond_sword", count: 1 },
    { type: "iron_sword", count: 1 },
    { type: "stone_sword", count: 1 },
    { type: "wood_sword", count: 1 },
    { type: "gold_sword", count: 1 },

    // Items / Materials
    { type: "diamond", count: 64 },
    { type: "iron_ingot", count: 64 },
    { type: "gold_ingot", count: 64 },
    { type: "coal", count: 64 },
    { type: "redstone_dust", count: 64 },
    { type: "stick", count: 64 },
    { type: "apple", count: 64 },
    { type: "bread", count: 64 }
];


export class InventoryUI {
    private overlay: HTMLDivElement;
    private container: HTMLDivElement;
    private activeContainerId: "inventory" | "crafting" | "furnace" | "brewing" | "chest" = "inventory";
    private isCreative: boolean = false;

    private heldItem: InventoryItem | null = null;
    private heldItemElement!: HTMLDivElement;
    private mouseMoveHandler!: (e: MouseEvent) => void;

    // Callbacks
    private onActionCallback: (action: string, slotIndex: number, containerId: string, amount?: number) => void = () => {};

    constructor() {
        this.overlay = document.createElement("div");
        this.overlay.id = "inventory-overlay";
        this.overlay.style.display = "none";

        this.container = document.createElement("div");
        this.container.className = "inventory-panel";

        this.overlay.appendChild(this.container);
        document.body.appendChild(this.overlay);

        this.setupHeldItemGhost();
        this.setupStyles();
    }

    private setupHeldItemGhost(): void {
        this.heldItemElement = document.createElement("div");
        this.heldItemElement.id = "held-item-ghost";
        this.heldItemElement.style.position = "absolute";
        this.heldItemElement.style.pointerEvents = "none";
        this.heldItemElement.style.display = "none";
        this.heldItemElement.style.zIndex = "9999";
        document.body.appendChild(this.heldItemElement);

        this.mouseMoveHandler = (e: MouseEvent) => {
            if (this.heldItem) {
                this.heldItemElement.style.left = `${e.clientX + 8}px`;
                this.heldItemElement.style.top = `${e.clientY + 8}px`;
            }
        };
        document.addEventListener("mousemove", this.mouseMoveHandler);
    }

    private setupStyles(): void {
        const style = document.createElement("style");
        style.textContent = `
            #inventory-overlay {
                position: absolute;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(5, 5, 10, 0.45);
                backdrop-filter: blur(12px);
                -webkit-backdrop-filter: blur(12px);
                z-index: 1000;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .inventory-panel {
                background: rgba(20, 20, 30, 0.7);
                border: 1px solid rgba(255, 255, 255, 0.08);
                border-radius: 20px;
                padding: 24px;
                box-shadow: 0 20px 50px rgba(0,0,0,0.6);
                display: flex;
                flex-direction: column;
                gap: 20px;
                color: #fff;
                font-family: 'Outfit', sans-serif;
            }
            .creative-scroll-container {
                max-height: 250px;
                overflow-y: auto;
                padding-right: 8px;
                display: grid;
                grid-template-columns: repeat(9, 48px);
                gap: 6px;
            }
            .creative-scroll-container::-webkit-scrollbar {
                width: 6px;
            }
            .creative-scroll-container::-webkit-scrollbar-track {
                background: rgba(255,255,255,0.02);
                border-radius: 4px;
            }
            .creative-scroll-container::-webkit-scrollbar-thumb {
                background: rgba(255,255,255,0.15);
                border-radius: 4px;
            }
            .creative-scroll-container::-webkit-scrollbar-thumb:hover {
                background: rgba(255,255,255,0.3);
            }
            .inventory-section-title {
                font-size: 14px;
                font-weight: 700;
                text-transform: uppercase;
                letter-spacing: 1px;
                opacity: 0.6;
            }
            .inventory-grid {
                display: grid;
                grid-template-columns: repeat(9, 48px);
                gap: 6px;
            }
            .inventory-slot {
                width: 48px;
                height: 48px;
                border-radius: 8px;
                background: rgba(255, 255, 255, 0.04);
                border: 1px solid rgba(255, 255, 255, 0.08);
                position: relative;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                transition: background 0.15s, border-color 0.15s;
            }
            .inventory-slot:hover {
                background: rgba(255, 255, 255, 0.1);
                border-color: rgba(255,255,255,0.2);
            }
            .inventory-slot .slot-item {
                width: 32px;
                height: 32px;
                border-radius: 4px;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 10px;
                font-weight: bold;
                image-rendering: pixelated;
            }
            .inventory-slot .count {
                position: absolute;
                bottom: 2px;
                right: 4px;
                font-size: 11px;
                font-weight: bold;
                text-shadow: 0 1px 3px #000;
            }
            /* Held Item Ghost */
            #held-item-ghost {
                width: 32px;
                height: 32px;
                border-radius: 4px;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 10px;
                font-weight: bold;
                pointer-events: none;
                text-shadow: 0 1px 3px #000;
                color: #fff;
            }
            /* Crafting / Furnace Containers UI */
            .container-header {
                display: flex;
                gap: 20px;
                align-items: center;
                border-bottom: 1px solid rgba(255,255,255,0.08);
                padding-bottom: 12px;
            }
            .crafting-container {
                display: flex;
                gap: 24px;
                align-items: center;
            }
            .crafting-arrow {
                font-size: 24px;
                opacity: 0.5;
            }
            .furnace-container {
                display: flex;
                gap: 30px;
                align-items: center;
            }
            .furnace-fire {
                width: 24px;
                height: 24px;
                background-color: #ff5500;
                clip-path: polygon(50% 0%, 0% 100%, 100% 100%);
                opacity: 0.3;
                transition: opacity 0.3s;
            }
            .furnace-fire.active {
                opacity: 1;
                box-shadow: 0 0 10px #ff5500;
            }
        `;
        document.head.appendChild(style);
    }

    bindOnAction(callback: (action: string, slotIndex: number, containerId: string, amount?: number) => void): void {
        this.onActionCallback = callback;
    }

    show(
        containerId: "inventory" | "crafting" | "furnace" | "brewing" | "chest",
        inventory: Array<{ type: string | BlockType; count: number } | null>,
        containerState?: any,
        isCreative: boolean = false
    ): void {
        this.activeContainerId = containerId;
        this.isCreative = isCreative;
        this.overlay.style.display = "flex";
        this.render(inventory, containerState);
    }

    hide(): void {
        this.overlay.style.display = "none";
        this.heldItem = null;
        this.updateHeldGhost();
    }

    private render(
        inventory: Array<{ type: string | BlockType; count: number } | null>,
        containerState?: any
    ): void {
        this.container.innerHTML = "";

        if (this.isCreative) {
            // Render Creative Catalog section
            const catalogTitle = document.createElement("div");
            catalogTitle.className = "inventory-section-title";
            catalogTitle.textContent = "Creative Items Catalog";
            this.container.appendChild(catalogTitle);

            const catalogContainer = document.createElement("div");
            catalogContainer.className = "creative-scroll-container";
            for (const item of creativeItems) {
                catalogContainer.appendChild(this.createCreativeSlotElement(item));
            }
            this.container.appendChild(catalogContainer);
        } else {
            // 1. Render upper container depending on ID
            if (this.activeContainerId === "crafting") {
                this.renderCraftingGrid(containerState);
            } else if (this.activeContainerId === "furnace") {
                this.renderFurnaceGrid(containerState);
            } else if (this.activeContainerId === "chest") {
                this.renderChestGrid(containerState);
            }
        }

        // 2. Render normal Player Inventory
        const invTitle = document.createElement("div");
        invTitle.className = "inventory-section-title";
        invTitle.textContent = "Inventory Storage";
        this.container.appendChild(invTitle);

        const storageGrid = document.createElement("div");
        storageGrid.className = "inventory-grid";
        // Inventory has slots 9 to 35
        for (let i = 9; i < 36; i++) {
            storageGrid.appendChild(this.createSlotElement("inventory", i, inventory[i]));
        }
        this.container.appendChild(storageGrid);

        // 3. Render Hotbar Row
        const hotbarTitle = document.createElement("div");
        hotbarTitle.className = "inventory-section-title";
        hotbarTitle.textContent = "Hotbar";
        this.container.appendChild(hotbarTitle);

        const hotbarGrid = document.createElement("div");
        hotbarGrid.className = "inventory-grid";
        // Slots 0 to 8
        for (let i = 0; i < 9; i++) {
            hotbarGrid.appendChild(this.createSlotElement("inventory", i, inventory[i]));
        }
        this.container.appendChild(hotbarGrid);
    }

    private createSlotElement(containerId: string, slotIndex: number, item: any | null): HTMLDivElement {
        const slot = document.createElement("div");
        slot.className = "inventory-slot";

        if (item) {
            const el = document.createElement("div");
            el.className = "slot-item";
            this.styleSlotItemElement(el, item.type);

            const count = document.createElement("div");
            count.className = "count";
            count.textContent = item.count > 1 ? item.count.toString() : "";

            slot.appendChild(el);
            slot.appendChild(count);
        }

        slot.addEventListener("mousedown", (e) => {
            e.preventDefault();
            const rightClick = e.button === 2;
            this.handleSlotClick(containerId, slotIndex, item, rightClick);
        });

        return slot;
    }

    private getTileCoordsForInventory(type: ItemType): { tx: number; ty: number } {
        if (typeof type === "number") {
            return getTileCoords(type, "side");
        } else {
            return TextureAtlasGenerator.getItemTileCoords(type);
        }
    }

    private styleSlotItemElement(el: HTMLDivElement, type: ItemType): void {
        const res = localStorage.getItem("stonecraft_resolution") || "128x";
        const coords = this.getTileCoordsForInventory(type);

        el.style.backgroundImage = `url('/resourcepack/${res}/atlas.png')`;
        el.style.backgroundSize = "1600% 1600%";
        el.style.backgroundPosition = `${(coords.tx / 15) * 100}% ${(coords.ty / 15) * 100}%`;
        el.style.backgroundColor = "transparent";
        el.style.border = "none";
        el.style.borderRadius = "0";
    }

    private createCreativeSlotElement(item: { type: string | BlockType; count: number }): HTMLDivElement {
        const slot = document.createElement("div");
        slot.className = "inventory-slot";

        const el = document.createElement("div");
        el.className = "slot-item";
        this.styleSlotItemElement(el, item.type);

        slot.appendChild(el);

        slot.addEventListener("mousedown", (e) => {
            e.preventDefault();
            this.heldItem = { type: item.type, count: item.count };
            this.onActionCallback("creative_take", 0, item.type.toString(), item.count);
            this.updateHeldGhost();
        });

        return slot;
    }

    private handleSlotClick(containerId: string, slotIndex: number, item: any | null, rightClick: boolean): void {
        if (!this.heldItem && item) {
            // Pick up item
            if (rightClick && item.count > 1) {
                // Pick up half
                const half = Math.ceil(item.count / 2);
                this.heldItem = { type: item.type, count: half };
                item.count -= half;
                this.onActionCallback("click_split", slotIndex, containerId, half);
            } else {
                this.heldItem = { ...item };
                this.onActionCallback("click_pickup", slotIndex, containerId);
            }
        } else if (this.heldItem) {
            // Place down item
            this.onActionCallback("click_place", slotIndex, containerId, rightClick ? 1 : this.heldItem.count);
            this.heldItem = null;
        }

        this.updateHeldGhost();
    }

    private updateHeldGhost(): void {
        if (this.heldItem) {
            this.heldItemElement.style.display = "flex";
            this.styleSlotItemElement(this.heldItemElement, this.heldItem.type);
            this.heldItemElement.textContent = this.heldItem.count.toString();
        } else {
            this.heldItemElement.style.display = "none";
        }
    }

    private renderCraftingGrid(containerState: any): void {
        const title = document.createElement("div");
        title.className = "inventory-section-title";
        title.textContent = "Crafting Table (3x3)";
        this.container.appendChild(title);

        const wrap = document.createElement("div");
        wrap.className = "crafting-container";

        // 3x3 input slots
        const inputGrid = document.createElement("div");
        inputGrid.className = "inventory-grid";
        inputGrid.style.gridTemplateColumns = "repeat(3, 48px)";

        const gridData = containerState?.craftingGrid || new Array(9).fill(null);
        for (let i = 0; i < 9; i++) {
            inputGrid.appendChild(this.createSlotElement("crafting", i, gridData[i]));
        }
        wrap.appendChild(inputGrid);

        const arrow = document.createElement("div");
        arrow.className = "crafting-arrow";
        arrow.innerHTML = "➜";
        wrap.appendChild(arrow);

        // Result slot
        const resultSlot = document.createElement("div");
        resultSlot.className = "inventory-slot";
        resultSlot.style.borderColor = "#ffd700";

        const resultItem = containerState?.resultItem || null;
        if (resultItem) {
            const el = document.createElement("div");
            el.className = "slot-item";
            this.styleSlotItemElement(el, resultItem.type);
            resultSlot.appendChild(el);

            resultSlot.addEventListener("mousedown", () => {
                this.onActionCallback("craft", 0, "crafting");
            });
        }
        wrap.appendChild(resultSlot);

        this.container.appendChild(wrap);
    }

    private renderFurnaceGrid(containerState: any): void {
        const title = document.createElement("div");
        title.className = "inventory-section-title";
        title.textContent = "Furnace Smelting";
        this.container.appendChild(title);

        const wrap = document.createElement("div");
        wrap.className = "furnace-container";

        // Input slot
        const inp = this.createSlotElement("furnace", 0, containerState?.inputSlot || null);
        wrap.appendChild(inp);

        // Fire flame indicator
        const fire = document.createElement("div");
        fire.className = "furnace-fire";
        if (containerState?.isBurning) fire.classList.add("active");
        wrap.appendChild(fire);

        // Fuel slot
        const fuel = this.createSlotElement("furnace", 1, containerState?.fuelSlot || null);
        wrap.appendChild(fuel);

        const arrow = document.createElement("div");
        arrow.className = "crafting-arrow";
        arrow.innerHTML = "➜";
        wrap.appendChild(arrow);

        // Output slot
        const out = this.createSlotElement("furnace", 2, containerState?.outputSlot || null);
        wrap.appendChild(out);

        this.container.appendChild(wrap);
    }

    private renderChestGrid(containerState: any): void {
        const title = document.createElement("div");
        title.className = "inventory-section-title";
        title.textContent = "Chest Storage";
        this.container.appendChild(title);

        const chestGrid = document.createElement("div");
        chestGrid.className = "inventory-grid";

        const items = containerState?.items || new Array(27).fill(null);
        for (let i = 0; i < 27; i++) {
            chestGrid.appendChild(this.createSlotElement("chest", i, items[i]));
        }

        this.container.appendChild(chestGrid);
    }

    destroy(): void {
        document.removeEventListener("mousemove", this.mouseMoveHandler);
        if (this.overlay && this.overlay.parentNode) {
            this.overlay.parentNode.removeChild(this.overlay);
        }
        if (this.heldItemElement && this.heldItemElement.parentNode) {
            this.heldItemElement.parentNode.removeChild(this.heldItemElement);
        }
    }
}
