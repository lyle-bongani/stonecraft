// src/client/TextureAtlas.ts

import * as THREE from "three";

export class TextureAtlasGenerator {
    /**
     * Generates a 16x16 grid (512x512px) texture atlas canvas and returns a THREE.Texture.
     * Tries to asynchronously load the external resource pack atlas at runtime, falling back
     * to high-quality procedurally drawn textures if offline or missing.
     */
    static generateAtlas(): THREE.Texture {
        const res = localStorage.getItem("stonecraft_resolution") || "128x";
        let size = 512;
        if (res === "16x") size = 256;
        else if (res === "32x") size = 512;
        else if (res === "64x") size = 1024;
        else if (res === "128x") size = 2048;

        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d")!;

        // 1. Paint procedural fallback textures immediately so the game runs instantly
        this.paintProceduralAtlas(ctx, size);

        const texture = new THREE.CanvasTexture(canvas);
        texture.magFilter = THREE.NearestFilter;
        texture.minFilter = THREE.NearestMipmapLinearFilter;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;

        // 2. Asynchronously load the external high-quality resource pack texture atlas
        const loader = new THREE.ImageLoader();
        const path = `/resourcepack/${res}/atlas.png`;
        loader.load(
            path,
            (image) => {
                console.log(`Successfully loaded external texture pack atlas: ${path}`);
                ctx.drawImage(image, 0, 0, size, size);
                // Repaint procedural tools on top of loaded blocks to avoid black/blank slots
                this.paintProceduralTools(ctx, size);
                texture.needsUpdate = true;
            },
            undefined,
            (err) => {
                console.warn(
                    `Could not load external texture pack atlas at ${path}. Using procedurally generated fallback textures.`,
                    err
                );
            }
        );

        return texture;
    }

