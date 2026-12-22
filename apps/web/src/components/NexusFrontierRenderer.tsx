import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Compass,
  Download,
  Hammer,
  MessageCircle,
  Pickaxe,
  RefreshCw,
  Sparkles,
  Sun,
  Upload,
  Zap,
} from "lucide-react";
import type { SessionSnapshotUI } from "../lib/api";
import { NexusSprite } from "./NexusSprites";

interface RendererProps {
  session: SessionSnapshotUI;
  myPlayerId: string;
  submitting: boolean;
  onAction: (action: unknown) => void;
  onRestart?: () => void;
}

const TERRAIN_META: Record<string, { bg: string; glyph: string; label: string }> = {
  fog: { bg: "bg-[#090B0E] border-white/[0.03] text-transparent", glyph: "", label: "Uncharted" },
  water: { bg: "bg-[#112432] border-sky-500/20 text-sky-400/50", glyph: "≈", label: "Water" },
  grass: { bg: "bg-[#1D2B22] border-emerald-500/15 text-emerald-300/30", glyph: "·", label: "Grass" },
  forest: { bg: "bg-[#17301E] border-emerald-400/25 text-emerald-300", glyph: "♣", label: "Forest (+2W)" },
  quarry: { bg: "bg-[#2C2C32] border-slate-400/30 text-slate-200", glyph: "▓", label: "Quarry (+2S)" },
  crystal: { bg: "bg-[#132E36] border-teal-400/35 text-teal-200", glyph: "◆", label: "Crystal (+2E)" },
  ruin: { bg: "bg-[#2D251C] border-amber-500/30 text-amber-300", glyph: "∏", label: "Ruin (+1S/1E)" },
  relic_site: { bg: "bg-[#312316] border-amber-300/45 text-amber-200", glyph: "✦", label: "Relic (+1R)" },
};

const PAINT_OPTIONS = ["grass", "water", "forest", "quarry", "crystal", "ruin", "relic_site"] as const;

