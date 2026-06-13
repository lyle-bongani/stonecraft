// src/client/GameClient.ts

import * as THREE from "three";
import { MessageType, NetworkMessage, MobType } from "../common/NetworkProtocol";
import { BlockType, BLOCK_PROPERTIES } from "../common/Blocks";
import { Vector3, raycastVoxel } from "../common/Math";
import { moveEntity } from "../common/Physics";
import { InputManager } from "./Input";
import { Renderer, getBlockDropItem, createBlockGeometry, createItemGeometry } from "./Renderer";
import { HUD } from "./HUD";
import { InventoryUI } from "./InventoryUI";
import { ChunkGeometryBuilder } from "./ChunkGeometry";
import { SoundManager } from "./SoundManager";

export class GameClient {
    private socket!: any;
    private input!: InputManager;
    private renderer!: Renderer;
    private hud!: HUD;
    private inventoryUI!: InventoryUI;
    private active = true;
    private clientMouseMoveHandler!: (e: MouseEvent) => void;

    // Voxel storage (cached client-side for rendering & prediction physics)
    private loadedChunks: Map<string, { blocks: Uint8Array; light: Uint8Array }> = new Map();
    private chunkMeshes: Map<string, THREE.Mesh[]> = new Map(); // each key can hold solid and transparent meshes
    private itemDrops: Array<{
        mesh: THREE.Object3D;
        type: string | BlockType;
        velocity: THREE.Vector3;
        createdAt: number;
        bobOffset: number;
        isPickingUp: boolean;
    }> = [];

    // Player states
    private playerId!: string;
    private playerPos: THREE.Vector3 = new THREE.Vector3(8, 80, 8);
    private playerVel: THREE.Vector3 = new THREE.Vector3(0, 0, 0);
    private playerSize: Vector3 = new Vector3(0.6, 1.8, 0.6); // width, height, depth
    private playerYaw = 0; // horizontal angle
    private playerPitch = 0; // vertical look angle
    private onGround = false;
    private health = 20;
    private hunger = 20;
    private xp = 0;
    private level = 0;
    private mode: "survival" | "creative" = "survival";
    private dimension: "overworld" | "nether" | "end" = "overworld";
    private targetBlockInfo = "None";
    private oxygen = 300;
    private drowningTimer = 0;

    private hotbarItems: Array<{ type: string | BlockType; count: number } | null> = new Array(9).fill(null);
    private fullInventory: Array<{ type: string | BlockType; count: number } | null> = new Array(36).fill(null);
    
    private lastShowInventory = false;
    private activeContainer: "inventory" | "crafting" | "furnace" | "brewing" | "chest" = "inventory";
    private containerState: any = null;
    private stepDistance = 0;

    // Timing
    private lastTime = Date.now();
    private updateInterval = 0.05; // 50ms movement tick replication
    private timeSinceLastUpdate = 0;

    constructor(private canvas: HTMLCanvasElement) {}

    init(username: string, mode: "survival" | "creative", serverUrl: string = `ws://${window.location.hostname}:8080`, customSocket?: any): void {
        console.log(`Connecting to Stonecraft server at ${serverUrl}...`);

        this.input = new InputManager(this.canvas);
        this.renderer = new Renderer(this.canvas);
        this.hud = new HUD();
        this.inventoryUI = new InventoryUI();

        // Bind Mouse Move for FPS controls
        this.clientMouseMoveHandler = (e: MouseEvent) => {
            if (this.input.isPointerLocked) {
                const sensitivity = 0.002;
                this.playerYaw -= e.movementX * sensitivity;
                this.playerPitch -= e.movementY * sensitivity;

                // Clamp pitch between -85 and 85 deg
                const maxPitch = Math.PI / 2 - 0.05;
                this.playerPitch = Math.max(-maxPitch, Math.min(maxPitch, this.playerPitch));
            }
        };
        document.addEventListener("mousemove", this.clientMouseMoveHandler);

        // Bind inventory updates UI
        this.inventoryUI.bindOnAction((action, slotIndex, containerId, amount) => {
            this.socket.send(JSON.stringify({
                type: MessageType.C_INVENTORY_ACTION,
                payload: { action, slotIndex, containerId, amount }
            }));
        });

        // Initialize WebSockets
        if (customSocket) {
            this.socket = customSocket;
        } else {
            this.socket = new WebSocket(serverUrl);
        }

        this.socket.onopen = () => {
            console.log("Connected to server! Sending C_JOIN...");
            this.socket.send(JSON.stringify({
                type: MessageType.C_JOIN,
                payload: { username, mode }
            }));
        };

        this.socket.onmessage = (event: any) => {
            const msg: NetworkMessage = JSON.parse(event.data);
            this.handleServerMessage(msg);
        };

        this.socket.onclose = () => {
            alert("Disconnected from Stonecraft server. Reload page to reconnect.");
        };

        // Boot client loop
        requestAnimationFrame((t) => this.loop(t));
    }

