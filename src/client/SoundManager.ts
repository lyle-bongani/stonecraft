// src/client/SoundManager.ts

export class SoundManager {
    private static audioCtx: AudioContext | null = null;

    private static getContext(): AudioContext {
        if (!this.audioCtx) {
            this.audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
        if (this.audioCtx.state === "suspended") {
            this.audioCtx.resume();
        }
        return this.audioCtx;
    }

    static playSound(frequency: number, duration: number, type: OscillatorType = "sine", gainVal: number = 0.1): void {
        try {
            const ctx = this.getContext();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = type;
            osc.frequency.setValueAtTime(frequency, ctx.currentTime);
            
            gain.gain.setValueAtTime(gainVal, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

            osc.connect(gain);
            gain.connect(ctx.destination);

            osc.start();
            osc.stop(ctx.currentTime + duration);
        } catch (e) {
            // fail silently
        }
    }

    static playEatingSound(): void {
        // Crunch crunch pitch shifts
        this.playSound(180, 0.1, "triangle", 0.15);
        setTimeout(() => this.playSound(120, 0.1, "triangle", 0.15), 150);
    }

    static playHitSound(): void {
        this.playSound(150, 0.15, "sawtooth", 0.1);
    }

    static playBlockPlaceSound(): void {
        this.playSound(100, 0.08, "sine", 0.2);
    }

    static playBlockBreakSound(): void {
        this.playSound(80, 0.12, "triangle", 0.2);
    }

    static playMobZombieSound(): void {
        this.playSound(90, 0.4, "sawtooth", 0.08);
    }

    static playMobCreeperSound(): void {
        try {
            const ctx = this.getContext();
            const bufferSize = ctx.sampleRate * 0.5; // 0.5 seconds
            const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = Math.random() * 2 - 1;
            }
            const noise = ctx.createBufferSource();
            noise.buffer = buffer;
            const filter = ctx.createBiquadFilter();
            filter.type = "peaking";
            filter.frequency.setValueAtTime(4000, ctx.currentTime);
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);

            noise.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);
            noise.start();
        } catch (e) {}
    }

    static playRainSound(): void {
        this.playSound(1200, 0.02, "sine", 0.02);
    }

    static playThunderSound(): void {
        this.playSound(50, 0.8, "triangle", 0.3);
    }
}
