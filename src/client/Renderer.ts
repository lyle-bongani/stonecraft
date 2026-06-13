// src/client/Renderer.ts

import * as THREE from "three";
import { BlockType, BLOCK_PROPERTIES } from "../common/Blocks";
import { MobType } from "../common/NetworkProtocol";
import { TextureAtlasGenerator } from "./TextureAtlas";
import { getTileCoords } from "./ChunkGeometry";
import { ITEMS } from "../common/Recipes";

export class Renderer {
    public scene: THREE.Scene;
    public camera: THREE.PerspectiveCamera;
    public webglRenderer: THREE.WebGLRenderer;

    // Lighting
    private ambientLight!: THREE.AmbientLight;
    private sunLight!: THREE.DirectionalLight;
    private sunPivot!: THREE.Group;

    // Helpers
    private blockHighlight!: THREE.LineSegments;
    private mobMeshes: Map<string, THREE.Object3D> = new Map();
    private particleSystems: THREE.Points[] = [];

    // Weather Particles
    private rainParticles!: THREE.Points;
    private rainGeometry!: THREE.BufferGeometry;
    private isRaining = false;

    // Materials cache
    public voxelMaterial: THREE.Material;
    public transparentVoxelMaterial: THREE.Material;
    public itemMaterial: THREE.Material;

    // First person hand/tool representation
    private firstPersonGroup!: THREE.Group;
    private currentHeldType: string | BlockType | null = null;
    private swingProgress = 0;
    private isSwinging = false;
    private resizeHandler: () => void;

    constructor(private canvas: HTMLCanvasElement) {
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.FogExp2(0xaaccff, 0.015);

        // Perspective Camera (FOV 75, Aspect Ratio, Near 0.1, Far 1000)
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);