    private handleServerMessage(msg: NetworkMessage): void {
        const payload = msg.payload;

        switch (msg.type) {
            case MessageType.S_JOIN_ACK:
                this.playerId = payload.playerId;
                this.playerPos.set(payload.x, payload.y, payload.z);
                this.mode = payload.mode;
                this.dimension = payload.dimension;
                this.renderer.updateTimeOfDay(payload.time);
                break;

            case MessageType.S_PLAYER_STATE:
                this.health = payload.health;
                this.hunger = payload.hunger;
                this.xp = payload.xp;
                this.level = payload.level;

                this.hud.updateHealth(this.health);
                this.hud.updateHunger(this.hunger);
                this.hud.updateXP(this.xp, this.level);

                // Re-populate inventory slots
                this.fullInventory = payload.inventory;
                this.hotbarItems = payload.inventory.slice(0, 9);
                this.hud.updateHotbarItems(this.hotbarItems);

                // Update inventory UI overlay if currently open
                if (this.input.showInventory) {
                    this.inventoryUI.show(this.activeContainer, this.fullInventory, this.containerState, this.mode === "creative");
                }
                break;

            case MessageType.S_CHUNK_DATA:
                this.loadChunkData(payload);
                break;

            case MessageType.S_BLOCK_UPDATE:
                this.updateLocalBlock(payload.x, payload.y, payload.z, payload.blockType, payload.light);
                break;

            case MessageType.S_ENTITY_SPAWN:
            case MessageType.S_ENTITY_UPDATE:
                if (payload.entityId === this.playerId) break; // skip self
                this.renderer.syncEntityMesh(
                    payload.entityId,
                    payload.type,
                    new THREE.Vector3(payload.x, payload.y, payload.z),
                    payload.yaw,
                    payload.pitch,
                    payload.isOnFire
                );
                break;

            case MessageType.S_ENTITY_DESPAWN:
                this.renderer.despawnEntityMesh(payload.entityId);
                break;

            case MessageType.S_CHAT_MESSAGE:
                this.hud.addChatMessage(payload.sender, payload.text);
                break;

            case MessageType.S_ACHIEVEMENT:
                this.hud.showAchievementToast(payload.title, payload.description);
                break;
        }
    }

    private loadChunkData(payload: any): void {
        const { x, z, blocks, light } = payload;
        const key = `${x},${z}`;

        // Convert base64 buffers back to typed arrays
        const blocksBuf = Uint8Array.from(atob(blocks), c => c.charCodeAt(0));
        const lightBuf = Uint8Array.from(atob(light), c => c.charCodeAt(0));

        this.loadedChunks.set(key, { blocks: blocksBuf, light: lightBuf });

        // Trigger visual rebuilding of geometry
        this.rebuildChunkMesh(x, z);
    }

    private updateLocalBlock(x: number, y: number, z: number, blockType: BlockType, light: number): void {
        const cx = Math.floor(x / 16);
        const cz = Math.floor(z / 16);
        const key = `${cx},${cz}`;

        const chunk = this.loadedChunks.get(key);
        if (!chunk) return;

        const lx = ((x % 16) + 16) % 16;
        const lz = ((z % 16) + 16) % 16;
        const idx = lx * 16 * 128 + lz * 128 + y;

        const oldBlock = chunk.blocks[idx];
        chunk.blocks[idx] = blockType;
        chunk.light[idx] = light;

        // Rebuild mesh geometries for the chunk and bordering neighbors
        this.rebuildChunkMesh(cx, cz);
        if (lx === 0) this.rebuildChunkMesh(cx - 1, cz);
        if (lx === 15) this.rebuildChunkMesh(cx + 1, cz);
        if (lz === 0) this.rebuildChunkMesh(cx, cz - 1);
        if (lz === 15) this.rebuildChunkMesh(cx, cz + 1);

        if (oldBlock !== BlockType.AIR && blockType === BlockType.AIR) {
            this.spawnItemDrop(x, y, z, oldBlock);
        }
    }