    private static paintProceduralAtlas(ctx: CanvasRenderingContext2D, size: number = 512): void {
        const tileSize = size / 16;

        const drawTile = (tx: number, ty: number, paint: (c: CanvasRenderingContext2D) => void) => {
            ctx.save();
            ctx.beginPath();
            ctx.rect(tx * tileSize, ty * tileSize, tileSize, tileSize);
            ctx.clip();
            paint(ctx);
            ctx.restore();
        };

        const fillPixelNoise = (c: CanvasRenderingContext2D, tx: number, ty: number, baseColors: string[], noiseScale = 2) => {
            const ox = tx * tileSize;
            const oy = ty * tileSize;
            const steps = tileSize / noiseScale;
            for (let px = 0; px < steps; px++) {
                for (let py = 0; py < steps; py++) {
                    const col = baseColors[Math.floor(Math.random() * baseColors.length)];
                    c.fillStyle = col;
                    c.fillRect(ox + px * noiseScale, oy + py * noiseScale, noiseScale, noiseScale);
                }
            }
        };

        const drawOreOverlay = (c: CanvasRenderingContext2D, tx: number, ty: number, oreColors: string[]) => {
            const ox = tx * tileSize;
            const oy = ty * tileSize;
            const s = tileSize / 32;
            c.fillStyle = oreColors[0];
            // Draw a few raw chunky pixel clusters (using 2x2 or 4x4 blocks)
            const clusters = [
                { x: 4 * s, y: 6 * s, w: 6 * s, h: 4 * s },
                { x: 16 * s, y: 10 * s, w: 8 * s, h: 6 * s },
                { x: 8 * s, y: 20 * s, w: 6 * s, h: 6 * s },
                { x: 20 * s, y: 22 * s, w: 4 * s, h: 4 * s }
            ];
            for (const cl of clusters) {
                c.fillStyle = oreColors[Math.floor(Math.random() * oreColors.length)];
                c.fillRect(ox + cl.x, oy + cl.y, cl.w, cl.h);
                // Highlight inside the cluster
                if (oreColors.length > 2) {
                    c.fillStyle = oreColors[oreColors.length - 1]; // highlight
                    c.fillRect(ox + cl.x + 2 * s, oy + cl.y + 2 * s, 2 * s, 2 * s);
                }
            }
        };

        // Palettes
        const dirtPalette = ["#5c3d24", "#745135", "#866043", "#65452d"];
        const grassPalette = ["#4a7227", "#5c8e32", "#3b5a1e", "#6ea83b"];
        const stonePalette = ["#737373", "#828282", "#616161", "#8c8c8c"];
        const sandPalette = ["#e9dd98", "#dfd38d", "#ebd98e", "#f3e7ab"];
        const woodPalette = ["#675136", "#5a452d", "#4b3924", "#775f42"];
        const logRingsPalette = ["#bf9d6f", "#cca779", "#b38f61"];
        const cobblePalette = ["#555555", "#6a6a6a", "#7e7e7e", "#444444"];
        const plankPalette = ["#a67f50", "#b58d5c", "#966f40", "#876235"];
        const brickPalette = ["#9c3e30", "#873225", "#ab4b3c", "#73241b"];

        // --- ROW 0 (ty = 0) ---
        // Grass Top
        fillPixelNoise(ctx, 0, 0, grassPalette);

        // Grass Side
        drawTile(1, 0, (c) => {
            fillPixelNoise(c, 1, 0, dirtPalette);
            c.fillStyle = grassPalette[1];
            c.fillRect(1 * tileSize, 0, tileSize, 8); // Top green band
            // Hanging grass blades
            for (let x = 0; x < 16; x++) {
                const h = 8 + Math.floor(Math.random() * 8);
                c.fillStyle = grassPalette[Math.floor(Math.random() * grassPalette.length)];
                c.fillRect(1 * tileSize + x * 2, 8, 2, h - 8);
            }
        });

        // Dirt
        fillPixelNoise(ctx, 2, 0, dirtPalette);

        // Stone
        fillPixelNoise(ctx, 3, 0, stonePalette);
        drawTile(3, 0, (c) => {
            // Add darker stone cracks
            c.fillStyle = "#4a4a4a";
            c.fillRect(3 * tileSize + 4, 3 * tileSize + 8, 8, 2);
            c.fillRect(3 * tileSize + 10, 3 * tileSize + 10, 2, 8);
            c.fillRect(3 * tileSize + 20, 3 * tileSize + 18, 6, 2);
        });

        // Sand
        fillPixelNoise(ctx, 4, 0, sandPalette);
        drawTile(4, 0, (c) => {
            c.fillStyle = "#cbb974";
            // Dune lines
            c.fillRect(4 * tileSize + 2, 4, 12, 2);
            c.fillRect(4 * tileSize + 18, 16, 12, 2);
            c.fillRect(4 * tileSize + 8, 26, 16, 2);
        });

        // Oak Log Side
        drawTile(5, 0, (c) => {
            fillPixelNoise(c, 5, 0, woodPalette);
            // vertical bark lines
            c.fillStyle = "#332617";
            c.fillRect(5 * tileSize + 4, 0, 2, tileSize);
            c.fillRect(5 * tileSize + 12, 0, 4, tileSize);
            c.fillRect(5 * tileSize + 22, 0, 2, tileSize);
        });

        // Oak Log Rings
        drawTile(6, 0, (c) => {
            fillPixelNoise(c, 6, 0, logRingsPalette);
            c.strokeStyle = "#5a452d";
            c.lineWidth = 4;
            c.strokeRect(6 * tileSize + 2, 2, 28, 28);
            c.lineWidth = 2;
            c.strokeRect(6 * tileSize + 8, 8, 16, 16);
            c.strokeRect(6 * tileSize + 14, 14, 4, 4);
        });

        // Oak Leaves
        drawTile(7, 0, (c) => {
            const ox = 7 * tileSize;
            const leavesColors = ["#305c22", "#3d732c", "#274c1a", "#4a8a36"];
            c.clearRect(ox, 0, tileSize, tileSize);
            for (let px = 0; px < 16; px++) {
                for (let py = 0; py < 16; py++) {
                    if (Math.random() > 0.25) {
                        c.fillStyle = leavesColors[Math.floor(Math.random() * leavesColors.length)];
                        c.fillRect(ox + px * 2, py * 2, 2, 2);
                    }
                }
            }
        });

        // Gravel
        drawTile(8, 0, (c) => {
            fillPixelNoise(c, 8, 0, ["#888383", "#757070", "#9b9595", "#615d5d"]);
            c.fillStyle = "#aaaaaa";
            for (let i = 0; i < 8; i++) {
                c.fillRect(8 * tileSize + Math.random() * 26, Math.random() * 26, 4, 4);
            }
        });

        // --- ROW 1 (ty = 1) ---
        // Cobblestone
        drawTile(0, 1, (c) => {
            fillPixelNoise(c, 0, 1, cobblePalette);
            c.fillStyle = "#333333";
            // Mortar lines around stones
            c.fillRect(0, tileSize + 8, tileSize, 2);
            c.fillRect(0, tileSize + 20, tileSize, 2);
            c.fillRect(10, tileSize, 2, 8);
            c.fillRect(22, tileSize + 8, 2, 12);
            c.fillRect(8, tileSize + 20, 2, 12);
        });

        // Planks
        drawTile(1, 1, (c) => {
            fillPixelNoise(c, 1, 1, plankPalette);
            c.fillStyle = "#5a4124";
            // Plank borders
            c.fillRect(1 * tileSize, tileSize + 8, tileSize, 2);
            c.fillRect(1 * tileSize, tileSize + 18, tileSize, 2);
            c.fillRect(1 * tileSize, tileSize + 28, tileSize, 2);
            // Nails
            c.fillStyle = "#362614";
            c.fillRect(1 * tileSize + 4, tileSize + 4, 2, 2);
            c.fillRect(1 * tileSize + 28, tileSize + 14, 2, 2);
            c.fillRect(1 * tileSize + 8, tileSize + 24, 2, 2);
        });

        // Bedrock
        fillPixelNoise(ctx, 2, 1, ["#0d0d0d", "#1e1e1e", "#3a3a3a", "#545454", "#000000"]);

        // Glass
        drawTile(3, 1, (c) => {
            const ox = 3 * tileSize;
            const oy = 1 * tileSize;
            c.fillStyle = "rgba(220, 245, 255, 0.15)";
            c.fillRect(ox, oy, tileSize, tileSize);
            // Frame
            c.fillStyle = "rgba(255, 255, 255, 0.8)";
            c.fillRect(ox, oy, tileSize, 2);
            c.fillRect(ox, oy + tileSize - 2, tileSize, 2);
            c.fillRect(ox, oy, 2, tileSize);
            c.fillRect(ox + tileSize - 2, oy, 2, tileSize);
            // Shine diagonals
            c.fillRect(ox + 4, oy + 4, 6, 2);
            c.fillRect(ox + 4, oy + 6, 2, 4);
            c.fillRect(ox + 18, oy + 18, 6, 2);
            c.fillRect(ox + 18, oy + 20, 2, 6);
        });

        // Coal Ore
        fillPixelNoise(ctx, 4, 1, stonePalette);
        drawOreOverlay(ctx, 4, 1, ["#1a1a1a", "#2e2e2e", "#0a0a0a"]);

        // Iron Ore
        fillPixelNoise(ctx, 5, 1, stonePalette);
        drawOreOverlay(ctx, 5, 1, ["#e0a580", "#c68d67", "#fad5be"]);

        // Diamond Ore
        fillPixelNoise(ctx, 6, 1, stonePalette);
        drawOreOverlay(ctx, 6, 1, ["#2ccdb1", "#5df4ec", "#a5fbf6"]);

        // Redstone Ore
        fillPixelNoise(ctx, 7, 1, stonePalette);
        drawOreOverlay(ctx, 7, 1, ["#e61a1a", "#a30f0f", "#ff4d4d"]);

        // Gold Ore
        fillPixelNoise(ctx, 8, 1, stonePalette);
        drawOreOverlay(ctx, 8, 1, ["#f2c32c", "#e0b01b", "#fff075"]);

        // Emerald Ore
        fillPixelNoise(ctx, 9, 1, stonePalette);
        drawOreOverlay(ctx, 9, 1, ["#17a84e", "#37c86e", "#86f0aa"]);

        // Copper Ore (Represented as Redstone Wire in original, let's also paint Copper)
        fillPixelNoise(ctx, 10, 1, stonePalette);
        drawOreOverlay(ctx, 10, 1, ["#d1663f", "#4da393", "#bf5835"]);

        // Sandstone
        drawTile(14, 1, (c) => {
            fillPixelNoise(c, 14, 1, ["#dbcc91", "#d3c386", "#e4d6a0"]);
            c.fillStyle = "#b5a363";
            c.fillRect(14 * tileSize, tileSize + 10, tileSize, 2);
            c.fillRect(14 * tileSize, tileSize + 22, tileSize, 2);
        });

        // Clay
        fillPixelNoise(ctx, 15, 1, ["#9da6b4", "#8c96a5", "#aab3c1"]);

        // --- ROW 2 (ty = 2) ---
        // Water
        fillPixelNoise(ctx, 0, 2, ["#3f66cf", "#3554ad", "#4c77eb", "#334c94"]);

        // Lava
        fillPixelNoise(ctx, 1, 2, ["#e64a19", "#d84315", "#f4511e", "#ff6f00"]);

        // Glowstone
        fillPixelNoise(ctx, 2, 2, ["#f2d06b", "#e0b043", "#fae6a0", "#fadc8c"]);
        drawTile(2, 2, (c) => {
            c.strokeStyle = "#8f621d";
            c.lineWidth = 2;
            c.strokeRect(2 * tileSize + 2, 2 * tileSize + 2, 28, 28);
        });

        // Obsidian
        fillPixelNoise(ctx, 3, 2, ["#151021", "#1e1430", "#0c0814", "#2c1d47"]);

        // Netherrack
        fillPixelNoise(ctx, 4, 2, ["#571616", "#721d1d", "#3d0b0b", "#8a2c2c"]);

        // End Stone
        fillPixelNoise(ctx, 5, 2, ["#e4e8bc", "#dcdeae", "#edefa5"]);

        // Cactus Side
        drawTile(7, 2, (c) => {
            fillPixelNoise(c, 7, 2, ["#478c25", "#5ca833", "#376c1c"]);
            c.fillStyle = "#1e440e";
            // Vertical ribs
            c.fillRect(7 * tileSize + 6, 2 * tileSize, 2, tileSize);
            c.fillRect(7 * tileSize + 16, 2 * tileSize, 2, tileSize);
            c.fillRect(7 * tileSize + 26, 2 * tileSize, 2, tileSize);
            // Needles
            c.fillStyle = "#ffffff";
            c.fillRect(7 * tileSize + 7, 2 * tileSize + 8, 1, 2);
            c.fillRect(7 * tileSize + 17, 2 * tileSize + 18, 1, 2);
            c.fillRect(7 * tileSize + 27, 2 * tileSize + 28, 1, 2);
        });

        // Cactus Top
        drawTile(8, 2, (c) => {
            fillPixelNoise(c, 8, 2, ["#9dbd8c", "#8cae79"]);
            c.fillStyle = "#1e440e";
            c.strokeRect(8 * tileSize + 4, 2 * tileSize + 4, 24, 24);
        });

        // Bricks
        drawTile(10, 2, (c) => {
            fillPixelNoise(c, 10, 2, brickPalette);
            c.fillStyle = "#dcdcdc";
            // Mortar grid lines
            c.fillRect(10 * tileSize, 2 * tileSize + 8, tileSize, 2);
            c.fillRect(10 * tileSize, 2 * tileSize + 18, tileSize, 2);
            c.fillRect(10 * tileSize, 2 * tileSize + 28, tileSize, 2);
            // Vertical offsets
            c.fillRect(10 * tileSize + 8, 2 * tileSize, 2, 8);
            c.fillRect(10 * tileSize + 24, 2 * tileSize, 2, 8);
            c.fillRect(10 * tileSize + 16, 2 * tileSize + 8, 2, 10);
            c.fillRect(10 * tileSize + 8, 2 * tileSize + 18, 2, 10);
            c.fillRect(10 * tileSize + 24, 2 * tileSize + 18, 2, 10);
        });

        // Stone Bricks
        drawTile(11, 2, (c) => {
            fillPixelNoise(c, 11, 2, stonePalette);
            c.fillStyle = "#3a3a3a";
            // Mortar grooves
            c.fillRect(11 * tileSize, 2 * tileSize + 15, tileSize, 2);
            c.fillRect(11 * tileSize + 15, 2 * tileSize, 2, tileSize);
        });

        // Snow
        fillPixelNoise(ctx, 13, 2, ["#ffffff", "#f0f5ff", "#e1ebff"]);

        // Ice
        drawTile(14, 2, (c) => {
            c.fillStyle = "rgba(160, 220, 255, 0.4)";
            c.fillRect(14 * tileSize, 2 * tileSize, tileSize, tileSize);
            // Frost lines
            c.fillStyle = "#ffffff";
            c.fillRect(14 * tileSize + 4, 2 * tileSize + 6, 12, 1);
            c.fillRect(14 * tileSize + 18, 2 * tileSize + 20, 8, 1);
        });

        // --- ROW 3 (ty = 3) ---
        // Crafting Table Top
        drawTile(0, 3, (c) => {
            fillPixelNoise(c, 0, 3, plankPalette);
            c.fillStyle = "#48321a";
            c.strokeRect(0 * tileSize + 2, 3 * tileSize + 2, 28, 28);
            // Checkered drawing tools layout
            c.fillStyle = "#a67f50";
            c.fillRect(0 * tileSize + 6, 3 * tileSize + 6, 8, 8);
            c.fillRect(0 * tileSize + 18, 3 * tileSize + 18, 8, 8);
        });

        // Crafting Table Side
        drawTile(1, 3, (c) => {
            fillPixelNoise(c, 1, 3, plankPalette);
            c.fillStyle = "#48321a";
            // Draw hammer and saw
            c.fillRect(1 * tileSize + 6, 3 * tileSize + 10, 6, 14);
            c.fillRect(1 * tileSize + 18, 3 * tileSize + 6, 8, 20);
        });

        // Furnace Top/Sides
        fillPixelNoise(ctx, 3, 3, stonePalette);

        // Furnace Front
        drawTile(4, 3, (c) => {
            fillPixelNoise(c, 4, 3, stonePalette);
            // Mouth
            c.fillStyle = "#1e1e1e";
            c.fillRect(4 * tileSize + 4, 3 * tileSize + 14, 24, 12);
            c.fillStyle = "#555555";
            c.strokeRect(4 * tileSize + 3, 3 * tileSize + 13, 26, 14);
        });

        // Chest Front
        drawTile(7, 3, (c) => {
            fillPixelNoise(c, 7, 3, ["#80572d", "#6f4a24", "#916538"]);
            c.fillStyle = "#301d0a";
            c.strokeRect(7 * tileSize + 2, 3 * tileSize + 2, 28, 28);
            // Latch
            c.fillStyle = "#cccccc";
            c.fillRect(7 * tileSize + 14, 3 * tileSize + 10, 4, 8);
            c.fillStyle = "#888888";
            c.fillRect(7 * tileSize + 15, 3 * tileSize + 12, 2, 4);
        });

        // Chest Side
        drawTile(8, 3, (c) => {
            fillPixelNoise(c, 8, 3, ["#80572d", "#6f4a24", "#916538"]);
            c.fillStyle = "#301d0a";
            c.strokeRect(8 * tileSize + 2, 3 * tileSize + 2, 28, 28);
        });

        // Chest Top
        drawTile(9, 3, (c) => {
            fillPixelNoise(c, 9, 3, ["#80572d", "#6f4a24", "#916538"]);
            c.fillStyle = "#301d0a";
            c.strokeRect(9 * tileSize + 2, 3 * tileSize + 2, 28, 28);
        });

        // Tall Grass (tx: 11, ty: 0)
        drawTile(11, 0, (c) => {
            const ox = 11 * tileSize;
            const oy = 0 * tileSize;
            c.clearRect(ox, oy, tileSize, tileSize);
            c.fillStyle = "#5c8e32";
            const s = tileSize / 32;
            c.fillRect(ox + 6 * s, oy + 20 * s, 2 * s, 12 * s);
            c.fillRect(ox + 10 * s, oy + 12 * s, 2 * s, 20 * s);
            c.fillRect(ox + 16 * s, oy + 6 * s, 2 * s, 26 * s);
            c.fillRect(ox + 20 * s, oy + 14 * s, 2 * s, 18 * s);
            c.fillRect(ox + 24 * s, oy + 22 * s, 2 * s, 10 * s);
            // Angled blades
            c.fillRect(ox + 12 * s, oy + 8 * s, 4 * s, 2 * s);
            c.fillRect(ox + 18 * s, oy + 12 * s, 4 * s, 2 * s);
        });

        // Poppy / Flower (tx: 14, ty: 3)
        drawTile(14, 3, (c) => {
            const ox = 14 * tileSize;
            const oy = 3 * tileSize;
            c.clearRect(ox, oy, tileSize, tileSize);
            const s = tileSize / 32;
            // Stem
            c.fillStyle = "#4caf50";
            c.fillRect(ox + 14 * s, oy + 10 * s, 4 * s, 22 * s);
            c.fillRect(ox + 10 * s, oy + 18 * s, 4 * s, 2 * s);
            // Petals
            c.fillStyle = "#f44336";
            c.fillRect(ox + 8 * s, oy + 6 * s, 16 * s, 6 * s);
            c.fillRect(ox + 12 * s, oy + 2 * s, 8 * s, 14 * s);
            // Center
            c.fillStyle = "#ffeb3b";
            c.fillRect(ox + 14 * s, oy + 6 * s, 4 * s, 4 * s);
        });

        // Paint all tools and items
        this.paintProceduralTools(ctx, size);
    }