        this.webglRenderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: false
        });
        this.webglRenderer.setSize(window.innerWidth, window.innerHeight);
        this.webglRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.webglRenderer.shadowMap.enabled = true;
        this.webglRenderer.shadowMap.type = THREE.PCFSoftShadowMap;

        // Generate and bind the pixelated texture atlas
        const atlasTexture = TextureAtlasGenerator.generateAtlas();

        this.voxelMaterial = new THREE.MeshStandardMaterial({
            map: atlasTexture,
            vertexColors: true,
            roughness: 0.85,
            metalness: 0.05,
            shadowSide: THREE.DoubleSide
        });

        this.transparentVoxelMaterial = new THREE.MeshStandardMaterial({
            map: atlasTexture,
            vertexColors: true,
            roughness: 0.85,
            metalness: 0.05,
            transparent: true,
            opacity: 0.8,
            side: THREE.DoubleSide,
            alphaTest: 0.1 // allows leaves cutouts to receive shadows properly
        });

        this.itemMaterial = new THREE.MeshStandardMaterial({
            map: atlasTexture,
            vertexColors: true,
            roughness: 0.85,
            metalness: 0.05,
            transparent: true,
            alphaTest: 0.1,
            side: THREE.DoubleSide
        });

        this.scene.add(this.camera);
        this.firstPersonGroup = new THREE.Group();
        this.camera.add(this.firstPersonGroup);

        this.setupLighting();
        this.setupBlockHighlight();
        this.setupWeatherParticles();

        this.resizeHandler = () => this.onWindowResize();
        window.addEventListener("resize", this.resizeHandler);
    }

    private setupLighting(): void {
        this.ambientLight = new THREE.AmbientLight(0xffffff, 0.35);
        this.scene.add(this.ambientLight);

        // Sun & Pivot
        this.sunPivot = new THREE.Group();
        this.sunLight = new THREE.DirectionalLight(0xffffff, 1.2);
        this.sunLight.position.set(0, 80, 0);
        this.sunLight.castShadow = true;
        this.sunLight.shadow.mapSize.width = 1024;
        this.sunLight.shadow.mapSize.height = 1024;
        this.sunLight.shadow.camera.near = 0.5;
        this.sunLight.shadow.camera.far = 200;

        const d = 50;
        this.sunLight.shadow.camera.left = -d;
        this.sunLight.shadow.camera.right = d;
        this.sunLight.shadow.camera.top = d;
        this.sunLight.shadow.camera.bottom = -d;

        this.sunPivot.add(this.sunLight);
        this.scene.add(this.sunPivot);
    }

    private setupBlockHighlight(): void {
        const geometry = new THREE.BoxGeometry(1.002, 1.002, 1.002);
        const edges = new THREE.EdgesGeometry(geometry);
        const material = new THREE.LineBasicMaterial({ color: 0x000000, linewidth: 2 });
        this.blockHighlight = new THREE.LineSegments(edges, material);
        this.blockHighlight.visible = false;
        this.scene.add(this.blockHighlight);
    }

    private setupWeatherParticles(): void {
        const count = 1500;
        this.rainGeometry = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);

        for (let i = 0; i < count * 3; i += 3) {
            positions[i] = (Math.random() - 0.5) * 60;
            positions[i + 1] = Math.random() * 40;
            positions[i + 2] = (Math.random() - 0.5) * 60;
        }

        this.rainGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

        const material = new THREE.PointsMaterial({
            color: 0x7799ff,
            size: 0.15,
            transparent: true,
            opacity: 0.6
        });

        this.rainParticles = new THREE.Points(this.rainGeometry, material);
        this.rainParticles.visible = false;
        this.scene.add(this.rainParticles);
    }

    updateWeather(playerPos: THREE.Vector3, dt: number): void {
        if (!this.isRaining) return;

        // Follow player position
        this.rainParticles.position.copy(playerPos);

        const positions = this.rainGeometry.attributes.position.array as Float32Array;
        for (let i = 1; i < positions.length; i += 3) {
            positions[i] -= 25 * dt; // Fall down
            if (positions[i] < -5) {
                positions[i] = 30 + Math.random() * 10; // Reset height
            }
        }
        this.rainGeometry.attributes.position.needsUpdate = true;
    }

    setWeatherState(raining: boolean): void {
        this.isRaining = raining;
        this.rainParticles.visible = raining;
        if (raining) {
            this.scene.fog = new THREE.FogExp2(0x556688, 0.025); // darker foggy rain
        }
    }

    /**
     * Cycles day/night environment skybox color and pivots light
     * time goes 0 to 24000
     */
    updateTimeOfDay(time: number): void {
        const angle = (time / 24000) * Math.PI * 2;
        this.sunPivot.rotation.z = angle;

        // Interpolate sky colors based on sun angle
        const sin = Math.sin(angle);
        let skyColor = new THREE.Color(0xaaccff);
        let lightIntensity = 1.2;

        if (sin > 0.1) {
            // Day
            skyColor.setHSL(0.58, 0.8, 0.7);
            lightIntensity = 1.2;
        } else if (sin < -0.1) {
            // Night
            skyColor.setHSL(0.66, 0.8, 0.08);
            lightIntensity = 0.1;
        } else {
            // Sunrise / Sunset transition
            const alpha = (sin + 0.1) / 0.2; // 0 to 1
            const dayCol = new THREE.Color().setHSL(0.58, 0.8, 0.7);
            const nightCol = new THREE.Color().setHSL(0.66, 0.8, 0.08);
            skyColor.copy(nightCol).lerp(dayCol, alpha);
            lightIntensity = 0.1 + 1.1 * alpha;
        }

        this.webglRenderer.setClearColor(skyColor);
        if (!this.isRaining) {
            this.scene.fog = new THREE.FogExp2(skyColor, 0.015);
        }
        this.sunLight.intensity = lightIntensity;
        this.ambientLight.intensity = 0.2 + 0.2 * Math.max(0, sin);
    }

    renderChunkMesh(meshData: any, isTransparent: boolean): THREE.Mesh {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.Float32BufferAttribute(meshData.positions, 3));
        geometry.setAttribute("normal", new THREE.Float32BufferAttribute(meshData.normals, 3));
        geometry.setAttribute("color", new THREE.Float32BufferAttribute(meshData.colors, 3));
        geometry.setAttribute("uv", new THREE.Float32BufferAttribute(meshData.uvs, 2));
        geometry.setIndex(meshData.indices);

        const material = isTransparent ? this.transparentVoxelMaterial : this.voxelMaterial;
        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = !isTransparent;
        mesh.receiveShadow = true;

        this.scene.add(mesh);
        return mesh;
    }

    setBlockHighlight(pos: THREE.Vector3 | null): void {
        if (pos) {
            this.blockHighlight.position.set(pos.x + 0.5, pos.y + 0.5, pos.z + 0.5);
            this.blockHighlight.visible = true;
        } else {
            this.blockHighlight.visible = false;
        }
    }

    /**
     * Spawns mining debris particle burst
     */
    spawnBlockParticles(pos: THREE.Vector3, type: BlockType): void {
        const count = 16;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const velocities: THREE.Vector3[] = [];

        for (let i = 0; i < count; i++) {
            positions[i * 3] = pos.x + 0.5;
            positions[i * 3 + 1] = pos.y + 0.5;
            positions[i * 3 + 2] = pos.z + 0.5;

            velocities.push(new THREE.Vector3(
                (Math.random() - 0.5) * 4,
                Math.random() * 4 + 2,
                (Math.random() - 0.5) * 4
            ));
        }

        geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

        const props = BLOCK_PROPERTIES[type];
        const col = props ? props.colorTop : [120, 120, 120];
        const material = new THREE.PointsMaterial({
            color: new THREE.Color(col[0] / 255, col[1] / 255, col[2] / 255),
            size: 0.2,
            transparent: true,
            opacity: 0.9
        });

        const points = new THREE.Points(geometry, material);
        this.scene.add(points);
        this.particleSystems.push(points);

        // Animate particles down with gravity
        const startTime = Date.now();
        const interval = setInterval(() => {
            const posArray = points.geometry.attributes.position.array as Float32Array;
            const elapsed = (Date.now() - startTime) / 1000;

            if (elapsed > 0.8) {
                clearInterval(interval);
                this.scene.remove(points);
                points.geometry.dispose();
                this.particleSystems = this.particleSystems.filter(s => s !== points);
            } else {
                for (let i = 0; i < count; i++) {
                    const vel = velocities[i];
                    vel.y -= 9.8 * 0.02; // gravity fall

                    posArray[i * 3] += vel.x * 0.02;
                    posArray[i * 3 + 1] += vel.y * 0.02;
                    posArray[i * 3 + 2] += vel.z * 0.02;
                }
                points.geometry.attributes.position.needsUpdate = true;
            }
        }, 20);
    }

    /**
     * Updates mob meshes (renders, spawns, moves, scales, colorings)
     */
    syncEntityMesh(entityId: string, type: MobType, pos: THREE.Vector3, yaw: number, pitch: number, isOnFire?: boolean): void {
        if (isOnFire) {
            this.spawnEntityFireParticles(pos, type);
        }
        let mesh = this.mobMeshes.get(entityId);

        if (!mesh) {
            const group = new THREE.Group();
            group.name = "entity_group_" + type;

            if (type === MobType.ZOMBIE || type === MobType.SKELETON) {
                // Placeholder body
                const placeholder = new THREE.Mesh(
                    new THREE.BoxGeometry(0.6, 1.8, 0.6),
                    new THREE.MeshLambertMaterial({ color: type === MobType.SKELETON ? 0xeeeeee : 0x44aa44 })
                );
                placeholder.position.y = 0.9;
                placeholder.name = "placeholder";
                group.add(placeholder);

                // Load texture
                const img = new Image();
                const res = localStorage.getItem("stonecraft_resolution") || "128x";
                img.src = `/resourcepack/${res}/entities/${type === MobType.SKELETON ? "skeleton" : "zombie"}.png`;
                img.onload = () => {
                    const placeholderMesh = group.getObjectByName("placeholder");
                    if (placeholderMesh) group.remove(placeholderMesh);

                    const headMat = createSkinTexture(img, 0, 0, 8, 8, 8);
                    const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), headMat);
                    headMesh.position.y = 1.55;
                    headMesh.castShadow = true;
                    headMesh.name = "head";
                    group.add(headMesh);

                    const bodyMat = createSkinTexture(img, 16, 16, 8, 12, 4);
                    const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.75, 0.25), bodyMat);
                    bodyMesh.position.y = 1.075;
                    bodyMesh.castShadow = true;
                    bodyMesh.name = "body";
                    group.add(bodyMesh);

                    const rArmMat = createSkinTexture(img, 40, 16, 4, 12, 4);
                    const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.75, 0.25), rArmMat);
                    rArmMesh.position.set(0.375, 1.075, 0);
                    rArmMesh.castShadow = true;
                    rArmMesh.name = "right_arm";
                    group.add(rArmMesh);

                    const lArmMat = createSkinTexture(img, 40, 16, 4, 12, 4);
                    const lArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.75, 0.25), lArmMat);
                    lArmMesh.position.set(-0.375, 1.075, 0);
                    lArmMesh.castShadow = true;
                    lArmMesh.name = "left_arm";
                    group.add(lArmMesh);

                    const rLegMat = createSkinTexture(img, 0, 16, 4, 12, 4);
                    const rLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.75, 0.25), rLegMat);
                    rLegMesh.position.set(0.125, 0.375, 0);
                    rLegMesh.castShadow = true;
                    rLegMesh.name = "right_leg";
                    group.add(rLegMesh);

                    const lLegMat = createSkinTexture(img, 0, 16, 4, 12, 4);
                    const lLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.75, 0.25), lLegMat);
                    lLegMesh.position.set(-0.125, 0.375, 0);
                    lLegMesh.castShadow = true;
                    lLegMesh.name = "left_leg";
                    group.add(lLegMesh);
                };
            } else if (type === MobType.CREEPER) {
                const placeholder = new THREE.Mesh(
                    new THREE.BoxGeometry(0.6, 1.7, 0.6),
                    new THREE.MeshLambertMaterial({ color: 0x00cc33 })
                );
                placeholder.position.y = 0.85;
                placeholder.name = "placeholder";
                group.add(placeholder);

                const img = new Image();
                const res = localStorage.getItem("stonecraft_resolution") || "128x";
                img.src = `/resourcepack/${res}/entities/creeper.png`;
                img.onload = () => {
                    const placeholderMesh = group.getObjectByName("placeholder");
                    if (placeholderMesh) group.remove(placeholderMesh);

                    const headMat = createSkinTexture(img, 0, 0, 8, 8, 8);
                    const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), headMat);
                    headMesh.position.y = 1.45;
                    headMesh.castShadow = true;
                    headMesh.name = "head";
                    group.add(headMesh);

                    const bodyMat = createSkinTexture(img, 16, 16, 8, 12, 4);
                    const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.75, 0.35), bodyMat);
                    bodyMesh.position.y = 0.825;
                    bodyMesh.castShadow = true;
                    bodyMesh.name = "body";
                    group.add(bodyMesh);

                    const legMat = createSkinTexture(img, 0, 16, 4, 6, 4);

                    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.375, 0.25), legMat);
                    leg1.position.set(0.15, 0.1875, 0.1875);
                    leg1.castShadow = true;
                    leg1.name = "leg_1";
                    group.add(leg1);

                    const leg2 = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.375, 0.25), legMat);
                    leg2.position.set(-0.15, 0.1875, 0.1875);
                    leg2.castShadow = true;
                    leg2.name = "leg_2";
                    group.add(leg2);

                    const leg3 = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.375, 0.25), legMat);
                    leg3.position.set(0.15, 0.1875, -0.1875);
                    leg3.castShadow = true;
                    leg3.name = "leg_3";
                    group.add(leg3);

                    const leg4 = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.375, 0.25), legMat);
                    leg4.position.set(-0.15, 0.1875, -0.1875);
                    leg4.castShadow = true;
                    leg4.name = "leg_4";
                    group.add(leg4);
                };
            } else {
                let mainGeom: THREE.BufferGeometry;
                let material: THREE.Material;

                if (type === MobType.SHEEP) {
                    mainGeom = new THREE.BoxGeometry(0.9, 1.0, 1.2);
                    material = new THREE.MeshLambertMaterial({ color: 0xffffff });
                } else if (type === MobType.PIG) {
                    mainGeom = new THREE.BoxGeometry(0.9, 0.9, 1.2);
                    material = new THREE.MeshLambertMaterial({ color: 0xff99bb });
                } else if (type === MobType.VILLAGER) {
                    mainGeom = new THREE.BoxGeometry(0.6, 1.8, 0.6);
                    material = new THREE.MeshLambertMaterial({ color: 0x8b5a2b });
                } else if (type === MobType.STONE_GUARDIAN) {
                    mainGeom = new THREE.BoxGeometry(1.2, 2.4, 1.2);
                    material = new THREE.MeshLambertMaterial({ color: 0x55555c });
                } else if (type === MobType.SKELETON_KING) {
                    mainGeom = new THREE.BoxGeometry(0.8, 2.2, 0.8);
                    material = new THREE.MeshLambertMaterial({ color: 0xcccccc });
                } else if (type === MobType.CAVE_BEAST) {
                    mainGeom = new THREE.BoxGeometry(1.0, 1.4, 1.4);
                    material = new THREE.MeshLambertMaterial({ color: 0x111122 });
                } else if (type === MobType.ANCIENT_DRAGON || type === MobType.ENDER_DRAGON) {
                    mainGeom = new THREE.BoxGeometry(2.5, 2.5, 2.5);
                    material = new THREE.MeshLambertMaterial({ color: 0x141414 });
                } else if (type === MobType.ARROW_PROJECTILE) {
                    mainGeom = new THREE.CylinderGeometry(0.02, 0.02, 0.8, 4);
                    material = new THREE.MeshBasicMaterial({ color: 0xaa8844 });
                    mainGeom.rotateX(Math.PI / 2);
                } else {
                    mainGeom = new THREE.CylinderGeometry(0.3, 0.3, 1.8, 8);
                    material = new THREE.MeshLambertMaterial({ color: 0x0055ff });
                }

                const bodyMesh = new THREE.Mesh(mainGeom, material);
                bodyMesh.position.y = type === MobType.ARROW_PROJECTILE ? 0 : 0.9;
                bodyMesh.castShadow = true;
                bodyMesh.receiveShadow = true;
                group.add(bodyMesh);
            }

            this.scene.add(group);
            mesh = group;
            this.mobMeshes.set(entityId, mesh);
        }

        // Calculate dynamic walkCycle
        const prevPos = mesh.userData.prevPos || pos.clone();
        const dist = prevPos.distanceTo(pos);
        mesh.userData.prevPos = pos.clone();

        let walkCycle = mesh.userData.walkCycle || 0;
        if (dist > 0.01) {
            walkCycle += dist * 5;
        } else {
            walkCycle *= 0.8;
            if (walkCycle < 0.01) walkCycle = 0;
        }
        mesh.userData.walkCycle = walkCycle;

        const rightLeg = mesh.getObjectByName("right_leg");
        const leftLeg = mesh.getObjectByName("left_leg");
        const rightArm = mesh.getObjectByName("right_arm");
        const leftArm = mesh.getObjectByName("left_arm");

        if (rightLeg && leftLeg) {
            rightLeg.rotation.x = Math.sin(walkCycle) * 0.6;
            leftLeg.rotation.x = -Math.sin(walkCycle) * 0.6;
            rightLeg.position.z = -Math.sin(walkCycle) * 0.15;
            leftLeg.position.z = Math.sin(walkCycle) * 0.15;
        }

        if (rightArm && leftArm) {
            if (type === MobType.ZOMBIE) {
                rightArm.rotation.x = -Math.PI / 2 + Math.sin(walkCycle * 0.5) * 0.05;
                leftArm.rotation.x = -Math.PI / 2 - Math.sin(walkCycle * 0.5) * 0.05;
                rightArm.position.z = 0.25;
                leftArm.position.z = 0.25;
            } else if (type === MobType.SKELETON) {
                rightArm.rotation.x = -Math.PI / 3;
                leftArm.rotation.x = -Math.PI / 3;
                rightArm.position.z = 0.2;
                leftArm.position.z = 0.2;
            } else {
                rightArm.rotation.x = -Math.sin(walkCycle) * 0.6;
                leftArm.rotation.x = Math.sin(walkCycle) * 0.6;
                rightArm.position.z = -Math.sin(walkCycle) * 0.15;
                leftArm.position.z = Math.sin(walkCycle) * 0.15;
            }
        }

        const leg1 = mesh.getObjectByName("leg_1");
        const leg2 = mesh.getObjectByName("leg_2");
        const leg3 = mesh.getObjectByName("leg_3");
        const leg4 = mesh.getObjectByName("leg_4");

        if (leg1 && leg2 && leg3 && leg4) {
            const swing = Math.sin(walkCycle) * 0.5;
            leg1.rotation.x = swing;
            leg2.rotation.x = -swing;
            leg3.rotation.x = -swing;
            leg4.rotation.x = swing;

            leg1.position.z = 0.1875 - swing * 0.08;
            leg2.position.z = 0.1875 + swing * 0.08;
            leg3.position.z = -0.1875 + swing * 0.08;
            leg4.position.z = -0.1875 - swing * 0.08;
        }

        mesh.position.copy(pos);
        mesh.rotation.y = yaw;
        if (type === MobType.ARROW_PROJECTILE) {
            mesh.rotation.x = pitch;
        }
    }

    despawnEntityMesh(entityId: string): void {
        const mesh = this.mobMeshes.get(entityId);
        if (mesh) {
            this.scene.remove(mesh);
            this.mobMeshes.delete(entityId);
        }
    }

    private onWindowResize(): void {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.webglRenderer.setSize(window.innerWidth, window.innerHeight);
    }

    spawnEntityFireParticles(pos: THREE.Vector3, type: MobType): void {
        let sizeX = 0.6;
        let sizeY = 1.8;
        let sizeZ = 0.6;
        if (type === MobType.SHEEP || type === MobType.PIG) {
            sizeX = 0.9;
            sizeY = 0.9;
            sizeZ = 1.2;
        } else if (type === MobType.CREEPER) {
            sizeX = 0.6;
            sizeY = 1.7;
            sizeZ = 0.6;
        } else if (type === MobType.STONE_GUARDIAN) {
            sizeX = 1.2;
            sizeY = 2.4;
            sizeZ = 1.2;
        } else if (type === MobType.ANCIENT_DRAGON || type === MobType.ENDER_DRAGON) {
            sizeX = 2.5;
            sizeY = 2.5;
            sizeZ = 2.5;
        }

        // Spawn a flame particle and a smoke particle
        for (let i = 0; i < 2; i++) {
            const isFlame = i === 0;
            const px = pos.x + (Math.random() - 0.5) * sizeX;
            const py = pos.y + Math.random() * sizeY;
            const pz = pos.z + (Math.random() - 0.5) * sizeZ;

            const geometry = new THREE.BufferGeometry();
            const positions = new Float32Array([px, py, pz]);
            geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

            const color = isFlame 
                ? (Math.random() > 0.5 ? new THREE.Color(1.0, 0.45, 0.0) : new THREE.Color(1.0, 0.25, 0.0))
                : new THREE.Color(0.25, 0.25, 0.25);

            const material = new THREE.PointsMaterial({
                color: color,
                size: isFlame ? 0.25 : 0.2,
                transparent: true,
                opacity: 0.9
            });

            const points = new THREE.Points(geometry, material);
            this.scene.add(points);
            this.particleSystems.push(points);

            const velocity = new THREE.Vector3(
                (Math.random() - 0.5) * 0.6,
                Math.random() * 0.8 + 0.4,
                (Math.random() - 0.5) * 0.6
            );

            const startTime = Date.now();
            const interval = setInterval(() => {
                const posArray = points.geometry.attributes.position.array as Float32Array;
                const elapsed = (Date.now() - startTime) / 1000;

                if (elapsed > 0.6) {
                    clearInterval(interval);
                    this.scene.remove(points);
                    points.geometry.dispose();
                    this.particleSystems = this.particleSystems.filter(s => s !== points);
                } else {
                    posArray[0] += velocity.x * 0.02;
                    posArray[1] += velocity.y * 0.02;
                    posArray[2] += velocity.z * 0.02;

                    material.opacity = 0.9 * (1.0 - elapsed / 0.6);
                    points.geometry.attributes.position.needsUpdate = true;
                }
            }, 20);
        }
    }

    updateHeldItem(activeItem: { type: string | BlockType; count: number } | null): void {
        const itemType = activeItem ? activeItem.type : null;
        if (this.currentHeldType === itemType) return;
        this.currentHeldType = itemType;

        // Clear existing children
        while (this.firstPersonGroup.children.length > 0) {
            const child = this.firstPersonGroup.children[0];
            this.firstPersonGroup.remove(child);
        }

        if (itemType === null) {
            // Render basic arm/hand (Fleshy cuboid)
            const geom = new THREE.BoxGeometry(0.12, 0.12, 0.45);
            const mat = new THREE.MeshStandardMaterial({ color: 0xe0a080, roughness: 0.9 });
            const hand = new THREE.Mesh(geom, mat);
            // Offset arm slightly to look natural
            hand.position.set(0.08, -0.08, -0.1);
            hand.rotation.set(-0.25, 0.2, 0.1);
            this.firstPersonGroup.add(hand);
        } else if (typeof itemType === "number") {
            // Render small 3D block
            const geom = createBlockGeometry(itemType, 0.22);
            const block = new THREE.Mesh(geom, this.voxelMaterial);
            block.position.set(0.05, -0.05, -0.1);
            // Tilt the block so we see top and sides
            block.rotation.set(0.4, 0.6, 0.1);
            this.firstPersonGroup.add(block);
        } else {
            // Render 2D flat item
            const geom = createItemGeometry(itemType, 0.35);
            const item = new THREE.Mesh(geom, this.itemMaterial);
            item.position.set(0.05, -0.05, -0.1);
            // Rotated to look like you're holding a tool
            item.rotation.set(0.1, 0.5, 0.8);
            this.firstPersonGroup.add(item);
        }
    }

    triggerSwing(): void {
        if (!this.isSwinging) {
            this.isSwinging = true;
            this.swingProgress = 0;
        }
    }

    updateFirstPersonAnimation(dt: number, cameraMode: number): void {
        if (cameraMode !== 0) {
            this.firstPersonGroup.visible = false;
            return;
        }
        this.firstPersonGroup.visible = true;

        if (this.isSwinging) {
            this.swingProgress += dt * 6.0; // speed of swing (takes ~0.16s)
            if (this.swingProgress >= 1.0) {
                this.swingProgress = 0;
                this.isSwinging = false;
            }
        }

        // Apply idle bobbing + swing transformation
        const time = Date.now() * 0.003;
        const bobX = Math.cos(time) * 0.01;
        const bobY = Math.sin(time * 2) * 0.01;

        // Base position (offset from camera center to bottom right)
        let targetX = 0.35 + bobX;
        let targetY = -0.35 + bobY;
        let targetZ = -0.55;

        let rotX = 0;
        let rotY = 0;
        let rotZ = 0;

        if (this.isSwinging) {
            const swingAngle = Math.sin(this.swingProgress * Math.PI);
            
            // Translate tool forward and down
            targetX -= swingAngle * 0.18;
            targetY -= swingAngle * 0.12;
            targetZ -= swingAngle * 0.18;

            // Rotate tool forward (pitch rotation) and roll
            rotX = -swingAngle * 1.2;
            rotY = swingAngle * 0.6;
            rotZ = -swingAngle * 0.6;
        }

        this.firstPersonGroup.position.set(targetX, targetY, targetZ);
        this.firstPersonGroup.rotation.set(rotX, rotY, rotZ);
    }

    dispose(): void {
        window.removeEventListener("resize", this.resizeHandler);
        this.webglRenderer.dispose();
    }
}

