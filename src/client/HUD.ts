// src/client/HUD.ts

import { BlockType } from "../common/Blocks";
import { getTileCoords } from "./ChunkGeometry";
import { TextureAtlasGenerator } from "./TextureAtlas";
import { ItemType } from "../common/Recipes";

export class HUD {
    private container: HTMLDivElement;
    private healthContainer!: HTMLDivElement;
    private hungerContainer!: HTMLDivElement;
    private bubbleContainer!: HTMLDivElement;
    private xpProgress!: HTMLDivElement;
    private xpLevelText!: HTMLDivElement;
    private hotbarCells: HTMLDivElement[] = [];
    private chatLog!: HTMLDivElement;
    private chatInputContainer!: HTMLDivElement;
    private chatInputField!: HTMLInputElement;
    private debugPanel!: HTMLDivElement;

    private audioCtx: AudioContext | null = null;

    constructor() {
        this.container = document.createElement("div");
        this.container.id = "hud-container";
        this.setupStyles();
        this.setupHTML();
        document.body.appendChild(this.container);
    }

    private setupStyles(): void {
        const style = document.createElement("style");
        style.textContent = `
            #hud-container {
                position: absolute;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                pointer-events: none;
                font-family: 'Outfit', 'Inter', sans-serif;
                color: #fff;
                user-select: none;
                overflow: hidden;
            }
            .hud-panel {
                position: absolute;
                bottom: 20px;
                left: 50%;
                transform: translateX(-50%);
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 8px;
            }
            .stats-bar {
                display: flex;
                justify-content: space-between;
                width: 360px;
                pointer-events: auto;
            }
            .stat-icons {
                display: flex;
                gap: 4px;
            }
            .heart, .drumstick, .bubble {
                width: 16px;
                height: 16px;
                background-size: contain;
                background-repeat: no-repeat;
                filter: drop-shadow(0 2px 4px rgba(0,0,0,0.5));
                transition: transform 0.1s ease;
            }
            .heart.full { background-color: #ff3344; border-radius: 50%; }
            .heart.half { background-color: #ff8888; border-radius: 50%; }
            .heart.empty { background-color: #441111; border-radius: 50%; }

            .drumstick.full { background-color: #d68f3b; border-radius: 4px; }
            .drumstick.half { background-color: #a46f2b; border-radius: 4px; }
            .drumstick.empty { background-color: #3b2b1b; border-radius: 4px; }

            .bubble { background-color: #33b5e5; border-radius: 50%; }

            .xp-container {
                width: 360px;
                height: 8px;
                background: rgba(0, 0, 0, 0.6);
                border-radius: 4px;
                overflow: hidden;
                position: relative;
                border: 1px solid rgba(255,255,255,0.1);
            }
            .xp-bar {
                height: 100%;
                width: 0%;
                background: linear-gradient(90deg, #55ff55, #aaffaa);
                box-shadow: 0 0 8px #55ff55;
                transition: width 0.3s ease;
            }
            .xp-level {
                position: absolute;
                bottom: 30px;
                left: 50%;
                transform: translateX(-50%);
                font-weight: 800;
                color: #55ff55;
                text-shadow: 0 2px 4px rgba(0,0,0,0.8);
                font-size: 18px;
            }

            .hotbar {
                display: flex;
                background: rgba(10, 10, 15, 0.4);
                backdrop-filter: blur(16px);
                -webkit-backdrop-filter: blur(16px);
                border: 1px solid rgba(255, 255, 255, 0.08);
                padding: 4px;
                border-radius: 12px;
                gap: 4px;
                box-shadow: 0 10px 30px rgba(0,0,0,0.5);
                pointer-events: auto;
            }
            .hotbar-cell {
                width: 48px;
                height: 48px;
                border-radius: 8px;
                background: rgba(255, 255, 255, 0.03);
                border: 2px solid transparent;
                display: flex;
                align-items: center;
                justify-content: center;
                position: relative;
                cursor: pointer;
                transition: background 0.15s, border 0.15s;
            }
            .hotbar-cell.active {
                background: rgba(255, 255, 255, 0.1);
                border-color: #55ff55;
                box-shadow: 0 0 12px rgba(85,255,85,0.3);
            }
            .hotbar-cell img, .hotbar-cell .block-preview {
                width: 32px;
                height: 32px;
                image-rendering: pixelated;
            }
            .hotbar-cell .count {
                position: absolute;
                bottom: 2px;
                right: 4px;
                font-size: 12px;
                font-weight: 700;
                text-shadow: 0 1px 3px rgba(0,0,0,0.9);
            }

            /* Crosshair */
            .crosshair {
                position: absolute;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                width: 12px;
                height: 12px;
                pointer-events: none;
            }
            .crosshair::before, .crosshair::after {
                content: '';
                position: absolute;
                background: rgba(255,255,255,0.7);
            }
            .crosshair::before { top: 5px; left: 0; width: 12px; height: 2px; }
            .crosshair::after { top: 0; left: 5px; width: 2px; height: 12px; }

            /* Chat Logs */
            .chat-container {
                position: absolute;
                bottom: 250px;
                left: 20px;
                width: 400px;
                max-height: 200px;
                display: flex;
                flex-direction: column;
                justify-content: flex-end;
                pointer-events: auto;
            }
            .chat-log {
                overflow-y: auto;
                display: flex;
                flex-direction: column;
                gap: 4px;
                margin-bottom: 8px;
            }
            .chat-msg {
                background: rgba(0,0,0,0.4);
                padding: 4px 8px;
                border-radius: 4px;
                font-size: 13px;
                line-height: 1.4;
                animation: fadeIn 0.2s ease;
                width: fit-content;
                max-width: 100%;
                word-wrap: break-word;
            }
            .chat-msg .sender {
                font-weight: 700;
                margin-right: 4px;
            }
            .chat-input-container {
                display: none;
                background: rgba(10,10,15,0.8);
                padding: 6px;
                border-radius: 8px;
                border: 1px solid rgba(255,255,255,0.1);
            }
            .chat-input-container input {
                width: 100%;
                background: transparent;
                border: none;
                outline: none;
                color: #fff;
                font-size: 13px;
            }

            /* Achievements Toast */
            .achievement-toast {
                position: absolute;
                top: 20px;
                right: -320px;
                width: 280px;
                background: rgba(20, 20, 25, 0.85);
                backdrop-filter: blur(12px);
                border: 1px solid rgba(255, 215, 0, 0.4);
                box-shadow: 0 10px 30px rgba(0,0,0,0.5);
                border-radius: 10px;
                padding: 12px;
                display: flex;
                gap: 12px;
                transition: right 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275);
                pointer-events: auto;
            }
            .achievement-toast.show {
                right: 20px;
            }
            .achievement-icon {
                font-size: 24px;
                display: flex;
                align-items: center;
            }
            .achievement-text {
                display: flex;
                flex-direction: column;
                gap: 2px;
            }
            .achievement-title {
                font-size: 14px;
                font-weight: 700;
                color: #ffd700;
            }
            .achievement-desc {
                font-size: 12px;
                opacity: 0.8;
            }
            #debug-panel {
                position: absolute;
                top: 20px;
                left: 20px;
                background: rgba(10, 10, 15, 0.7);
                backdrop-filter: blur(12px);
                border: 1px solid rgba(255, 255, 255, 0.08);
                border-radius: 8px;
                padding: 12px;
                font-family: monospace;
                font-size: 11px;
                line-height: 1.5;
                color: #55ff55;
                pointer-events: none;
                display: none;
                z-index: 10000;
            }
        `;
        document.head.appendChild(style);
    }

