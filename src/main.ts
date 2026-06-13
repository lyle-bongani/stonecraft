// src/main.ts

import { GameClient } from "./client/GameClient";
import { GameServer } from "./server/GameServer";
import { BrowserStorageDriver } from "./server/BrowserStorageDriver";
import { setStorageDriver } from "./server/SaveSystem";
import { VirtualSocket } from "./client/VirtualSocket";

// 1. Build and Inject Glassmorphic Launch Menu Styles
const style = document.createElement("style");
style.textContent = `
    * {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
    }
    body, html {
        width: 100%;
        height: 100%;
        overflow: hidden;
        background: radial-gradient(circle at center, #18182d 0%, #07070b 100%);
        font-family: 'Outfit', 'Inter', sans-serif;
        color: #fff;
    }
    #menu-overlay {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
        background: rgba(0, 0, 0, 0.45);
        opacity: 1;
        transition: opacity 0.4s ease;
    }
    .menu-container {
        display: flex;
        width: 960px;
        height: 580px;
        background: rgba(22, 22, 38, 0.45);
        backdrop-filter: blur(25px);
        -webkit-backdrop-filter: blur(25px);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 24px;
        box-shadow: 0 30px 80px rgba(0, 0, 0, 0.6);
        overflow: hidden;
        animation: slideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) both;
    }
    @keyframes slideUp {
        0% { transform: translateY(40px); opacity: 0; }
        100% { transform: translateY(0); opacity: 1; }
    }
    .menu-sidebar {
        width: 240px;
        background: rgba(255, 255, 255, 0.01);
        border-right: 1px solid rgba(255, 255, 255, 0.06);
        padding: 35px 20px;
        display: flex;
        flex-direction: column;
        gap: 35px;
    }
    .menu-logo {
        font-size: 28px;
        font-weight: 900;
        letter-spacing: -1.5px;
        background: linear-gradient(135deg, #55ff55, #00bfff);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        text-shadow: 0 4px 20px rgba(85, 255, 85, 0.15);
        text-align: center;
    }
    .menu-tabs {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }
    .tab-btn {
        background: transparent;
        border: none;
        color: rgba(255, 255, 255, 0.5);
        padding: 12px 18px;
        border-radius: 12px;
        font-size: 14px;
        font-weight: 700;
        cursor: pointer;
        text-align: left;
        transition: all 0.2s ease;
        font-family: inherit;
    }
    .tab-btn:hover {
        background: rgba(255, 255, 255, 0.03);
        color: #fff;
    }
    .tab-btn.active {
        background: rgba(85, 255, 85, 0.08);
        color: #55ff55;
        border-left: 3px solid #55ff55;
        border-radius: 4px 12px 12px 4px;
    }
    .menu-content {
        flex: 1;
        padding: 40px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
    }
    .tab-content {
        display: none;
        flex-direction: column;
        gap: 20px;
        height: 100%;
    }
    .tab-content.active {
        display: flex;
    }
    .section-title {
        font-size: 24px;
        font-weight: 800;
        margin-bottom: 5px;
        color: #fff;
    }
    .section-desc {
        font-size: 14px;
        color: rgba(255,255,255,0.6);
    }
    .input-group {
        display: flex;
        flex-direction: column;
        gap: 6px;
        text-align: left;
        width: 100%;
    }
    .input-group label {
        font-size: 10px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 1.5px;
        opacity: 0.55;
    }
    .input-group input, .input-group select {
        width: 100%;
        background: rgba(255,255,255,0.03);
        border: 1px solid rgba(255,255,255,0.08);
        border-radius: 12px;
        padding: 12px 16px;
        color: #fff;
        font-size: 14px;
        outline: none;
        transition: border-color 0.2s, box-shadow 0.2s;
        font-family: inherit;
    }
    .input-group input:focus, .input-group select:focus {
        border-color: #55ff55;
        box-shadow: 0 0 10px rgba(85,255,85,0.15);
        background: rgba(255,255,255,0.05);
    }
    .form-row {
        display: flex;
        gap: 16px;
        width: 100%;
    }
    .menu-btn {
        background: linear-gradient(135deg, #55ff55, #00d55b);
        color: #000;
        border: none;
        border-radius: 12px;
        padding: 12px 24px;
        font-size: 14px;
        font-weight: 800;
        cursor: pointer;
        transition: all 0.2s ease;
        box-shadow: 0 4px 15px rgba(85,255,85,0.25);
        font-family: inherit;
        text-align: center;
        align-self: flex-start;
    }
    .menu-btn:hover {
        transform: translateY(-2px);
        box-shadow: 0 8px 25px rgba(85,255,85,0.4);
    }
    .menu-btn:active {
        transform: translateY(0);
    }
    .menu-btn.secondary {
        background: rgba(255,255,255,0.06);
        color: #fff;
        border: 1px solid rgba(255,255,255,0.08);
        box-shadow: none;
    }
    .menu-btn.secondary:hover {
        background: rgba(255,255,255,0.12);
        box-shadow: 0 4px 15px rgba(255,255,255,0.05);
    }
    .info-card {
        background: rgba(255,255,255,0.02);
        border: 1px solid rgba(255,255,255,0.05);
        border-radius: 16px;
        padding: 20px;
        display: flex;
        flex-direction: column;
        gap: 8px;
    }
    .info-card h3 {
        font-size: 15px;
        font-weight: 700;
    }
    .info-card p {
        font-size: 13px;
        line-height: 1.6;
        color: rgba(255,255,255,0.65);
    }
    .create-world-form {
        background: rgba(255,255,255,0.02);
        border: 1px solid rgba(255,255,255,0.05);
        border-radius: 16px;
        padding: 20px;
        display: flex;
        flex-direction: column;
        gap: 16px;
    }
    .create-world-form h3 {
        font-size: 15px;
        font-weight: 700;
    }
    .worlds-section {
        display: flex;
        flex-direction: column;
        gap: 12px;
        flex: 1;
    }
    .worlds-section h3 {
        font-size: 15px;
        font-weight: 700;
    }
    .worlds-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
        overflow-y: auto;
        max-height: 180px;
        padding-right: 5px;
    }
    .world-card {
        background: rgba(255, 255, 255, 0.02);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 12px;
        padding: 12px 18px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        transition: all 0.2s ease;
    }
    .world-card:hover {
        background: rgba(255, 255, 255, 0.04);
        border-color: rgba(255, 255, 255, 0.1);
    }
    .world-details {
        display: flex;
        flex-direction: column;
        gap: 4px;
        text-align: left;
    }
    .world-name {
        font-size: 15px;
        font-weight: 700;
    }
    .world-meta {
        font-size: 11px;
        color: rgba(255, 255, 255, 0.45);
        letter-spacing: 0.5px;
    }
    .world-actions {
        display: flex;
        gap: 8px;
    }
    .btn-sm {
        padding: 8px 14px;
        border-radius: 8px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        border: none;
        transition: all 0.15s ease;
        font-family: inherit;
    }
    .btn-sm.play {
        background: #55ff55;
        color: #000;
    }
    .btn-sm.play:hover {
        background: #77ff77;
        transform: scale(1.03);
    }
    .btn-sm.delete {
        background: rgba(255, 60, 60, 0.15);
        color: #ff5555;
        border: 1px solid rgba(255, 85, 85, 0.2);
    }
    .btn-sm.delete:hover {
        background: rgba(255, 60, 60, 0.3);
        color: #ff7777;
    }
    .no-worlds {
        font-size: 13px;
        color: rgba(255,255,255,0.4);
        text-align: center;
        padding: 20px;
        background: rgba(255,255,255,0.01);
        border: 1px dashed rgba(255,255,255,0.05);
        border-radius: 12px;
    }
    .mods-list {
        display: flex;
        flex-direction: column;
        gap: 12px;
    }
    .mod-item {
        background: rgba(255, 255, 255, 0.02);
        border: 1px solid rgba(255, 255, 255, 0.05);
        border-radius: 16px;
        padding: 16px 20px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        text-align: left;
    }
    .mod-info {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }
    .mod-info h4 {
        font-size: 14px;
        font-weight: 700;
    }
    .mod-info p {
        font-size: 12px;
        color: rgba(255,255,255,0.5);
    }
    .switch {
        position: relative;
        display: inline-block;
        width: 44px;
        height: 24px;
    }
    .switch input {
        opacity: 0;
        width: 0;
        height: 0;
    }
    .slider {
        position: absolute;
        cursor: pointer;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background-color: rgba(255, 255, 255, 0.1);
        transition: .3s;
        border-radius: 24px;
        border: 1px solid rgba(255, 255, 255, 0.05);
    }
    .slider:before {
        position: absolute;
        content: "";
        height: 16px;
        width: 16px;
        left: 3px;
        bottom: 3px;
        background-color: #aaa;
        transition: .3s;
        border-radius: 50%;
    }
    input:checked + .slider {
        background-color: rgba(85, 255, 85, 0.2);
        border-color: rgba(85, 255, 85, 0.4);
    }
    input:checked + .slider:before {
        transform: translateX(20px);
        background-color: #55ff55;
        box-shadow: 0 0 8px #55ff55;
    }
    #game-canvas {
        display: block;
        width: 100%;
        height: 100%;
    }
`;
document.head.appendChild(style);

