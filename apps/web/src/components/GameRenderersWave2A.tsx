import { useEffect, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, HelpCircle, Play, RotateCcw, Terminal, Undo2 } from "lucide-react";
import type { SessionSnapshotUI } from "../lib/api";

interface Props {
  session: SessionSnapshotUI;
  myPlayerId: string;
  submitting: boolean;
  onAction: (action: unknown) => void;
  onRestart?: () => void;
}

/** Brain Circuit — Ceramic PCB Memory & Pattern Matrix */
export function BrainCircuitRenderer({ session, myPlayerId, submitting, onAction, onRestart }: Props) {
  const v = session.view;
  const score = session.scores[myPlayerId] ?? v.score ?? 0;

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-teal-500/20 bg-[#0D1315] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-black/30 px-6 py-3.5 font-mono text-xs">
        <span className="text-foundry-teal uppercase tracking-wider">Stage {v.level}/{v.totalLevels} · {v.challengeType}</span>
        <span className="text-foundry-muted">
          Lives <strong className="text-foundry-ink">{v.lives}/{v.maxLives}</strong> · Streak <strong className="text-foundry-amber">{v.streak}</strong> · Score <strong className="text-foundry-ink">{score}</strong>
        </span>
      </div>

      <div className="p-6 sm:p-8 space-y-5">
        <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
          <div className="h-full bg-foundry-teal transition-all duration-300" style={{ width: `${Math.round((v.level / Math.max(1, v.totalLevels)) * 100)}%` }} />
        </div>

        {v.lastFeedback && (
          <div className="border-l-2 border-foundry-teal bg-foundry-teal/[0.07] px-4 py-2 text-sm text-teal-100">{v.lastFeedback}</div>
        )}

        {v.completed || v.failed ? (
          <div className="text-center py-6">
            <div className="font-poster text-4xl font-bold uppercase text-foundry-ink">{v.completed ? "Circuit Mastered" : "Signal Overloaded"}</div>
            <p className="mt-1 text-foundry-muted">Final Score: {score} pts</p>
            {onRestart && <button onClick={onRestart} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-foundry-amber px-5 py-2.5 text-sm font-bold text-foundry-bg"><RotateCcw className="h-4 w-4" /> Play Again</button>}
          </div>
        ) : v.levelCleared ? (
          <div className="text-center py-6">
            <div className="font-poster text-3xl font-bold uppercase text-emerald-300">Stage {v.level} Verified</div>
            <button disabled={submitting} onClick={() => onAction({ type: "next_level" })} className="mt-4 rounded-lg bg-foundry-teal px-6 py-2.5 text-sm font-bold text-slate-950">Next Stage →</button>
          </div>
        ) : v.challengeType === "matrix" ? (
          <div className="space-y-6 text-center">
            <div className="text-sm text-foundry-muted">
              {v.phase === "memorize" ? "Study the energized ceramic pads, then lock in recall mode." : "Select the exact pads that were energized."}
            </div>
            <div className="mx-auto grid gap-2.5 p-4 rounded-xl bg-black/40 border border-white/[0.07]" style={{ gridTemplateColumns: `repeat(${v.gridSize}, minmax(0, 1fr))`, maxWidth: v.gridSize * 78 }}>
              {Array.from({ length: v.gridSize * v.gridSize }).map((_, idx) => {
                const lit = v.phase === "memorize" && v.memorizePattern?.includes(idx);
                const sel = v.phase === "recall" && v.selectedCells?.includes(idx);
                return (
                  <button
                    key={idx}
                    disabled={submitting || v.phase !== "recall"}
                    onClick={() => onAction({ type: "toggle_cell", index: idx })}
                    aria-label={`Grid pad ${idx + 1}`}
                    className={`aspect-square rounded-lg border-2 transition ${
                      lit ? "border-teal-200 bg-foundry-teal shadow-[0_0_18px_rgba(78,196,182,0.5)]"
                        : sel ? "border-foundry-amber bg-foundry-amber/75"
                        : "border-white/10 bg-[#182124] hover:border-foundry-teal/60"
                    }`}
                  />
                );
              })}
            </div>
            {v.phase === "memorize" ? (
              <button disabled={submitting} onClick={() => onAction({ type: "start_recall" })} className="rounded-lg bg-foundry-teal px-6 py-2.5 text-sm font-bold text-slate-950">Ready — Start Recall</button>
            ) : (
              <button disabled={submitting} onClick={() => onAction({ type: "submit_matrix" })} className="rounded-lg bg-foundry-amber px-6 py-2.5 text-sm font-bold text-foundry-bg">Verify Circuit</button>
            )}
          </div>
        ) : v.challengeType === "sequence" ? (
          <div className="space-y-5 text-center">
            <div className="rounded-lg bg-black/40 border border-white/[0.07] px-4 py-3 font-mono text-sm text-foundry-teal">
              {v.phase === "memorize"
                ? `SEQUENCE: ${(v.memorizePattern ?? []).map((n: number) => n + 1).join("  →  ")}`
                : `INPUT (${v.recallSequence?.length ?? 0}/${v.sequenceLength}): ${(v.recallSequence ?? []).map((n: number) => n + 1).join("  →  ")}`}
            </div>
            <div className="mx-auto grid max-w-md grid-cols-3 gap-2.5">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  disabled={submitting || v.phase !== "recall"}
                  onClick={() => onAction({ type: "press_node", node: n })}
                  className="h-16 rounded-lg border-b-4 border-black/60 bg-[#182124] font-poster text-2xl font-bold text-foundry-teal transition hover:bg-[#1F2B2F] active:translate-y-0.5 disabled:opacity-45"
                >
                  {n + 1}
                </button>
              ))}
            </div>
            {v.phase === "memorize" && (
              <button disabled={submitting} onClick={() => onAction({ type: "start_recall" })} className="rounded-lg bg-foundry-teal px-6 py-2.5 text-sm font-bold text-slate-950">Ready — Repeat Sequence</button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-white/10 bg-black/40 p-6 text-center font-mono text-2xl text-foundry-ink">{v.patternPrompt}</div>
            <div className="grid grid-cols-2 gap-2.5">
              {(v.patternOptions ?? []).map((opt: string, i: number) => (
                <button key={i} disabled={submitting} onClick={() => onAction({ type: "answer_pattern", optionIndex: i })} className="rounded-lg border border-white/10 bg-[#182124] py-3.5 font-mono text-sm font-bold text-foundry-ink hover:border-foundry-teal">
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** TimeLoop — Temporal Ring Chamber with Rule-Mutation Banners */
export function TimeLoopRenderer({ session, myPlayerId, submitting, onAction, onRestart }: Props) {
  const v = session.view;
  const score = session.scores[myPlayerId] ?? 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (v.won || v.failed || v.levelCleared || submitting) return;
      const map: Record<string, string> = { ArrowUp: "N", ArrowDown: "S", ArrowLeft: "W", ArrowRight: "E", w: "N", s: "S", a: "W", d: "E" };
      const dir = map[e.key];
      if (dir) {
        e.preventDefault();
        onAction({ type: "move", dir });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [v, submitting, onAction]);

  const has = (list: any[] = [], x: number, y: number) => list.some((p) => p.x === x && p.y === y);
  const inverted = v.activeRule === "INVERTED_CONTROLS";

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_290px]">
      <div className="rounded-2xl border border-violet-400/20 bg-[#100E16] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
          <div>
            <h2 className="font-poster text-2xl font-bold uppercase text-foundry-ink">{v.levelTitle}</h2>
            <div className={`font-mono text-xs ${inverted ? "text-foundry-signal" : "text-violet-300"}`}>
              [{v.activeRule}] {v.ruleDescription}
            </div>
          </div>
          <span className="rounded border border-white/10 bg-black/40 px-2.5 py-1 font-mono text-xs text-foundry-ink">
            Loop {v.loopNumber}/{v.maxLoops} · Steps {v.stepsLeft}
          </span>
        </div>

        <div className="mx-auto grid gap-1.5 rounded-xl bg-black/40 p-3 border border-white/[0.07]" style={{ gridTemplateColumns: `repeat(${v.gridSize}, minmax(0, 1fr))`, maxWidth: 360 }}>
          {Array.from({ length: v.gridSize * v.gridSize }).map((_, idx) => {
            const x = idx % v.gridSize;
            const y = Math.floor(idx / v.gridSize);
            const isPlayer = v.player.x === x && v.player.y === y;
            const isWall = has(v.walls, x, y);
            const isExit = v.exit.x === x && v.exit.y === y;
            const isBeacon = has(v.beacons, x, y) && !v.collectedBeacons?.includes(`${x},${y}`);
            const isSwitch = has(v.switches, x, y);
            const gate = (v.gates ?? []).find((g: any) => g.x === x && g.y === y);
            const isEcho = (v.echoes ?? []).some((e: any) => e.currentPos?.x === x && e.currentPos?.y === y);
            return (
              <div key={idx} className={`aspect-square rounded-md border flex items-center justify-center font-mono text-xs font-bold ${
                isWall ? "bg-slate-800/90 border-slate-700 text-slate-600"
                  : isPlayer ? "bg-foundry-amber border-amber-200 text-slate-950"
                  : isExit ? "bg-emerald-500/25 border-emerald-400 text-emerald-200"
                  : gate ? (gate.open ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-300" : "bg-foundry-signal/30 border-foundry-signal text-rose-200")
                  : isEcho ? "bg-violet-500/35 border-violet-300 text-violet-100"
                  : isBeacon ? "bg-amber-400/25 border-foundry-amber text-amber-200"
                  : isSwitch ? "bg-violet-500/15 border-violet-400/50 text-violet-300"
                  : "bg-[#15121D] border-white/[0.04]"
              }`}>
                {isPlayer ? "P" : isExit ? "EX" : isEcho ? "E" : isBeacon ? "★" : isSwitch ? "S" : gate ? (gate.open ? "·" : "G") : ""}
              </div>
            );
          })}
        </div>

        <div className="flex flex-col items-center gap-1.5 pt-1">
          <button disabled={submitting || v.won || v.failed || v.levelCleared} onClick={() => onAction({ type: "move", dir: "N" })} aria-label="Move North" className="rounded-lg border border-white/15 bg-foundry-elevated p-2.5 text-foundry-ink hover:border-foundry-amber"><ArrowUp className="h-4 w-4" /></button>
          <div className="flex gap-1.5">
            <button disabled={submitting || v.won || v.failed || v.levelCleared} onClick={() => onAction({ type: "move", dir: "W" })} aria-label="Move West" className="rounded-lg border border-white/15 bg-foundry-elevated p-2.5 text-foundry-ink hover:border-foundry-amber"><ArrowLeft className="h-4 w-4" /></button>
            <button disabled={submitting || v.won || v.failed || v.levelCleared} onClick={() => onAction({ type: "move", dir: "S" })} aria-label="Move South" className="rounded-lg border border-white/15 bg-foundry-elevated p-2.5 text-foundry-ink hover:border-foundry-amber"><ArrowDown className="h-4 w-4" /></button>
            <button disabled={submitting || v.won || v.failed || v.levelCleared} onClick={() => onAction({ type: "move", dir: "E" })} aria-label="Move East" className="rounded-lg border border-white/15 bg-foundry-elevated p-2.5 text-foundry-ink hover:border-foundry-amber"><ArrowRight className="h-4 w-4" /></button>
          </div>
        </div>
      </div>

      <aside className="foundry-card rounded-xl p-5 space-y-3 text-xs">
        <div className="font-mono uppercase text-foundry-dim">Temporal Controls</div>
        <div className="rounded-lg bg-foundry-bg p-3 font-mono text-slate-200">{v.lastFeedback}</div>
        <div className="flex justify-between text-foundry-muted">
          <span>Score: <strong className="text-foundry-amber">{score}</strong></span>
          <span>Active Echoes: {v.echoes?.length ?? 0}</span>
        </div>
        <button disabled={!v.canUndo || submitting} onClick={() => onAction({ type: "undo" })} className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 py-2 font-semibold text-foundry-ink disabled:opacity-40"><Undo2 className="h-3.5 w-3.5" /> Rewind Step</button>
        {!v.won && !v.failed && !v.levelCleared && (
          <button disabled={submitting} onClick={() => onAction({ type: "trigger_loop" })} className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-violet-600 py-2 font-semibold text-white hover:bg-violet-500"><RotateCcw className="h-3.5 w-3.5" /> Trigger Next Loop</button>
        )}
        {v.levelCleared && !v.won && (
          <button disabled={submitting} onClick={() => onAction({ type: "next_level" })} className="w-full rounded-lg bg-foundry-amber py-2 font-bold text-foundry-bg">Next Chamber →</button>
        )}
        {(v.won || v.failed) && onRestart && (
          <button onClick={onRestart} className="w-full rounded-lg bg-foundry-amber py-2 font-bold text-foundry-bg">{v.won ? "Replay TimeLoop" : "Try Again"}</button>
        )}
      </aside>
    </div>
  );
}

/** Code Dungeon — IDE Command Editor & Safe VM Visualizer */
export function CodeDungeonRenderer({ session, myPlayerId, submitting, onAction, onRestart }: Props) {
  const v = session.view;
  const [code, setCode] = useState(v.program ?? "");
  const score = session.scores[myPlayerId] ?? 0;

  useEffect(() => {
    setCode(v.program ?? "");
  }, [v.levelIndex]);

  const has = (list: any[] = [], x: number, y: number) => list.some((p) => p.x === x && p.y === y);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="rounded-2xl border border-emerald-500/20 bg-[#0A110F] p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <h2 className="font-poster text-2xl font-bold uppercase text-foundry-ink">{v.levelTitle}</h2>
          <span className="font-mono text-xs text-emerald-300">LVL {v.levelIndex + 1}/{v.totalLevels} · {score} pts</span>
        </div>
        <p className="text-sm text-slate-300">{v.brief}</p>

        <div className="mx-auto grid gap-1 rounded-xl bg-black/50 p-3 border border-emerald-500/15" style={{ gridTemplateColumns: `repeat(${v.gridSize}, minmax(0, 1fr))`, maxWidth: 340 }}>
          {Array.from({ length: v.gridSize * v.gridSize }).map((_, idx) => {
            const x = idx % v.gridSize;
            const y = Math.floor(idx / v.gridSize);
            const isPlayer = v.player.x === x && v.player.y === y;
            const isWall = has(v.walls, x, y);
            const isGem = has(v.gems, x, y);
            const isKey = has(v.keys, x, y);
            const isGate = has(v.gates, x, y);
            const isExit = v.exit.x === x && v.exit.y === y;
            return (
              <div key={idx} className={`aspect-square rounded border flex items-center justify-center font-mono text-xs font-bold ${
                isWall ? "bg-slate-800 border-slate-700"
                  : isPlayer ? "bg-emerald-400 border-emerald-200 text-slate-950"
                  : isExit ? "bg-foundry-teal/30 border-foundry-teal text-teal-100"
                  : isGem ? "bg-foundry-amber/25 border-foundry-amber text-amber-200"
                  : isKey ? "bg-violet-500/25 border-violet-400 text-violet-200"
                  : isGate ? "bg-foundry-signal/25 border-foundry-signal text-rose-200"
                  : "bg-[#0E1714] border-white/[0.04]"
              }`}>
                {isPlayer ? v.player.dir : isExit ? "EX" : isGem ? "◆" : isKey ? "K" : isGate ? "G" : ""}
              </div>
            );
          })}
        </div>

        <div className="rounded-lg bg-black/40 border border-white/[0.07] p-3 font-mono text-xs text-slate-200">{v.lastFeedback}</div>
        {v.hintText && <div className="border-l-2 border-foundry-amber bg-foundry-amber/10 p-3 text-xs text-amber-100">{v.hintText}</div>}
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#0D1014] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between border-b border-white/[0.08] bg-black/40 px-4 py-2.5 font-mono text-[11px] text-foundry-muted">
          <span className="inline-flex items-center gap-1.5 text-emerald-300"><Terminal className="h-3.5 w-3.5" /> bot.pfscript</span>
          <span>Max {v.maxCommands} cmds · Safe VM</span>
        </div>
        <div className="flex flex-wrap gap-1 border-b border-white/[0.06] bg-black/25 px-4 py-2 font-mono text-[10px] text-foundry-dim">
          {[
            { label: "MOVE", snippet: "MOVE" },
            { label: "LEFT", snippet: "LEFT" },
            { label: "RIGHT", snippet: "RIGHT" },
            { label: "COLLECT", snippet: "COLLECT" },
            { label: "OPEN", snippet: "OPEN" },
            { label: "REPEAT", snippet: "REPEAT 3 {\n  MOVE\n}" },
            { label: "IF GEM", snippet: "IF GEM {\n  COLLECT\n}" },
          ].map((tok) => (
            <button
              key={tok.label}
              type="button"
              onClick={() => setCode((prev: string) => (prev.trim() ? `${prev.trimEnd()}\n${tok.snippet}` : tok.snippet))}
              title={`Insert ${tok.label}`}
              className="rounded border border-white/10 bg-white/[0.04] px-2 py-0.5 text-emerald-200 transition hover:border-emerald-400/60 hover:bg-emerald-500/15"
            >
              + {tok.label}
            </button>
          ))}
        </div>
        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          rows={10}
          spellCheck={false}
          aria-label="Command VM Editor"
          className="w-full flex-1 bg-[#080B0E] p-4 font-mono text-xs leading-relaxed text-emerald-200 focus:outline-none"
        />
        <div className="border-t border-white/[0.08] p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <button disabled={submitting || v.won || v.failed} onClick={() => onAction({ type: "run_program", program: code })} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300"><Play className="h-3.5 w-3.5 fill-current" /> Run VM</button>
            <button disabled={submitting} onClick={() => onAction({ type: "hint" })} className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-2 text-xs text-foundry-amber hover:bg-white/5"><HelpCircle className="h-3.5 w-3.5" /> Hint</button>
            {v.levelCleared && !v.won && <button disabled={submitting} onClick={() => onAction({ type: "next_level" })} className="rounded-lg bg-foundry-amber px-4 py-2 text-xs font-bold text-foundry-bg">Next Stage →</button>}
            {(v.won || v.failed) && onRestart && <button onClick={onRestart} className="rounded-lg bg-foundry-amber px-4 py-2 text-xs font-bold text-foundry-bg">Restart</button>}
          </div>
          {v.executionTrace?.length > 0 && (
            <div className="max-h-36 overflow-y-auto rounded-lg bg-black/50 p-3 font-mono text-[11px] text-slate-300 space-y-0.5">
              {v.executionTrace.slice(0, 40).map((t: any, i: number) => (
                <div key={i}>#{t.step} L{t.line} <span className="text-emerald-300">{t.cmd}</span> → ({t.x},{t.y}) {t.dir} {t.event && <span className="text-foundry-amber">[{t.event}]</span>}</div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
