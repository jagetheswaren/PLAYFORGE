import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bot,
  Code2,
  Compass,
  Download,
  KeyRound,
  Play,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Users,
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

const BIOME_STYLES: Record<string, { bg: string; empty: string; wall: string; accent: string; label: string }> = {
  "solar-ruins": {
    bg: "bg-[#15110C]",
    empty: "bg-[#1F1912] border-amber-500/10",
    wall: "bg-[#4A3B28] border-amber-400/25",
    accent: "text-amber-300",
    label: "Solar Ruins",
  },
  "crystal-caverns": {
    bg: "bg-[#0D1318]",
    empty: "bg-[#131E26] border-teal-400/10",
    wall: "bg-[#22404D] border-teal-300/30",
    accent: "text-teal-300",
    label: "Crystal Caverns",
  },
  "cyber-foundry": {
    bg: "bg-[#0F1115]",
    empty: "bg-[#171B22] border-white/[0.06]",
    wall: "bg-[#313845] border-white/20",
    accent: "text-foundry-amber",
    label: "Cyber Foundry",
  },
  "frost-spire": {
    bg: "bg-[#0E131A]",
    empty: "bg-[#16202C] border-sky-300/10",
    wall: "bg-[#2C4259] border-sky-200/30",
    accent: "text-sky-300",
    label: "Frost Spire",
  },
};

const EDIT_TOOLS = ["empty", "wall", "gem", "hazard", "key", "portal", "beacon"] as const;

