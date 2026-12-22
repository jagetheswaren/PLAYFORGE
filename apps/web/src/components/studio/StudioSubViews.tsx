import { useState } from "react";
import {
  CheckCircle2,
  Link2,
  Lock,
  Play,
  Plus,
  Sparkles,
  Square,
  Trash2,
  Unlock,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
import { audioEngine, ParticleCanvas, type SynthPreset } from "../../lib/audioVfx";
import { apiRequest } from "../../lib/api";

const GOOGLE_FONTS = [
  "Space Grotesk",
  "Barlow Condensed",
  "Inter",
  "JetBrains Mono",
  "Cinzel",
  "Orbitron",
];

// 1. GDD & Visual Bible Editor
export function GddEditorPanel({
  gdd,
  blueprint,
  projectId,
  onSaveGdd,
  onUpdateBlueprint,
  toast,
}: any) {
  const [aiPrompt, setAiPrompt] = useState("");
  const [busyAi, setBusyAi] = useState(false);

  const toggleSectionFlag = (key: string, field: "locked" | "approved") => {
    const next = {
      ...gdd,
      sections: gdd.sections.map((s: any) =>
        s.key === key ? { ...s, [field]: !s[field] } : s
      ),
    };
    onSaveGdd(next, field === "locked");
  };

  const updateSectionContent = (key: string, content: string) => {
    const next = {
      ...gdd,
      sections: gdd.sections.map((s: any) => (s.key === key ? { ...s, content } : s)),
    };
    onSaveGdd(next, false);
  };

  const runAiGdd = async () => {
    setBusyAi(true);
    try {
      const res = await apiRequest("/api/v1/creator/ai/gdd", {
        method: "POST",
        body: JSON.stringify({ prompt: aiPrompt, titleHint: blueprint.title, genreHint: blueprint.genre }),
      });
      onSaveGdd(res.gdd, true);
      toast.push("success", "Gemini generated a structured GDD!");
    } catch (err: any) {
      toast.push("error", err.message);
    } finally {
      setBusyAi(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-white/10 bg-foundry-bg p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono text-[11px] uppercase tracking-wider text-foundry-amber inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" /> AI Game Design Director (Gemini)
          </div>
          <span className="font-mono text-[10px] text-foundry-dim">Requires GEMINI_API_KEY (never faked)</span>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="Describe your game idea to generate a structured GDD…"
            className="flex-1 rounded-lg border border-white/10 bg-foundry-surface px-3 py-2 text-xs text-foundry-ink"
          />
          <button
            disabled={busyAi || aiPrompt.trim().length < 8}
            onClick={() => void runAiGdd()}
            className="rounded-lg bg-foundry-amber px-4 py-2 text-xs font-bold text-foundry-bg disabled:opacity-40"
          >
            {busyAi ? "Generating…" : "Generate GDD"}
          </button>
        </div>
      </div>

      {/* Visual Bible & Typography */}
      <div className="rounded-xl border border-white/10 bg-foundry-bg p-4 space-y-3">
        <div className="font-mono text-[11px] uppercase tracking-wider text-foundry-teal">Project Visual Bible & Typography</div>
        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <div>
            <label className="text-foundry-dim">Art Style</label>
            <input
              value={blueprint.visualBible.artStyle}
              onChange={(e) => onUpdateBlueprint({ ...blueprint, visualBible: { ...blueprint.visualBible, artStyle: e.target.value } })}
              className="mt-1 w-full rounded-lg border border-white/10 bg-foundry-surface px-3 py-1.5 text-foundry-ink"
            />
          </div>
          <div>
            <label className="text-foundry-dim">Typography (Google Fonts)</label>
            <select
              value={blueprint.visualBible.fontFamily}
              onChange={(e) => onUpdateBlueprint({ ...blueprint, visualBible: { ...blueprint.visualBible, fontFamily: e.target.value } })}
              className="mt-1 w-full rounded-lg border border-white/10 bg-foundry-surface px-3 py-1.5 text-foundry-ink"
            >
              {GOOGLE_FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
          <div>
            <label className="text-foundry-dim">Lighting Rules</label>
            <input
              value={blueprint.visualBible.lightingRules}
              onChange={(e) => onUpdateBlueprint({ ...blueprint, visualBible: { ...blueprint.visualBible, lightingRules: e.target.value } })}
              className="mt-1 w-full rounded-lg border border-white/10 bg-foundry-surface px-3 py-1.5 text-foundry-ink"
            />
          </div>
          <div>
            <label className="text-foundry-dim">Camera Rules</label>
            <input
              value={blueprint.visualBible.cameraRules}
              onChange={(e) => onUpdateBlueprint({ ...blueprint, visualBible: { ...blueprint.visualBible, cameraRules: e.target.value } })}
              className="mt-1 w-full rounded-lg border border-white/10 bg-foundry-surface px-3 py-1.5 text-foundry-ink"
            />
          </div>
        </div>
        <div className="flex items-center gap-2 pt-1">
          <span className="font-mono text-[10px] uppercase text-foundry-dim">Palette:</span>
          {blueprint.visualBible.colorPalette.map((hex: string, i: number) => (
            <span key={i} className="inline-flex items-center gap-1 rounded border border-white/10 px-1.5 py-0.5 font-mono text-[10px] text-foundry-muted">
              <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: hex }} /> {hex}
            </span>
          ))}
        </div>
      </div>

      {/* Editable & Lockable GDD Sections */}
      <div className="grid gap-3 md:grid-cols-2">
        {(gdd?.sections ?? []).map((sec: any) => (
          <div key={sec.key} className={`rounded-xl border p-4 space-y-2 ${sec.locked ? "border-foundry-amber/40 bg-foundry-amber/[0.04]" : "border-white/10 bg-foundry-bg"}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="font-display font-bold text-sm text-foundry-ink">{sec.title}</div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => toggleSectionFlag(sec.key, "approved")}
                  title="Approve section"
                  className={`rounded p-1 border ${sec.approved ? "border-emerald-400/50 text-emerald-300 bg-emerald-500/15" : "border-white/10 text-foundry-dim"}`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => toggleSectionFlag(sec.key, "locked")}
                  title={sec.locked ? "Unlock section" : "Lock section"}
                  className={`rounded p-1 border ${sec.locked ? "border-foundry-amber/50 text-foundry-amber bg-foundry-amber/15" : "border-white/10 text-foundry-dim"}`}
                >
                  {sec.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
            <textarea
              disabled={sec.locked}
              rows={3}
              value={sec.content}
              onChange={(e) => updateSectionContent(sec.key, e.target.value)}
              className="w-full rounded-lg border border-white/[0.08] bg-foundry-surface p-2.5 text-xs text-slate-200 disabled:opacity-60 focus:border-foundry-amber focus:outline-none"
            />
          </div>
        ))}
      </div>
      <div className="text-[11px] font-mono text-foundry-dim">Project ID: {projectId} · Locked sections are protected server-side against accidental overwrite.</div>
    </div>
  );
}

// 2. Real Visual Asset Studio
export function AssetStudioPanel({
  projectId,
  assets,
  onReloadAssets,
  onAssignBackground,
  toast,
}: any) {
  const [category, setCategory] = useState("environment");
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Failed to read file."));
        reader.readAsDataURL(file);
      });
      await apiRequest(`/api/v1/creator/projects/${projectId}/assets`, {
        method: "POST",
        body: JSON.stringify({
          name: file.name,
          category,
          mimeType: file.type || "image/png",
          dataBase64: dataUrl,
          license: "Creator Uploaded",
        }),
      });
      toast.push("success", `Uploaded ${file.name}`);
      await onReloadAssets();
    } catch (err: any) {
      toast.push("error", err.message);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const removeAsset = async (assetId: string) => {
    try {
      await apiRequest(`/api/v1/creator/assets/${assetId}`, { method: "DELETE" });
      toast.push("info", "Asset removed.");
      await onReloadAssets();
    } catch (err: any) {
      toast.push("error", err.message);
    }
  };

  const tryAiImage = async () => {
    try {
      await apiRequest("/api/v1/creator/ai/image", { method: "POST", body: JSON.stringify({}) });
    } catch (err: any) {
      toast.push("error", err.message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-foundry-bg p-4">
        <div className="flex flex-wrap items-center gap-2">
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-lg border border-white/10 bg-foundry-surface px-3 py-2 text-xs text-foundry-ink">
            {["environment", "character", "object", "ui", "cover", "audio-sfx", "audio-music", "audio-voice"].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg bg-foundry-amber px-4 py-2 text-xs font-bold text-foundry-bg hover:brightness-110">
            <Upload className="h-3.5 w-3.5" /> {uploading ? "Uploading…" : "Upload Image / Audio"}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,audio/*" className="hidden" onChange={(e) => void handleFile(e)} />
          </label>
        </div>
        <button onClick={() => void tryAiImage()} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-foundry-muted hover:text-foundry-ink">
          AI Image Adapter (Status)
        </button>
      </div>

      {assets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 p-10 text-center text-xs text-foundry-dim">
          No assets uploaded yet. Upload PNG, JPG, WebP, sanitized SVG, or audio files (max 5 MB, stored with SHA-256 checksum).
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {assets.map((a: any) => (
            <div key={a.id} className="rounded-xl border border-white/10 bg-foundry-bg overflow-hidden">
              {a.mimeType.startsWith("image/") ? (
                <img src={`/api/v1/assets/${a.id}/file`} alt={a.name} className="h-32 w-full object-cover bg-black" />
              ) : (
                <div className="flex h-32 items-center justify-center bg-black/50 p-3">
                  <audio controls src={`/api/v1/assets/${a.id}/file`} className="w-full" />
                </div>
              )}
              <div className="p-3 space-y-1.5 text-xs">
                <div className="truncate font-semibold text-foundry-ink">{a.name}</div>
                <div className="font-mono text-[10px] text-foundry-dim">{a.category} · {(a.sizeBytes / 1024).toFixed(1)} KB</div>
                <div className="flex gap-1.5 pt-1">
                  {a.mimeType.startsWith("image/") && (
                    <button onClick={() => onAssignBackground(a.id)} className="flex-1 rounded bg-foundry-teal/20 py-1 text-[10px] font-semibold text-foundry-teal">
                      Set Scene BG
                    </button>
                  )}
                  <button onClick={() => void removeAsset(a.id)} className="rounded border border-rose-500/30 p-1 text-rose-300" title="Delete asset">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// 3. Animation & Canvas Particle VFX Studio
export function AnimationVfxPanel({ blueprint, onUpdateBlueprint }: any) {
  const activeVfx = blueprint.vfx[0] ?? {
    id: "vfx-sparks",
    name: "Console Sparks",
    kind: "sparks",
    color: "#E8A33D",
    intensity: 0.7,
    speed: 1.1,
    scale: 1,
    opacity: 0.85,
    durationMs: 2400,
    emissionRate: 22,
    triggerEvent: "scene.enter",
  };

  const updateVfx = (patch: any) => {
    const nextList = blueprint.vfx.length
      ? blueprint.vfx.map((x: any, idx: number) => (idx === 0 ? { ...x, ...patch } : x))
      : [{ ...activeVfx, ...patch }];
    onUpdateBlueprint({ ...blueprint, vfx: nextList });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-xl border border-white/10 bg-foundry-bg overflow-hidden">
        <div className="border-b border-white/[0.08] px-4 py-2.5 font-mono text-[11px] uppercase text-foundry-amber">
          Live Particle VFX Preview ({activeVfx.kind})
        </div>
        <div className="relative h-56 bg-[#07090C]">
          <ParticleCanvas config={activeVfx} className="absolute inset-0" />
          <div className="absolute bottom-3 left-3 rounded bg-black/70 px-2 py-0.5 font-mono text-[10px] text-foundry-muted">
            Respects prefers-reduced-motion
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 p-4 text-xs">
          <label className="space-y-1">
            <span className="text-foundry-dim">Effect Kind</span>
            <select value={activeVfx.kind} onChange={(e) => updateVfx({ kind: e.target.value })} className="w-full rounded border border-white/10 bg-foundry-surface px-2 py-1 text-foundry-ink">
              {["sparks", "dust", "snow", "embers", "ring", "glow"].map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-foundry-dim">Color</span>
            <input type="color" value={activeVfx.color} onChange={(e) => updateVfx({ color: e.target.value })} className="h-8 w-full rounded bg-transparent" />
          </label>
          <label className="space-y-1">
            <span className="text-foundry-dim">Intensity ({activeVfx.intensity.toFixed(2)})</span>
            <input type="range" min="0.1" max="1" step="0.05" value={activeVfx.intensity} onChange={(e) => updateVfx({ intensity: Number(e.target.value) })} className="w-full" />
          </label>
          <label className="space-y-1">
            <span className="text-foundry-dim">Speed ({activeVfx.speed.toFixed(1)}x)</span>
            <input type="range" min="0.2" max="3" step="0.1" value={activeVfx.speed} onChange={(e) => updateVfx({ speed: Number(e.target.value) })} className="w-full" />
          </label>
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-foundry-bg p-4 space-y-3">
        <div className="font-mono text-[11px] uppercase text-foundry-teal">Animation Clips ({blueprint.animations.length})</div>
        {blueprint.animations.map((clip: any) => (
          <div key={clip.id} className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-foundry-surface p-3 text-xs">
            <div>
              <div className="font-semibold text-foundry-ink">{clip.name}</div>
              <div className="font-mono text-[10px] text-foundry-dim">{clip.preset} · {clip.durationMs}ms · {clip.loop ? "loop" : "once"}</div>
            </div>
            <div className={`h-7 w-7 rounded-md bg-foundry-amber/80 ${clip.preset === "pulse" ? "animate-pulse" : clip.preset === "float" || clip.preset === "bounce" ? "animate-bounce" : ""}`} />
          </div>
        ))}
        <button
          onClick={() =>
            onUpdateBlueprint({
              ...blueprint,
              animations: [
                ...blueprint.animations,
                { id: `anim-${Date.now().toString(36)}`, name: "Pulse Highlight", preset: "pulse", durationMs: 1200, loop: true, easing: "ease-in-out", targetRole: "object" },
              ],
            })
          }
          className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-foundry-ink hover:border-foundry-amber"
        >
          <Plus className="h-3.5 w-3.5" /> Add Animation Clip
        </button>
      </div>
    </div>
  );
}

// 4. Web Audio Synth & 4-Bus Mixer Studio
export function AudioStudioPanel({ blueprint, onUpdateBlueprint, toast }: any) {
  const mix = blueprint.audioMix ?? { master: 0.8, music: 0.5, sfx: 0.8, voice: 0.9, muted: false };
  const presets: SynthPreset[] = ["click", "pickup", "unlock", "alert", "victory", "defeat", "ambient-pad"];

  const setBus = (key: string, val: number | boolean) => {
    onUpdateBlueprint({ ...blueprint, audioMix: { ...mix, [key]: val } });
  };

  const tryTts = async () => {
    try {
      await apiRequest("/api/v1/creator/ai/tts", { method: "POST", body: JSON.stringify({}) });
    } catch (err: any) {
      toast.push("error", err.message);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-xl border border-white/10 bg-foundry-bg p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="font-mono text-[11px] uppercase text-foundry-amber">4-Bus Audio Mixer</div>
          <button
            onClick={() => {
              if (!mix.muted) audioEngine.stopPad();
              setBus("muted", !mix.muted);
            }}
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs ${mix.muted ? "bg-rose-500/20 text-rose-300" : "bg-white/10 text-foundry-ink"}`}
          >
            {mix.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            {mix.muted ? "Muted" : "Live"}
          </button>
        </div>
        {(["master", "music", "sfx", "voice"] as const).map((bus) => (
          <label key={bus} className="block space-y-1 text-xs">
            <div className="flex justify-between font-mono uppercase">
              <span className="text-foundry-muted">{bus}</span>
              <span className="text-foundry-ink">{Math.round(mix[bus] * 100)}%</span>
            </div>
            <input type="range" min="0" max="1" step="0.05" value={mix[bus]} onChange={(e) => setBus(bus, Number(e.target.value))} className="w-full" />
          </label>
        ))}
        <button onClick={() => void tryTts()} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-foundry-muted hover:text-foundry-ink">
          Google Cloud TTS Adapter (Check Status)
        </button>
      </div>

      <div className="rounded-xl border border-white/10 bg-foundry-bg p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="font-mono text-[11px] uppercase text-foundry-teal">Web Audio Synth Previewer</div>
          <button onClick={() => audioEngine.stopPad()} className="inline-flex items-center gap-1 rounded border border-white/15 px-2 py-1 text-[10px] text-foundry-muted">
            <Square className="h-3 w-3" /> Stop Pad
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {presets.map((p) => (
            <button
              key={p}
              onClick={() => audioEngine.playPreset(p, mix.muted ? 0 : mix.master * (p === "ambient-pad" ? mix.music : mix.sfx))}
              className="flex items-center justify-between rounded-lg border border-white/10 bg-foundry-surface px-3 py-2.5 text-xs font-mono text-foundry-ink hover:border-foundry-amber"
            >
              <span>{p}</span>
              <Play className="h-3 w-3 text-foundry-amber fill-current" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// 5. Visual Declarative Logic Node Graph Editor (zero eval!)
export function LogicGraphPanel({ blueprint, onUpdateBlueprint }: any) {
  const graph = blueprint.logicGraph ?? { nodes: [], edges: [] };
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [newNodeType, setNewNodeType] = useState("action.add_score");

  const addNode = () => {
    const id = `n-${Date.now().toString(36)}`;
    const x = 60 + ((graph.nodes.length * 160) % 640);
    const y = 60 + Math.floor(graph.nodes.length / 4) * 110;
    const node = {
      id,
      type: newNodeType,
      label: newNodeType.split(".")[1]?.replace(/_/g, " ") ?? "Node",
      x,
      y,
      params: newNodeType === "action.add_score" ? { points: 50 } : {},
    };
    onUpdateBlueprint({ ...blueprint, logicGraph: { ...graph, nodes: [...graph.nodes, node] } });
  };

  const removeNode = (id: string) => {
    onUpdateBlueprint({
      ...blueprint,
      logicGraph: {
        nodes: graph.nodes.filter((n: any) => n.id !== id),
        edges: graph.edges.filter((e: any) => e.from !== id && e.to !== id),
      },
    });
  };

  const connectTo = (targetId: string) => {
    if (!connectFrom || connectFrom === targetId) return;
    const fromNode = graph.nodes.find((n: any) => n.id === connectFrom);
    const branch = fromNode?.type.startsWith("condition.") ? "true" : "next";
    const edge = { id: `e-${Date.now().toString(36)}`, from: connectFrom, to: targetId, branch };
    onUpdateBlueprint({ ...blueprint, logicGraph: { ...graph, edges: [...graph.edges, edge] } });
    setConnectFrom(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-foundry-bg p-3 text-xs">
        <select value={newNodeType} onChange={(e) => setNewNodeType(e.target.value)} className="rounded border border-white/10 bg-foundry-surface px-2.5 py-1.5 text-foundry-ink">
          {[
            "event.interact",
            "condition.has_item",
            "condition.has_flag",
            "action.grant_item",
            "action.grant_flag",
            "action.add_score",
            "action.goto_scene",
            "action.trigger_vfx",
            "action.play_audio",
            "action.win",
          ].map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <button onClick={addNode} className="inline-flex items-center gap-1 rounded bg-foundry-amber px-3 py-1.5 font-bold text-foundry-bg">
          <Plus className="h-3.5 w-3.5" /> Add Node
        </button>
        {connectFrom && <span className="font-mono text-foundry-teal">Click target node to connect from {connectFrom}…</span>}
        <span className="ml-auto font-mono text-[10px] text-foundry-dim">Zero eval() · Compiled DAG</span>
      </div>

      <div className="relative h-[360px] overflow-auto rounded-xl border border-white/10 bg-[#080A0D] foundry-paper-dots">
        <svg className="pointer-events-none absolute inset-0 h-full w-full min-w-[920px]">
          {graph.edges.map((e: any) => {
            const a = graph.nodes.find((n: any) => n.id === e.from);
            const b = graph.nodes.find((n: any) => n.id === e.to);
            if (!a || !b) return null;
            return (
              <line
                key={e.id}
                x1={a.x + 150}
                y1={a.y + 30}
                x2={b.x}
                y2={b.y + 30}
                stroke={e.branch === "true" ? "#4EC4B6" : e.branch === "false" ? "#E05246" : "#E8A33D"}
                strokeWidth="2"
              />
            );
          })}
        </svg>

        {graph.nodes.map((n: any) => (
          <div
            key={n.id}
            style={{ left: n.x, top: n.y }}
            onClick={() => connectFrom && connectTo(n.id)}
            className={`absolute w-[160px] rounded-lg border p-2.5 text-xs shadow-lg cursor-pointer ${
              connectFrom === n.id
                ? "border-foundry-teal bg-[#152224]"
                : n.type.startsWith("event.")
                ? "border-foundry-amber/50 bg-[#1B1710]"
                : n.type.startsWith("condition.")
                ? "border-violet-400/50 bg-[#171322]"
                : "border-emerald-400/40 bg-[#101C18]"
            }`}
          >
            <div className="flex items-center justify-between gap-1 font-mono text-[9px] uppercase text-foundry-dim">
              <span className="truncate">{n.type}</span>
              <button onClick={(ev) => { ev.stopPropagation(); removeNode(n.id); }} className="text-foundry-dim hover:text-rose-400">×</button>
            </div>
            <div className="mt-1 font-semibold text-foundry-ink truncate">{n.label}</div>
            <button
              onClick={(ev) => { ev.stopPropagation(); setConnectFrom(n.id); }}
              className="mt-2 inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-foundry-teal hover:bg-foundry-teal/20"
            >
              <Link2 className="h-2.5 w-2.5" /> Wire
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
