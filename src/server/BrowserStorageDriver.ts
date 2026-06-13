// src/server/BrowserStorageDriver.ts

import { StorageDriver } from "./StorageDriver";

export class BrowserStorageDriver implements StorageDriver {
    private dbName = "stonecraft_db";
    private dbVersion = 1;
    private db: IDBDatabase | null = null;

    constructor() {}

    private getDB(): Promise<IDBDatabase> {
        if (this.db) return Promise.resolve(this.db);
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.dbVersion);
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                resolve(request.result);
            };
            request.onupgradeneeded = () => {
                const db = request.result;
                if (!db.objectStoreNames.contains("worlds")) {
                    db.createObjectStore("worlds");
                }
                if (!db.objectStoreNames.contains("chunks")) {
                    db.createObjectStore("chunks");
                }
            };
        });
    }

    async saveChunk(
        worldName: string,
        x: number,
        z: number,
        dimension: string,
        blocks: Uint8Array,
        light: Uint8Array
    ): Promise<void> {
        const db = await this.getDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction("chunks", "readwrite");
            const store = tx.objectStore("chunks");
            const key = `${worldName}_${dimension}_${x}_${z}`;
            store.put({ blocks, light }, key);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }

    async loadChunk(
        worldName: string,
        x: number,
        z: number,
        dimension: string
    ): Promise<{ blocks: Uint8Array; light: Uint8Array } | null> {
        const db = await this.getDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction("chunks", "readonly");
            const store = tx.objectStore("chunks");
            const key = `${worldName}_${dimension}_${x}_${z}`;
            const request = store.get(key);
            request.onsuccess = () => {
                if (request.result) {
                    resolve({
                        blocks: request.result.blocks,
                        light: request.result.light
                    });
                } else {
                    resolve(null);
                }
            };
            request.onerror = () => reject(request.error);
        });
    }

    async saveWorldMeta(worldName: string, meta: any): Promise<void> {
        const db = await this.getDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction("worlds", "readwrite");
            const store = tx.objectStore("worlds");
            store.put(meta, worldName);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }

    async loadWorldMeta(worldName: string): Promise<any | null> {
        const db = await this.getDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction("worlds", "readonly");
            const store = tx.objectStore("worlds");
            const request = store.get(worldName);
            request.onsuccess = () => {
                resolve(request.result || null);
            };
            request.onerror = () => reject(request.error);
        });
    }

    async listWorlds(): Promise<string[]> {
        const db = await this.getDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction("worlds", "readonly");
            const store = tx.objectStore("worlds");
            const request = store.getAllKeys();
            request.onsuccess = () => {
                resolve(request.result as string[]);
            };
            request.onerror = () => reject(request.error);
        });
    }

    async deleteWorld(worldName: string): Promise<void> {
        const db = await this.getDB();
        return new Promise<void>((resolve, reject) => {
            const tx = db.transaction(["worlds", "chunks"], "readwrite");
            tx.objectStore("worlds").delete(worldName);

            const chunkStore = tx.objectStore("chunks");
            const request = chunkStore.openCursor();
            request.onsuccess = (event) => {
                const cursor = (event.target as any).result as IDBCursorWithValue;
                if (cursor) {
                    const key = cursor.primaryKey as string;
                    if (key.startsWith(`${worldName}_`)) {
                        cursor.delete();
                    }
                    cursor.continue();
                }
            };

            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }
}
