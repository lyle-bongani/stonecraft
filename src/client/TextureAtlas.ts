// src/client/TextureAtlas.ts

import * as THREE from "three";

export class TextureAtlasGenerator {
    /**
     * Generates a 16x16 grid (512x512px) texture atlas canvas and returns a THREE.Texture.
     * Tries to asynchronously load the external resource pack atlas at runtime, falling back
     * to high-quality procedurally drawn textures if offline or missing.
     */
    static generateAtlas(): THREE.Texture {
        const canvas = document.createElement("canvas");
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext("2d")!;

        // 1. Paint procedural fallback textures immediately so the game runs instantly
        this.paintProceduralAtlas(ctx);

        const texture = new THREE.CanvasTexture(canvas);
        texture.magFilter = THREE.NearestFilter;
        texture.minFilter = THREE.NearestMipmapLinearFilter;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;

        // 2. Asynchronously load the external high-quality resource pack texture atlas
        const loader = new THREE.ImageLoader();
        loader.load(
            "/resourcepack/32x/atlas.png",
            (image) => {
                console.log("Successfully loaded external texture pack atlas: /resourcepack/32x/atlas.png");
                ctx.clearRect(0, 0, 512, 512);
                ctx.drawImage(image, 0, 0, 512, 512);
                texture.needsUpdate = true;
            },
            undefined,
            (err) => {
                console.warn(
                    "Could not load external texture pack atlas. Using procedurally generated fallback textures.",
                    err
                );
            }
        );

        return texture;
    }