    private setupHTML(): void {
        // Crosshair
        const crosshair = document.createElement("div");
        crosshair.className = "crosshair";
        this.container.appendChild(crosshair);

        // Debug Panel
        this.debugPanel = document.createElement("div");
        this.debugPanel.id = "debug-panel";
        this.container.appendChild(this.debugPanel);

        // Chat Container
        const chatContainer = document.createElement("div");
        chatContainer.className = "chat-container";

        this.chatLog = document.createElement("div");
        this.chatLog.className = "chat-log";
        chatContainer.appendChild(this.chatLog);

        this.chatInputContainer = document.createElement("div");
        this.chatInputContainer.className = "chat-input-container";
        this.chatInputField = document.createElement("input");
        this.chatInputField.placeholder = "Press Enter to chat...";
        this.chatInputContainer.appendChild(this.chatInputField);
        chatContainer.appendChild(this.chatInputContainer);

        this.container.appendChild(chatContainer);

        // Stats & Hotbar panel
        const panel = document.createElement("div");
        panel.className = "hud-panel";

        // Stats bars
        const stats = document.createElement("div");
        stats.className = "stats-bar";

        this.healthContainer = document.createElement("div");
        this.healthContainer.className = "stat-icons";
        stats.appendChild(this.healthContainer);

        this.bubbleContainer = document.createElement("div");
        this.bubbleContainer.className = "stat-icons";
        stats.appendChild(this.bubbleContainer);

        this.hungerContainer = document.createElement("div");
        this.hungerContainer.className = "stat-icons";
        stats.appendChild(this.hungerContainer);

        panel.appendChild(stats);

        // XP bar
        this.xpLevelText = document.createElement("div");
        this.xpLevelText.className = "xp-level";
        this.xpLevelText.textContent = "0";
        panel.appendChild(this.xpLevelText);

        const xpOuter = document.createElement("div");
        xpOuter.className = "xp-container";
        this.xpProgress = document.createElement("div");
        this.xpProgress.className = "xp-bar";
        xpOuter.appendChild(this.xpProgress);
        panel.appendChild(xpOuter);

        // Hotbar
        const hotbar = document.createElement("div");
        hotbar.className = "hotbar";
        for (let i = 0; i < 9; i++) {
            const cell = document.createElement("div");
            cell.className = "hotbar-cell";
            if (i === 0) cell.classList.add("active");

            // Empty preview container
            const preview = document.createElement("div");
            preview.className = "block-preview";
            cell.appendChild(preview);

            const count = document.createElement("div");
            count.className = "count";
            cell.appendChild(count);

            hotbar.appendChild(cell);
            this.hotbarCells.push(cell);
        }
        panel.appendChild(hotbar);

        this.container.appendChild(panel);
    }