    private static paintProceduralTools(ctx: CanvasRenderingContext2D, size: number = 512): void {
        const tileSize = size / 16;
        const s = tileSize / 32;

        const drawTile = (tx: number, ty: number, paint: (c: CanvasRenderingContext2D) => void) => {
            ctx.save();
            ctx.beginPath();
            ctx.rect(tx * tileSize, ty * tileSize, tileSize, tileSize);
            ctx.clip();
            paint(ctx);
            ctx.restore();
        };

        // --- ROW 4 (ty = 4) TOOLS: PICKAXES ---
        const drawPickaxe = (tx: number, ty: number, color: string) => {
            drawTile(tx, ty, (c) => {
                const ox = tx * tileSize;
                const oy = ty * tileSize;
                c.clearRect(ox, oy, tileSize, tileSize);
                // Handle
                c.fillStyle = "#7b5c3f";
                for (let i = 0; i < 18; i++) {
                    c.fillRect(ox + (4 + i) * s, oy + (26 - i) * s, 2 * s, 2 * s);
                }
                // Head
                c.fillStyle = color;
                c.fillRect(ox + 16 * s, oy + 4 * s, 12 * s, 4 * s);
                c.fillRect(ox + 24 * s, oy + 8 * s, 4 * s, 8 * s);
                c.fillRect(ox + 12 * s, oy + 2 * s, 6 * s, 4 * s);
                c.fillRect(ox + 26 * s, oy + 12 * s, 4 * s, 4 * s);
                // Bindings
                c.fillStyle = "#3e2723";
                c.fillRect(ox + 18 * s, oy + 6 * s, 2 * s, 2 * s);
            });
        };

        drawPickaxe(0, 4, "#8d6e63"); // Wood Pickaxe
        drawPickaxe(1, 4, "#9e9e9e"); // Stone Pickaxe
        drawPickaxe(2, 4, "#e0e0e0"); // Iron Pickaxe
        drawPickaxe(3, 4, "#ffd54f"); // Gold Pickaxe
        drawPickaxe(4, 4, "#00e5ff"); // Diamond Pickaxe

        // --- ROW 5 (ty = 5) TOOLS: SWORDS ---
        const drawSword = (tx: number, ty: number, color: string) => {
            drawTile(tx, ty, (c) => {
                const ox = tx * tileSize;
                const oy = ty * tileSize;
                c.clearRect(ox, oy, tileSize, tileSize);
                // Handle/hilt
                c.fillStyle = "#5d4037";
                c.fillRect(ox + 4 * s, oy + 26 * s, 4 * s, 4 * s);
                c.fillRect(ox + 7 * s, oy + 23 * s, 4 * s, 4 * s);
                // Guard
                c.fillStyle = "#ffd54f";
                c.fillRect(ox + 6 * s, oy + 20 * s, 6 * s, 4 * s);
                c.fillRect(ox + 10 * s, oy + 24 * s, 4 * s, 6 * s);
                // Blade
                c.fillStyle = color;
                for (let i = 0; i < 12; i++) {
                    c.fillRect(ox + (12 + i) * s, oy + (18 - i) * s, 4 * s, 4 * s);
                }
            });
        };

        drawSword(0, 5, "#8d6e63"); // Wood Sword
        drawSword(1, 5, "#9e9e9e"); // Stone Sword
        drawSword(2, 5, "#e0e0e0"); // Iron Sword
        drawSword(3, 5, "#ffd54f"); // Gold Sword
        drawSword(4, 5, "#00e5ff"); // Diamond Sword

        // --- ROW 6 (ty = 6) ITEMS ---
        // Stick
        drawTile(0, 6, (c) => {
            const ox = 0 * tileSize;
            const oy = 6 * tileSize;
            c.clearRect(ox, oy, tileSize, tileSize);
            c.fillStyle = "#8d6e63";
            for (let i = 0; i < 20; i++) {
                c.fillRect(ox + (6 + i) * s, oy + (26 - i) * s, 2 * s, 2 * s);
            }
        });

        // Coal
        drawTile(1, 6, (c) => {
            const ox = 1 * tileSize;
            const oy = 6 * tileSize;
            c.clearRect(ox, oy, tileSize, tileSize);
            c.fillStyle = "#212121";
            c.beginPath();
            c.arc(ox + 16 * s, oy + 16 * s, 10 * s, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = "#424242";
            c.fillRect(ox + 10 * s, oy + 10 * s, 6 * s, 6 * s);
        });

        // Iron Ingot
        drawTile(2, 6, (c) => {
            const ox = 2 * tileSize;
            const oy = 6 * tileSize;
            c.clearRect(ox, oy, tileSize, tileSize);
            c.fillStyle = "#e0e0e0";
            c.fillRect(ox + 6 * s, oy + 10 * s, 20 * s, 12 * s);
            c.fillStyle = "#9e9e9e";
            c.fillRect(ox + 6 * s, oy + 20 * s, 20 * s, 2 * s);
            c.fillStyle = "#ffffff";
            c.fillRect(ox + 8 * s, oy + 12 * s, 16 * s, 2 * s);
        });

        // Gold Ingot
        drawTile(3, 6, (c) => {
            const ox = 3 * tileSize;
            const oy = 6 * tileSize;
            c.clearRect(ox, oy, tileSize, tileSize);
            c.fillStyle = "#ffeb3b";
            c.fillRect(ox + 6 * s, oy + 10 * s, 20 * s, 12 * s);
            c.fillStyle = "#f57f17";
            c.fillRect(ox + 6 * s, oy + 20 * s, 20 * s, 2 * s);
            c.fillStyle = "#fffde7";
            c.fillRect(ox + 8 * s, oy + 12 * s, 16 * s, 2 * s);
        });

        // Diamond
        drawTile(4, 6, (c) => {
            const ox = 4 * tileSize;
            const oy = 6 * tileSize;
            c.clearRect(ox, oy, tileSize, tileSize);
            c.fillStyle = "#00e5ff";
            c.beginPath();
            c.moveTo(ox + 16 * s, oy + 4 * s);
            c.lineTo(ox + 26 * s, oy + 16 * s);
            c.lineTo(ox + 16 * s, oy + 28 * s);
            c.lineTo(ox + 6 * s, oy + 16 * s);
            c.closePath();
            c.fill();
            c.fillStyle = "#e0f7fa";
            c.fillRect(ox + 14 * s, oy + 10 * s, 4 * s, 4 * s);
        });

        // Redstone Dust
        drawTile(5, 6, (c) => {
            const ox = 5 * tileSize;
            const oy = 6 * tileSize;
            c.clearRect(ox, oy, tileSize, tileSize);
            c.fillStyle = "#f44336";
            c.fillRect(ox + 8 * s, oy + 14 * s, 16 * s, 4 * s);
            c.fillRect(ox + 14 * s, oy + 8 * s, 4 * s, 16 * s);
            c.fillStyle = "#b71c1c";
            c.fillRect(ox + 10 * s, oy + 10 * s, 2 * s, 2 * s);
            c.fillRect(ox + 20 * s, oy + 20 * s, 2 * s, 2 * s);
        });

        // Apple
        drawTile(6, 6, (c) => {
            const ox = 6 * tileSize;
            const oy = 6 * tileSize;
            c.clearRect(ox, oy, tileSize, tileSize);
            c.fillStyle = "#f44336";
            c.beginPath();
            c.arc(ox + 16 * s, oy + 18 * s, 9 * s, 0, Math.PI * 2);
            c.fill();
            // Stem
            c.fillStyle = "#5d4037";
            c.fillRect(ox + 15 * s, oy + 5 * s, 2 * s, 5 * s);
        });

        // Bread
        drawTile(7, 6, (c) => {
            const ox = 7 * tileSize;
            const oy = 6 * tileSize;
            c.clearRect(ox, oy, tileSize, tileSize);
            c.fillStyle = "#ffb74d";
            c.fillRect(ox + 6 * s, oy + 10 * s, 20 * s, 12 * s);
            c.fillStyle = "#e65100";
            c.fillRect(ox + 8 * s, oy + 8 * s, 4 * s, 2 * s);
            c.fillRect(ox + 14 * s, oy + 8 * s, 4 * s, 2 * s);
            c.fillRect(ox + 20 * s, oy + 8 * s, 4 * s, 2 * s);
        });
    }

    static getItemTileCoords(itemType: string): { tx: number; ty: number } {
        switch (itemType) {
            case "stick":
                return { tx: 0, ty: 6 };
            case "coal":
                return { tx: 1, ty: 6 };
            case "iron_ingot":
                return { tx: 2, ty: 6 };
            case "gold_ingot":
                return { tx: 3, ty: 6 };
            case "diamond":
                return { tx: 4, ty: 6 };
            case "redstone_dust":
                return { tx: 5, ty: 6 };
            case "apple":
                return { tx: 6, ty: 6 };
            case "bread":
                return { tx: 7, ty: 6 };
            // Tools
            case "wood_pickaxe":
                return { tx: 0, ty: 4 };
            case "stone_pickaxe":
                return { tx: 1, ty: 4 };
            case "iron_pickaxe":
                return { tx: 2, ty: 4 };
            case "gold_pickaxe":
                return { tx: 3, ty: 4 };
            case "diamond_pickaxe":
                return { tx: 4, ty: 4 };
            case "wood_sword":
                return { tx: 0, ty: 5 };
            case "stone_sword":
                return { tx: 1, ty: 5 };
            case "iron_sword":
                return { tx: 2, ty: 5 };
            case "gold_sword":
                return { tx: 3, ty: 5 };
            case "diamond_sword":
                return { tx: 4, ty: 5 };
            default:
                return { tx: 0, ty: 6 }; // fallback stick
        }
    }
}