    private getBlock(x: number, y: number, z: number): BlockType {
        const cx = Math.floor(x / 16);
        const cz = Math.floor(z / 16);
        const chunk = this.loadedChunks.get(`${cx},${cz}`);
        if (!chunk) return BlockType.AIR;

        const lx = ((x % 16) + 16) % 16;
        const lz = ((z % 16) + 16) % 16;
        if (y < 0 || y >= 128) return BlockType.AIR;

        return chunk.blocks[lx * 16 * 128 + lz * 128 + y];
    }

    private getLight(x: number, y: number, z: number): number {
        const cx = Math.floor(x / 16);
        const cz = Math.floor(z / 16);
        const chunk = this.loadedChunks.get(`${cx},${cz}`);
        if (!chunk) return 0xF0; // Full skylight outside bounds

        const lx = ((x % 16) + 16) % 16;
        const lz = ((z % 16) + 16) % 16;
        if (y < 0 || y >= 128) return 0xF0;

        return chunk.light[lx * 16 * 128 + lz * 128 + y];
    }

    private rebuildChunkMesh(cx: number, cz: number): void {
        const chunk = this.loadedChunks.get(`${cx},${cz}`);
        if (!chunk) return;

        // Clear existing mesh geometries
        const key = `${cx},${cz}`;
        const existing = this.chunkMeshes.get(key);
        if (existing) {
            for (const mesh of existing) {
                this.renderer.scene.remove(mesh);
                mesh.geometry.dispose();
            }
            this.chunkMeshes.delete(key);
        }

        // Compute culled buffers
        const solidGeom = ChunkGeometryBuilder.buildChunkGeometry(
            cx, cz, chunk.blocks, chunk.light, 128,
            (bx, by, bz) => this.getBlock(bx, by, bz),
            (bx, by, bz) => this.getLight(bx, by, bz)
        );

        const solidMesh = this.renderer.renderChunkMesh(solidGeom, false);
        solidMesh.position.set(cx * 16, 0, cz * 16);

        this.chunkMeshes.set(key, [solidMesh]);
    }

    private spawnItemDrop(x: number, y: number, z: number, blockType: BlockType): void {
        const dropItem = getBlockDropItem(blockType);
        if (!dropItem) return;

        // Create item mesh
        let mesh: THREE.Object3D;
        if (typeof dropItem.type === "number") {
            const geom = createBlockGeometry(dropItem.type, 0.25);
            mesh = new THREE.Mesh(geom, this.renderer.voxelMaterial);
        } else {
            const geom = createItemGeometry(dropItem.type, 0.3);
            mesh = new THREE.Mesh(geom, this.renderer.itemMaterial);
        }

        const group = new THREE.Group();
        group.position.set(x + 0.5, y + 0.5, z + 0.5);
        mesh.position.set(0, 0, 0);
        group.add(mesh);

        this.renderer.scene.add(group);

        const velocity = new THREE.Vector3(
            (Math.random() - 0.5) * 1.5,
            Math.random() * 2.0 + 1.5,
            (Math.random() - 0.5) * 1.5
        );

        this.itemDrops.push({
            mesh: group,
            type: dropItem.type,
            velocity,
            createdAt: Date.now(),
            bobOffset: Math.random() * Math.PI * 2,
            isPickingUp: false
        });
    }

