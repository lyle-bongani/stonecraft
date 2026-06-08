// src/test_creative.ts

import { WebSocket } from "ws";
import { MessageType } from "./common/NetworkProtocol.ts";

const ws = new WebSocket("ws://localhost:8080");

ws.on("open", () => {
    console.log("TEST CLIENT: Connected. Sending C_JOIN (creative mode)...");
    ws.send(JSON.stringify({
        type: MessageType.C_JOIN,
        payload: { username: "TestCreativeBot", mode: "creative" }
    }));
});

ws.on("message", (data) => {
    try {
        const msg = JSON.parse(data.toString());
        console.log(`TEST CLIENT: Received: ${msg.type}`);
        
        if (msg.type === MessageType.S_JOIN_ACK) {
            console.log("TEST CLIENT: Join ACK received. Sending movement coordinates...");
            
            // Send a few movements that the client would typically send
            let count = 0;
            const timer = setInterval(() => {
                ws.send(JSON.stringify({
                    type: MessageType.C_MOVE,
                    payload: {
                        x: 8, y: 80, z: 8,
                        yaw: 0, pitch: 0,
                        vx: 0, vy: 0, vz: 0
                    }
                }));
                count++;
                if (count > 5) {
                    clearInterval(timer);
                    console.log("TEST CLIENT: Simulation complete. Closing socket.");
                    ws.close();
                }
            }, 100);
        }
    } catch (e) {
        console.error("TEST CLIENT: Parse error:", e);
    }
});

ws.on("close", () => {
    console.log("TEST CLIENT: Connection closed.");
    process.exit(0);
});

ws.on("error", (err) => {
    console.error("TEST CLIENT: WebSocket error:", err);
});