// 2. Build the DOM Layout
const overlay = document.createElement("div");
overlay.id = "menu-overlay";

overlay.innerHTML = `
    <div class="menu-container">
        <div class="menu-sidebar">
            <div class="menu-logo">STONECRAFT</div>
            <div class="menu-tabs">
                <button class="tab-btn active" data-tab="dashboard">Dashboard</button>
                <button class="tab-btn" data-tab="singleplayer">Singleplayer</button>
                <button class="tab-btn" data-tab="multiplayer">Multiplayer</button>
                <button class="tab-btn" data-tab="mods">Mods & Packs</button>
            </div>
        </div>
        <div class="menu-content">
            <!-- Dashboard Page -->
            <div class="tab-content active" id="tab-dashboard">
                <h2 class="section-title">Dashboard</h2>
                <p class="section-desc">Manage player profile and configure default parameters.</p>
                <div class="form-row">
                    <div class="input-group">
                        <label for="username-input">Player Username</label>
                        <input type="text" id="username-input" value="Player_Voxel" />
                    </div>
                    <div class="input-group">
                        <label for="mode-select">Default Gamemode</label>
                        <select id="mode-select">
                            <option value="survival">Survival Mode</option>
                            <option value="creative">Creative Mode</option>
                        </select>
                    </div>
                    <div class="input-group">
                        <label for="resolution-select">Texture Resolution</label>
                        <select id="resolution-select">
                            <option value="16x">16x (Fast)</option>
                            <option value="32x">32x (Standard)</option>
                            <option value="64x">64x (Detailed)</option>
                            <option value="128x">128x (Ultra/Roundista)</option>
                        </select>
                    </div>
                </div>
                <div class="info-card">
                    <h3>Voxel Sandbox Engine</h3>
                    <p>Welcome to Stonecraft! A fully client-side and multiplayer-capable 3D sandbox voxel engine built on WebGL (Three.js), featuring custom physics, procedural biome generation, real-time lighting calculation, and full redstone simulation.</p>
                </div>
                <button class="menu-btn" id="quick-play-btn">Quick Play Local World</button>
            </div>

            <!-- Singleplayer Page -->
            <div class="tab-content" id="tab-singleplayer">
                <h2 class="section-title">Singleplayer Saves</h2>
                <p class="section-desc">Manage your locally stored offline voxel worlds.</p>
                
                <div class="create-world-form">
                    <h3>Create New World</h3>
                    <div class="form-row">
                        <div class="input-group">
                            <label for="world-name-input">World Name</label>
                            <input type="text" id="world-name-input" placeholder="My New Voxel World" />
                        </div>
                        <div class="input-group">
                            <label for="world-seed-input">World Seed</label>
                            <input type="text" id="world-seed-input" placeholder="stonecraft" />
                        </div>
                    </div>
                    <button class="menu-btn secondary" id="create-world-btn">Create & Play</button>
                </div>

                <div class="worlds-section">
                    <h3>Select Saved World</h3>
                    <div class="worlds-list" id="worlds-list">
                        <!-- Dynamic worlds injected here -->
                    </div>
                </div>
            </div>

            <!-- Multiplayer Page -->
            <div class="tab-content" id="tab-multiplayer">
                <h2 class="section-title">Multiplayer Server Connect</h2>
                <p class="section-desc">Connect to authoritative online Stonecraft servers.</p>
                <div class="info-card">
                    <h3>Server Connection Details</h3>
                    <p>Enter a WebSocket connection address to join external servers hosted remotely or locally. Your chunks will stream dynamically from the host server.</p>
                </div>
                <div class="input-group">
                    <label for="server-url-input">Server Address</label>
                    <input type="text" id="server-url-input" value="ws://localhost:8080" />
                </div>
                <button class="menu-btn" id="connect-server-btn">Join Server</button>
            </div>

            <!-- Mods Page -->
            <div class="tab-content" id="tab-mods">
                <h2 class="section-title">Mods & Customizations</h2>
                <p class="section-desc">Toggle client-side modifications and custom behaviors.</p>
                
                <div class="mods-list">
                    <div class="mod-item">
                        <div class="mod-info">
                            <h4>Texture Pack Resolution</h4>
                            <p>Configure client texture packs (16x, 32x, 64x, 128x) directly from the main Dashboard tab.</p>
                        </div>
                    </div>
                    <div class="mod-item">
                        <div class="mod-info">
                            <h4>Fast Lighting Solver</h4>
                            <p>Speeds up lighting propagation calculation by reducing neighbor checks.</p>
                        </div>
                        <label class="switch">
                            <input type="checkbox" id="mod-fast-light">
                            <span class="slider"></span>
                        </label>
                    </div>
                    <div class="mod-item">
                        <div class="mod-info">
                            <h4>Atmospheric Volumetric Fog</h4>
                            <p>Renders a smooth exponential fog density overlay for a warmer atmosphere.</p>
                        </div>
                        <label class="switch">
                            <input type="checkbox" id="mod-fog">
                            <span class="slider"></span>
                        </label>
                    </div>
                    <div class="mod-item">
                        <div class="mod-info">
                            <h4>Aggressive Mobs AI</h4>
                            <p>Increases zombie and skeleton pathfinding speed and attack rate.</p>
                        </div>
                        <label class="switch">
                            <input type="checkbox" id="mod-mobs-ai">
                            <span class="slider"></span>
                        </label>
                    </div>
                </div>
            </div>
        </div>
    </div>
`;