    private updateItemDrops(dt: number): void {
        const playerEye = this.playerPos.clone().add(new THREE.Vector3(0, 0.9, 0));

        for (let i = this.itemDrops.length - 1; i >= 0; i--) {
            const drop = this.itemDrops[i];
            const elapsed = Date.now() - drop.createdAt;

            if (drop.isPickingUp) {
                const dir = playerEye.clone().sub(drop.mesh.position);
                const dist = dir.length();

                if (dist < 0.35) {
                    this.triggerItemPickup(drop.type);
                    this.renderer.scene.remove(drop.mesh);
                    drop.mesh.traverse((child) => {
                        if (child instanceof THREE.Mesh) {
                            child.geometry.dispose();
                        }
                    });
                    this.itemDrops.splice(i, 1);
                    continue;
                } else {
                    const speed = 12.0 * dt;
                    dir.normalize().multiplyScalar(speed);
                    drop.mesh.position.add(dir);
                }
            } else {
                drop.velocity.y -= 9.8 * dt;

                const nextPos = drop.mesh.position.clone().addScaledVector(drop.velocity, dt);

                // Y collision
                if (drop.velocity.y < 0) {
                    const checkY = Math.floor(nextPos.y - 0.1);
                    const block = this.getBlock(Math.floor(nextPos.x), checkY, Math.floor(nextPos.z));
                    if (BLOCK_PROPERTIES[block]?.isSolid) {
                        drop.velocity.y = 0;
                        drop.velocity.x *= 0.6;
                        drop.velocity.z *= 0.6;
                        nextPos.y = checkY + 1.1;
                    }
                }

                // X collision
                const checkX = Math.floor(nextPos.x + Math.sign(drop.velocity.x) * 0.15);
                const blockX = this.getBlock(checkX, Math.floor(nextPos.y), Math.floor(nextPos.z));
                if (BLOCK_PROPERTIES[blockX]?.isSolid) {
                    drop.velocity.x = -drop.velocity.x * 0.4;
                }

                // Z collision
                const checkZ = Math.floor(nextPos.z + Math.sign(drop.velocity.z) * 0.15);
                const blockZ = this.getBlock(Math.floor(nextPos.x), Math.floor(nextPos.y), checkZ);
                if (BLOCK_PROPERTIES[blockZ]?.isSolid) {
                    drop.velocity.z = -drop.velocity.z * 0.4;
                }

                drop.mesh.position.copy(nextPos);

                drop.mesh.rotation.y += dt * 2.0;
                drop.bobOffset += dt * 3.0;
                if (drop.mesh.children[0]) {
                    drop.mesh.children[0].position.y = Math.sin(drop.bobOffset) * 0.1;
                }

                const distToPlayer = drop.mesh.position.distanceTo(this.playerPos);
                if (distToPlayer < 2.5 && elapsed > 600) {
                    drop.isPickingUp = true;
                }
            }
        }
    }

    private triggerItemPickup(type: string | BlockType): void {
        SoundManager.playPickupSound();
        this.socket.send(JSON.stringify({
            type: MessageType.C_CHAT,
            payload: { text: `/give ${type} 1` }
        }));
    }

