import { Jimp } from 'jimp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PACK_BLOCKS_DIR = path.join(__dirname, '../Roundista 128x A32 texture pack/assets/minecraft/textures/block');
const DEST_BLOCKS_DIR = path.join(__dirname, '../public/resourcepack/128x/blocks');
const DEST_ATLAS_PATH = path.join(__dirname, '../public/resourcepack/128x/atlas.png');

const tileSize = 128; // 128x128 pixels per tile

const mapping = [
    { src: 'grass_block_top.png', dest: 'grass_top.png', tx: 0, ty: 0 },
    { src: 'grass_block_side.png', dest: 'grass_side.png', tx: 1, ty: 0 },
    { src: 'dirt.png', dest: 'dirt.png', tx: 2, ty: 0 },
    { src: 'stone.png', dest: 'stone.png', tx: 3, ty: 0 },
    { src: 'sand.png', dest: 'sand.png', tx: 4, ty: 0 },
    { src: 'oak_log.png', dest: 'oak_log_side.png', tx: 5, ty: 0 },
    { src: 'oak_log_top.png', dest: 'oak_log_rings.png', tx: 6, ty: 0 },
    { src: 'oak_leaves.png', dest: 'leaves.png', tx: 7, ty: 0 },
    { src: 'gravel.png', dest: 'gravel.png', tx: 8, ty: 0 },
    { src: 'cobblestone.png', dest: 'cobblestone.png', tx: 0, ty: 1 },
    { src: 'oak_planks.png', dest: 'planks.png', tx: 1, ty: 1 },
    { src: 'bedrock.png', dest: 'bedrock.png', tx: 2, ty: 1 },
    { src: 'glass.png', dest: 'glass.png', tx: 3, ty: 1 },
    { src: 'coal_ore.png', dest: 'coal_ore.png', tx: 4, ty: 1 },
    { src: 'iron_ore.png', dest: 'iron_ore.png', tx: 5, ty: 1 },
    { src: 'diamond_ore.png', dest: 'diamond_ore.png', tx: 6, ty: 1 },
    { src: 'redstone_ore.png', dest: 'redstone_ore.png', tx: 7, ty: 1 },
    { src: 'gold_ore.png', dest: 'gold_ore.png', tx: 8, ty: 1 },
    { src: 'emerald_ore.png', dest: 'emerald_ore.png', tx: 9, ty: 1 },
    { src: 'copper_ore.png', dest: 'copper_ore.png', tx: 10, ty: 1 },
    { src: 'sandstone.png', dest: 'sandstone.png', tx: 14, ty: 1 },
    { src: 'clay.png', dest: 'clay.png', tx: 15, ty: 1 },
    { src: 'water_still.png', dest: 'water.png', tx: 0, ty: 2 },
    { src: 'lava_still.png', dest: 'lava.png', tx: 1, ty: 2 },
    { src: 'glowstone.png', dest: 'glowstone.png', tx: 2, ty: 2 },
    { src: 'obsidian.png', dest: 'obsidian.png', tx: 3, ty: 2 },
    { src: 'netherrack.png', dest: 'netherrack.png', tx: 4, ty: 2 },
    { src: 'end_stone.png', dest: 'end_stone.png', tx: 5, ty: 2 },
    { src: 'cactus_side.png', dest: 'cactus_side.png', tx: 7, ty: 2 },
    { src: 'cactus_top.png', dest: 'cactus_top.png', tx: 8, ty: 2 },
    { src: 'bricks.png', dest: 'bricks.png', tx: 10, ty: 2 },
    { src: 'stone_bricks.png', dest: 'stone_bricks.png', tx: 11, ty: 2 },
    { src: 'snow.png', dest: 'snow.png', tx: 13, ty: 2 },
    { src: 'ice.png', dest: 'ice.png', tx: 14, ty: 2 },
    { src: 'poppy.png', dest: 'flower.png', tx: 14, ty: 3 },
    { src: 'grass.png', dest: 'tall_grass.png', tx: 11, ty: 0 },
    { src: 'crafting_table_top.png', dest: 'crafting_table_top.png', tx: 0, ty: 3 },
    { src: 'crafting_table_side.png', dest: 'crafting_table_side.png', tx: 1, ty: 3 },
    { src: 'furnace_top.png', dest: 'furnace_top.png', tx: 3, ty: 3 },
    { src: 'furnace_side.png', dest: 'furnace_side.png', tx: 4, ty: 3 },
    { src: 'furnace_front.png', dest: 'furnace_front.png', tx: 5, ty: 3 },
    { src: 'furnace_front_on.png', dest: 'furnace_front_on.png', tx: 6, ty: 3 }
];

async function main() {
    try {
        console.log("Loading base atlas...");
        const atlas = await Jimp.read(DEST_ATLAS_PATH);
        console.log(`Base atlas loaded. Dimensions: ${atlas.width}x${atlas.height}`);

        for (const item of mapping) {
            const srcPath = path.join(PACK_BLOCKS_DIR, item.src);
            const destPath = path.join(DEST_BLOCKS_DIR, item.dest);

            if (fs.existsSync(srcPath)) {
                // 1. Copy the file to the blocks directory
                fs.copyFileSync(srcPath, destPath);
                console.log(`Copied ${item.src} -> ${item.dest}`);

                // 2. Read texture and overlay it onto the atlas at the correct tile coordinates
                const img = await Jimp.read(srcPath);
                
                // Resize if not already 128x128
                if (img.width !== tileSize || img.height !== tileSize) {
                    img.resize({ w: tileSize, h: tileSize });
                }

                // Composite onto the atlas at tx * tileSize, ty * tileSize
                atlas.composite(img, item.tx * tileSize, item.ty * tileSize);
                console.log(`Stitched ${item.src} into atlas at (${item.tx}, ${item.ty})`);
            } else {
                console.warn(`Warning: source file not found: ${item.src}`);
            }
        }

        // Save the updated atlas
        await atlas.write(DEST_ATLAS_PATH);
        console.log("Successfully updated 128x atlas.png!");
    } catch (err) {
        console.error("Error applying resource pack:", err);
    }
}

main();
