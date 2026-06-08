// src/client/Renderer.ts

import * as THREE from "three";
import { BlockType, BLOCK_PROPERTIES } from "../common/Blocks";
import { MobType } from "../common/NetworkProtocol";
import { TextureAtlasGenerator } from "./TextureAtlas";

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
    private voxelMaterial: THREE.Material;
    private transparentVoxelMaterial: THREE.Material;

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

        this.setupLighting();
        this.setupBlockHighlight();
        this.setupWeatherParticles();

        window.addEventListener("resize", () => this.onWindowResize());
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
    syncEntityMesh(entityId: string, type: MobType, pos: THREE.Vector3, yaw: number, pitch: number): void {
        let mesh = this.mobMeshes.get(entityId);

        if (!mesh) {
            // Instantiate custom geometric representation based on Mob Type
            const group = new THREE.Group();

            let mainGeom: THREE.BufferGeometry;
            let material: THREE.Material;

            if (type === MobType.ZOMBIE) {
                mainGeom = new THREE.BoxGeometry(0.6, 1.8, 0.6);
                material = new THREE.MeshLambertMaterial({ color: 0x44aa44 }); // Green body
            } else if (type === MobType.SKELETON) {
                mainGeom = new THREE.BoxGeometry(0.5, 1.8, 0.5);
                material = new THREE.MeshLambertMaterial({ color: 0xeeeeee }); // Bone white
            } else if (type === MobType.CREEPER) {
                mainGeom = new THREE.BoxGeometry(0.6, 1.7, 0.6);
                material = new THREE.MeshLambertMaterial({ color: 0x00cc33 }); // Lime green
            } else if (type === MobType.SHEEP) {
                mainGeom = new THREE.BoxGeometry(0.9, 1.0, 1.2);
                material = new THREE.MeshLambertMaterial({ color: 0xffffff }); // White fluff
            } else if (type === MobType.PIG) {
                mainGeom = new THREE.BoxGeometry(0.9, 0.9, 1.2);
                material = new THREE.MeshLambertMaterial({ color: 0xff99bb }); // Pink pig
            } else if (type === MobType.VILLAGER) {
                mainGeom = new THREE.BoxGeometry(0.6, 1.8, 0.6);
                material = new THREE.MeshLambertMaterial({ color: 0x8b5a2b }); // Brown villager robe
            } else if (type === MobType.STONE_GUARDIAN) {
                mainGeom = new THREE.BoxGeometry(1.2, 2.4, 1.2);
                material = new THREE.MeshLambertMaterial({ color: 0x55555c }); // Heavy stone gray
            } else if (type === MobType.SKELETON_KING) {
                mainGeom = new THREE.BoxGeometry(0.8, 2.2, 0.8);
                material = new THREE.MeshLambertMaterial({ color: 0xcccccc }); // Kingly skeleton
            } else if (type === MobType.CAVE_BEAST) {
                mainGeom = new THREE.BoxGeometry(1.0, 1.4, 1.4);
                material = new THREE.MeshLambertMaterial({ color: 0x111122 }); // Dark cave beast
            } else if (type === MobType.ANCIENT_DRAGON || type === MobType.ENDER_DRAGON) {
                mainGeom = new THREE.BoxGeometry(2.5, 2.5, 2.5);
                material = new THREE.MeshLambertMaterial({ color: 0x141414 }); // Void black dragon
            } else if (type === MobType.ARROW_PROJECTILE) {
                mainGeom = new THREE.CylinderGeometry(0.02, 0.02, 0.8, 4);
                material = new THREE.MeshBasicMaterial({ color: 0xaa8844 });
                mainGeom.rotateX(Math.PI / 2);
            } else {
                // Other players cylinder proxy
                mainGeom = new THREE.CylinderGeometry(0.3, 0.3, 1.8, 8);
                material = new THREE.MeshLambertMaterial({ color: 0x0055ff });
            }

            const body = new THREE.Mesh(mainGeom, material);
            body.position.y = type === MobType.ARROW_PROJECTILE ? 0 : 0.9; // base pivot center
            body.castShadow = true;
            body.receiveShadow = true;
            group.add(body);

            this.scene.add(group);
            mesh = group;
            this.mobMeshes.set(entityId, mesh);
        }

        // Smooth position updates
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
}