/** NEXUS FRONTIER — Multiplayer procedural exploration, building & NPC mission game */
export function NexusFrontierRenderer({ session, myPlayerId, submitting, onAction, onRestart }: RendererProps) {
  const v = session.view;
  const me = v.explorers?.[myPlayerId] ?? Object.values(v.explorers ?? {})[0];
  const score = session.scores[myPlayerId] ?? me?.score ?? 0;

  const [paintTool, setPaintTool] = useState<string | null>(null);
  const [islandNameInput, setIslandNameInput] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [jsonDraft, setJsonDraft] = useState("");
  const [jsonErr, setJsonErr] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (submitting || v.won || v.failed) return;
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") return;
      const moveMap: Record<string, "N" | "S" | "E" | "W"> = {
        ArrowUp: "N",
        w: "N",
        W: "N",
        ArrowDown: "S",
        s: "S",
        S: "S",
        ArrowLeft: "W",
        a: "W",
        A: "W",
        ArrowRight: "E",
        d: "E",
        D: "E",
      };
      const dir = moveMap[e.key];
      if (dir) {
        e.preventDefault();
        onAction({ type: "move", dir });
      } else if (e.key === "g" || e.key === "G") {
        e.preventDefault();
        onAction({ type: "gather" });
      } else if (e.key === "t" || e.key === "T") {
        e.preventDefault();
        onAction({ type: "talk" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [submitting, v.won, v.failed, onAction]);

  const structureAt = (x: number, y: number) =>
    (v.structures ?? []).find((s: any) => s.x === x && s.y === y);
  const npcAt = (x: number, y: number) =>
    (v.npcs ?? []).find((n: any) => n.x === x && n.y === y);
  const explorersAt = (x: number, y: number) =>
    Object.values(v.explorers ?? {}).filter((p: any) => p.x === x && p.y === y) as any[];

  const applyImport = () => {
    try {
      const parsed = JSON.parse(jsonDraft);
      setJsonErr(null);
      onAction({ type: "import_island", island: parsed });
      setImportOpen(false);
    } catch {
      setJsonErr("Invalid JSON format.");
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Resource & Goal Strip */}
      <div className="foundry-card rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
          <span className="rounded bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-1 text-emerald-200">
            Wood {v.resources?.wood ?? 0}
          </span>
          <span className="rounded bg-slate-500/15 border border-slate-400/30 px-2.5 py-1 text-slate-200">
            Stone {v.resources?.stone ?? 0}
          </span>
          <span className="rounded bg-foundry-teal/15 border border-foundry-teal/35 px-2.5 py-1 text-teal-200">
            Energy {v.resources?.energy ?? 0}
          </span>
          <span className="rounded bg-foundry-amber/15 border border-foundry-amber/35 px-2.5 py-1 text-amber-200">
            Relics {v.resources?.relics ?? 0}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
          <span className="text-foundry-teal">
            Relays {v.relaysBuilt}/{v.relaysGoal}
          </span>
          <span className="text-foundry-amber">
            Missions {v.missionsCompleted}/{v.missionsGoal}
          </span>
          <span className="text-foundry-dim">Map {v.exploredPct}%</span>
          <span className="font-bold text-foundry-ink">{score} pts</span>
          {me && (
            <span className="rounded bg-white/[0.06] px-2 py-0.5 text-slate-200">
              HP {me.hp}/{me.maxHp}
            </span>
          )}
        </div>
      </div>

      {v.activeEvent && (
        <div className="rounded-xl border border-foundry-amber/35 bg-foundry-amber/[0.08] px-4 py-2.5 flex items-center gap-2.5 text-xs text-amber-100">
          <Sun className="h-4 w-4 shrink-0 text-foundry-amber" />
          <span>
            <strong className="uppercase">{v.activeEvent.name}:</strong> {v.activeEvent.description}
          </span>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        {/* Island Map */}
        <div className="foundry-card rounded-2xl p-4 sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-foundry-teal">
                {String(v.biome).replace("-", " ")} · Turn {v.turn}/{v.maxTurns}
              </div>
              <h2 className="font-poster text-2xl sm:text-3xl font-bold uppercase text-foundry-ink">
                {v.islandName}
              </h2>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={submitting || v.won || v.failed}
                onClick={() => onAction({ type: "gather" })}
                className="inline-flex items-center gap-1.5 rounded-lg bg-foundry-teal px-3 py-1.5 text-xs font-bold text-foundry-bg hover:brightness-110 disabled:opacity-40"
              >
                <Pickaxe className="h-3.5 w-3.5" /> Gather (G)
              </button>
              <button
                type="button"
                disabled={submitting || v.won || v.failed}
                onClick={() => onAction({ type: "talk" })}
                className="inline-flex items-center gap-1.5 rounded-lg border border-foundry-amber/40 bg-foundry-amber/10 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-foundry-amber/20 disabled:opacity-40"
              >
                <MessageCircle className="h-3.5 w-3.5" /> Talk (T)
              </button>
            </div>
          </div>

          <div className="mx-auto max-w-[520px] rounded-xl border border-white/10 bg-[#0A0E14] p-2">
            <div
              className="grid gap-1"
              style={{ gridTemplateColumns: `repeat(${v.size}, minmax(0, 1fr))` }}
              role="grid"
              aria-label="NEXUS FRONTIER island map"
            >
              {(v.visibleTerrain as string[][]).flatMap((row, y) =>
                row.map((tile, x) => {
                  const meta = TERRAIN_META[tile] ?? TERRAIN_META.grass!;
                  const struct = structureAt(x, y);
                  const npc = tile !== "fog" ? npcAt(x, y) : null;
                  const here = explorersAt(x, y);
                  const isMe = here.some((p) => p.id === myPlayerId);
                  return (
                    <button
                      key={`${x}-${y}`}
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        if (paintTool) onAction({ type: "paint_tile", x, y, terrain: paintTool });
                      }}
                      title={
                        paintTool
                          ? `Paint ${paintTool} (${x},${y})`
                          : `${meta.label}${struct ? ` · ${struct.type}` : ""}${npc ? ` · ${npc.name}` : ""}`
                      }
                      className={`relative flex aspect-square items-center justify-center rounded border text-xs sm:text-sm font-bold transition ${meta.bg} ${
                        paintTool ? "cursor-crosshair hover:ring-1 hover:ring-foundry-amber" : ""
                      }`}
                    >
                      {struct ? (
                        <span title={struct.type}>
                          <NexusSprite kind={struct.type} className="h-5 w-5 sm:h-6 sm:w-6" />
                        </span>
                      ) : tile !== "fog" && tile !== "grass" ? (
                        <NexusSprite kind={tile} className="h-4 w-4 sm:h-5 sm:w-5" />
                      ) : (
                        <span>{meta.glyph}</span>
                      )}
                      {npc && !isMe && (
                        <span
                          className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-violet-400"
                          title={npc.name}
                        />
                      )}
                      {isMe && (
                        <span className="absolute inset-0.5 flex items-center justify-center rounded-full bg-foundry-amber text-[9px] font-mono font-extrabold text-foundry-bg shadow">
                          ME
                        </span>
                      )}
                      {!isMe && here.length > 0 && (
                        <span className="absolute inset-0.5 flex items-center justify-center rounded-full bg-foundry-teal text-[9px] font-mono font-bold text-foundry-bg">
                          CO
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {v.lastFeedback && (
            <div className="mt-3 text-center font-mono text-xs text-foundry-teal">{v.lastFeedback}</div>
          )}

          {!v.won && !v.failed ? (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-6">
              <div className="grid grid-cols-3 gap-1.5">
                <div />
                <button aria-label="Move north" onClick={() => onAction({ type: "move", dir: "N" })} className="flex h-10 w-12 items-center justify-center rounded-lg border border-white/10 bg-foundry-elevated hover:border-foundry-teal">
                  <ArrowUp className="h-4 w-4" />
                </button>
                <div />
                <button aria-label="Move west" onClick={() => onAction({ type: "move", dir: "W" })} className="flex h-10 w-12 items-center justify-center rounded-lg border border-white/10 bg-foundry-elevated hover:border-foundry-teal">
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button aria-label="Move south" onClick={() => onAction({ type: "move", dir: "S" })} className="flex h-10 w-12 items-center justify-center rounded-lg border border-white/10 bg-foundry-elevated hover:border-foundry-teal">
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button aria-label="Move east" onClick={() => onAction({ type: "move", dir: "E" })} className="flex h-10 w-12 items-center justify-center rounded-lg border border-white/10 bg-foundry-elevated hover:border-foundry-teal">
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => onAction({ type: "trigger_event" })}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-semibold text-foundry-muted hover:border-foundry-amber hover:text-foundry-ink"
              >
                <Zap className="h-3.5 w-3.5 text-foundry-amber" /> Trigger Event
              </button>
            </div>
          ) : (
            <div className="mt-5 rounded-xl border border-foundry-teal/40 bg-foundry-teal/[0.08] p-5 text-center">
              <div className="font-poster text-3xl font-bold uppercase text-foundry-ink">
                {v.won ? "Frontier Powered!" : "Expedition Ended"}
              </div>
              <p className="mt-1 text-sm text-teal-100">{v.lastFeedback}</p>
              <div className="mt-4 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onAction({ type: "regenerate" })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-foundry-amber px-4 py-2 text-xs font-bold text-foundry-bg"
                >
                  <Sparkles className="h-3.5 w-3.5" /> New Island
                </button>
                {onRestart && (
                  <button
                    type="button"
                    onClick={onRestart}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-foundry-ink"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Restart
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Controls: Build, Missions, Custom Island */}
        <aside className="space-y-4">
          <div className="foundry-card rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-foundry-amber">
              <Hammer className="h-3.5 w-3.5" /> Construct Structure
            </div>
            <div className="space-y-1.5">
              {Object.entries(v.buildCosts ?? {}).map(([type, cost]: [string, any]) => (
                <button
                  key={type}
                  type="button"
                  disabled={submitting || v.won || v.failed}
                  onClick={() => onAction({ type: "build", structure: type })}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/10 bg-foundry-bg px-3 py-2 text-left text-xs transition hover:border-foundry-amber disabled:opacity-40"
                >
                  <div>
                    <div className="flex items-center gap-1.5 font-semibold text-foundry-ink capitalize">
                      <NexusSprite kind={type} className="h-4 w-4 shrink-0" />
                      <span>{type.replace("_", " ")}</span>
                    </div>
                    <div className="text-[10px] text-foundry-dim">{cost.perk}</div>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-teal-300">
                    {cost.wood}W {cost.stone}S {cost.energy}E
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="foundry-card rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-foundry-teal">
              <Compass className="h-3.5 w-3.5" /> NPC Missions
            </div>
            <div className="space-y-2">
              {(v.missions ?? []).map((m: any) => (
                <div key={m.id} className="rounded-lg border border-white/[0.08] bg-foundry-bg p-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foundry-ink">{m.title}</span>
                    {m.status === "completed" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <span className="font-mono text-[10px] text-foundry-amber">
                        {m.progress}/{m.target}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-foundry-dim">{m.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="foundry-card rounded-xl p-4 space-y-2.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-dim">
              Custom Island Forge &amp; Share
            </div>
            <div className="flex gap-1.5">
              <input
                id="frontier-island-name"
                name="frontier-island-name"
                aria-label="Custom frontier island name"
                value={islandNameInput}
                onChange={(e) => setIslandNameInput(e.target.value)}
                placeholder="e.g. Glacier Reach…"
                className="flex-1 rounded border border-white/15 bg-foundry-bg px-2.5 py-1 text-xs text-foundry-ink"
              />
              <button
                type="button"
                onClick={() => {
                  onAction({ type: "regenerate", name: islandNameInput });
                  setIslandNameInput("");
                }}
                className="rounded bg-foundry-amber px-2.5 py-1 text-xs font-bold text-foundry-bg"
              >
                Chart
              </button>
            </div>
            <div className="flex flex-wrap gap-1">
              {PAINT_OPTIONS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setPaintTool((c) => (c === t ? null : t))}
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                    paintTool === t
                      ? "border-foundry-amber bg-foundry-amber text-foundry-bg font-bold"
                      : "border-white/10 text-foundry-dim"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setJsonDraft(v.islandExportJson ? JSON.stringify(v.islandExportJson, null, 2) : "");
                  setJsonErr(null);
                  setImportOpen((o) => !o);
                }}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-white/15 py-1.5 font-mono text-[10px] text-foundry-ink"
              >
                <Upload className="h-3 w-3" /> Import
              </button>
              <button
                type="button"
                disabled={!v.islandExportJson}
                onClick={() => {
                  if (v.islandExportJson) {
                    navigator.clipboard?.writeText(JSON.stringify(v.islandExportJson, null, 2)).catch(() => {});
                  }
                }}
                title={v.islandExportJson ? "Copy island JSON" : "Explore 45% to unlock full island export"}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-white/15 py-1.5 font-mono text-[10px] text-foundry-teal disabled:opacity-40"
              >
                <Download className="h-3 w-3" /> Export
              </button>
            </div>
            {importOpen && (
              <div className="space-y-1.5">
                <textarea
                  id="frontier-island-json"
                  name="frontier-island-json"
                  aria-label="Custom frontier island JSON"
                  rows={5}
                  value={jsonDraft}
                  onChange={(e) => setJsonDraft(e.target.value)}
                  placeholder='{"name":"My Island","biome":"emerald-atoll","size":7,"terrain":[...]}'
                  className="w-full rounded border border-white/15 bg-foundry-bg p-2 font-mono text-[10px] text-teal-200"
                />
                {jsonErr && <div className="text-[10px] text-foundry-signal">{jsonErr}</div>}
                <button
                  type="button"
                  onClick={applyImport}
                  className="w-full rounded bg-foundry-teal py-1.5 text-xs font-bold text-foundry-bg"
                >
                  Validate &amp; Load Island
                </button>
              </div>
            )}
          </div>

          <div className="foundry-card rounded-xl p-3.5 text-[10px] font-mono text-foundry-dim">
            {v.referenceNote}
          </div>
        </aside>
      </div>
    </div>
  );
}
