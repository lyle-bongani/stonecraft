// src/server/Server.ts

import { WebSocketServer } from "ws";
import { GameServer } from "./GameServer";
import { DiskStorageDriver } from "./DiskStorageDriver";
import { setStorageDriver } from "./SaveSystem";

setStorageDriver(new DiskStorageDriver());

const PORT = parseInt(process.env.PORT || "8080", 10);

const wss = new WebSocketServer({ 
    port: PORT,
    maxPayload: 65536 // 64KB safety limit for incoming payloads to prevent buffer bloat DoS
});
const gameServer = new GameServer();

gameServer.start();

console.log(`Stonecraft Game Server listening on ws://localhost:${PORT}`);

wss.on("connection", (socket) => {
    gameServer.handleConnection(socket);
});

// Graceful shutdown
const shutdown = () => {
    console.log("Shutting down game server...");
    gameServer.stop();
    wss.close(() => {
        console.log("WebSocket server closed.");
        process.exit(0);
    });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
