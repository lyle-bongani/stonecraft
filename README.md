# <p align="center"><img src="public/banner.png" alt="Stonecraft Banner" width="100%"></p>

<p align="center">
  <img src="https://img.shields.io/github/stars/user/stonecraft?style=for-the-badge&color=ffd700" alt="GitHub stars">
  <img src="https://img.shields.io/github/license/user/stonecraft?style=for-the-badge&color=blue" alt="License">
  <img src="https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=three.js&logoColor=white" alt="Three.js">
  <img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js">
  <img src="https://img.shields.io/badge/WebSockets-010101?style=for-the-badge&logo=websocket&logoColor=white" alt="WebSockets">
</p>

---

## 🎮 Stonecraft - 3D Voxel Sandbox Game Engine

Stonecraft is a complete, high-performance, multiplayer-ready Minecraft-inspired voxel sandbox game and custom engine built **completely from scratch** in TypeScript, WebGL/Three.js, and Node.js. 

With zero external game frameworks (no Unity, no Unreal, no prebuilt voxel libraries), Stonecraft implements its own procedural world generators, double-channel voxel lighting solver, swept AABB physics, redstone-like logic engine, AI mob ticks, and a Web Audio synthesis sound design.

---

## 📌 Table of Contents
* [🌟 Engine & Mechanics Showcase](#-engine--mechanics-showcase)
* [🗺️ Dimensions & Biomes](#%EF%B8%8F-dimensions--biomes)
* [🏰 Advanced Structures & Treasure System](#-advanced-structures--treasure-system)
* [⚔️ Combat, Bosses, & Quests](#%EF%B8%8F-combat-bosses--quests)
* [🌾 Farming & Animal Breeding](#-farming-and-animal-breeding)
* [💼 Villager Economy & Schedule AI](#-villager-economy--schedule-ai)
* [🔌 Redstone Automation & Logic](#-redstone-automation--logic)
* [🔮 Enchantment & Progression](#-enchantment--progression)
* [🎵 Sound Synthesis Engine](#-sound-synthesis-engine)
* [🔌 Mod Loader API](#-mod-loader-api)
* [🚀 Getting Started](#-getting-started)
* [🎮 Game Controls](#-game-controls)
* [🛡️ Built-in Security & Safety](#%EF%B8%8F-built-in-security--safety)
* [📂 Codebase Architecture](#-codebase-architecture)
* [📄 License](#-license)

---

## 🌟 Engine & Mechanics Showcase

### ⚡ Culled-Face Mesher & Ambient Occlusion (AO)
* **High-Speed Culling**: The chunk mesher scans neighboring blocks in $+X, -X, +Y, -Y, +Z, -Z$ directions. Vertices are only allocated for faces adjacent to air or transparent blocks, reducing render vertex buffers by over **92%** and maintaining a stable 60 FPS under high render distances.
* **Vertex-Level Ambient Occlusion**: Horizontally placed faces evaluate surrounding blocks to shade vertex corners dynamically:
  - 0 adjacent blocks blocking light: `1.0` multiplier (full brightness)
  - 1 adjacent block: `0.85` multiplier
  - 2 adjacent blocks: `0.70` multiplier
  - 3 adjacent blocks (tight corner): `0.55` multiplier (maximum corner shadow)

### 💡 Double-Channel Voxel Lighting
Lights are packed into 4-bit nibbles of a single byte (`(Skylight << 4) | Blocklight`):
* **Skylight Channel**: Propagates vertically from the sky down. When hitting a block, it transitions into horizontal decay.
* **Blocklight Channel**: Torches, Glowstones, and Lava propagate block light outwards, decaying by `1` blocklight value per voxel traversal.
* **Queue-based BFS Solver**: Block updates trigger flood-fill solvers that dynamically recalculate lights when blocks are placed or destroyed.

### 🏃 Swept AABB Physics sliding
* Custom collision detection resolves overlapping entity boxes axis-by-axis, allowing players and mobs to slide smoothly along walls and corners without clipping or falling through chunk boundaries.

---

## 🗺️ Dimensions & Biomes

Explore three distinct dimensions, each generated procedurally using deterministic fBm noise values:

1. **Overworld**: Consists of biomes including flat **Plains**, rolling **Forests**, dunes **Deserts**, massive snowy **Mountains**, and deep **Oceans** with automatic underwater breathing bubble overlays.
2. **Nether Realm**: A hellish cavern dimension with soul sand beds, netherrack ceilings, and vast lava oceans.
3. **Void Realm (The End)**: A central floating island constructed of end stone, surrounded by dark obsidian pillars and a bottomless void.

---

## 🏰 Advanced Structures & Treasure System

World generation spawns a series of decorative and gameplay structures:
* **Villages**: Clusters of wooden huts, workstations, pathways, and beds.
* **Desert Temples**: Sandstone towers with hidden chambers containing treasure.
* **Dungeons**: Hidden stone-brick chambers with mob spawners and loot chests.
* **Mineshafts & Camps**: Abandoned mineshafts with support beams and rails, and wilderness campsites.
* **Treasure Loot Tables**: Chests generated in these structures pull loot from tier tables, rewarding players with items, resources, and legendary diamond tools.

---

## ⚔️ Combat, Bosses, & Quests

### 💥 Boss Battles & Mechanics
* **Mini Bosses**: Battle the **Stone Guardian** (Overworld ruins), the **Skeleton King** (caves, fires arrows and summons skeletons), and the **Cave Beast** (charges with heavy knockback).
* **Ancient Dragon**: The final main boss located in the Void Realm. It flies around the center of the End island, charges at the player, and shoots explosive dragon fireballs.
* **Phases**: Bosses transition to **Phase 2** at $< 50\%$ HP, gaining visual red glows, increased movement speed, and aggressive attack patterns.

### 📜 Quests & Optional Lore
* **Interactive Quests**: Undertake exploration, mining, hunting, and village trading quests to earn XP rewards and emeralds.
* **Lost Lore**: Discover hidden writings, ancient journals, and scriptures explaining the mysteries of the voxel world.

---

## 🌾 Farming and Animal Breeding

* **Crop Growth**: Plant wheat seeds, potatoes, and carrots. Crops grow randomly through 4 distinct stages when exposed to sunlight or light levels $\ge 8$. Use **Bone Meal** to accelerate growth instantly.
* **Animal Husbandry**: Feed Wheat or Carrots to Sheep and Pigs to trigger **Love Mode**. Animals will pathfind to each other, breed, and spawn baby animals that grow into adults over time.

---

## 💼 Villager Economy & Schedule AI

* **Daily Schedules**: Villagers wander during the day, head to their workstation blocks (like Crafting Tables or Furnaces) to work, and walk back to their village homes to sleep at night.
* **Reputation & Economy**: Earn reputation points by trading resources for **Emeralds** or purchasing rare enchanted equipment. High reputation grants permanent pricing discounts.
* **Professions**: Trade with Farmers, Blacksmiths, Fishermen, Librarians, and Clerics.

---

## 🔌 Redstone Automation & Logic

A complete redstone-like wire circuit simulator:
* **Wires & Signal Decay**: Signals propagate up to 15 blocks.
* **Components**: Lever switches, buttons, wood pressure plates, repeaters, redstone torches (signal inverters), and lamps.
* **Pistons**: Standard and sticky pistons push or pull blocks up to a maximum limit of 12 blocks.

---

## 🔮 Enchantment & Progression

* **Enchantment Table**: Surround tables with up to 15 bookshelves to unlock maximum level-30 options.
* **Enchantments**: Equip your gear with **Efficiency**, **Fortune**, **Silk Touch**, **Unbreaking**, **Mending**, **Sharpness**, **Protection**, **Fire Protection**, **Feather Falling**, **Power**, and **Infinity**.
* **100+ Achievements**: Earn achievements across Exploration, Combat, Building, Mining, Bosses, Farming, and Trading.

---

## 🎵 Sound Synthesis Engine

No external mp3/wav audio assets! Stonecraft synthesizes classic 8-bit sound effects in real-time using the browser's native **Web Audio API**:
* Block breaking and block placement sound effects
* Eating crunch sound effects with pitch modulation
* Zombie groans, creeper fuses, skeleton arrow shots
* Rain ambience and thunder claps

---

## 🔌 Mod Loader API

Extend the game with custom JSON modifications:
* **Custom Registrations**: Register custom blocks (defining colors, solidity, transparency, light emission), custom items, and custom crafting recipes.
* **Modpacks**: Load remote mod packages asynchronously from JSON endpoints.

---

## 🚀 Getting Started

Ensure you have [Node.js (v22+)](https://nodejs.org) installed.

```bash
# Clone the repository
git clone https://github.com/user/stonecraft.git
cd stonecraft

# Install dependencies
npm install

# Start both servers (Frontend Dev Server + Backend Game Loop)
npm start
```

*The client dev server runs on `http://localhost:3000` (automatically opening in your default web browser) and connects to the backend authoritative server on port `8080`.*

### Individual Build Scripts
* Run frontend client only: `npm run dev`
* Run backend loop only: `npm run server`
* Build production client bundle: `npm run build`

---

## 🎮 Game Controls

* **Movement**: `W` / `A` / `S` / `D` (Walk), `Space` (Jump), `Left Shift` (Sneak).
  * *Creative mode: Double-click Space to fly, hold Space to go up, and hold Left Shift to go down.*
* **Block Interaction**:
  * `Left Click`: Break block.
  * `Right Click`: Place active hotbar block, flip levers, open chests/crafting tables/furnaces, or eat food.
* **Menus & Views**:
  * `E`: Open/Close Inventory, Crafting, and stats.
  * `1` to `9` / `Scroll Wheel`: Change active hotbar slot.
  * `T`: Open chat log. Type `/` to enter console commands (e.g. `/gamemode creative`, `/tp x y z`, `/time set day`, `/give coal 64`).

---

## 🛡️ Built-in Security & Safety

* **Buffer-Flooding Prevention**: Enforces a strict **64 KB** packet limit on connection channels.
* **Network Rate-Limiter**: Throttles clients exceeding **40 messages per second** to prevent flood exploits.
* **XSS Chat Shield**: Renders chat messages using `textContent` instead of parsed HTML.
* **Coordinate Range Sanitization**: Rejects NaN, Infinity, or excessive coordinates ($>100,000$).

---

## 📂 Codebase Architecture

```mermaid
graph TD
    subgraph Shared Common Modules
        Math[Math: Vector3D, SimplexNoise, Raycast]
        Physics[Physics: Swept AABB Collisions]
        Recipes[Recipes: Crafting Grid Matcher]
    end

    subgraph Server-Side Core
        ServerMain[Server.ts - WebSocket Server] --> GameServer[GameServer.ts - Loop 20 FPS]
        GameServer --> ServerWorld[ServerWorld.ts - Overworld/Nether/End]
        ServerWorld --> WorldGen[WorldGenerator.ts - Procedural Biomes]
        ServerWorld --> LightSolver[Lighting.ts - Skylight/Blocklight Floodfill]
        ServerWorld --> RedstoneSys[Redstone.ts - Piston pushes & Wires]
        ServerWorld --> MobsAI[Entities.ts - Zombie/Skeleton/Creeper AI]
        ServerWorld --> DiskIO[SaveSystem.ts - Disk Binary Chunks]
    end

    subgraph Client-Side Core
        ClientMain[main.ts - Launch Menu] --> GameClient[GameClient.ts - Predict Physics]
        GameClient --> Input[Input.ts - Key & Mouse pointer capture]
        GameClient --> Mesher[ChunkGeometry.ts - Culled Mesher & AO]
        GameClient --> Renderer[Renderer.ts - Three.js scene, particles, weather]
        GameClient --> UI[HUD.ts & InventoryUI.ts - Glass HUD overlays]
    end

    GameClient <-->|WebSocket message JSON| GameServer
```

---

## 📄 License

Stonecraft is open-source and free to use for anyone. It is distributed under the **MIT License**. See the [LICENSE](LICENSE) file for the full text.
