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
    public cameraMode = 1; // 0 = First Person, 1 = Third Person Back, 2 = Third Person Front
    public showDebug = false;

    private eventListeners: Array<{ element: EventTarget; type: string; listener: EventListenerOrEventListenerObject }> = [];

    constructor(private canvasElement: HTMLCanvasElement) {
        this.bindEvents();
    }

    private addManagedListener(element: EventTarget, type: string, listener: EventListenerOrEventListenerObject): void {
        element.addEventListener(type, listener);
        this.eventListeners.push({ element, type, listener });
    }

    private bindEvents(): void {
        // Pointer Lock click on canvas
        const canvasClick = () => {
            if (!this.showInventory && !this.showChat) {
                this.canvasElement.requestPointerLock();
            }
        };
        this.addManagedListener(this.canvasElement, "click", canvasClick);

        // Pointer Lock change
        const pointerLockChange = () => {
            this.isPointerLocked = document.pointerLockElement === this.canvasElement;
        };
        this.addManagedListener(document, "pointerlockchange", pointerLockChange);

        // Key Down
        const keyDown = (e: Event) => {
            const ev = e as KeyboardEvent;
            const code = ev.code;

            // Typing inside chat
            if (this.showChat) {
                if (code === "Enter" || code === "Escape") {
                    this.keys[code] = true;
                }
                return;
            }

            if (ev.key === "F3") {
                this.showDebug = !this.showDebug;
                ev.preventDefault();
                return;
            }

            if (ev.key === "F5") {
                this.cameraMode = (this.cameraMode + 1) % 3;
                ev.preventDefault();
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
                ev.preventDefault();
                return;
            }

            if (code === "Escape") {
                this.showInventory = false;
                this.showChat = false;
            }

            this.keys[code] = true;

            // Hotbar selection
            if (ev.key >= "1" && ev.key <= "9") {
                this.activeHotbarSlot = parseInt(ev.key) - 1;
            }
        };
        this.addManagedListener(document, "keydown", keyDown);

        // Key Up
        const keyUp = (e: Event) => {
            const ev = e as KeyboardEvent;
            this.keys[ev.code] = false;
        };
        this.addManagedListener(document, "keyup", keyUp);

        // Mouse clicks
        const mouseDown = (e: Event) => {
            const ev = e as MouseEvent;
            if (!this.isPointerLocked) return;
            if (ev.button === 0) this.leftClicked = true;
            if (ev.button === 2) this.rightClicked = true;
        };
        this.addManagedListener(document, "mousedown", mouseDown);

        const mouseUp = (e: Event) => {
            const ev = e as MouseEvent;
            if (ev.button === 0) this.leftClicked = false;
            if (ev.button === 2) this.rightClicked = false;
        };
        this.addManagedListener(document, "mouseup", mouseUp);

        // Scroll wheel
        const wheel = (e: Event) => {
            const ev = e as WheelEvent;
            if (!this.isPointerLocked) return;
            this.mouseWheelDelta = Math.sign(ev.deltaY);
            this.activeHotbarSlot = (this.activeHotbarSlot + this.mouseWheelDelta) % 9;
            if (this.activeHotbarSlot < 0) this.activeHotbarSlot += 9;
        };
        this.addManagedListener(document, "wheel", wheel);
    }

    /**
     * Clears single-frame trigger clicks
     */
    resetFrame(): void {
        this.leftClicked = false;
        this.rightClicked = false;
        this.mouseWheelDelta = 0;
    }

    /**
     * Cleans up all event listeners and exits pointer lock
     */
    destroy(): void {
        for (const managed of this.eventListeners) {
            managed.element.removeEventListener(managed.type, managed.listener);
        }
        this.eventListeners = [];
        if (document.pointerLockElement === this.canvasElement) {
            document.exitPointerLock();
        }
    }
}