export function createBlockGeometry(blockType: BlockType, size: number = 1.0): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    const positions: number[] = [];
    const indices: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];

    const half = size / 2;
    const faceDirections = [
        { name: "px", normal: [1, 0, 0], verts: [
            [half, -half, -half],
            [half, half, -half],
            [half, half, half],
            [half, -half, half]
        ]},
        { name: "nx", normal: [-1, 0, 0], verts: [
            [-half, -half, half],
            [-half, half, half],
            [-half, half, -half],
            [-half, -half, -half]
        ]},
        { name: "py", normal: [0, 1, 0], verts: [
            [-half, half, half],
            [half, half, half],
            [half, half, -half],
            [-half, half, -half]
        ]},
        { name: "ny", normal: [0, -1, 0], verts: [
            [-half, -half, -half],
            [half, -half, -half],
            [half, -half, half],
            [-half, -half, half]
        ]},
        { name: "pz", normal: [0, 0, 1], verts: [
            [-half, -half, half],
            [half, -half, half],
            [half, half, half],
            [-half, half, half]
        ]},
        { name: "nz", normal: [0, 0, -1], verts: [
            [half, -half, -half],
            [-half, -half, -half],
            [-half, half, -half],
            [half, half, -half]
        ]}
    ];

    let indexOffset = 0;
    const props = BLOCK_PROPERTIES[blockType] || BLOCK_PROPERTIES[BlockType.STONE];
    const topCol = props.colorTop.map(c => c / 255);
    const sideCol = props.colorSide.map(c => c / 255);
    const bottomCol = props.colorBottom.map(c => c / 255);

    for (const face of faceDirections) {
        positions.push(...face.verts.flat());
        normals.push(...face.normal, ...face.normal, ...face.normal, ...face.normal);

        const tile = getTileCoords(blockType, face.name);
        const uMin = tile.tx / 16;
        const uMax = (tile.tx + 1) / 16;
        const vMin = (15 - tile.ty) / 16;
        const vMax = (16 - tile.ty) / 16;

        uvs.push(
            uMin, vMin,
            uMax, vMin,
            uMax, vMax,
            uMin, vMax
        );

        let col = sideCol;
        if (face.name === "py") col = topCol;
        if (face.name === "ny") col = bottomCol;

        for (let i = 0; i < 4; i++) {
            colors.push(...col);
        }

        indices.push(
            indexOffset, indexOffset + 1, indexOffset + 2,
            indexOffset, indexOffset + 2, indexOffset + 3
        );
        indexOffset += 4;
    }

    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);

    return geometry;
}

