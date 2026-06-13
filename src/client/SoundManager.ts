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

    private static createNoiseBuffer(ctx: AudioContext, duration: number): AudioBuffer {
        const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        return buffer;
    }

    private static getSoundCategory(block: number): 'grass' | 'stone' | 'wood' | 'dirt' | 'water' {
        switch (block) {
            case 3:  // GRASS
            case 7:  // OAK_LEAVES
            case 48: // TALL_GRASS
            case 49: // POPPY
                return 'grass';
            case 6:  // OAK_LOG
            case 23: // PLANKS
            case 25: // CRAFTING_TABLE
            case 28: // CHEST
                return 'wood';
            case 1:  // STONE
            case 5:  // GRAVEL
            case 22: // COBBLESTONE
            case 9:  // COAL_ORE
            case 10: // IRON_ORE
            case 11: // DIAMOND_ORE
            case 12: // REDSTONE_ORE
            case 15: // REDSTONE_LAMP
            case 24: // BEDROCK
            case 26: // FURNACE
            case 32: // NETHERRACK
            case 34: // GLOWSTONE
            case 36: // END_STONE
            case 38: // OBSIDIAN
            case 39: // GOLD_ORE
            case 40: // EMERALD_ORE
            case 41: // SANDSTONE
            case 44: // BRICKS
            case 45: // STONE_BRICKS
                return 'stone';
            case 30: // WATER
                return 'water';
            case 4:  // SAND
            case 2:  // DIRT
            case 42: // CLAY
            default:
                return 'dirt';
        }
    }

    private static playOrganicSound(cat: 'grass' | 'stone' | 'wood' | 'dirt' | 'water', action: 'place' | 'break' | 'step'): void {
        try {
            const ctx = this.getContext();
            
            let volume = 0.05;
            let duration = 0.08;
            
            if (action === "break") {
                volume = 0.12;
                duration = 0.16;
            } else if (action === "place") {
                volume = 0.08;
                duration = 0.11;
            } else if (action === "step") {
                volume = 0.03;
                duration = 0.06;
            }
            
            // 1. Noise source
            const noiseBuffer = this.createNoiseBuffer(ctx, duration);
            const noiseNode = ctx.createBufferSource();
            noiseNode.buffer = noiseBuffer;
            
            // 2. Filter shaping
            const filter = ctx.createBiquadFilter();
            if (cat === "grass") {
                filter.type = "bandpass";
                filter.frequency.setValueAtTime(2600, ctx.currentTime);
                filter.Q.setValueAtTime(1.8, ctx.currentTime);
            } else if (cat === "wood") {
                filter.type = "bandpass";
                filter.frequency.setValueAtTime(450, ctx.currentTime);
                filter.Q.setValueAtTime(2.0, ctx.currentTime);
            } else if (cat === "stone") {
                filter.type = "peaking";
                filter.frequency.setValueAtTime(1200, ctx.currentTime);
                filter.Q.setValueAtTime(1.0, ctx.currentTime);
            } else if (cat === "water") {
                filter.type = "bandpass";
                filter.frequency.setValueAtTime(800, ctx.currentTime);
                filter.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + duration);
            } else { // dirt / sand / gravel
                filter.type = "lowpass";
                filter.frequency.setValueAtTime(500, ctx.currentTime);
            }
            
            // 3. Gain envelope
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(volume, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
            
            noiseNode.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);
            noiseNode.start();
            
            // 4. Layer pitch sweeps to simulate impact cracks
            if (cat === "stone" && action === "break") {
                const osc = ctx.createOscillator();
                const oscGain = ctx.createGain();
                osc.type = "triangle";
                osc.frequency.setValueAtTime(320, ctx.currentTime);
                osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.06);
                oscGain.gain.setValueAtTime(volume * 0.5, ctx.currentTime);
                oscGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
                osc.connect(oscGain);
                oscGain.connect(ctx.destination);
                osc.start();
                osc.stop(ctx.currentTime + 0.06);
            }
            
            if (cat === "wood" && action === "break") {
                const osc = ctx.createOscillator();
                const oscGain = ctx.createGain();
                osc.type = "sine";
                osc.frequency.setValueAtTime(140, ctx.currentTime);
                oscGain.gain.setValueAtTime(volume * 0.4, ctx.currentTime);
                oscGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
                osc.connect(oscGain);
                oscGain.connect(ctx.destination);
                osc.start();
                osc.stop(ctx.currentTime + 0.1);
            }
        } catch (e) {
            // fail silently
        }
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
        try {
            const ctx = this.getContext();
            const playCrunch = (delay: number) => {
                setTimeout(() => {
                    try {
                        const dur = 0.05;
                        const noiseBuffer = this.createNoiseBuffer(ctx, dur);
                        const source = ctx.createBufferSource();
                        source.buffer = noiseBuffer;
                        
                        const filter = ctx.createBiquadFilter();
                        filter.type = "bandpass";
                        filter.frequency.setValueAtTime(2200, ctx.currentTime);
                        filter.Q.setValueAtTime(3.5, ctx.currentTime);
                        
                        const gain = ctx.createGain();
                        gain.gain.setValueAtTime(0.08, ctx.currentTime);
                        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
                        
                        source.connect(filter);
                        filter.connect(gain);
                        gain.connect(ctx.destination);
                        source.start();
                    } catch (e) {}
                }, delay);
            };
            playCrunch(0);
            playCrunch(120);
            playCrunch(240);
        } catch (e) {}
    }

    static playHitSound(): void {
        try {
            const ctx = this.getContext();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "triangle";
            osc.frequency.setValueAtTime(110, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 0.14);
            gain.gain.setValueAtTime(0.12, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.14);
            
            const noise = this.createNoiseBuffer(ctx, 0.08);
            const source = ctx.createBufferSource();
            source.buffer = noise;
            const filter = ctx.createBiquadFilter();
            filter.type = "lowpass";
            filter.frequency.setValueAtTime(250, ctx.currentTime);
            const noiseGain = ctx.createGain();
            noiseGain.gain.setValueAtTime(0.08, ctx.currentTime);
            noiseGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
            source.connect(filter);
            filter.connect(noiseGain);
            noiseGain.connect(ctx.destination);
            source.start();
        } catch (e) {}
    }

    static playBlockPlaceSound(block: number = 2): void {
        const cat = this.getSoundCategory(block);
        this.playOrganicSound(cat, "place");
    }

    static playBlockBreakSound(block: number = 2): void {
        const cat = this.getSoundCategory(block);
        this.playOrganicSound(cat, "break");
    }

    static playFootstepSound(block: number = 2): void {
        const cat = this.getSoundCategory(block);
        this.playOrganicSound(cat, "step");
    }

    static playPickupSound(): void {
        // High pitched bubble sweep
        this.playSound(750, 0.08, "sine", 0.12);
        setTimeout(() => this.playSound(950, 0.08, "sine", 0.12), 40);
    }

    static playMobZombieSound(): void {
        this.playSound(85, 0.35, "sawtooth", 0.06);
    }

    static playMobCreeperSound(): void {
        try {
            const ctx = this.getContext();
            const bufferSize = ctx.sampleRate * 0.45;
            const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = Math.random() * 2 - 1;
            }
            const noise = ctx.createBufferSource();
            noise.buffer = buffer;
            const filter = ctx.createBiquadFilter();
            filter.type = "peaking";
            filter.frequency.setValueAtTime(3600, ctx.currentTime);
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.06, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);

            noise.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);
            noise.start();
        } catch (e) {}
    }

    static playRainSound(): void {
        this.playSound(1100, 0.02, "sine", 0.015);
    }

    static playThunderSound(): void {
        this.playSound(45, 0.75, "triangle", 0.25);
    }
}