    private loop(timestamp: number): void {
        if (!this.active) return;
        requestAnimationFrame((t) => this.loop(t));

        const now = Date.now();
        const dt = Math.min((now - this.lastTime) / 1000, 0.1); // Clamp maximum step
        this.lastTime = now;

        // 1. Process local movement controls & client-side physics prediction
        this.updatePlayerMovement(dt);

        // Sync active held item
        const activeItem = this.hotbarItems[this.input.activeHotbarSlot];
        this.renderer.updateHeldItem(activeItem);

        // Trigger swing on left/right click if pointer is locked
        if (this.input.isPointerLocked && (this.input.leftClicked || this.input.rightClicked)) {
            this.renderer.triggerSwing();
        }

        // Update first person hand/item animations
        this.renderer.updateFirstPersonAnimation(dt, this.input.cameraMode);

        // 2. Perform camera alignment and renderer update
        const headHeight = (this.input.keys["ShiftLeft"] && this.mode === "survival") ? 1.25 : 1.6;
        const headPos = new THREE.Vector3(
            this.playerPos.x,
            this.playerPos.y + headHeight,
            this.playerPos.z
        );

        this.renderer.camera.rotation.order = "YXZ";

        if (this.input.cameraMode === 0) {
            // First Person
            this.renderer.camera.position.copy(headPos);
            this.renderer.camera.rotation.y = this.playerYaw;
            this.renderer.camera.rotation.x = this.playerPitch;
        } else {
            // Calculate player look direction
            const tempEuler = new THREE.Euler(this.playerPitch, this.playerYaw, 0, "YXZ");
            const dir = new THREE.Vector3(0, 0, -1).applyEuler(tempEuler);

            let camDist = 4.0;
            const checkSteps = 16;

            if (this.input.cameraMode === 1) {
                // Third Person Back (looking at player from behind)
                for (let i = 1; i <= checkSteps; i++) {
                    const t = (i / checkSteps) * 4.0;
                    const checkPos = headPos.clone().addScaledVector(dir, -t);
                    const block = this.getBlock(Math.floor(checkPos.x), Math.floor(checkPos.y), Math.floor(checkPos.z));
                    if (block !== BlockType.AIR && block !== BlockType.WATER && block !== BlockType.LAVA) {
                        camDist = t - 0.2;
                        break;
                    }
                }
                this.renderer.camera.position.copy(headPos).addScaledVector(dir, -camDist);
                this.renderer.camera.rotation.y = this.playerYaw;
                this.renderer.camera.rotation.x = this.playerPitch;
            } else {
                // Third Person Front (looking back at player)
                for (let i = 1; i <= checkSteps; i++) {
                    const t = (i / checkSteps) * 4.0;
                    const checkPos = headPos.clone().addScaledVector(dir, t);
                    const block = this.getBlock(Math.floor(checkPos.x), Math.floor(checkPos.y), Math.floor(checkPos.z));
                    if (block !== BlockType.AIR && block !== BlockType.WATER && block !== BlockType.LAVA) {
                        camDist = t - 0.2;
                        break;
                    }
                }
                this.renderer.camera.position.copy(headPos).addScaledVector(dir, camDist);
                this.renderer.camera.rotation.y = this.playerYaw + Math.PI;
                this.renderer.camera.rotation.x = -this.playerPitch;
            }
        }

        // Render local player if in third person
        if (this.playerId) {
            if (this.input.cameraMode !== 0) {
                this.renderer.syncEntityMesh(
                    this.playerId,
                    999 as any, // player proxy type
                    this.playerPos,
                    this.playerYaw,
                    this.playerPitch
                );
            } else {
                this.renderer.despawnEntityMesh(this.playerId);
            }
        }

        // 3. Voxel Block Raycast selection
        this.handleRaycasting();

        // 4. Update weather particles
        this.renderer.updateWeather(this.playerPos, dt);

        // Update 3D floating item drops (bobbing, spinning, magnetization, pickup)
        this.updateItemDrops(dt);

        // 5. Send state replication updates to the server (50ms interval)
        this.timeSinceLastUpdate += dt;
        if (this.timeSinceLastUpdate >= this.updateInterval) {
            this.sendPlayerMove();
            this.timeSinceLastUpdate = 0;
        }

        // 6. Manage UI screen displays
        this.handleUI();

        // Update F3 debug panel text
        const fps = Math.round(1 / (dt || 0.001));
        const lightVal = this.getLight(Math.floor(this.playerPos.x), Math.floor(this.playerPos.y), Math.floor(this.playerPos.z));
        const skyLight = (lightVal >> 4) & 0x0F;
        const blockLight = lightVal & 0x0F;

        const facingYaw = (this.playerYaw % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        const cardinalIndex = Math.floor(((facingYaw + Math.PI / 4) % (Math.PI * 2)) / (Math.PI / 2));
        const directions = ["North (towards -Z)", "West (towards -X)", "South (towards +Z)", "East (towards +X)"];
        const facingStr = directions[cardinalIndex];

        const debugText = [
            `StoneCraft v1.0.0`,
            `FPS: ${fps}`,
            `Mode: ${this.mode.toUpperCase()}`,
            `Dimension: ${this.dimension.toUpperCase()}`,
            `Position:`,
            `  X: ${this.playerPos.x.toFixed(3)}`,
            `  Y: ${this.playerPos.y.toFixed(3)}`,
            `  Z: ${this.playerPos.z.toFixed(3)}`,
            `Chunk: ${Math.floor(this.playerPos.x / 16)} ${Math.floor(this.playerPos.z / 16)}`,
            `Facing: ${facingStr}`,
            `Light levels:`,
            `  Sky: ${skyLight}`,
            `  Block: ${blockLight}`,
            `Loaded Chunks: ${this.loadedChunks.size}`,
            `Looking At: ${this.targetBlockInfo}`
        ].join("\n");

        this.hud.updateDebug(debugText, this.input.showDebug);

        // 7. Render frame
        this.renderer.webglRenderer.render(this.renderer.scene, this.renderer.camera);

        // Clear triggers
        this.input.resetFrame();
    }

    private updatePlayerMovement(dt: number): void {
        if (!this.input.isPointerLocked) {
            this.playerVel.x = 0;
            this.playerVel.z = 0;
            return;
        }

        // Check if player is inside liquid
        const px = Math.floor(this.playerPos.x);
        const py = Math.floor(this.playerPos.y);
        const pz = Math.floor(this.playerPos.z);
        const footBlock = this.getBlock(px, py, pz);
        const headBlock = this.getBlock(px, Math.floor(this.playerPos.y + 1.2), pz);
        const inWater = (footBlock === BlockType.WATER || headBlock === BlockType.WATER);
        const inLava = (footBlock === BlockType.LAVA || headBlock === BlockType.LAVA);
        const inLiquid = inWater || inLava;

        // Creative mode flies, survival has normal gravity
        let speedMultiplier = this.mode === "creative" ? 12 : 5;
        if (inLiquid) {
            speedMultiplier *= inWater ? 0.6 : 0.3; // drag resistance
        }

        if (this.mode === "survival") {
            if (this.input.keys["ShiftLeft"]) {
                speedMultiplier *= 0.4; // Sneaking speed
            } else if (this.input.keys["ControlLeft"] || this.input.keys["KeyR"]) {
                speedMultiplier *= 1.4; // Sprinting speed
            }
        } else {
            if (this.input.keys["ControlLeft"] || this.input.keys["KeyR"]) {
                speedMultiplier *= 1.8; // Creative sprint speed
            }
        }

        const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.playerYaw);
        const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.playerYaw);

