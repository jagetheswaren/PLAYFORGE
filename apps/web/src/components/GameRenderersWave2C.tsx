import { useState } from "react";
import { HelpCircle, KeyRound, Lock, RotateCcw, Shield, Zap } from "lucide-react";
import type { SessionSnapshotUI } from "../lib/api";

interface Props {
  session: SessionSnapshotUI;
  myPlayerId: string;
  submitting: boolean;
  onAction: (action: unknown) => void;
  onRestart?: () => void;
}

/** Escape Protocol — Industrial Containment Bulkhead */
export function EscapeProtocolRenderer({ session, myPlayerId, submitting, onAction, onRestart }: Props) {
  const v = session.view;
  const [codeInputs, setCodeInputs] = useState<Record<string, string>>({});
  const [selectedA, setSelectedA] = useState("");
  const score = session.scores[myPlayerId] ?? v.score ?? 0;

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_290px]">
      <div className="rounded-2xl border border-rose-500/25 bg-[#140E10] overflow-hidden">
        <div className="h-2 foundry-hazard-stripe border-b border-rose-500/25" />
        <div className="p-6 space-y-5">
          <div className="flex flex-wrap justify-between gap-2 border-b border-white/[0.08] pb-3">
            <div>
              <div className="font-mono text-[11px] text-foundry-signal uppercase tracking-wider">Bulkhead {v.stageIndex + 1} / {v.totalStages}</div>
              <h2 className="font-poster text-3xl font-bold uppercase text-foundry-ink">{v.stageTitle}</h2>
            </div>
            <div className="font-mono text-xs text-foundry-muted self-end">
              Integrity <strong className="text-foundry-signal">{v.integrity}/{v.maxIntegrity}</strong> · Score <strong className="text-foundry-ink">{score}</strong>
            </div>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">{v.stageBrief}</p>

          <div className="grid gap-3 sm:grid-cols-2">
            {(v.objects ?? []).map((obj: any) => (
              <div key={obj.id} className="rounded-xl border border-white/10 bg-black/35 p-4 space-y-2.5">
                <div className="font-display font-bold text-foundry-ink text-sm">{obj.name}</div>
                <p className="text-xs text-foundry-muted">{obj.description}</p>
                <div className="flex flex-wrap gap-1.5">
                  <button disabled={submitting || v.escaped || v.failed} onClick={() => onAction({ type: "inspect", targetId: obj.id })} className="rounded-md bg-white/10 px-3 py-1.5 text-xs font-semibold text-foundry-teal hover:bg-foundry-teal/20">
                    {obj.inspected ? "Inspect Again" : "Inspect"}
                  </button>
                  {(v.inventory ?? []).map((it: any) => (
                    <button key={it.id} disabled={submitting} onClick={() => onAction({ type: "use_item", itemId: it.id, targetId: obj.id })} className="rounded-md border border-foundry-amber/35 bg-foundry-amber/10 px-2 py-1 font-mono text-[10px] text-amber-200">
                      Use {it.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {v.valves?.length > 0 && (
            <div className="rounded-xl border border-foundry-teal/25 bg-foundry-teal/[0.06] p-4 space-y-2">
              <div className="font-mono text-[11px] uppercase tracking-wider text-foundry-teal">Linked Pressure Valves</div>
              <div className="flex gap-2.5">
                {v.valves.map((val: number, idx: number) => (
                  <button key={idx} disabled={submitting || v.escaped || v.failed} onClick={() => onAction({ type: "toggle_valve", index: idx })}
                    className={`flex-1 rounded-lg border-b-4 py-3 font-mono text-sm font-bold transition active:translate-y-0.5 ${val === 1 ? "border-emerald-700 bg-emerald-500/25 text-emerald-200" : "border-black bg-foundry-bg text-foundry-dim"}`}>
                    V{idx + 1}: {val === 1 ? "OPEN" : "SHUT"}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(v.locks ?? []).map((lock: any) => (
            <div key={lock.id} className="rounded-xl border border-white/10 bg-black/35 p-4 flex flex-wrap items-center gap-3">
              <Lock className={`h-4 w-4 ${lock.unlocked ? "text-emerald-400" : "text-foundry-signal"}`} />
              <span className="text-sm font-semibold text-foundry-ink flex-1">{lock.label}</span>
              {!lock.unlocked ? (
                <>
                  <input
                    value={codeInputs[lock.id] ?? ""}
                    onChange={(e) => setCodeInputs((p) => ({ ...p, [lock.id]: e.target.value.toUpperCase() }))}
                    placeholder={lock.placeholder ?? "CODE"}
                    className="w-32 rounded-md border border-white/15 bg-foundry-bg px-3 py-1.5 font-mono text-xs tracking-widest text-foundry-ink"
                  />
                  <button disabled={submitting} onClick={() => onAction({ type: "submit_code", lockId: lock.id, code: codeInputs[lock.id] ?? "" })} className="rounded-md bg-foundry-signal px-3.5 py-1.5 text-xs font-bold text-white">Unlock</button>
                </>
              ) : <span className="font-mono text-xs text-emerald-300">RELEASED</span>}
            </div>
          ))}

          {(v.escaped || v.failed) && onRestart && (
            <button onClick={onRestart} className="inline-flex items-center gap-2 rounded-lg bg-foundry-amber px-5 py-2.5 text-sm font-bold text-foundry-bg"><RotateCcw className="h-4 w-4" /> {v.escaped ? "Protocol Cleared — Replay" : "Retry Protocol"}</button>
          )}
        </div>
      </div>

      <aside className="space-y-4">
        <div className="foundry-card rounded-xl p-5 space-y-2.5 text-xs">
          <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-dim">Satchel (Select 2 to Combine)</div>
          <div className="flex flex-wrap gap-1.5">
            {v.inventory?.length ? v.inventory.map((it: any) => (
              <button key={it.id} onClick={() => {
                if (!selectedA) setSelectedA(it.id);
                else if (selectedA === it.id) setSelectedA("");
                else { onAction({ type: "combine", itemA: selectedA, itemB: it.id }); setSelectedA(""); }
              }} className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 ${selectedA === it.id ? "border-foundry-teal bg-foundry-teal/20 text-teal-100" : "border-foundry-amber/35 bg-foundry-amber/10 text-amber-200"}`}>
                <KeyRound className="h-3 w-3" /> {it.name}
              </button>
            )) : <span className="text-foundry-dim">No items held</span>}
          </div>
          <button disabled={submitting} onClick={() => onAction({ type: "hint" })} className="inline-flex items-center gap-1 rounded-md border border-white/15 px-3 py-1.5 text-foundry-amber hover:bg-white/5"><HelpCircle className="h-3 w-3" /> Hint</button>
        </div>
        <div className="foundry-card rounded-xl p-5 space-y-2 text-xs">
          <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-dim">Decoded Clues</div>
          {(v.discoveredClues ?? []).map((c: any) => <div key={c.id} className="rounded bg-foundry-bg p-2.5 text-teal-100">{c.text}</div>)}
        </div>
        <div className="foundry-card rounded-xl p-5 space-y-1.5 text-[11px] max-h-48 overflow-y-auto">
          <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-dim">Radio Feed</div>
          {(v.eventFeed ?? []).slice(-8).map((e: any, i: number) => <div key={i} className="text-foundry-muted">• {e.message}</div>)}
        </div>
      </aside>
    </div>
  );
}

/** Infinite Cards — Tactile Tabletop Arena */
export function InfiniteCardsRenderer({ session, myPlayerId, submitting, onAction, onRestart }: Props) {
  const v = session.view;
  const score = session.scores[myPlayerId] ?? v.score ?? 0;

  return (
    <div className="rounded-2xl border border-white/10 bg-[#120E14] p-5 sm:p-7 space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-black/35 p-5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-teal">Commander (You)</div>
          <div className="mt-1 font-poster text-4xl font-bold text-foundry-ink">HP {v.player.hp} <span className="text-xl text-foundry-dim">/ {v.player.maxHp}</span></div>
          <div className="mt-2.5 flex gap-4 font-mono text-xs">
            <span className="inline-flex items-center gap-1 text-foundry-teal"><Shield className="h-3.5 w-3.5" /> Block {v.player.block}</span>
            <span className="inline-flex items-center gap-1 text-foundry-amber"><Zap className="h-3.5 w-3.5" /> Energy {v.player.energy}/{v.player.maxEnergy}</span>
          </div>
        </div>
        <div className="rounded-xl border border-rose-500/35 bg-rose-950/20 p-5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-rose-300">{v.enemy.name}</div>
          <div className="mt-1 font-poster text-4xl font-bold text-foundry-ink">HP {v.enemy.hp} <span className="text-xl text-foundry-dim">/ {v.enemy.maxHp}</span></div>
          <div className="mt-2.5 font-mono text-xs text-rose-200">
            Block {v.enemy.block} · Telegraphed: <strong className="uppercase">{v.enemy.intent?.label || `${v.enemy.intent?.type} (${v.enemy.intent?.value})`}</strong>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/40 border border-white/[0.06] px-4 py-2 font-mono text-xs text-foundry-muted">
        <span>Turn {v.turn} · Draw Pile {v.drawCount} · Discard {v.discardCount} · Score {score}</span>
        <span className="text-foundry-ink">{v.lastFeedback}</span>
      </div>

      {v.won || v.failed ? (
        <div className="rounded-xl border border-foundry-amber/40 bg-foundry-amber/[0.08] p-8 text-center">
          <div className="font-poster text-4xl font-bold uppercase text-foundry-ink">{v.won ? "Core Shattered" : "Defeated"}</div>
          {onRestart && <button onClick={onRestart} className="mt-4 rounded-lg bg-foundry-amber px-6 py-2.5 text-sm font-bold text-foundry-bg">Play Again</button>}
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {(v.hand ?? []).map((card: any) => {
              const playable = card.cost <= v.player.energy;
              const stats: Array<{ label: string; cls: string }> = [];
              if (card.damage > 0) stats.push({ label: `${card.damage} DMG`, cls: "bg-rose-500/20 text-rose-200 border-rose-500/35" });
              if (card.block > 0) stats.push({ label: `${card.block} BLK`, cls: "bg-sky-500/20 text-sky-200 border-sky-500/35" });
              if (card.heal > 0) stats.push({ label: `+${card.heal} HP`, cls: "bg-emerald-500/20 text-emerald-200 border-emerald-500/35" });
              if (card.draw > 0) stats.push({ label: `DRAW ${card.draw}`, cls: "bg-violet-500/20 text-violet-200 border-violet-400/35" });
              if (card.energyGain > 0) stats.push({ label: `+${card.energyGain} ENR`, cls: "bg-amber-400/20 text-amber-200 border-amber-400/35" });
              return (
                <button
                  key={card.instanceId}
                  disabled={!playable || submitting}
                  onClick={() => onAction({ type: "play_card", cardInstanceId: card.instanceId })}
                  className={`flex min-h-[188px] flex-col justify-between rounded-xl border-2 p-4 text-left transition ${
                    playable
                      ? card.rarity === "epic"
                        ? "border-amber-400/55 bg-[#201822] hover:border-foundry-amber hover:-translate-y-1.5"
                        : card.rarity === "rare"
                        ? "border-violet-400/45 bg-[#1B1624] hover:border-foundry-amber hover:-translate-y-1.5"
                        : "border-white/20 bg-[#1B1620] hover:border-foundry-amber hover:-translate-y-1.5"
                      : "border-white/[0.06] bg-[#141118] opacity-45"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-foundry-amber font-bold text-foundry-bg">{card.cost}</span>
                      <span className="uppercase text-[10px] tracking-wider text-foundry-dim">{card.rarity}</span>
                    </div>
                    <div className="mt-3 font-poster text-xl font-bold uppercase tracking-wide text-foundry-ink leading-tight">{card.name}</div>
                    {stats.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {stats.map((st) => (
                          <span key={st.label} className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${st.cls}`}>
                            {st.label}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <p className="mt-3 text-[11px] leading-snug text-slate-300">{card.comboText}</p>
                </button>
              );
            })}
          </div>
          <div className="flex justify-end">
            <button disabled={submitting} onClick={() => onAction({ type: "end_turn" })} className="rounded-lg bg-foundry-amber px-6 py-2.5 text-sm font-bold text-foundry-bg hover:brightness-110">
              End Turn →
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/** Quiz Arena — Broadcast Stage */
export function QuizArenaRenderer({ session, myPlayerId, submitting, onAction, onRestart }: Props) {
  const v = session.view;
  const q = v.currentQuestion;
  const score = session.scores[myPlayerId] ?? v.scores?.[myPlayerId] ?? 0;
  const answered = v.myAnswerIndex !== null && v.myAnswerIndex !== undefined;
  const pct = Math.round((Math.min(v.questionIndex, v.totalQuestions) / Math.max(1, v.totalQuestions)) * 100);

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-sky-400/20 bg-[#0D131D] overflow-hidden">
      <div className="h-1.5 bg-white/[0.06]">
        <div className="h-full bg-sky-400 transition-all duration-300" style={{ width: `${pct}%` }} />
      </div>
      <div className="p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap justify-between gap-2 font-mono text-xs text-foundry-muted">
          <span className="text-sky-300 uppercase">{v.category} · Q{Math.min(v.questionIndex + 1, v.totalQuestions)}/{v.totalQuestions}</span>
          <span>Score <strong className="text-foundry-ink">{score}</strong> · Streak <strong className="text-foundry-amber">{v.streaks?.[myPlayerId] ?? 0}</strong></span>
        </div>

        {v.lastReveal && (
          <div className="border-l-2 border-emerald-400 bg-emerald-500/10 p-3.5 text-xs text-emerald-100">
            Correct Answer: <strong>{v.lastReveal.correctOption}</strong> — {v.lastReveal.explanation}
          </div>
        )}

        {v.finished ? (
          <div className="text-center py-6 space-y-4">
            <div className="font-poster text-4xl font-bold uppercase text-foundry-ink">Final Standings</div>
            <div className="space-y-1.5 text-sm">
              {Object.entries(session.scores).sort((a, b) => b[1] - a[1]).map(([pid, sc]) => (
                <div key={pid} className="flex justify-between rounded-lg bg-black/40 px-4 py-2.5">
                  <span className={pid === myPlayerId ? "text-foundry-amber font-bold" : "text-foundry-muted"}>{pid === myPlayerId ? "You" : pid.slice(0, 8)}</span>
                  <span className="font-mono font-bold text-foundry-ink">{sc} pts</span>
                </div>
              ))}
            </div>
            {onRestart && <button onClick={onRestart} className="rounded-lg bg-foundry-amber px-6 py-2.5 text-sm font-bold text-foundry-bg">Play Again</button>}
          </div>
        ) : q ? (
          <>
            <h2 className="font-display text-2xl font-bold text-foundry-ink">{q.prompt}</h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {q.options.map((opt: string, idx: number) => (
                <button
                  key={idx}
                  disabled={submitting || answered}
                  onClick={() => onAction({ type: "answer", optionIndex: idx })}
                  className={`flex items-center gap-3 rounded-lg border px-4 py-3.5 text-left text-sm transition ${
                    v.myAnswerIndex === idx
                      ? "border-sky-400 bg-sky-400/20 text-white"
                      : "border-white/10 bg-[#141D2B] text-foundry-ink hover:border-sky-400/70"
                  }`}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-black/40 font-mono text-xs font-bold text-sky-300">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span>{opt}</span>
                </button>
              ))}
            </div>
            {answered && session.playerIds.length > 1 && (
              <div className="font-mono text-xs text-foundry-muted">
                Answered: {v.answeredPlayerIds?.length ?? 0} / {session.playerIds.length}
              </div>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
