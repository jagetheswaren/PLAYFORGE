import { useEffect } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ExternalLink, RotateCcw, Undo2 } from "lucide-react";
import type { SessionSnapshotUI } from "../lib/api";

interface RendererProps {
  session: SessionSnapshotUI;
  myPlayerId: string;
  submitting: boolean;
  onAction: (action: unknown) => void;
  onRestart?: () => void;
}

function tileStyle(val: number): string {
  if (val === 0) return "bg-[#12161D] border-white/[0.04] text-transparent";
  if (val === 2) return "bg-[#1E2430] border-white/10 text-slate-100";
  if (val === 4) return "bg-[#262E3C] border-white/15 text-slate-50";
  if (val === 8) return "bg-[#4A3219] border-amber-500/40 text-amber-200";
  if (val === 16) return "bg-[#6A3E18] border-amber-400/50 text-amber-100";
  if (val === 32) return "bg-[#8F4221] border-orange-400/60 text-orange-50";
  if (val === 64) return "bg-[#B53D2C] border-rose-400/60 text-white";
  if (val === 128) return "bg-[#1B4B4B] border-teal-400/60 text-teal-100";
  if (val === 256) return "bg-[#1E5E59] border-teal-300/70 text-teal-50";
  if (val === 512) return "bg-[#8E651A] border-amber-300/70 text-amber-50";
  if (val === 1024) return "bg-[#B7821E] border-amber-200/80 text-white";
  return "bg-[#E8A33D] border-amber-100 text-[#0B0D10] shadow-[0_0_24px_rgba(232,163,61,0.35)]";
}