document.body.appendChild(overlay);

// 3. Setup canvas element
const canvas = document.createElement("canvas");
canvas.id = "game-canvas";
document.body.appendChild(canvas);

// 4. Setup "Quit to Title" floating button
const quitBtn = document.createElement("button");
quitBtn.id = "quit-to-title-btn";
quitBtn.textContent = "Quit to Title";
quitBtn.style.cssText = `
    position: absolute;
    top: 15px;
    right: 15px;
    z-index: 9999;
    padding: 10px 18px;
    background: rgba(255, 60, 60, 0.45);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 8px;
    color: white;
    font-weight: bold;
    cursor: pointer;
    font-family: 'Outfit', sans-serif;
    transition: all 0.2s ease;
    display: none;
`;
document.body.appendChild(quitBtn);

// 5. Game instance references
let activeClient: GameClient | null = null;
let activeServer: GameServer | null = null;

// 6. Navigation and settings persistence
const usernameInput = document.getElementById("username-input") as HTMLInputElement;
const modeSelect = document.getElementById("mode-select") as HTMLSelectElement;

usernameInput.value = localStorage.getItem("stonecraft_username") || `Player_${Math.floor(1000 + Math.random() * 9000)}`;
modeSelect.value = localStorage.getItem("stonecraft_mode") || "survival";