    /**
     * Updates health heart symbols.
     * Max health is 20 (10 hearts).
     */
    updateHealth(health: number): void {
        this.healthContainer.innerHTML = "";
        const heartsCount = 10;
        const currentHearts = health / 2; // e.g. 8.5 hearts

        for (let i = 0; i < heartsCount; i++) {
            const heart = document.createElement("div");
            heart.className = "heart";

            if (i < Math.floor(currentHearts)) {
                heart.classList.add("full");
            } else if (i === Math.floor(currentHearts) && currentHearts % 1 !== 0) {
                heart.classList.add("half");
            } else {
                heart.classList.add("empty");
            }
            this.healthContainer.appendChild(heart);
        }
    }

    /**
     * Updates hunger chicken leg symbols
     */
    updateHunger(hunger: number): void {
        this.hungerContainer.innerHTML = "";
        const legsCount = 10;
        const currentLegs = hunger / 2;

        for (let i = 0; i < legsCount; i++) {
            const leg = document.createElement("div");
            leg.className = "drumstick";

            if (i < Math.floor(currentLegs)) {
                leg.classList.add("full");
            } else if (i === Math.floor(currentLegs) && currentLegs % 1 !== 0) {
                leg.classList.add("half");
            } else {
                leg.classList.add("empty");
            }
            this.hungerContainer.appendChild(leg);
        }
    }

    updateXP(xpPercent: number, level: number): void {
        this.xpProgress.style.width = `${xpPercent}%`;
        this.xpLevelText.textContent = level.toString();
    }

    updateActiveSlot(slotIndex: number): void {
        this.hotbarCells.forEach((cell, idx) => {
            if (idx === slotIndex) {
                cell.classList.add("active");
            } else {
                cell.classList.remove("active");
            }
        });
    }

    /**
     * Updates hotbar inventory previews
     */
    updateHotbarItems(items: Array<{ type: string | BlockType; count: number } | null>): void {
        const res = localStorage.getItem("stonecraft_resolution") || "128x";
        for (let i = 0; i < 9; i++) {
            const item = items[i];
            const cell = this.hotbarCells[i];
            const preview = cell.querySelector(".block-preview") as HTMLDivElement;
            const count = cell.querySelector(".count") as HTMLDivElement;

            if (item) {
                preview.style.display = "block";
                
                let coords;
                if (typeof item.type === "number") {
                    coords = getTileCoords(item.type, "side");
                } else {
                    coords = TextureAtlasGenerator.getItemTileCoords(item.type);
                }

                preview.style.backgroundImage = `url('/resourcepack/${res}/atlas.png')`;
                preview.style.backgroundSize = "1600% 1600%";
                preview.style.backgroundPosition = `${(coords.tx / 15) * 100}% ${(coords.ty / 15) * 100}%`;
                preview.style.backgroundColor = "transparent";
                preview.style.border = "none";
                preview.style.borderRadius = "0";
                
                count.textContent = item.count > 1 ? item.count.toString() : "";
            } else {
                preview.style.display = "none";
                count.textContent = "";
            }
        }
    }

