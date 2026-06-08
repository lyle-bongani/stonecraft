// src/client/Input.ts

export class InputManager {
    public keys: Record<string, boolean> = {};
    public leftClicked = false;
    public rightClicked = false;
    public mouseWheelDelta = 0;
    public activeHotbarSlot = 0;
    public isPointerLocked = false;
    public showInventory = false;
    public showChat = false;
    
    // Advanced views
    public cameraMode = 0; // 0 = First Person, 1 = Third Person Back, 2 = Third Person Front
    public showDebug = false;

    constructor(private canvasElement: HTMLCanvasElement) {
        this.bindEvents();
    }

    private bindEvents(): void {
        // Pointer Lock
        this.canvasElement.addEventListener("click", () => {
            if (!this.showInventory && !this.showChat) {
                this.canvasElement.requestPointerLock();
            }
        });

        document.addEventListener("pointerlockchange", () => {
            this.isPointerLocked = document.pointerLockElement === this.canvasElement;
        });

        // Key Down
        document.addEventListener("keydown", (e) => {
            const code = e.code;

            // Typing inside chat
            if (this.showChat) {
                if (code === "Enter" || code === "Escape") {
                    this.keys[code] = true;
                }
                return;
            }

            if (e.key === "F3") {
                this.showDebug = !this.showDebug;
                e.preventDefault();
                return;
            }

            if (e.key === "F5") {
                this.cameraMode = (this.cameraMode + 1) % 3;
                e.preventDefault();
                return;
            }

            if (code === "KeyE") {
                this.showInventory = !this.showInventory;
                if (this.showInventory) {
                    document.exitPointerLock();
                } else {
                    this.canvasElement.requestPointerLock();
                }
                return;
            }

            if (code === "KeyT" && !this.showInventory) {
                this.showChat = true;
                document.exitPointerLock();
                e.preventDefault();
                return;
            }

            if (code === "Escape") {
                this.showInventory = false;
                this.showChat = false;
            }

            this.keys[code] = true;

            // Hotbar selection
            if (e.key >= "1" && e.key <= "9") {
                this.activeHotbarSlot = parseInt(e.key) - 1;
            }
        });

        // Key Up
        document.addEventListener("keyup", (e) => {
            this.keys[e.code] = false;
        });

        // Mouse clicks
        document.addEventListener("mousedown", (e) => {
            if (!this.isPointerLocked) return;
            if (e.button === 0) this.leftClicked = true;
            if (e.button === 2) this.rightClicked = true;
        });

        document.addEventListener("mouseup", (e) => {
            if (e.button === 0) this.leftClicked = false;
            if (e.button === 2) this.rightClicked = false;
        });

        // Scroll wheel
        document.addEventListener("wheel", (e) => {
            if (!this.isPointerLocked) return;
            this.mouseWheelDelta = Math.sign(e.deltaY);
            this.activeHotbarSlot = (this.activeHotbarSlot + this.mouseWheelDelta) % 9;
            if (this.activeHotbarSlot < 0) this.activeHotbarSlot += 9;
        });
    }

    /**
     * Clears single-frame trigger clicks
     */
    resetFrame(): void {
        this.leftClicked = false;
        this.rightClicked = false;
        this.mouseWheelDelta = 0;
    }
}
