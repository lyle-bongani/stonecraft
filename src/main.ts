// src/main.ts

import { GameClient } from "./client/GameClient";

// 1. Build and Inject Menu Styles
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
        background: radial-gradient(circle at center, #111122 0%, #050508 100%);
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
        background: rgba(0, 0, 0, 0.5);
    }
    .menu-card {
        background: rgba(15, 15, 25, 0.65);
        backdrop-filter: blur(20px);
        -webkit-backdrop-filter: blur(20px);
        border: 1px solid rgba(255, 255, 255, 0.08);
        padding: 40px;
        border-radius: 24px;
        box-shadow: 0 30px 60px rgba(0,0,0,0.8);
        width: 440px;
        display: flex;
        flex-direction: column;
        gap: 24px;
        text-align: center;
        animation: slideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) both;
    }
    @keyframes slideUp {
        0% { transform: translateY(40px); opacity: 0; }
        100% { transform: translateY(0); opacity: 1; }
    }
    .menu-title {
        font-size: 38px;
        font-weight: 800;
        letter-spacing: -1px;
        background: linear-gradient(135deg, #55ff55, #00bfff);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        text-shadow: 0 4px 20px rgba(85, 255, 85, 0.15);
        margin-bottom: 8px;
    }
    .menu-subtitle {
        font-size: 13px;
        opacity: 0.6;
        text-transform: uppercase;
        letter-spacing: 2px;
        margin-bottom: 16px;
    }
    .input-group {
        display: flex;
        flex-direction: column;
        gap: 8px;
        text-align: left;
    }
    .input-group label {
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 1px;
        opacity: 0.5;
    }
    .input-group input, .input-group select {
        width: 100%;
        background: rgba(255,255,255,0.04);
        border: 1px solid rgba(255,255,255,0.08);
        border-radius: 12px;
        padding: 12px 16px;
        color: #fff;
        font-size: 14px;
        outline: none;
        transition: border-color 0.25s, box-shadow 0.25s;
    }
    .input-group input:focus, .input-group select:focus {
        border-color: #55ff55;
        box-shadow: 0 0 10px rgba(85,255,85,0.25);
    }
    .menu-btn {
        background: linear-gradient(135deg, #55ff55, #00bb55);
        color: #000;
        border: none;
        border-radius: 14px;
        padding: 14px;
        font-size: 16px;
        font-weight: 700;
        cursor: pointer;
        transition: transform 0.2s, box-shadow 0.25s;
        box-shadow: 0 8px 25px rgba(85,255,85,0.3);
        margin-top: 12px;
    }
    .menu-btn:hover {
        transform: translateY(-2px);
        box-shadow: 0 12px 30px rgba(85,255,85,0.45);
    }
    .menu-btn:active {
        transform: translateY(0);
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

const card = document.createElement("div");
card.className = "menu-card";

const title = document.createElement("h1");
title.className = "menu-title";
title.textContent = "STONECRAFT";
card.appendChild(title);

const subtitle = document.createElement("p");
subtitle.className = "menu-subtitle";
subtitle.textContent = "3D Voxel Sandbox Engine";
card.appendChild(subtitle);

// Username input
const usernameGroup = document.createElement("div");
usernameGroup.className = "input-group";
const userLabel = document.createElement("label");
userLabel.textContent = "Player Username";
usernameGroup.appendChild(userLabel);
const userInput = document.createElement("input");
userInput.type = "text";
userInput.value = `Player_${Math.floor(1000 + Math.random() * 9000)}`;
usernameGroup.appendChild(userInput);
card.appendChild(usernameGroup);

// Gamemode dropdown
const modeGroup = document.createElement("div");
modeGroup.className = "input-group";
const modeLabel = document.createElement("label");
modeLabel.textContent = "World Gamemode";
modeGroup.appendChild(modeLabel);
const modeSelect = document.createElement("select");
const optSurvival = document.createElement("option");
optSurvival.value = "survival";
optSurvival.textContent = "Survival Mode";
const optCreative = document.createElement("option");
optCreative.value = "creative";
optCreative.textContent = "Creative Mode";
modeSelect.appendChild(optSurvival);
modeSelect.appendChild(optCreative);
modeGroup.appendChild(modeSelect);
card.appendChild(modeGroup);

// Server address input
const serverGroup = document.createElement("div");
serverGroup.className = "input-group";
const serverLabel = document.createElement("label");
serverLabel.textContent = "Server WebSocket Connection URL";
serverGroup.appendChild(serverLabel);
const serverInput = document.createElement("input");
serverInput.type = "text";
serverInput.value = `ws://${window.location.hostname}:8080`;
serverGroup.appendChild(serverInput);
card.appendChild(serverGroup);

// Start Button
const startBtn = document.createElement("button");
startBtn.className = "menu-btn";
startBtn.textContent = "Enter Sandbox World";
card.appendChild(startBtn);

overlay.appendChild(card);
document.body.appendChild(overlay);

// 3. Setup canvas element
const canvas = document.createElement("canvas");
canvas.id = "game-canvas";
document.body.appendChild(canvas);

// 4. Bind Enter click to start client
startBtn.addEventListener("click", () => {
    const username = userInput.value.trim();
    const mode = modeSelect.value as "survival" | "creative";
    const serverUrl = serverInput.value.trim();

    if (username === "") return;

    // Fade out overlay
    overlay.style.transition = "opacity 0.4s ease";
    overlay.style.opacity = "0";
    setTimeout(() => {
        overlay.remove();

        // Instantiate GameClient core
        const client = new GameClient(canvas);
        client.init(username, mode, serverUrl);
    }, 400);
});
