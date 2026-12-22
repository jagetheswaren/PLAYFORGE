import { useEffect, useRef } from "react";

export type SynthPreset = "click" | "pickup" | "unlock" | "alert" | "victory" | "defeat" | "ambient-pad";

class FoundryAudioEngine {
  private ctx: AudioContext | null = null;
  private activePad: { stop: () => void } | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  playPreset(preset: SynthPreset, volume = 0.5): void {
    const ctx = this.ensureContext();
    if (!ctx || volume <= 0.001) return;

    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.4, volume * 0.35), now);
    gain.connect(ctx.destination);

    if (preset === "ambient-pad") {
      this.stopPad();
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      osc1.type = "sine";
      osc2.type = "triangle";
      osc1.frequency.setValueAtTime(110, now);
      osc2.frequency.setValueAtTime(164.81, now);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(320, now);
      gain.gain.setValueAtTime(Math.min(0.18, volume * 0.14), now);
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      osc1.start(now);
      osc2.start(now);
      this.activePad = {
        stop: () => {
          try {
            osc1.stop();
            osc2.stop();
          } catch {}
        },
      };
      return;
    }

    const osc = ctx.createOscillator();
    osc.connect(gain);
    if (preset === "click") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (preset === "pickup") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(659.25, now + 0.08);
      osc.frequency.setValueAtTime(880, now + 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.start(now);
      osc.stop(now + 0.34);
    } else if (preset === "unlock") {
      osc.type = "square";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.setValueAtTime(330, now + 0.09);
      osc.frequency.setValueAtTime(440, now + 0.18);
      gain.gain.setValueAtTime(volume * 0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.start(now);
      osc.stop(now + 0.4);
    } else if (preset === "alert") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.setValueAtTime(190, now + 0.12);
      gain.gain.setValueAtTime(volume * 0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (preset === "victory") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.1);
      osc.frequency.setValueAtTime(783.99, now + 0.2);
      osc.frequency.setValueAtTime(1046.5, now + 0.32);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      osc.start(now);
      osc.stop(now + 0.75);
    } else {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.45);
      gain.gain.setValueAtTime(volume * 0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.start(now);
      osc.stop(now + 0.52);
    }
  }

  stopPad(): void {
    this.activePad?.stop();
    this.activePad = null;
  }
}

export const audioEngine = new FoundryAudioEngine();

export interface ParticleConfig {
  kind: "sparks" | "dust" | "snow" | "embers" | "ring" | "glow";
  color: string;
  intensity: number;
  speed: number;
  scale: number;
  opacity: number;
  emissionRate: number;
}

export function ParticleCanvas({ config, className = "" }: { config: ParticleConfig; className?: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    const count = Math.max(6, Math.min(60, Math.round(config.emissionRate * config.intensity * 1.4)));
    const resize = () => {
      canvas.width = canvas.offsetWidth || 400;
      canvas.height = canvas.offsetHeight || 220;
    };
    resize();

    const particles = Array.from({ length: count }).map(() => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.9 * config.speed,
      vy:
        config.kind === "embers" || config.kind === "sparks"
          ? -(0.4 + Math.random() * 1.2) * config.speed
          : config.kind === "snow"
          ? (0.4 + Math.random() * 0.9) * config.speed
          : (Math.random() - 0.5) * 0.45 * config.speed,
      r: (1.5 + Math.random() * 2.5) * config.scale,
      phase: Math.random() * Math.PI * 2,
    }));

    const draw = (t: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = config.opacity;
      if (config.kind === "ring") {
        const radius = ((t * 0.05 * config.speed) % 90) + 16;
        ctx.strokeStyle = config.color;
        ctx.lineWidth = 2 * config.scale;
        ctx.beginPath();
        ctx.arc(canvas.width / 2, canvas.height / 2, radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (config.kind === "glow") {
        const pulse = 0.6 + 0.4 * Math.sin(t * 0.003 * config.speed);
        const grad = ctx.createRadialGradient(
          canvas.width / 2,
          canvas.height / 2,
          4,
          canvas.width / 2,
          canvas.height / 2,
          Math.min(canvas.width, canvas.height) * 0.48 * config.scale * pulse
        );
        grad.addColorStop(0, config.color);
        grad.addColorStop(1, "transparent");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else {
        ctx.fillStyle = config.color;
        for (const p of particles) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < -10) p.x = canvas.width + 10;
          if (p.x > canvas.width + 10) p.x = -10;
          if (p.y < -10) p.y = canvas.height + 10;
          if (p.y > canvas.height + 10) p.y = -10;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [config]);

  return <canvas ref={ref} className={`pointer-events-none h-full w-full ${className}`} />;
}