    addChatMessage(sender: string, text: string): void {
        const msg = document.createElement("div");
        msg.className = "chat-msg";

        const senderSpan = document.createElement("span");
        senderSpan.className = "sender";
        senderSpan.textContent = `<${sender}>`;
        if (sender === "Server") senderSpan.style.color = "#ff5555";
        else senderSpan.style.color = "#55ffff";

        const textSpan = document.createElement("span");
        textSpan.textContent = text;

        msg.appendChild(senderSpan);
        msg.appendChild(textSpan);

        this.chatLog.appendChild(msg);

        // Scroll to bottom
        this.chatLog.scrollTop = this.chatLog.scrollHeight;
    }

    showChatInput(show: boolean): void {
        if (show) {
            this.chatInputContainer.style.display = "block";
            this.chatInputField.focus();
        } else {
            this.chatInputContainer.style.display = "none";
            this.chatInputField.value = "";
            this.chatInputField.blur();
        }
    }

    getChatValue(): string {
        return this.chatInputField.value;
    }

    showAchievementToast(title: string, description: string): void {
        const toast = document.createElement("div");
        toast.className = "achievement-toast";

        const icon = document.createElement("div");
        icon.className = "achievement-icon";
        icon.innerHTML = "🏆";
        toast.appendChild(icon);

        const txt = document.createElement("div");
        txt.className = "achievement-text";

        const titleDiv = document.createElement("div");
        titleDiv.className = "achievement-title";
        titleDiv.textContent = "Achievement Unlocked!";
        txt.appendChild(titleDiv);

        const heading = document.createElement("div");
        heading.style.fontWeight = "bold";
        heading.style.fontSize = "13px";
        heading.textContent = title;
        txt.appendChild(heading);

        const desc = document.createElement("div");
        desc.className = "achievement-desc";
        desc.textContent = description;
        txt.appendChild(desc);

        toast.appendChild(txt);
        document.body.appendChild(toast);

        // Trigger slide-in
        setTimeout(() => toast.classList.add("show"), 100);

        // Sound effect Synthesis via Web Audio API (Classic XP ding)
        this.playAchievementSound();

        // Slide-out and remove
        setTimeout(() => {
            toast.classList.remove("show");
            setTimeout(() => toast.remove(), 600);
        }, 5000);
    }

    private playAchievementSound(): void {
        try {
            if (!this.audioCtx) {
                this.audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
            }
            const ctx = this.audioCtx;
            if (ctx.state === "suspended") ctx.resume();

            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = "triangle";
            osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
            osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1); // E5
            osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.2); // G5
            osc.frequency.setValueAtTime(1046.50, ctx.currentTime + 0.3); // C6

            gain.gain.setValueAtTime(0.15, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);

            osc.connect(gain);
            gain.connect(ctx.destination);

            osc.start();
            osc.stop(ctx.currentTime + 0.6);
        } catch (e) {
            console.warn("Sound synthesis error:", e);
        }
    }

    updateDebug(infoText: string, show: boolean): void {
        if (show) {
            this.debugPanel.style.display = "block";
            this.debugPanel.innerText = infoText;
        } else {
            this.debugPanel.style.display = "none";
        }
    }

    updateBubbles(oxygen: number): void {
        this.bubbleContainer.innerHTML = "";
        if (oxygen >= 300) {
            this.bubbleContainer.style.display = "none";
            return;
        }
        this.bubbleContainer.style.display = "flex";
        const bubblesCount = 10;
        const currentBubbles = oxygen / 30; // 0 to 10

        for (let i = 0; i < bubblesCount; i++) {
            const bubble = document.createElement("div");
            bubble.className = "bubble";
            if (i < Math.floor(currentBubbles)) {
                bubble.style.opacity = "1";
            } else {
                bubble.style.opacity = "0.2";
            }
            this.bubbleContainer.appendChild(bubble);
        }
    }

    destroy(): void {
        if (this.container && this.container.parentNode) {
            this.container.parentNode.removeChild(this.container);
        }
    }
}