        const targetVel = new THREE.Vector3(0, 0, 0);

        if (this.input.keys["KeyW"]) targetVel.add(forward);
        if (this.input.keys["KeyS"]) targetVel.sub(forward);
        if (this.input.keys["KeyD"]) targetVel.add(right);
        if (this.input.keys["KeyA"]) targetVel.sub(right);

        targetVel.normalize().multiplyScalar(speedMultiplier * dt);

        this.playerVel.x = targetVel.x;
        this.playerVel.z = targetVel.z;

        const prevVelY = this.playerVel.y;

        if (this.mode === "creative") {
            // Creative flying controls
            if (this.input.keys["Space"]) this.playerVel.y = speedMultiplier * dt * 0.8;
            else if (this.input.keys["ShiftLeft"]) this.playerVel.y = -speedMultiplier * dt * 0.8;
            else this.playerVel.y = 0;
        } else {
            if (inLiquid) {
                // Slower falling inside liquid
                this.playerVel.y -= 6 * dt;
                const maxSink = inWater ? -2.0 : -1.0;
                if (this.playerVel.y < maxSink) this.playerVel.y = maxSink;

                // Swim up
                if (this.input.keys["Space"]) {
                    this.playerVel.y = inWater ? 2.5 : 1.2;
                }
                // Sink down faster
                if (this.input.keys["ShiftLeft"]) {
                    this.playerVel.y = inWater ? -3.0 : -1.8;
                }
            } else {
                // Apply gravity
                this.playerVel.y -= 22 * dt;
                if (this.playerVel.y < -15) this.playerVel.y = -15;

                // Jump
                if (this.input.keys["Space"] && this.onGround) {
                    this.playerVel.y = 7.5; // Upwards burst speed
                    this.onGround = false;
                }
            }
        }

        // Swept physics resolution
        const movementVec = new Vector3(this.playerVel.x, this.playerVel.y * dt, this.playerVel.z);
        const playerSizeVec = new Vector3(this.playerSize.x, this.playerSize.y, this.playerSize.z);

        const res = moveEntity(
            new Vector3(this.playerPos.x, this.playerPos.y, this.playerPos.z),
            movementVec,
            playerSizeVec,
            (x, y, z) => this.getBlock(x, y, z)
        );

        const wasOnGround = this.onGround;
        this.playerPos.set(res.newPosition.x, res.newPosition.y, res.newPosition.z);
        this.onGround = res.onGround;

