// src/client/VirtualSocket.ts

export class VirtualSocket {
    private other: VirtualSocket | null = null;
    private listeners: { [event: string]: Function[] } = {};
    public readyState: number = 0; // CONNECTING = 0, OPEN = 1, CLOSING = 2, CLOSED = 3

    constructor() {}

    static createPair(): { client: VirtualSocket; server: VirtualSocket } {
        const client = new VirtualSocket();
        const server = new VirtualSocket();
        client.other = server;
        server.other = client;

        client.readyState = 1; // OPEN
        server.readyState = 1; // OPEN

        // Notify client of open connection
        setTimeout(() => {
            if (client.onopen) client.onopen();
            client.dispatchEvent("open");
            server.dispatchEvent("open");
        }, 0);

        return { client, server };
    }

    // Browser WebSocket callbacks
    public onopen: (() => void) | null = null;
    public onmessage: ((event: { data: any }) => void) | null = null;
    public onclose: (() => void) | null = null;
    public onerror: ((error: any) => void) | null = null;

    // Node-style events (for GameServer's ISocket)
    on(event: string, callback: (...args: any[]) => void): void {
        if (!this.listeners[event]) {
            this.listeners[event] = [];
        }
        this.listeners[event].push(callback);
    }

    private dispatchEvent(event: string, ...args: any[]): void {
        const list = this.listeners[event];
        if (list) {
            for (const cb of list) {
                cb(...args);
            }
        }
    }

    addEventListener(event: string, callback: Function): void {
        this.on(event, callback as any);
    }

    send(data: string): void {
        if (this.readyState !== 1) {
            throw new Error("VirtualSocket is not open");
        }
        if (this.other) {
            // Asynchronously dispatch to simulate network ticks and prevent recursion
            setTimeout(() => {
                if (this.other) {
                    if (this.other.onmessage) {
                        this.other.onmessage({ data });
                    }
                    this.other.dispatchEvent("message", data);
                }
            }, 0);
        }
    }

    close(): void {
        if (this.readyState === 3) return;
        this.readyState = 3; // CLOSED
        if (this.other) {
            const otherSocket = this.other;
            this.other = null;
            otherSocket.other = null;
            otherSocket.readyState = 3;

            setTimeout(() => {
                if (this.onclose) this.onclose();
                this.dispatchEvent("close");

                if (otherSocket.onclose) otherSocket.onclose();
                otherSocket.dispatchEvent("close");
            }, 0);
        }
    }
}