/** PLAYFORGE NEXUS — DreamLevel + CodeArena + WatchParty Arena unified renderer */
export function NexusArenaRenderer({ session, myPlayerId, submitting, onAction, onRestart }: RendererProps) {
  const v = session.view;
  const biome = BIOME_STYLES[v.biome] ?? BIOME_STYLES["cyber-foundry"]!;
  const me = v.players?.[myPlayerId] ?? Object.values(v.players ?? {})[0];
  const score = session.scores[myPlayerId] ?? me?.score ?? 0;

  const [promptInput, setPromptInput] = useState("");
  const [editBrush, setEditBrush] = useState<string | null>(null);
  const [jsonOpen, setJsonOpen] = useState(false);
  const [jsonDraft, setJsonDraft] = useState("");
  const [jsonErr, setJsonErr] = useState<string | null>(null);

  useEffect(() => {
    if (v.mode !== "dream-level" && editBrush) setEditBrush(null);
  }, [v.mode, editBrush]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (submitting || v.won || v.failed) return;
      if (v.mode === "code-arena") return;
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") return;
      const map: Record<string, "N" | "S" | "E" | "W"> = {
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
      const dir = map[e.key];
      if (dir) {
        e.preventDefault();
        onAction({ type: "move", dir });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [submitting, v.won, v.failed, v.mode, onAction]);

  const playersAt = (x: number, y: number) =>
    Object.values(v.players ?? {}).filter((p: any) => p.x === x && p.y === y) as any[];

  const appendOp = (op: string) => {
    if ((v.botProgram ?? []).length >= 12) return;
    onAction({ type: "set_program", program: [...(v.botProgram ?? []), op], rivalStrategy: v.rivalStrategy });
  };

  const removeOp = (idx: number) => {
    const next = (v.botProgram ?? []).filter((_: string, i: number) => i !== idx);
    if (next.length > 0) onAction({ type: "set_program", program: next, rivalStrategy: v.rivalStrategy });
  };

  const openJsonPanel = () => {
    setJsonDraft(JSON.stringify(v.levelExportJson, null, 2));
    setJsonErr(null);
    setJsonOpen((o) => !o);
  };

  const applyImportJson = () => {
    try {
      const parsed = JSON.parse(jsonDraft);
      setJsonErr(null);
      onAction({ type: "import_level", level: parsed });
      setJsonOpen(false);
    } catch {
      setJsonErr("Invalid JSON syntax.");
    }
  };

  const copyExportJson = () => {
    navigator.clipboard?.writeText(JSON.stringify(v.levelExportJson, null, 2)).catch(() => {});
  };

  const lastFrame = v.lastTrace?.length ? v.lastTrace[v.lastTrace.length - 1] : null;

  return (
    <div className="space-y-4">
      {/* Mode Switcher Bar */}
      <div className="foundry-card rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="PLAYFORGE NEXUS modes">
          {[
            { id: "dream-level", label: "DreamLevel", icon: Compass, desc: "Generate & Edit" },
            { id: "code-arena", label: "CodeArena", icon: Code2, desc: "Bot Duel (0 eval)" },
            { id: "watch-party", label: "WatchParty Arena", icon: Users, desc: `Round ${v.partyRound}/${v.maxPartyRounds}` },
          ].map((m) => {
            const Icon = m.icon;
            const active = v.mode === m.id;
            return (
              <button
                key={m.id}
                role="tab"
                aria-selected={active}
                onClick={() => onAction({ type: "switch_mode", mode: m.id })}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-foundry-amber text-foundry-bg"
                    : "border border-white/10 bg-foundry-bg text-foundry-muted hover:text-foundry-ink"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
                <span className={`hidden sm:inline font-mono text-[10px] ${active ? "text-foundry-bg/75" : "text-foundry-dim"}`}>
                  {m.desc}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 font-mono text-xs">
          <span className={biome.accent}>{biome.label}</span>
          <span className="text-foundry-dim">·</span>
          <span className="text-foundry-amber font-bold">{score} pts</span>
          {me && (
            <span className="rounded bg-white/[0.06] px-2 py-0.5 text-slate-200">
              HP {me.hp}/{me.maxHp}
            </span>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        {/* Shared Live Arena Grid */}
        <div className="foundry-card rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-foundry-dim">
                {v.mode === "dream-level"
                  ? "DreamLevel Studio & Play Grid"
                  : v.mode === "code-arena"
                  ? `CodeArena Duel vs ${v.rivalStrategy}`
                  : `WatchParty Arena · Round ${v.partyRound}/${v.maxPartyRounds}`}
              </div>
              <h2 className="font-poster text-2xl sm:text-3xl font-bold uppercase text-foundry-ink">
                {v.levelName}
              </h2>
            </div>
            <div className="flex items-center gap-2 font-mono text-[11px]">
              {me?.hasKey && (
                <span className="inline-flex items-center gap-1 rounded border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-amber-200">
                  <KeyRound className="h-3 w-3" /> Key
                </span>
              )}
              <span className="rounded border border-white/10 bg-foundry-bg px-2 py-0.5 text-foundry-muted">
                Gems {v.totalGems}
              </span>
              <span className="rounded border border-white/10 bg-foundry-bg px-2 py-0.5 text-foundry-muted">
                Turn {v.turn}/{v.maxTurns}
              </span>
            </div>
          </div>

          <div className={`mx-auto max-w-[490px] rounded-xl border border-white/10 p-2.5 ${biome.bg}`}>
            <div
              className="grid gap-1.5"
              style={{ gridTemplateColumns: `repeat(${v.size}, minmax(0, 1fr))` }}
              role="grid"
              aria-label="PLAYFORGE NEXUS Arena"
            >
              {(v.tiles as string[][]).flatMap((row, y) =>
                row.map((tile, x) => {
                  const occupants = playersAt(x, y);
                  const isMe = occupants.some((o) => o.id === myPlayerId);
                  const isRivalBot = v.mode === "code-arena" && v.rivalPos?.[0] === x && v.rivalPos?.[1] === y;
                  const cellClass =
                    tile === "wall"
                      ? biome.wall
                      : tile === "hazard"
                      ? "bg-rose-950/70 border-foundry-signal/40 text-rose-300"
                      : tile === "gem"
                      ? `${biome.empty} text-teal-300`
                      : tile === "key"
                      ? `${biome.empty} text-amber-300`
                      : tile === "portal"
                      ? "bg-emerald-950/50 border-emerald-400/40 text-emerald-300"
                      : tile === "beacon"
                      ? "bg-amber-950/40 border-amber-400/35 text-amber-200"
                      : biome.empty;

                  return (
                    <button
                      key={`${x}-${y}`}
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        if (editBrush) onAction({ type: "edit_tile", x, y, tile: editBrush });
                      }}
                      title={editBrush ? `Paint ${editBrush} at (${x},${y})` : `${tile} (${x},${y})`}
                      className={`relative flex aspect-square items-center justify-center rounded-md border text-lg font-bold transition ${cellClass} ${
                        editBrush ? "cursor-crosshair hover:ring-2 hover:ring-foundry-amber/70" : ""
                      }`}
                    >
                      {tile !== "empty" && tile !== "wall" && <NexusSprite kind={tile} className="h-5 w-5 sm:h-6 sm:w-6" />}
                      {isMe && (
                        <span
                          className="absolute inset-1.5 flex items-center justify-center rounded-full bg-foundry-amber text-[10px] font-mono font-extrabold text-foundry-bg shadow-lg"
                          title="You"
                        >
                          {v.mode === "code-arena" ? "B1" : "P1"}
                        </span>
                      )}
                      {!isMe && occupants.length > 0 && (
                        <span className="absolute inset-1.5 flex items-center justify-center rounded-full bg-foundry-teal text-[10px] font-mono font-bold text-foundry-bg">
                          P{occupants.length + 1}
                        </span>
                      )}
                      {isRivalBot && (
                        <span
                          className="absolute inset-1.5 flex items-center justify-center rounded-full bg-foundry-signal text-[10px] font-mono font-bold text-white"
                          title={`Rival (${v.rivalStrategy})`}
                        >
                          AI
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

          {/* Mode-Specific Primary Controls */}
          {v.mode !== "code-arena" && !v.won && !v.failed && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-6">
              <div className="grid grid-cols-3 gap-1.5">
                <div />
                <button aria-label="Move north" onClick={() => onAction({ type: "move", dir: "N" })} className="flex h-10 w-12 items-center justify-center rounded-lg border border-white/10 bg-foundry-elevated hover:border-foundry-amber">
                  <ArrowUp className="h-4 w-4" />
                </button>
                <div />
                <button aria-label="Move west" onClick={() => onAction({ type: "move", dir: "W" })} className="flex h-10 w-12 items-center justify-center rounded-lg border border-white/10 bg-foundry-elevated hover:border-foundry-amber">
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button aria-label="Move south" onClick={() => onAction({ type: "move", dir: "S" })} className="flex h-10 w-12 items-center justify-center rounded-lg border border-white/10 bg-foundry-elevated hover:border-foundry-amber">
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button aria-label="Move east" onClick={() => onAction({ type: "move", dir: "E" })} className="flex h-10 w-12 items-center justify-center rounded-lg border border-white/10 bg-foundry-elevated hover:border-foundry-amber">
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
              {v.mode === "watch-party" && v.partyRound < v.maxPartyRounds && (
                <button
                  type="button"
                  onClick={() => onAction({ type: "next_party_round" })}
                  className="rounded-lg border border-foundry-teal/40 bg-foundry-teal/15 px-4 py-2 text-xs font-bold uppercase text-teal-200 hover:bg-foundry-teal/25"
                >
                  Next Party Round →
                </button>
              )}
            </div>
          )}

          {(v.won || v.failed) && (
            <div className="mt-5 rounded-xl border border-foundry-amber/40 bg-foundry-amber/[0.08] p-4 text-center">
              <div className="font-poster text-2xl font-bold uppercase text-foundry-ink">
                {v.won ? "NEXUS Cleared!" : "Arena Run Ended"}
              </div>
              <p className="mt-1 text-xs text-amber-100">{v.lastFeedback}</p>
              <div className="mt-3 flex justify-center gap-2">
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
                    <RefreshCw className="h-3.5 w-3.5" /> Reset Session
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Context Panel per Mode */}
        <aside className="space-y-4">
          {/* DreamLevel Generator & Tile Painter */}
          {v.mode === "dream-level" && (
            <>
              <div className="foundry-card rounded-xl p-4 space-y-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-amber">
                  DreamLevel Generator
                </div>
                <div className="flex gap-2">
                  <input
                    id="nexus-dream-prompt"
                    name="nexus-dream-prompt"
                    aria-label="DreamLevel biome prompt"
                    value={promptInput}
                    onChange={(e) => setPromptInput(e.target.value)}
                    placeholder="e.g. Frost Spire, Solar Ruins…"
                    className="flex-1 rounded-lg border border-white/15 bg-foundry-bg px-3 py-1.5 text-xs text-foundry-ink focus:border-foundry-amber focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onAction({ type: "regenerate", prompt: promptInput });
                      setPromptInput("");
                    }}
                    className="rounded-lg bg-foundry-amber px-3 py-1.5 text-xs font-bold text-foundry-bg"
                  >
                    Forge
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(BIOME_STYLES).map(([id, b]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onAction({ type: "regenerate", biome: id })}
                      className={`rounded border px-2 py-1 font-mono text-[10px] ${
                        v.biome === id
                          ? "border-foundry-amber bg-foundry-amber/15 text-amber-200"
                          : "border-white/10 text-foundry-dim hover:text-foundry-ink"
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="foundry-card rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-foundry-teal">
                    Live Tile Painter
                  </span>
                  {editBrush && (
                    <button onClick={() => setEditBrush(null)} className="font-mono text-[10px] text-foundry-signal">
                      Stop Painting
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {EDIT_TOOLS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setEditBrush((cur) => (cur === t ? null : t))}
                      className={`rounded border px-2 py-1 font-mono text-[10px] uppercase ${
                        editBrush === t
                          ? "border-foundry-amber bg-foundry-amber text-foundry-bg font-bold"
                          : "border-white/10 bg-foundry-bg text-slate-300"
                      }`}
                    >
                      <NexusSprite kind={t} className="h-3.5 w-3.5 inline-block mr-1 align-text-bottom" />{t}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2 pt-2 border-t border-white/[0.07]">
                  <button
                    type="button"
                    onClick={openJsonPanel}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-white/15 py-1.5 font-mono text-[10px] text-foundry-ink hover:border-foundry-amber"
                  >
                    <Upload className="h-3 w-3" /> Import JSON
                  </button>
                  <button
                    type="button"
                    onClick={copyExportJson}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-white/15 py-1.5 font-mono text-[10px] text-foundry-teal hover:border-foundry-teal"
                  >
                    <Download className="h-3 w-3" /> Copy JSON
                  </button>
                </div>
                {jsonOpen && (
                  <div className="space-y-2 pt-2">
                    <textarea
                      id="nexus-level-json"
                      name="nexus-level-json"
                      aria-label="Custom level JSON"
                      rows={7}
                      value={jsonDraft}
                      onChange={(e) => setJsonDraft(e.target.value)}
                      className="w-full rounded border border-white/15 bg-foundry-bg p-2 font-mono text-[10px] text-teal-200"
                    />
                    {jsonErr && <div className="text-[11px] text-foundry-signal">{jsonErr}</div>}
                    <button
                      type="button"
                      onClick={applyImportJson}
                      className="w-full rounded bg-foundry-amber py-1.5 text-xs font-bold text-foundry-bg"
                    >
                      Validate &amp; Load Level
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {/* CodeArena Safe Bot Programmer */}
          {v.mode === "code-arena" && (
            <div className="foundry-card rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-foundry-amber">
                  <Bot className="h-3.5 w-3.5" /> Safe Bot Queue (0 eval)
                </span>
                <span className="font-mono text-[10px] text-foundry-dim">{v.botProgram.length}/12</span>
              </div>

              <select
                value={v.rivalStrategy}
                onChange={(e) => onAction({ type: "set_program", program: v.botProgram, rivalStrategy: e.target.value })}
                aria-label="Select rival AI strategy"
                className="w-full rounded border border-white/15 bg-foundry-bg px-2.5 py-1.5 font-mono text-xs text-foundry-ink"
              >
                <option value="cautious-guard">Rival: cautious-guard</option>
                <option value="greedy-seeker">Rival: greedy-seeker</option>
                <option value="blitz-runner">Rival: blitz-runner</option>
              </select>

              <div className="flex flex-wrap gap-1">
                {(v.allowedBotOps ?? []).map((op: string) => (
                  <button
                    key={op}
                    type="button"
                    onClick={() => appendOp(op)}
                    className="rounded border border-white/10 bg-foundry-bg px-2 py-1 font-mono text-[10px] text-teal-200 hover:border-foundry-amber"
                  >
                    + {op}
                  </button>
                ))}
              </div>

              <div className="space-y-1 max-h-40 overflow-y-auto rounded bg-foundry-bg p-2">
                {v.botProgram.map((op: string, i: number) => (
                  <div key={i} className="flex items-center justify-between rounded bg-white/[0.04] px-2 py-1 font-mono text-[11px]">
                    <span className="text-foundry-ink">
                      <span className="text-foundry-dim mr-2">{i + 1}.</span>
                      {op}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeOp(i)}
                      aria-label={`Remove instruction ${i + 1}`}
                      className="text-foundry-dim hover:text-foundry-signal"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={() => onAction({ type: "run_bot_duel" })}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-foundry-amber py-2.5 text-xs font-bold uppercase text-foundry-bg hover:brightness-110"
              >
                <Play className="h-3.5 w-3.5 fill-current" /> Run Bot Duel
              </button>

              {lastFrame && (
                <div className="rounded border border-white/10 bg-foundry-bg p-2.5 text-[11px] font-mono space-y-1">
                  <div className="flex justify-between">
                    <span className="text-foundry-amber">Your Bot (B1): {lastFrame.playerScore}</span>
                    <span className="text-foundry-signal">AI Rival: {lastFrame.rivalScore}</span>
                  </div>
                  <div className="max-h-28 overflow-y-auto text-[10px] text-foundry-dim space-y-0.5 pt-1 border-t border-white/[0.06]">
                    {v.lastTrace.map((f: any) => (
                      <div key={f.tick}>
                        T{f.tick}: {f.note}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Standings (always helpful, especially in WatchParty) */}
          <div className="foundry-card rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-foundry-dim">
              <span>Arena Standings</span>
              <span className="inline-flex items-center gap-1"><Shield className="h-3 w-3 text-foundry-teal" /> Server Auth</span>
            </div>
            <div className="space-y-1.5">
              {Object.values(v.players ?? {})
                .sort((a: any, b: any) => b.score - a.score)
                .map((p: any, i: number) => (
                  <div key={p.id} className="flex items-center justify-between rounded bg-foundry-bg px-2.5 py-1.5 text-xs">
                    <span className={p.id === myPlayerId ? "font-bold text-foundry-amber" : "text-slate-300"}>
                      #{i + 1} {p.id === myPlayerId ? "You" : p.id.slice(0, 6)}
                    </span>
                    <span className="font-mono font-bold text-foundry-ink">{p.score} pts</span>
                  </div>
                ))}
            </div>
          </div>

          {/* Legend */}
          <div className="foundry-card rounded-xl p-4 font-mono text-[10px] text-foundry-dim grid grid-cols-2 gap-y-1">
            <span className="text-teal-300">◆ Gem (+100)</span>
            <span className="text-amber-200">✦ Beacon (+75)</span>
            <span className="text-amber-300">⚷ Key (+120)</span>
            <span className="text-emerald-300">◎ Portal (+200)</span>
            <span className="text-rose-300">▲ Hazard (-20 HP)</span>
            <span>WASD / Arrows</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