usernameInput.addEventListener("input", () => {
    localStorage.setItem("stonecraft_username", usernameInput.value);
});
modeSelect.addEventListener("change", () => {
    localStorage.setItem("stonecraft_mode", modeSelect.value);
});

// Resolution and mod switches setup
const resolutionSelect = document.getElementById("resolution-select") as HTMLSelectElement;
const modFastLight = document.getElementById("mod-fast-light") as HTMLInputElement;
const modFog = document.getElementById("mod-fog") as HTMLInputElement;
const modMobsAi = document.getElementById("mod-mobs-ai") as HTMLInputElement;

resolutionSelect.value = localStorage.getItem("stonecraft_resolution") || "128x";
modFastLight.checked = localStorage.getItem("stonecraft_mod_fastlight") === "true";
modFog.checked = localStorage.getItem("stonecraft_mod_fog") !== "false";
modMobsAi.checked = localStorage.getItem("stonecraft_mod_mobsai") === "true";

resolutionSelect.addEventListener("change", () => {
    localStorage.setItem("stonecraft_resolution", resolutionSelect.value);
    window.location.reload();
});
modFastLight.addEventListener("change", () => localStorage.setItem("stonecraft_mod_fastlight", modFastLight.checked.toString()));
modFog.addEventListener("change", () => localStorage.setItem("stonecraft_mod_fog", modFog.checked.toString()));
modMobsAi.addEventListener("change", () => localStorage.setItem("stonecraft_mod_mobsai", modMobsAi.checked.toString()));

