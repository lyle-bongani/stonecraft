// src/client/InventoryUI.ts

import { BlockType } from "../common/Blocks";
import { InventoryItem, ItemType } from "../common/Recipes";

export class InventoryUI {
    private overlay: HTMLDivElement;
    private container: HTMLDivElement;
    private activeContainerId: "inventory" | "crafting" | "furnace" | "brewing" | "chest" = "inventory";

    private heldItem: InventoryItem | null = null;
    private heldItemElement!: HTMLDivElement;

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

        document.addEventListener("mousemove", (e) => {
            if (this.heldItem) {
                this.heldItemElement.style.left = `${e.clientX + 8}px`;
                this.heldItemElement.style.top = `${e.clientY + 8}px`;
            }
        });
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
        containerState?: any
    ): void {
        this.activeContainerId = containerId;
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

        // 1. Render upper container depending on ID
        if (this.activeContainerId === "crafting") {
            this.renderCraftingGrid(containerState);
        } else if (this.activeContainerId === "furnace") {
            this.renderFurnaceGrid(containerState);
        } else if (this.activeContainerId === "chest") {
            this.renderChestGrid(containerState);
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

    private styleSlotItemElement(el: HTMLDivElement, type: ItemType): void {
        if (typeof type === "number") {
            const blockColors = [
                "transparent", "#888", "#b88a64", "#5d8a3b", "#e9dd98", // sand
                "#736f6d", "#7c5c43", "#3d643d", "#d1efff", // glass
                "#444", "#ccc", "#00d7ff", "#ff3b3b" // diamond, redstone
            ];
            const c = blockColors[type] || "#888";
            el.style.backgroundColor = c;
            el.style.border = "1px solid rgba(255,255,255,0.2)";
        } else {
            el.style.backgroundColor = "#c5a059";
            el.style.borderRadius = "50%";
        }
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
}
