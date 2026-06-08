// src/common/Math.ts

/**
 * Represent a 3D Vector
 */
export class Vector3 {
    constructor(public x: number = 0, public y: number = 0, public z: number = 0) {}

    set(x: number, y: number, z: number): this {
        this.x = x;
        this.y = y;
        this.z = z;
        return this;
    }

    copy(v: Vector3): this {
        this.x = v.x;
        this.y = v.y;
        this.z = v.z;
        return this;
    }

    add(v: Vector3): Vector3 {
        return new Vector3(this.x + v.x, this.y + v.y, this.z + v.z);
    }

    addScaled(v: Vector3, s: number): Vector3 {
        return new Vector3(this.x + v.x * s, this.y + v.y * s, this.z + v.z * s);
    }

    sub(v: Vector3): Vector3 {
        return new Vector3(this.x - v.x, this.y - v.y, this.z - v.z);
    }

    scale(s: number): Vector3 {
        return new Vector3(this.x * s, this.y * s, this.z * s);
    }

    dot(v: Vector3): number {
        return this.x * v.x + this.y * v.y + this.z * v.z;
    }

    lengthSq(): number {
        return this.x * this.x + this.y * this.y + this.z * this.z;
    }

    length(): number {
        return Math.sqrt(this.lengthSq());
    }

    normalize(): Vector3 {
        const len = this.length();
        if (len === 0) return new Vector3(0, 0, 0);
        return new Vector3(this.x / len, this.y / len, this.z / len);
    }

    distance(v: Vector3): number {
        return Math.sqrt(
            (this.x - v.x) ** 2 +
            (this.y - v.y) ** 2 +
            (this.z - v.z) ** 2
        );
    }

    distanceSq(v: Vector3): number {
        return (
            (this.x - v.x) ** 2 +
            (this.y - v.y) ** 2 +
            (this.z - v.z) ** 2
        );
    }

    floor(): Vector3 {
        return new Vector3(Math.floor(this.x), Math.floor(this.y), Math.floor(this.z));
    }

    clone(): Vector3 {
        return new Vector3(this.x, this.y, this.z);
    }

    equals(v: Vector3): boolean {
        return this.x === v.x && this.y === v.y && this.z === v.z;
    }
}

/**
 * Axis-Aligned Bounding Box for collision detection
 */
export class AABB {
    constructor(public min: Vector3, public max: Vector3) {}

    clone(): AABB {
        return new AABB(this.min.clone(), this.max.clone());
    }

    intersects(other: AABB): boolean {
        return (
            this.max.x > other.min.x &&
            this.min.x < other.max.x &&
            this.max.y > other.min.y &&
            this.min.y < other.max.y &&
            this.max.z > other.min.z &&
            this.min.z < other.max.z
        );
    }

    expand(x: number, y: number, z: number): AABB {
        const minX = x < 0 ? this.min.x + x : this.min.x;
        const maxX = x > 0 ? this.max.x + x : this.max.x;
        const minY = y < 0 ? this.min.y + y : this.min.y;
        const maxY = y > 0 ? this.max.y + y : this.max.y;
        const minZ = z < 0 ? this.min.z + z : this.min.z;
        const maxZ = z > 0 ? this.max.z + z : this.max.z;
        return new AABB(new Vector3(minX, minY, minZ), new Vector3(maxX, maxY, maxZ));
    }

    move(x: number, y: number, z: number): this {
        this.min.x += x;
        this.max.x += x;
        this.min.y += y;
        this.max.y += y;
        this.min.z += z;
        this.max.z += z;
        return this;
    }

    clipXCollide(other: AABB, xa: number): number {
        if (this.max.y <= other.min.y || this.min.y >= other.max.y) return xa;
        if (this.max.z <= other.min.z || this.min.z >= other.max.z) return xa;

        if (xa > 0 && this.max.x <= other.min.x) {
            const max = other.min.x - this.max.x;
            if (max < xa) xa = max;
        }
        if (xa < 0 && this.min.x >= other.max.x) {
            const min = other.max.x - this.min.x;
            if (min > xa) xa = min;
        }
        return xa;
    }