// Tabs switching
const tabButtons = document.querySelectorAll(".tab-btn");
tabButtons.forEach(btn => {
    btn.addEventListener("click", () => {
        tabButtons.forEach(b => b.classList.remove("active"));
        document.querySelectorAll(".tab-content").forEach(tc => tc.classList.remove("active"));
        
        btn.classList.add("active");
        const targetTab = btn.getAttribute("data-tab");
        document.getElementById(`tab-${targetTab}`)!.classList.add("active");

        if (targetTab === "singleplayer") {
            updateWorldsList();
        }
    });
});

// 7. IndexedDB Worlds Management
const browserDriver = new BrowserStorageDriver();

async function updateWorldsList(): Promise<void> {
    const listDiv = document.getElementById("worlds-list")!;
    listDiv.innerHTML = "";
    
    // Set active browser driver to list worlds
    setStorageDriver(browserDriver);
    const worldNames = await browserDriver.listWorlds();
    
    if (worldNames.length === 0) {
        listDiv.innerHTML = `<div class="no-worlds">No saved worlds. Create one above to get started!</div>`;
        return;
    }

    for (const worldName of worldNames) {
        const meta = await browserDriver.loadWorldMeta(worldName);
        const seed = meta ? meta.seed : "stonecraft";
        const mode = meta ? meta.mode : "survival";
        
        const card = document.createElement("div");
        card.className = "world-card";
        card.innerHTML = `
            <div class="world-details">
                <div class="world-name">${worldName}</div>
                <div class="world-meta">Seed: ${seed} | Mode: ${mode.toUpperCase()}</div>
            </div>
            <div class="world-actions">
                <button class="btn-sm play" data-world="${worldName}">Play</button>
                <button class="btn-sm delete" data-world="${worldName}">Delete</button>
            </div>
        `;
        
        card.querySelector(".play")!.addEventListener("click", () => {
            launchSingleplayer(worldName);
        });
        
        card.querySelector(".delete")!.addEventListener("click", async () => {
            if (confirm(`Are you sure you want to delete the world "${worldName}"?`)) {
                await browserDriver.deleteWorld(worldName);
                updateWorldsList();
            }
        });

        listDiv.appendChild(card);
    }
}

