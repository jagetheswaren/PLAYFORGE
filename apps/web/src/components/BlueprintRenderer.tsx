import { KeyRound, Lock, RotateCcw, Sparkles } from "lucide-react";
import { audioEngine, ParticleCanvas } from "../lib/audioVfx";
import type { SessionSnapshotUI } from "../lib/api";

interface Props {
  session: SessionSnapshotUI;
  myPlayerId: string;
  submitting: boolean;
  onAction: (action: unknown) => void;
  onRestart?: () => void;
}

const ANIM_CLASS: Record<string, string> = {
  float: "animate-bounce",
  pulse: "animate-pulse",
  bounce: "animate-bounce",
  none: "",
  idle: "",
  shake: "animate-pulse",
  "fade-in": "",
};

/**
 * Plays any PLAYFORGE 2.0 Game Blueprint directly inside @playforge/game-engine
 * with uploaded assets, animation presets, Canvas VFX, Web Audio synth cues,
 * inventory, flags, and live Logic Node Graph execution trace.
 */
export function BlueprintRenderer({ session, myPlayerId, submitting, onAction, onRestart }: Props) {
  const v = session.view;
  const scene = v.scene;
  const score = session.scores[myPlayerId] ?? 0;
  const ambientVfx = (v.vfx ?? []).find((x: any) => x.id === scene.ambientVfxId);

  const playCue = (audioId?: string) => {
    if (!audioId || v.audioMix?.muted) return;
    const track = (v.audio ?? []).find((a: any) => a.id === audioId);
    if (!track) return;
    const busVol = v.audioMix?.[track.bus] ?? 0.7;
    const vol = (v.audioMix?.master ?? 0.8) * busVol * track.volume;
    if (track.source === "synth" && track.synthPreset) {
      audioEngine.playPreset(track.synthPreset, vol);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_290px]">
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-foundry-surface">
        <div
          className="relative aspect-[16/9] w-full overflow-hidden border-b border-white/[0.08]"
          style={{
            backgroundColor: scene.backgroundColor || "#111419",
            backgroundImage: scene.backgroundAssetId
              ? `url(/api/v1/assets/${scene.backgroundAssetId}/file)`
              : undefined,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          {ambientVfx && <ParticleCanvas config={ambientVfx} className="absolute inset-0" />}
          <div className="absolute left-4 top-4 rounded bg-black/70 px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-foundry-amber border border-white/10">
            {scene.title}
          </div>

          {(scene.objects ?? [])
            .slice()
            .sort((a: any, b: any) => (a.layer ?? 1) - (b.layer ?? 1))
            .map((obj: any) => {
              const locked = Boolean(obj.requiresItem && !(v.inventory ?? []).includes(obj.requiresItem));
              const anim = (v.animations ?? []).find((a: any) => a.id === obj.animationId);
              return (
                <button
                  key={obj.id}
                  disabled={submitting || scene.isEnding}
                  onClick={() => {
                    playCue(obj.audioId);
                    onAction({ type: "interact", objectId: obj.id });
                  }}
                  style={{
                    left: `${obj.x}%`,
                    top: `${obj.y}%`,
                    width: `${obj.w}%`,
                    height: `${obj.h}%`,
                    transform: "translate(-50%, -50%)",
                    borderColor: locked ? "#E05246" : obj.color,
                    backgroundColor: obj.assetId ? "#0B0D10" : `${obj.color}28`,
                  }}
                  className={`absolute flex flex-col items-center justify-center rounded-xl border-2 p-2 text-center shadow-lg transition hover:scale-105 ${ANIM_CLASS[anim?.preset ?? "none"] ?? ""}`}
                >
                  {obj.assetId ? (
                    <img
                      src={`/api/v1/assets/${obj.assetId}/file`}
                      alt={obj.label}
                      className="h-full w-full rounded-lg object-cover"
                    />
                  ) : (
                    <>
                      {locked && <Lock className="h-4 w-4 text-foundry-signal mb-1" />}
                      <span className="font-display text-xs font-bold text-white drop-shadow">{obj.label}</span>
                      <span className="font-mono text-[9px] uppercase text-slate-300">{obj.kind}</span>
                    </>
                  )}
                </button>
              );
            })}

          {scene.isEnding && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/65 p-6 text-center backdrop-blur-sm">
              <div className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-widest text-foundry-amber">
                <Sparkles className="h-4 w-4" /> Ending: {scene.endingType ?? "victory"}
              </div>
              <h2 className="mt-2 font-poster text-4xl font-bold uppercase text-white">{scene.title}</h2>
              <p className="mt-2 max-w-md text-sm text-slate-200">{scene.description}</p>
              <div className="mt-3 font-mono text-sm text-foundry-amber">Final Score: {score} pts</div>
              {onRestart && (
                <button
                  onClick={onRestart}
                  className="mt-5 inline-flex items-center gap-2 rounded-lg bg-foundry-amber px-5 py-2.5 text-sm font-bold text-foundry-bg"
                >
                  <RotateCcw className="h-4 w-4" /> Play Again
                </button>
              )}
            </div>
          )}
        </div>

        <div className="p-5 space-y-2">
          <p className="text-sm text-slate-200">{scene.description}</p>
          {v.lastFeedback && (
            <div className="border-l-2 border-foundry-teal bg-foundry-teal/[0.08] px-3 py-1.5 font-mono text-xs text-teal-100">
              {v.lastFeedback}
            </div>
          )}
        </div>
      </div>

      <aside className="space-y-4">
        <div className="foundry-card rounded-xl p-5 flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase text-foundry-dim">Score</span>
          <span className="font-poster text-3xl font-bold text-foundry-amber">{score}</span>
        </div>

        <div className="foundry-card rounded-xl p-5 space-y-3 text-xs">
          <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-dim">Inventory</div>
          <div className="flex flex-wrap gap-1.5">
            {v.inventory?.length ? (
              v.inventory.map((item: string) => (
                <span key={item} className="inline-flex items-center gap-1 rounded border border-foundry-amber/35 bg-foundry-amber/10 px-2 py-0.5 text-amber-200">
                  <KeyRound className="h-3 w-3" /> {item}
                </span>
              ))
            ) : (
              <span className="text-foundry-dim">Empty</span>
            )}
          </div>
          {v.flags?.length > 0 && (
            <div className="border-t border-white/[0.06] pt-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-dim mb-1.5">Flags</div>
              <div className="flex flex-wrap gap-1">
                {v.flags.map((f: string) => (
                  <span key={f} className="rounded bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] text-foundry-teal">{f}</span>
                ))}
              </div>
            </div>
          )}
        </div>

        {v.logicTrace?.length > 0 && (
          <div className="foundry-card rounded-xl p-5 text-[11px] font-mono space-y-1">
            <div className="uppercase text-foundry-dim mb-1">Logic Graph Trace</div>
            {v.logicTrace.map((t: string, i: number) => (
              <div key={i} className="text-emerald-300">→ {t}</div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}