    clipYCollide(other: AABB, ya: number): number {
        if (this.max.x <= other.min.x || this.min.x >= other.max.x) return ya;
        if (this.max.z <= other.min.z || this.min.z >= other.max.z) return ya;

        if (ya > 0 && this.max.y <= other.min.y) {
            const max = other.min.y - this.max.y;
            if (max < ya) ya = max;
        }
        if (ya < 0 && this.min.y >= other.max.y) {
            const min = other.max.y - this.min.y;
            if (min > ya) ya = min;
        }
        return ya;
    }

    clipZCollide(other: AABB, za: number): number {
        if (this.max.x <= other.min.x || this.min.x >= other.max.x) return za;
        if (this.max.y <= other.min.y || this.min.y >= other.max.y) return za;

        if (za > 0 && this.max.z <= other.min.z) {
            const max = other.min.z - this.max.z;
            if (max < za) za = max;
        }
        if (za < 0 && this.min.z >= other.max.z) {
            const min = other.max.z - this.min.z;
            if (min > za) za = min;
        }
        return za;
    }
}

/**
 * 2D/3D Simplex Noise Generator
 */
export class SimplexNoise {
    private p: Uint8Array = new Uint8Array(256);
    private perm: Uint8Array = new Uint8Array(512);
    private permMod12: Uint8Array = new Uint8Array(512);

    private static F3 = 1.0 / 3.0;
    private static G3 = 1.0 / 6.0;