// World Creation Form
const createWorldBtn = document.getElementById("create-world-btn")!;
createWorldBtn.addEventListener("click", async () => {
    const nameInput = document.getElementById("world-name-input") as HTMLInputElement;
    const seedInput = document.getElementById("world-seed-input") as HTMLInputElement;

    const worldName = nameInput.value.trim().replace(/[^a-zA-Z0-9_\- ]/g, "");
    if (!worldName) {
        alert("Please enter a valid world name!");
        return;
    }

    const seed = seedInput.value.trim() || "stonecraft";
    const mode = modeSelect.value as "survival" | "creative";

    setStorageDriver(browserDriver);
    const existingMeta = await browserDriver.loadWorldMeta(worldName);
    if (existingMeta) {
        alert("A world with that name already exists!");
        return;
    }

    const meta = {
        name: worldName,
        seed: seed,
        mode: mode,
        created: Date.now(),
        lastPlayed: Date.now()
    };
    await browserDriver.saveWorldMeta(worldName, meta);

    nameInput.value = "";
    seedInput.value = "";

    await updateWorldsList();
    launchSingleplayer(worldName);
});

// Quick Play
const quickPlayBtn = document.getElementById("quick-play-btn")!;
quickPlayBtn.addEventListener("click", async () => {
    setStorageDriver(browserDriver);
    const existingMeta = await browserDriver.loadWorldMeta("default_world");
    if (!existingMeta) {
        const meta = {
            name: "default_world",
            seed: "stonecraft",
            mode: modeSelect.value as "survival" | "creative",
            created: Date.now(),
            lastPlayed: Date.now()
        };
        await browserDriver.saveWorldMeta("default_world", meta);
    }
    launchSingleplayer("default_world");
});

// Multiplayer Connection
const connectServerBtn = document.getElementById("connect-server-btn")!;
connectServerBtn.addEventListener("click", () => {
    launchMultiplayer();
});

// 8. Launch functions
async function launchSingleplayer(worldName: string): Promise<void> {
    // Initialize storage driver to browser IndexedDB
    setStorageDriver(browserDriver);

    const meta = await browserDriver.loadWorldMeta(worldName);
    const seed = meta ? meta.seed : "stonecraft";
    const mode = meta ? meta.mode : "survival";
    const username = usernameInput.value.trim() || "Player";

    if (meta) {
        meta.lastPlayed = Date.now();
        await browserDriver.saveWorldMeta(worldName, meta);
    }

    // Fade out overlay
    overlay.style.opacity = "0";
    overlay.style.pointerEvents = "none";

    setTimeout(() => {
        overlay.remove();

        // Spawn local server
        const server = new GameServer(worldName, seed);
        server.start();

        // Create virtual loopback sockets
        const { client: clientSocket, server: serverSocket } = VirtualSocket.createPair();

        // Handshake local server
        server.handleConnection(serverSocket);

        // Instantiate GameClient core with custom socket
        const client = new GameClient(canvas);
        client.init(username, mode, "", clientSocket);

        activeClient = client;
        activeServer = server;
    }, 400);
}

function launchMultiplayer(): void {
    const username = usernameInput.value.trim() || "Player";
    const mode = modeSelect.value as "survival" | "creative";
    const serverUrlInput = document.getElementById("server-url-input") as HTMLInputElement;
    const serverUrl = serverUrlInput.value.trim() || `ws://${window.location.hostname}:8080`;

    // Fade out overlay
    overlay.style.opacity = "0";
    overlay.style.pointerEvents = "none";

    setTimeout(() => {
        overlay.remove();

        // Connect directly to remote server URL
        const client = new GameClient(canvas);
        client.init(username, mode, serverUrl);

        activeClient = client;
        activeServer = null;
    }, 400);
}

// 9. Quit Game lifecycle
function quitGame(): void {
    if (activeClient) {
        activeClient.destroy();
        activeClient = null;
    }
    if (activeServer) {
        activeServer.stop();
        activeServer = null;
    }

    // Hide quit floating button
    quitBtn.style.display = "none";

    // Re-attach launch menu
    document.body.appendChild(overlay);
    setTimeout(() => {
        overlay.style.opacity = "1";
        overlay.style.pointerEvents = "auto";
    }, 0);
}

// Bind quit button click
quitBtn.addEventListener("click", () => {
    quitGame();
});

// Pointer Lock change listener to show/hide "Quit to Title"
document.addEventListener("pointerlockchange", () => {
    const isLocked = document.pointerLockElement !== null;
    if (activeClient) {
        quitBtn.style.display = isLocked ? "none" : "block";
    }
});