/** Fusion 2048 — Rebuilt from MIT gabrielecirulli/2048 (pinned SHA 478b6ec) */
export function Fusion2048Renderer({ session, myPlayerId, submitting, onAction, onRestart }: RendererProps) {
  const v = session.view;
  const score = session.scores[myPlayerId] ?? v.score ?? 0;
  const size: number = v.size ?? 4;
  const grid: number[][] = v.grid ?? [];
  const ended = Boolean(v.failed || (v.won && session.outcome.status !== "ongoing"));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (submitting || ended) return;
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") return;
      const map: Record<string, "U" | "D" | "L" | "R"> = {
        ArrowUp: "U",
        w: "U",
        W: "U",
        ArrowDown: "D",
        s: "D",
        S: "D",
        ArrowLeft: "L",
        a: "L",
        A: "L",
        ArrowRight: "R",
        d: "R",
        D: "R",
      };
      const dir = map[e.key];
      if (dir) {
        e.preventDefault();
        onAction({ type: "move", dir });
      } else if ((e.key === "z" || e.key === "Z") && v.canUndo) {
        e.preventDefault();
        onAction({ type: "undo" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [submitting, ended, v.canUndo, onAction]);

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
      <div className="foundry-card rounded-2xl p-5 sm:p-7">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-foundry-amber">
              GitHub Remix · {size}×{size} Grid · Target {v.target}
            </div>
            <h2 className="mt-0.5 font-poster text-3xl font-bold uppercase text-foundry-ink">
              Fusion 2048
            </h2>
          </div>
          <div className="flex items-center gap-2 font-mono text-xs">
            <div className="rounded-lg border border-white/10 bg-foundry-bg px-3 py-1.5 text-center">
              <div className="text-[9px] uppercase text-foundry-dim">Score</div>
              <div className="text-base font-bold text-foundry-amber">{score}</div>
            </div>
            <div className="rounded-lg border border-white/10 bg-foundry-bg px-3 py-1.5 text-center">
              <div className="text-[9px] uppercase text-foundry-dim">Best</div>
              <div className="text-base font-bold text-foundry-teal">{v.bestTile}</div>
            </div>
            <div className="rounded-lg border border-white/10 bg-foundry-bg px-3 py-1.5 text-center">
              <div className="text-[9px] uppercase text-foundry-dim">Moves</div>
              <div className="text-base font-bold text-foundry-ink">{v.moves}</div>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-[440px]">
          <div
            className="grid gap-2.5 rounded-xl border border-white/10 bg-[#0A0D12] p-3"
            style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
            role="grid"
            aria-label={`Fusion 2048 ${size} by ${size} board`}
          >
            {grid.flatMap((row, r) =>
              row.map((val, c) => (
                <div
                  key={`${r}-${c}`}
                  role="gridcell"
                  className={`flex aspect-square items-center justify-center rounded-lg border font-poster font-extrabold transition-colors duration-150 ${
                    size >= 5 ? "text-xl sm:text-2xl" : "text-2xl sm:text-3xl"
                  } ${tileStyle(val)}`}
                >
                  {val > 0 ? val : ""}
                </div>
              ))
            )}
          </div>

          {v.lastFeedback && (
            <div className="mt-3 text-center font-mono text-xs text-foundry-teal">{v.lastFeedback}</div>
          )}

          {/* Action / Touch Controls */}
          {!ended ? (
            <div className="mt-5 flex flex-col items-center gap-3">
              <div className="grid grid-cols-3 gap-2">
                <div />
                <button
                  type="button"
                  aria-label="Slide up"
                  disabled={submitting}
                  onClick={() => onAction({ type: "move", dir: "U" })}
                  className="flex h-11 w-14 items-center justify-center rounded-lg border border-white/10 bg-foundry-elevated text-foundry-ink transition hover:border-foundry-amber disabled:opacity-40"
                >
                  <ArrowUp className="h-5 w-5" />
                </button>
                <div />
                <button
                  type="button"
                  aria-label="Slide left"
                  disabled={submitting}
                  onClick={() => onAction({ type: "move", dir: "L" })}
                  className="flex h-11 w-14 items-center justify-center rounded-lg border border-white/10 bg-foundry-elevated text-foundry-ink transition hover:border-foundry-amber disabled:opacity-40"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Slide down"
                  disabled={submitting}
                  onClick={() => onAction({ type: "move", dir: "D" })}
                  className="flex h-11 w-14 items-center justify-center rounded-lg border border-white/10 bg-foundry-elevated text-foundry-ink transition hover:border-foundry-amber disabled:opacity-40"
                >
                  <ArrowDown className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Slide right"
                  disabled={submitting}
                  onClick={() => onAction({ type: "move", dir: "R" })}
                  className="flex h-11 w-14 items-center justify-center rounded-lg border border-white/10 bg-foundry-elevated text-foundry-ink transition hover:border-foundry-amber disabled:opacity-40"
                >
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={submitting || !v.canUndo}
                  onClick={() => onAction({ type: "undo" })}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-semibold text-foundry-ink transition hover:border-foundry-amber disabled:opacity-40"
                >
                  <Undo2 className="h-3.5 w-3.5 text-foundry-amber" /> Undo (Z)
                </button>
                {onRestart && (
                  <button
                    type="button"
                    onClick={onRestart}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-semibold text-foundry-muted transition hover:text-foundry-ink"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset Board
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-5 rounded-xl border border-foundry-amber/40 bg-foundry-amber/[0.08] p-5 text-center">
              <div className="font-poster text-3xl font-bold uppercase text-foundry-ink">
                {v.won ? `Reached ${v.target}!` : "Grid Locked"}
              </div>
              <p className="mt-1 text-sm text-amber-100">
                Score {score} · Best tile {v.bestTile} · {v.moves} moves
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {v.won && !v.failed && (
                  <button
                    type="button"
                    onClick={() => onAction({ type: "continue" })}
                    className="rounded-lg border border-foundry-teal/50 bg-foundry-teal/15 px-4 py-2 text-xs font-bold uppercase text-teal-200 hover:bg-foundry-teal/25"
                  >
                    Keep Playing
                  </button>
                )}
                {v.canUndo && (
                  <button
                    type="button"
                    onClick={() => onAction({ type: "undo" })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-4 py-2 text-xs font-semibold text-foundry-ink"
                  >
                    <Undo2 className="h-3.5 w-3.5" /> Undo Last Move
                  </button>
                )}
                {onRestart && (
                  <button
                    type="button"
                    onClick={onRestart}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-foundry-amber px-4 py-2 text-xs font-bold text-foundry-bg"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> New Run
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <aside className="space-y-4">
        <div className="foundry-card rounded-xl p-5 text-xs text-foundry-muted space-y-2.5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-amber">Controls</div>
          <p>Use <strong className="text-foundry-ink">Arrow keys</strong>, <strong className="text-foundry-ink">WASD</strong>, or the directional pad. Press <strong className="text-foundry-ink">Z</strong> to undo (up to 15 steps).</p>
          <div className="border-t border-white/[0.07] pt-2.5">
            <div className="font-mono text-[10px] uppercase text-foundry-teal">SMS / WhatsApp Commands</div>
            <pre className="mt-1.5 rounded bg-foundry-bg p-2.5 font-mono text-[11px] text-teal-200">
{`PLAY fusion-2048
L / R / U / D
UNDO`}
            </pre>
          </div>
        </div>

        <div className="foundry-card rounded-xl p-5 text-xs text-foundry-muted space-y-2">
          <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-amber">
            Open-Source Attribution
          </div>
          <p className="leading-relaxed">
            Rebuilt onto <code className="text-foundry-teal">@playforge/game-engine</code> from{" "}
            <strong className="text-foundry-ink">gabrielecirulli/2048</strong> ({v.attribution?.license ?? "MIT"} License,{" "}
            © 2014 {v.attribution?.author ?? "Gabriele Cirulli"}).
          </p>
          <div
            className="rounded bg-foundry-bg px-2 py-1 font-mono text-[10px] text-foundry-dim truncate"
            title={v.attribution?.pinnedSha ?? "478b6ec346e3787f589e4af751378d06ded4cbbc"}
          >
            SHA: {(v.attribution?.pinnedSha ?? "478b6ec346e3787f589e4af751378d06ded4cbbc").slice(0, 12)}
          </div>
          <a
            href={v.attribution?.originalRepo ?? "https://github.com/gabrielecirulli/2048"}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 pt-1 font-mono text-[11px] text-foundry-amber hover:underline"
          >
            Original GitHub Repo <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </aside>
    </div>
  );
}