export function createItemGeometry(itemType: string, size: number = 0.25): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    const half = size / 2;
    
    const positions = [
        -half, -half, 0,
         half, -half, 0,
         half,  half, 0,
        -half,  half, 0
    ];
    
    const normals = [
        0, 0, 1,
        0, 0, 1,
        0, 0, 1,
        0, 0, 1
    ];
    
    const tile = TextureAtlasGenerator.getItemTileCoords(itemType);
    const uMin = tile.tx / 16;
    const uMax = (tile.tx + 1) / 16;
    const vMin = (15 - tile.ty) / 16;
    const vMax = (16 - tile.ty) / 16;
    
    const uvs = [
        uMin, vMin,
        uMax, vMin,
        uMax, vMax,
        uMin, vMax
    ];
    
    const indices = [
        0, 1, 2,
        0, 2, 3
    ];
    
    const colors = [
        1, 1, 1,
        1, 1, 1,
        1, 1, 1,
        1, 1, 1
    ];
    
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    
    return geometry;
}

export function getBlockDropItem(type: BlockType): { type: string | BlockType; count: number } | null {
    switch (type) {
        case BlockType.AIR:
        case BlockType.GLASS:
        case BlockType.WATER:
        case BlockType.LAVA:
        case BlockType.BEDROCK:
            return null;
        case BlockType.STONE:
            return { type: BlockType.COBBLESTONE, count: 1 };
        case BlockType.GRASS:
            return { type: BlockType.DIRT, count: 1 };
        case BlockType.COAL_ORE:
            return { type: ITEMS.COAL, count: 1 };
        case BlockType.DIAMOND_ORE:
            return { type: ITEMS.DIAMOND, count: 1 };
        case BlockType.REDSTONE_ORE:
            return { type: ITEMS.REDSTONE_DUST, count: 4 };
        default:
            return { type: type, count: 1 };
    }
}