    private static paintProceduralAtlas(ctx: CanvasRenderingContext2D): void {
        const tileSize = 32;

        const drawTile = (tx: number, ty: number, paint: (c: CanvasRenderingContext2D) => void) => {
            ctx.save();
            ctx.beginPath();
            ctx.rect(tx * tileSize, ty * tileSize, tileSize, tileSize);
            ctx.clip();
            paint(ctx);
            ctx.restore();
        };

        const fillNoise = (c: CanvasRenderingContext2D, tx: number, ty: number, baseColor: string, noiseFactor: number) => {
            const ox = tx * tileSize;
            const oy = ty * tileSize;
            c.fillStyle = baseColor;
            c.fillRect(ox, oy, tileSize, tileSize);

            const rgb = baseColor.match(/\d+/g)!.map(Number);

            for (let px = 0; px < tileSize; px++) {
                for (let py = 0; py < tileSize; py++) {
                    const noise = (Math.random() - 0.5) * noiseFactor;
                    const r = Math.max(0, Math.min(255, rgb[0] + noise));
                    const g = Math.max(0, Math.min(255, rgb[1] + noise));
                    const b = Math.max(0, Math.min(255, rgb[2] + noise));
                    c.fillStyle = `rgb(${Math.floor(r)},${Math.floor(g)},${Math.floor(b)})`;
                    c.fillRect(ox + px, oy + py, 1, 1);
                }
            }
        };

        const drawOre = (tx: number, ty: number, baseColor: string, specColor: string) => {
            drawTile(tx, ty, (c) => {
                fillNoise(c, tx, ty, baseColor, 15);
                c.fillStyle = specColor;
                for (let i = 0; i < 8; i++) {
                    const rx = tx * tileSize + 4 + Math.floor(Math.random() * 20);
                    const ry = ty * tileSize + 4 + Math.floor(Math.random() * 20);
                    c.fillRect(rx, ry, 3, 2);
                }
            });
        };

        // --- ROW 0 (ty = 0) ---
        drawTile(0, 0, (c) => fillNoise(c, 0, 0, "rgb(86,125,70)", 15)); // Grass Top
        drawTile(1, 0, (c) => {
            fillNoise(c, 1, 0, "rgb(134,96,67)", 15); // Dirt base
            c.fillStyle = "rgb(86,125,70)";
            c.fillRect(32, 0, tileSize, 10); // Grass top fringe
            for (let px = 0; px < tileSize; px++) {
                if (Math.random() > 0.4) {
                    c.fillRect(32 + px, 10, 1, 1 + Math.floor(Math.random() * 4));
                }
            }
        });
        drawTile(2, 0, (c) => fillNoise(c, 2, 0, "rgb(134,96,67)", 15)); // Dirt
        drawTile(3, 0, (c) => fillNoise(c, 3, 0, "rgb(120,120,120)", 20)); // Stone
        drawTile(4, 0, (c) => fillNoise(c, 4, 0, "rgb(225,215,162)", 10)); // Sand
        drawTile(5, 0, (c) => { // Oak Log Side
            fillNoise(c, 5, 0, "rgb(100,75,45)", 10);
            c.fillStyle = "rgb(60,45,25)";
            for (let i = 0; i < 4; i++) {
                c.fillRect(5 * tileSize + 4 + i * 8, 0, 2, tileSize);
            }
        });
        drawTile(6, 0, (c) => { // Oak Log Rings
            fillNoise(c, 6, 0, "rgb(180,150,100)", 10);
            c.strokeStyle = "rgb(130,100,60)";
            c.lineWidth = 2;
            c.strokeRect(6 * tileSize + 4, 4, 24, 24);
            c.strokeRect(6 * tileSize + 8, 8, 16, 16);
        });
        drawTile(7, 0, (c) => { // Oak Leaves
            const ox = 7 * tileSize;
            c.fillStyle = "rgb(50,110,50)";
            for (let px = 0; px < tileSize; px++) {
                for (let py = 0; py < tileSize; py++) {
                    if (Math.random() > 0.35) {
                        c.fillRect(ox + px, py, 1, 1);
                    }
                }
            }
        });
        drawTile(8, 0, (c) => { // Gravel
            fillNoise(c, 8, 0, "rgb(110,100,100)", 20);
            c.fillStyle = "rgb(140,135,135)";
            for (let i = 0; i < 15; i++) {
                c.fillRect(8 * tileSize + Math.random() * 26, Math.random() * 26, 3, 3);
            }
        });

        // --- ROW 1 (ty = 1) ---
        drawTile(0, 1, (c) => { // Cobblestone
            fillNoise(c, 0, 1, "rgb(100,100,100)", 20);
            c.strokeStyle = "rgb(70,70,70)";
            c.lineWidth = 1;
            c.strokeRect(2, tileSize + 2, 28, 28);
        });
        drawTile(1, 1, (c) => { // Planks
            fillNoise(c, 1, 1, "rgb(162,126,82)", 12);
            c.fillStyle = "rgb(110,85,55)";
            c.fillRect(32, tileSize + 10, tileSize, 1);
            c.fillRect(32, tileSize + 20, tileSize, 1);
        });
        drawTile(2, 1, (c) => fillNoise(c, 2, 1, "rgb(40,40,40)", 35)); // Bedrock
        drawTile(3, 1, (c) => { // Glass
            const ox = 3 * tileSize;
            const oy = 1 * tileSize;
            c.fillStyle = "rgba(220,240,255,0.2)";
            c.fillRect(ox, oy, tileSize, tileSize);
            c.fillStyle = "rgb(230,245,255)";
            c.fillRect(ox, oy, tileSize, 1);
            c.fillRect(ox, oy + tileSize - 1, tileSize, 1);
            c.fillRect(ox, oy, 1, tileSize);
            c.fillRect(ox + tileSize - 1, oy, 1, tileSize);
        });
        drawOre(4, 1, "rgb(110,110,110)", "rgb(20,20,20)"); // Coal Ore
        drawOre(5, 1, "rgb(120,120,120)", "rgb(180,140,110)"); // Iron Ore
        drawOre(6, 1, "rgb(110,120,120)", "rgb(0,215,255)"); // Diamond Ore
        drawOre(7, 1, "rgb(120,110,110)", "rgb(255,30,30)"); // Redstone Ore
        drawOre(8, 1, "rgb(120,120,120)", "rgb(240,200,30)"); // Gold Ore
        drawOre(9, 1, "rgb(120,120,120)", "rgb(0,220,80)"); // Emerald Ore
        drawOre(10, 1, "rgb(120,120,120)", "rgb(200,110,80)"); // Copper Ore
        drawTile(14, 1, (c) => { // Sandstone
            fillNoise(c, 14, 1, "rgb(220,200,150)", 6);
            c.fillStyle = "rgb(190,170,120)";
            c.fillRect(14 * tileSize, tileSize + 10, tileSize, 2);
            c.fillRect(14 * tileSize, tileSize + 22, tileSize, 2);
        });
        drawTile(15, 1, (c) => fillNoise(c, 15, 1, "rgb(150,160,175)", 10)); // Clay

        // --- ROW 2 (ty = 2) ---
        drawTile(0, 2, (c) => fillNoise(c, 0, 2, "rgb(33,85,205)", 10)); // Water
        drawTile(1, 2, (c) => fillNoise(c, 1, 2, "rgb(240,90,10)", 15)); // Lava
        drawTile(2, 2, (c) => fillNoise(c, 2, 2, "rgb(230,190,100)", 20)); // Glowstone
        drawTile(3, 2, (c) => { // Obsidian
            fillNoise(c, 3, 2, "rgb(20,15,30)", 10);
            c.fillStyle = "rgb(70,25,110)";
            c.fillRect(3 * tileSize + 8, 2 * tileSize + 8, 3, 3);
            c.fillRect(3 * tileSize + 20, 2 * tileSize + 18, 3, 3);
        });
        drawTile(4, 2, (c) => fillNoise(c, 4, 2, "rgb(110,30,30)", 25)); // Netherrack
        drawTile(5, 2, (c) => fillNoise(c, 5, 2, "rgb(220,225,170)", 15)); // End Stone
        drawTile(7, 2, (c) => { // Cactus Side
            fillNoise(c, 7, 2, "rgb(50,130,50)", 12);
            c.fillStyle = "rgb(35,95,35)";
            c.fillRect(7 * tileSize + 4, 2 * tileSize, 2, tileSize);
            c.fillRect(7 * tileSize + 12, 2 * tileSize, 2, tileSize);
            c.fillRect(7 * tileSize + 20, 2 * tileSize, 2, tileSize);
            c.fillStyle = "#ffffff"; // spines
            c.fillRect(7 * tileSize + 5, 2 * tileSize + 8, 1, 1);
            c.fillRect(7 * tileSize + 13, 2 * tileSize + 16, 1, 1);
        });
        drawTile(8, 2, (c) => { // Cactus Top
            fillNoise(c, 8, 2, "rgb(60,140,60)", 10);
            c.fillStyle = "rgb(40,100,40)";
            c.fillRect(8 * tileSize + 14, 2 * tileSize + 2, 4, 28);
            c.fillRect(8 * tileSize + 2, 2 * tileSize + 14, 28, 4);
        });
        drawTile(10, 2, (c) => { // Bricks
            fillNoise(c, 10, 2, "rgb(160,75,60)", 12);
            c.fillStyle = "rgb(200,200,200)";
            c.fillRect(10 * tileSize, 2 * tileSize + 10, tileSize, 1);
            c.fillRect(10 * tileSize, 2 * tileSize + 20, tileSize, 1);
        });
        drawTile(11, 2, (c) => { // Stone Bricks
            fillNoise(c, 11, 2, "rgb(115,115,115)", 10);
            c.fillStyle = "rgb(75,75,75)";
            c.fillRect(11 * tileSize, 2 * tileSize, tileSize, 1);
            c.fillRect(11 * tileSize, 2 * tileSize + 8, tileSize, 1);
            c.fillRect(11 * tileSize, 2 * tileSize + 16, tileSize, 1);
            c.fillRect(11 * tileSize, 2 * tileSize + 24, tileSize, 1);
        });
        drawTile(13, 2, (c) => fillNoise(c, 13, 2, "rgb(245,250,255)", 5)); // Snow
        drawTile(14, 2, (c) => { // Ice
            fillNoise(c, 14, 2, "rgb(180,220,255)", 10);
            c.fillStyle = "rgb(220,245,255)";
            c.fillRect(14 * tileSize + 4, 2 * tileSize + 4, 24, 2);
        });

        // --- ROW 3 (ty = 3) ---
        drawTile(0, 3, (c) => { // Crafting Table Top
            fillNoise(c, 0, 3, "rgb(162,126,82)", 12);
            c.fillStyle = "rgb(110,85,55)";
            c.strokeRect(0 * tileSize + 2, 3 * tileSize + 2, 28, 28);
        });
        drawTile(1, 3, (c) => { // Crafting Table Side
            fillNoise(c, 1, 3, "rgb(162,126,82)", 12);
            c.fillStyle = "rgb(100,75,45)"; // wooden grid tools
            c.fillRect(1 * tileSize + 6, 3 * tileSize + 6, 20, 20);
        });
        drawTile(3, 3, (c) => fillNoise(c, 3, 3, "rgb(115,115,115)", 10)); // Furnace Top/Sides
        drawTile(4, 3, (c) => { // Furnace Front
            fillNoise(c, 4, 3, "rgb(100,100,100)", 10);
            c.fillStyle = "rgb(40,40,40)"; // dark unlit mouth
            c.fillRect(4 * tileSize + 4, 3 * tileSize + 12, 24, 12);
        });
        drawTile(7, 3, (c) => { // Chest Front
            fillNoise(c, 7, 3, "rgb(162,126,82)", 10);
            c.fillStyle = "rgb(220,220,220)"; // latch
            c.fillRect(7 * tileSize + 14, 3 * tileSize + 12, 4, 8);
        });
        drawTile(8, 3, (c) => fillNoise(c, 8, 3, "rgb(130,100,60)", 10)); // Chest Side
        drawTile(9, 3, (c) => fillNoise(c, 9, 3, "rgb(162,126,82)", 10)); // Chest Top
        drawTile(14, 3, (c) => { // Flower
            const ox = 14 * tileSize;
            const oy = 3 * tileSize;
            c.fillStyle = "rgb(40,150,40)";
            c.fillRect(ox + 15, oy + 12, 2, 20); // stem
            c.fillStyle = "rgb(230,25,25)";
            c.fillRect(ox + 12, oy + 4, 8, 8); // flower head
            c.fillStyle = "rgb(255,220,0)";
            c.fillRect(ox + 15, oy + 7, 2, 2); // yellow middle
        });
    }
}