    constructor(seed: string = "stonecraft") {
        // Deterministic PRNG from string seed
        let h = 2166136261;
        for (let i = 0; i < seed.length; i++) {
            h ^= seed.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        const nextRand = () => {
            h = Math.imul(h ^ (h >>> 15), h | 1);
            h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
            return ((h ^ (h >>> 14)) >>> 0) / 4294967296;
        };

        for (let i = 0; i < 256; i++) {
            this.p[i] = Math.floor(nextRand() * 256);
        }
        for (let i = 0; i < 512; i++) {
            this.perm[i] = this.p[i & 255];
            this.permMod12[i] = (this.perm[i] % 12);
        }
    }

    private static grad3 = [
        [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
        [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
        [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]
    ];

    noise2D(xin: number, yin: number): number {
        let n0 = 0, n1 = 0, n2 = 0;
        const F2 = 0.5 * (Math.sqrt(3.0) - 1.0);
        const s = (xin + yin) * F2;
        const i = Math.floor(xin + s);
        const j = Math.floor(yin + s);
        const G2 = (3.0 - Math.sqrt(3.0)) / 6.0;
        const t = (i + j) * G2;
        const X0 = i - t;
        const Y0 = j - t;
        const x0 = xin - X0;
        const y0 = yin - Y0;

        let i1, j1;
        if (x0 > y0) { i1 = 1; j1 = 0; }
        else { i1 = 0; j1 = 1; }

        const x1 = x0 - i1 + G2;
        const y1 = y0 - j1 + G2;
        const x2 = x0 - 1.0 + 2.0 * G2;
        const y2 = y0 - 1.0 + 2.0 * G2;

        const ii = i & 255;
        const jj = j & 255;
        const gi0 = this.permMod12[ii + this.perm[jj]];
        const gi1 = this.permMod12[ii + i1 + this.perm[jj + j1]];
        const gi2 = this.permMod12[ii + 1 + this.perm[jj + 1]];

        let t0 = 0.5 - x0 * x0 - y0 * y0;
        if (t0 >= 0) {
            t0 *= t0;
            n0 = t0 * t0 * (SimplexNoise.grad3[gi0][0] * x0 + SimplexNoise.grad3[gi0][1] * y0);
        }
        let t1 = 0.5 - x1 * x1 - y1 * y1;
        if (t1 >= 0) {
            t1 *= t1;
            n1 = t1 * t1 * (SimplexNoise.grad3[gi1][0] * x1 + SimplexNoise.grad3[gi1][1] * y1);
        }
        let t2 = 0.5 - x2 * x2 - y2 * y2;
        if (t2 >= 0) {
            t2 *= t2;
            n2 = t2 * t2 * (SimplexNoise.grad3[gi2][0] * x2 + SimplexNoise.grad3[gi2][1] * y2);
        }
        return 70.0 * (n0 + n1 + n2);
    }

    noise3D(xin: number, yin: number, zin: number): number {
        let n0 = 0, n1 = 0, n2 = 0, n3 = 0;
        const s = (xin + yin + zin) * SimplexNoise.F3;
        const i = Math.floor(xin + s);
        const j = Math.floor(yin + s);
        const k = Math.floor(zin + s);
        const t = (i + j + k) * SimplexNoise.G3;
        const X0 = i - t;
        const Y0 = j - t;
        const Z0 = k - t;
        const x0 = xin - X0;
        const y0 = yin - Y0;
        const z0 = zin - Z0;

        let i1, j1, k1;
        let i2, j2, k2;
        if (x0 >= y0) {
            if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
            else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
            else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
        } else {
            if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
            else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
            else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
        }

        const x1 = x0 - i1 + SimplexNoise.G3;
        const y1 = y0 - j1 + SimplexNoise.G3;
        const z1 = z0 - k1 + SimplexNoise.G3;
        const x2 = x0 - i2 + 2.0 * SimplexNoise.G3;
        const y2 = y0 - j2 + 2.0 * SimplexNoise.G3;
        const z2 = z0 - k2 + 2.0 * SimplexNoise.G3;
        const x3 = x0 - 1.0 + 3.0 * SimplexNoise.G3;
        const y3 = y0 - 1.0 + 3.0 * SimplexNoise.G3;
        const z3 = z0 - 1.0 + 3.0 * SimplexNoise.G3;

        const ii = i & 255;
        const jj = j & 255;
        const kk = k & 255;
        const gi0 = this.permMod12[ii + this.perm[jj + this.perm[kk]]];
        const gi1 = this.permMod12[ii + i1 + this.perm[jj + j1 + this.perm[kk + k1]]];
        const gi2 = this.permMod12[ii + i2 + this.perm[jj + j2 + this.perm[kk + k2]]];
        const gi3 = this.permMod12[ii + 1 + this.perm[jj + 1 + this.perm[kk + 1]]];

        let t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
        if (t0 >= 0) {
            t0 *= t0;
            n0 = t0 * t0 * (SimplexNoise.grad3[gi0][0] * x0 + SimplexNoise.grad3[gi0][1] * y0 + SimplexNoise.grad3[gi0][2] * z0);
        }
        let t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
        if (t1 >= 0) {
            t1 *= t1;
            n1 = t1 * t1 * (SimplexNoise.grad3[gi1][0] * x1 + SimplexNoise.grad3[gi1][1] * y1 + SimplexNoise.grad3[gi1][2] * z1);
        }
        let t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
        if (t2 >= 0) {
            t2 *= t2;
            n2 = t2 * t2 * (SimplexNoise.grad3[gi2][0] * x2 + SimplexNoise.grad3[gi2][1] * y2 + SimplexNoise.grad3[gi2][2] * z2);
        }
        let t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
        if (t3 >= 0) {
            t3 *= t3;
            n3 = t3 * t3 * (SimplexNoise.grad3[gi3][0] * x3 + SimplexNoise.grad3[gi3][1] * y3 + SimplexNoise.grad3[gi3][2] * z3);
        }
        return 32.0 * (n0 + n1 + n2 + n3);
    }

    fBm2D(x: number, y: number, octaves: number = 4, persistence: number = 0.5, lacunarity: number = 2.0): number {
        let total = 0;
        let frequency = 1.0;
        let amplitude = 1.0;
        let maxValue = 0;
        for (let i = 0; i < octaves; i++) {
            total += this.noise2D(x * frequency, y * frequency) * amplitude;
            maxValue += amplitude;
            amplitude *= persistence;
            frequency *= lacunarity;
        }
        return total / maxValue;
    }

    fBm3D(x: number, y: number, z: number, octaves: number = 4, persistence: number = 0.5, lacunarity: number = 2.0): number {
        let total = 0;
        let frequency = 1.0;
        let amplitude = 1.0;
        let maxValue = 0;
        for (let i = 0; i < octaves; i++) {
            total += this.noise3D(x * frequency, y * frequency, z * frequency) * amplitude;
            maxValue += amplitude;
            amplitude *= persistence;
            frequency *= lacunarity;
        }
        return total / maxValue;
    }
}

/**
 * Swept Raycast for voxel grid intersection (Amanatides-Woo algorithm)
 */
export interface RaycastResult {
    point: Vector3;
    voxel: Vector3;
    normal: Vector3;
    distance: number;
}

export function raycastVoxel(
    start: Vector3,
    direction: Vector3,
    maxDistance: number,
    isSolid: (x: number, y: number, z: number) => boolean
): RaycastResult | null {
    const dir = direction.normalize();

    // Voxel coordinates
    let x = Math.floor(start.x);
    let y = Math.floor(start.y);
    let z = Math.floor(start.z);

    // Direction sign
    const stepX = dir.x > 0 ? 1 : -1;
    const stepY = dir.y > 0 ? 1 : -1;
    const stepZ = dir.z > 0 ? 1 : -1;

    // tMaxX, tMaxY, tMaxZ represent the ray parameter t at which the ray crosses the first voxel boundaries
    const tDeltaX = Math.abs(1 / dir.x);
    const tDeltaY = Math.abs(1 / dir.y);
    const tDeltaZ = Math.abs(1 / dir.z);

    let tMaxX = dir.x > 0 ? (Math.floor(start.x) + 1 - start.x) * tDeltaX : (start.x - Math.floor(start.x)) * tDeltaX;
    let tMaxY = dir.y > 0 ? (Math.floor(start.y) + 1 - start.y) * tDeltaY : (start.y - Math.floor(start.y)) * tDeltaY;
    let tMaxZ = dir.z > 0 ? (Math.floor(start.z) + 1 - start.z) * tDeltaZ : (start.z - Math.floor(start.z)) * tDeltaZ;

    let faceNormal = new Vector3(0, 0, 0);
    let dist = 0;

    // Safety counter to prevent infinite loop
    let steps = 0;
    const maxSteps = 1000;

    while (dist < maxDistance && steps++ < maxSteps) {
        if (isSolid(x, y, z)) {
            return {
                point: start.addScaled(dir, dist),
                voxel: new Vector3(x, y, z),
                normal: faceNormal,
                distance: dist
            };
        }

        if (tMaxX < tMaxY) {
            if (tMaxX < tMaxZ) {
                dist = tMaxX;
                tMaxX += tDeltaX;
                x += stepX;
                faceNormal.set(-stepX, 0, 0);
            } else {
                dist = tMaxZ;
                tMaxZ += tDeltaZ;
                z += stepZ;
                faceNormal.set(0, 0, -stepZ);
            }
        } else {
            if (tMaxY < tMaxZ) {
                dist = tMaxY;
                tMaxY += tDeltaY;
                y += stepY;
                faceNormal.set(0, -stepY, 0);
            } else {
                dist = tMaxZ;
                tMaxZ += tDeltaZ;
                z += stepZ;
                faceNormal.set(0, 0, -stepZ);
            }
        }
    }

    return null;
}