export function createSkinTexture(
    img: HTMLImageElement,
    u: number, v: number,
    w: number, h: number, d: number
): THREE.Material[] {
    const faces = [
        { name: "right",  sx: u,         sy: v + d,     sw: d, sh: h },
        { name: "left",   sx: u + d + w, sy: v + d,     sw: d, sh: h },
        { name: "top",    sx: u + d,     sy: v,         sw: w, sh: d },
        { name: "bottom", sx: u + d + w, sy: v,         sw: w, sh: d },
        { name: "front",  sx: u + d,     sy: v + d,     sw: w, sh: h },
        { name: "back",   sx: u + 2*d + w, sy: v + d,   sw: w, sh: h }
    ];

    const materials: THREE.Material[] = [];
    const resolutionScale = img.width / 64;

    for (const face of faces) {
        const canvas = document.createElement("canvas");
        const scale = resolutionScale > 0 ? resolutionScale : 2;
        
        const faceW = face.sw * scale;
        const faceH = face.sh * scale;
        canvas.width = faceW;
        canvas.height = faceH;
        const ctx = canvas.getContext("2d")!;
        ctx.imageSmoothingEnabled = false;

        ctx.drawImage(
            img,
            face.sx * scale,
            face.sy * scale,
            face.sw * scale,
            face.sh * scale,
            0, 0,
            faceW,
            faceH
        );

        const texture = new THREE.CanvasTexture(canvas);
        texture.magFilter = THREE.NearestFilter;
        texture.minFilter = THREE.NearestFilter;

        materials.push(new THREE.MeshStandardMaterial({
            map: texture,
            roughness: 0.9,
            metalness: 0.05,
            transparent: true,
            alphaTest: 0.1
        }));
    }

    return materials;
}