        if (this.onGround) {
            this.playerVel.y = 0;
            // Check for hard landing fall damage
            if (!wasOnGround && this.mode === "survival" && prevVelY < -9) {
                const damage = Math.floor((Math.abs(prevVelY) - 9) * 2);
                if (damage > 0) {
                    this.socket.send(JSON.stringify({
                        type: MessageType.C_CHAT,
                        payload: { text: `/damage ${damage}` }
                    }));
                }
            }

            // Trigger footstep sounds
            const horizSpeed = Math.sqrt(this.playerVel.x * this.playerVel.x + this.playerVel.z * this.playerVel.z);
            if (horizSpeed > 0.1) {
                this.stepDistance += horizSpeed * dt;
                if (this.stepDistance >= 1.6) {
                    this.stepDistance = 0;
                    const bx = Math.floor(this.playerPos.x);
                    const by = Math.floor(this.playerPos.y - 0.1);
                    const bz = Math.floor(this.playerPos.z);
                    const underBlock = this.getBlock(bx, by, bz);
                    SoundManager.playFootstepSound(underBlock);
                }
            }
        } else if (res.newVelocity.y === 0 && this.playerVel.y > 0) {
            // Hit ceiling
            this.playerVel.y = -0.1;
        }

        // Oxygen management
        const isHeadSubmerged = (headBlock === BlockType.WATER);
        if (isHeadSubmerged && this.mode === "survival") {
            this.oxygen -= dt * 20;
            if (this.oxygen <= 0) {
                this.oxygen = 0;
                this.drowningTimer += dt;
                if (this.drowningTimer >= 1.0) {
                    this.socket.send(JSON.stringify({
                        type: MessageType.C_CHAT,
                        payload: { text: `/damage 2` }
                    }));
                    this.drowningTimer = 0;
                }
            }
        } else {
            this.oxygen = 300;
            this.drowningTimer = 0;
        }
        this.hud.updateBubbles(this.oxygen);
    }

    private handleRaycasting(): void {
        if (!this.input.isPointerLocked) {
            this.renderer.setBlockHighlight(null);
            this.targetBlockInfo = "None";
            return;
        }

        const headHeight = (this.input.keys["ShiftLeft"] && this.mode === "survival") ? 1.25 : 1.6;
        const start = new Vector3(this.playerPos.x, this.playerPos.y + headHeight, this.playerPos.z);
        const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.renderer.camera.quaternion);
        const direction = new Vector3(dir.x, dir.y, dir.z);

        const reach = 5.0; // Reach distance
        const hit = raycastVoxel(start, direction, reach, (x, y, z) => {
            return this.getBlock(x, y, z) !== BlockType.AIR;
        });

        if (hit) {
            const hPos = new THREE.Vector3(hit.voxel.x, hit.voxel.y, hit.voxel.z);
            this.renderer.setBlockHighlight(hPos);

            const targetBlock = this.getBlock(hit.voxel.x, hit.voxel.y, hit.voxel.z);
            const props = BLOCK_PROPERTIES[targetBlock];
            const name = props ? props.name : "Unknown Block";
            this.targetBlockInfo = `${name} (${targetBlock}) at X:${hit.voxel.x} Y:${hit.voxel.y} Z:${hit.voxel.z}`;

            // Left Click to Break Voxel
            if (this.input.leftClicked) {
                this.renderer.spawnBlockParticles(hPos, targetBlock);
                SoundManager.playBlockBreakSound(targetBlock);
                this.socket.send(JSON.stringify({
                    type: MessageType.C_BLOCK_EDIT,
                    payload: { x: hit.voxel.x, y: hit.voxel.y, z: hit.voxel.z, blockType: BlockType.AIR }
                }));
            }

            // Right Click to Place Voxel or Interact
            if (this.input.rightClicked) {
                if (targetBlock === BlockType.CRAFTING_TABLE) {
                    // Open crafting table UI container
                    this.activeContainer = "crafting";
                    this.containerState = {
                        craftingGrid: new Array(9).fill(null),
                        resultItem: null
                    };
                    this.input.showInventory = true;
                    this.lastShowInventory = true;
                    this.inventoryUI.show("crafting", this.fullInventory, this.containerState, false);
                    document.exitPointerLock();
                } else if (targetBlock === BlockType.FURNACE) {
                    this.activeContainer = "furnace";
                    this.containerState = {
                        inputSlot: null, fuelSlot: null, outputSlot: null, isBurning: false
                    };
                    this.input.showInventory = true;
                    this.lastShowInventory = true;
                    this.inventoryUI.show("furnace", this.fullInventory, this.containerState, false);
                    document.exitPointerLock();
                } else {
                    const activeItem = this.hotbarItems[this.input.activeHotbarSlot];
                    if (activeItem) {
                        const isFood = [
                            "bread", "apple", "carrot", "potato", "baked_potato",
                            "steak", "cooked_chicken", "fish", "golden_apple"
                        ].includes(activeItem.type as string);

                        if (isFood) {
                            SoundManager.playEatingSound();
                            this.socket.send(JSON.stringify({
                                type: MessageType.C_INVENTORY_ACTION,
                                payload: {
                                    action: "consume",
                                    slotIndex: this.input.activeHotbarSlot,
                                    containerId: "inventory"
                                }
                            }));
                        } else if (typeof activeItem.type === "number") {
                            const placeX = hit.voxel.x + hit.normal.x;
                            const placeY = hit.voxel.y + hit.normal.y;
                            const placeZ = hit.voxel.z + hit.normal.z;

                            const blockAABB = new THREE.Box3(
                                new THREE.Vector3(placeX, placeY, placeZ),
                                new THREE.Vector3(placeX + 1, placeY + 1, placeZ + 1)
                            );
                            const playerAABB = new THREE.Box3(
                                new THREE.Vector3(this.playerPos.x - 0.3, this.playerPos.y, this.playerPos.z - 0.3),
                                new THREE.Vector3(this.playerPos.x + 0.3, this.playerPos.y + 1.8, this.playerPos.z + 0.3)
                            );

                            if (!blockAABB.intersectsBox(playerAABB)) {
                                SoundManager.playBlockPlaceSound(activeItem.type);
                                this.socket.send(JSON.stringify({
                                    type: MessageType.C_BLOCK_EDIT,
                                    payload: { x: placeX, y: placeY, z: placeZ, blockType: activeItem.type }
                                }));
                            }
                        }
                    }
                }
            }
        } else {
            this.renderer.setBlockHighlight(null);
            this.targetBlockInfo = "None";
        }
    }

    private handleUI(): void {
        this.hud.updateActiveSlot(this.input.activeHotbarSlot);

        // Inventory Screens Toggle
        if (this.input.showInventory !== this.lastShowInventory) {
            this.lastShowInventory = this.input.showInventory;
            if (this.input.showInventory) {
                this.inventoryUI.show(this.activeContainer, this.fullInventory, this.containerState, this.mode === "creative");
            } else {
                this.inventoryUI.hide();
                this.activeContainer = "inventory";
                this.containerState = null;
            }
        }

        // Chat Box input toggle
        if (this.input.showChat) {
            this.hud.showChatInput(true);
            if (this.input.keys["Enter"]) {
                const text = this.hud.getChatValue();
                if (text.trim() !== "") {
                    this.socket.send(JSON.stringify({
                        type: MessageType.C_CHAT,
                        payload: { text }
                    }));
                }
                this.input.showChat = false;
                this.input.keys["Enter"] = false;
                this.canvas.requestPointerLock();
            } else if (this.input.keys["Escape"]) {
                this.input.showChat = false;
                this.input.keys["Escape"] = false;
                this.canvas.requestPointerLock();
            }
        } else {
            this.hud.showChatInput(false);
        }
    }

    private sendPlayerMove(): void {
        if (this.socket.readyState === 1 && this.playerId) { // 1 = OPEN
            this.socket.send(JSON.stringify({
                type: MessageType.C_MOVE,
                payload: {
                    x: this.playerPos.x,
                    y: this.playerPos.y,
                    z: this.playerPos.z,
                    yaw: this.playerYaw,
                    pitch: this.playerPitch,
                    vx: this.playerVel.x,
                    vy: this.playerVel.y,
                    vz: this.playerVel.z
                }
            }));
        }
    }

    destroy(): void {
        this.active = false;
        document.removeEventListener("mousemove", this.clientMouseMoveHandler);
        if (this.socket) {
            this.socket.onclose = null;
            this.socket.close();
        }
        // Dispose ThreeJS meshes
        for (const [_, meshes] of this.chunkMeshes) {
            for (const mesh of meshes) {
                this.renderer.scene.remove(mesh);
                mesh.geometry.dispose();
            }
        }
        this.chunkMeshes.clear();
        this.loadedChunks.clear();

        if (this.renderer) {
            this.renderer.dispose();
        }
        if (this.input) {
            this.input.destroy();
        }
        if (this.hud) {
            this.hud.destroy();
        }
        if (this.inventoryUI) {
            this.inventoryUI.destroy();
        }
    }
}
