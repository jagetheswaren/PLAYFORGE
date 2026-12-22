import { useEffect } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, HelpCircle, MessageSquare, RotateCcw } from "lucide-react";
import type { SessionSnapshotUI } from "../lib/api";

interface Props {
  session: SessionSnapshotUI;
  myPlayerId: string;
  submitting: boolean;
  onAction: (action: unknown) => void;
  onRestart?: () => void;
}

/** Pixel Quest — Torch-Lit Procedural Exploration */
export function PixelQuestRenderer({ session, myPlayerId, submitting, onAction, onRestart }: Props) {
  const v = session.view;
  const score = session.scores[myPlayerId] ?? v.score ?? 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (v.won || v.failed || submitting) return;
      const map: Record<string, string> = { ArrowUp: "N", ArrowDown: "S", ArrowLeft: "W", ArrowRight: "E", w: "N", s: "S", a: "W", d: "E" };
      if (map[e.key]) {
        e.preventDefault();
        onAction({ type: "move", dir: map[e.key] });
      } else if (e.key === "e" || e.key === " ") {
        e.preventDefault();
        onAction({ type: "interact" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [v, submitting, onAction]);

  const tileColor: Record<string, string> = {
    fog: "bg-[#070A09] border-[#0C1210]",
    floor: "bg-[#15241B] border-white/[0.03]",
    wall: "bg-[#2C3530] border-[#3B4740]",
    water: "bg-[#13293E] border-[#1D405F]",
    hazard: "bg-[#401619] border-foundry-signal/60 text-rose-300",
    key: "bg-foundry-amber/25 border-foundry-amber text-amber-200",
    relic: "bg-violet-500/25 border-violet-300 text-violet-200",
    potion: "bg-emerald-500/20 border-emerald-400 text-emerald-300",
    npc: "bg-foundry-teal/25 border-foundry-teal text-teal-100",
    portal: "bg-emerald-400/35 border-emerald-200 text-emerald-100",
  };
  const tileGlyph: Record<string, string> = {
    hazard: "!", key: "K", relic: "◆", potion: "+", npc: "?", portal: "◎",
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_290px]">
      <div className="rounded-2xl border border-emerald-500/20 bg-[#0B120E] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap justify-between gap-2 border-b border-white/[0.07] pb-3 font-mono text-xs text-foundry-muted">
          <span className="text-emerald-300">SEED {v.seed}</span>
          <span>HP <strong className="text-foundry-ink">{v.player.hp}/{v.player.maxHp}</strong> · Relics <strong className="text-violet-300">{v.relicsCollected}/{v.relicsRequired}</strong> · Key {v.hasKey ? "✓" : "—"}</span>
        </div>

        <div className="mx-auto grid gap-0.5 rounded-xl bg-black/60 p-2 border border-white/[0.06]" style={{ gridTemplateColumns: `repeat(${v.width}, minmax(0, 1fr))`, maxWidth: 440 }}>
          {(v.tiles ?? []).flatMap((row: string[], y: number) =>
            row.map((tile: string, x: number) => {
              const isP = v.player.x === x && v.player.y === y;
              return (
                <div key={`${x}-${y}`} className={`aspect-square rounded-[3px] border flex items-center justify-center font-mono text-[11px] font-bold ${isP ? "bg-foundry-amber text-slate-950 border-amber-100 shadow-[0_0_10px_rgba(232,163,61,0.55)]" : tileColor[tile] ?? "bg-foundry-bg"}`}>
                  {isP ? "@" : tileGlyph[tile] ?? ""}
                </div>
              );
            })
          )}
        </div>

        <div className="flex flex-wrap justify-center gap-3 font-mono text-[10px] text-foundry-dim">
          <span>@ You</span><span>K Key</span><span>◆ Relic</span><span>? NPC</span><span>+ Potion</span><span>! Hazard</span><span>◎ Portal</span>
        </div>

        <div className="flex flex-col items-center gap-1.5 pt-1">
          <button disabled={submitting || v.won || v.failed} onClick={() => onAction({ type: "move", dir: "N" })} aria-label="Move North" className="rounded-lg border border-white/15 bg-foundry-elevated p-2.5 text-foundry-ink hover:border-emerald-400"><ArrowUp className="h-4 w-4" /></button>
          <div className="flex gap-1.5">
            <button disabled={submitting || v.won || v.failed} onClick={() => onAction({ type: "move", dir: "W" })} aria-label="Move West" className="rounded-lg border border-white/15 bg-foundry-elevated p-2.5 text-foundry-ink hover:border-emerald-400"><ArrowLeft className="h-4 w-4" /></button>
            <button disabled={submitting || v.won || v.failed} onClick={() => onAction({ type: "interact" })} aria-label="Interact" className="rounded-lg border border-foundry-teal/40 bg-foundry-teal/15 px-3 py-2 text-foundry-teal hover:bg-foundry-teal/25"><MessageSquare className="h-4 w-4" /></button>
            <button disabled={submitting || v.won || v.failed} onClick={() => onAction({ type: "move", dir: "S" })} aria-label="Move South" className="rounded-lg border border-white/15 bg-foundry-elevated p-2.5 text-foundry-ink hover:border-emerald-400"><ArrowDown className="h-4 w-4" /></button>
            <button disabled={submitting || v.won || v.failed} onClick={() => onAction({ type: "move", dir: "E" })} aria-label="Move East" className="rounded-lg border border-white/15 bg-foundry-elevated p-2.5 text-foundry-ink hover:border-emerald-400"><ArrowRight className="h-4 w-4" /></button>
          </div>
        </div>
      </div>

      <aside className="foundry-card rounded-xl p-5 space-y-3 text-xs">
        <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-dim">Expedition Satchel</div>
        <div className="font-poster text-3xl font-bold text-foundry-ink">Score: {score}</div>
        <div className="rounded-lg bg-foundry-bg p-3 text-slate-200">{v.lastFeedback}</div>
        {v.npcDialogue && <div className="border-l-2 border-foundry-teal bg-foundry-teal/10 p-3 text-teal-100">{v.npcDialogue}</div>}
        <ul className="space-y-1 text-foundry-muted">{(v.questLog ?? []).map((q: string, i: number) => <li key={i}>• {q}</li>)}</ul>
        {(v.won || v.failed) && onRestart && <button onClick={onRestart} className="w-full rounded-lg bg-foundry-amber py-2 text-xs font-bold text-foundry-bg"><RotateCcw className="inline h-3.5 w-3.5 mr-1" /> New Seeded World</button>}
      </aside>
    </div>
  );
}

/** Kingdom Builder — Warm Stone & Amber Realm Chronicle */
export function KingdomBuilderRenderer({ session, myPlayerId, submitting, onAction, onRestart }: Props) {
  const v = session.view;
  const r = v.resources;
  const score = session.scores[myPlayerId] ?? v.score ?? 0;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-amber-500/20 bg-[#14120D] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2 font-mono text-xs">
          <span className="rounded-md bg-emerald-500/15 border border-emerald-500/25 px-3 py-1.5 text-emerald-200">Food {r.food}</span>
          <span className="rounded-md bg-foundry-amber/15 border border-foundry-amber/30 px-3 py-1.5 text-amber-200">Gold {r.gold}</span>
          <span className="rounded-md bg-white/[0.06] border border-white/10 px-3 py-1.5 text-foundry-ink">Stone {r.stone}</span>
          <span className="rounded-md bg-violet-500/15 border border-violet-400/25 px-3 py-1.5 text-violet-200">Morale {r.morale}</span>
          <span className="rounded-md bg-foundry-teal/15 border border-foundry-teal/25 px-3 py-1.5 text-teal-200">Pop {r.population}/{r.populationCap}</span>
        </div>
        <div className="font-mono text-xs text-foundry-muted">Turn <strong className="text-foundry-ink">{v.turn}/{v.maxTurns}</strong> · Score <strong className="text-foundry-amber">{score}</strong></div>
      </div>

      {v.lastFeedback && <div className="border-l-2 border-foundry-amber bg-foundry-amber/[0.07] px-4 py-2 text-sm text-amber-100">{v.lastFeedback}</div>}

      {v.activeEvent && (
        <div className="rounded-2xl border border-foundry-amber/50 bg-[#1D170C] p-6 space-y-3">
          <div className="font-mono text-[11px] uppercase tracking-widest text-foundry-amber">Royal Decree Required</div>
          <h3 className="font-poster text-3xl font-bold uppercase text-foundry-ink">{v.activeEvent.title}</h3>
          <p className="text-sm text-slate-200">{v.activeEvent.description}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            {v.activeEvent.choices.map((c: any, idx: number) => (
              <button key={idx} disabled={submitting} onClick={() => onAction({ type: "resolve_event", choiceIndex: idx })} className="rounded-lg bg-foundry-amber px-4 py-2 text-xs font-bold text-foundry-bg hover:brightness-110">
                {c.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(v.buildingCatalog ?? []).map((b: any) => (
          <div key={b.id} className="foundry-card rounded-xl p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-poster text-xl font-bold uppercase text-foundry-ink">{b.name}</span>
                <span className="font-mono text-xs text-foundry-amber">Lv.{b.level}/{b.maxLevel}</span>
              </div>
              <p className="mt-1 text-xs text-foundry-muted">{b.effect}</p>
              {b.cost && <div className="mt-2 font-mono text-[11px] text-amber-200/90">{Object.entries(b.cost).map(([k, val]) => `${val} ${k}`).join(" · ")}</div>}
            </div>
            <button disabled={submitting || !b.canBuild || v.won || v.failed} onClick={() => onAction({ type: "build", building: b.id })} className="w-full rounded-lg bg-white/[0.08] py-2 text-xs font-bold uppercase tracking-wider text-foundry-ink hover:bg-foundry-amber hover:text-foundry-bg disabled:opacity-35 transition">
              {b.level >= b.maxLevel ? "Completed" : b.level === 0 ? "Build" : "Upgrade"}
            </button>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2.5">
        {!v.won && !v.failed ? (
          <>
            <button disabled={submitting || Boolean(v.activeEvent)} onClick={() => onAction({ type: "end_turn" })} className="rounded-lg bg-foundry-amber px-6 py-2.5 text-sm font-bold text-foundry-bg disabled:opacity-40">End Turn →</button>
            <button disabled={submitting} onClick={() => onAction({ type: "feast" })} className="rounded-lg border border-white/15 px-4 py-2.5 text-sm font-semibold text-foundry-ink hover:border-foundry-amber">Hold Feast (-20 Food, +12 Morale)</button>
          </>
        ) : onRestart ? (
          <button onClick={onRestart} className="rounded-lg bg-foundry-amber px-6 py-2.5 text-sm font-bold text-foundry-bg">{v.won ? "Realm Victorious — New Run" : "Realm Fell — Restart"}</button>
        ) : null}
      </div>
    </div>
  );
}

/** Echo Detective — Neo-Noir Evidence Board & Timeline */
export function EchoDetectiveRenderer({ session, myPlayerId, submitting, onAction, onRestart }: Props) {
  const v = session.view;
  const score = session.scores[myPlayerId] ?? v.score ?? 0;

  return (
    <div className="space-y-5">
      <div className="foundry-card foundry-paper-dots rounded-2xl p-6 flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-2xl">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-foundry-signal">Noir Archive</div>
          <h2 className="mt-1 font-poster text-3xl font-bold uppercase text-foundry-ink">{v.title}</h2>
          <p className="mt-1 text-sm text-foundry-muted">{v.briefing}</p>
        </div>
        <div className="font-mono text-xs text-foundry-muted">
          Attempts <strong className="text-foundry-ink">{v.attempts}/{v.maxAttempts}</strong> · Score <strong className="text-foundry-amber">{score}</strong>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="foundry-card rounded-xl p-5 space-y-3">
          <h3 className="font-poster text-xl font-bold uppercase text-foundry-ink">Witness Statements</h3>
          <p className="text-xs text-foundry-dim">Select the statement that contradicts physical evidence.</p>
          {(v.statements ?? []).map((s: any) => (
            <button key={s.id} disabled={v.solved || v.failed || submitting} onClick={() => onAction({ type: "flag_contradiction", statementId: s.id })}
              className={`w-full rounded-lg border p-3.5 text-left text-xs transition ${v.flaggedContradictionId === s.id ? "border-foundry-signal bg-foundry-signal/15 text-rose-100" : "border-white/[0.08] bg-foundry-bg text-slate-200 hover:border-white/25"}`}>
              <div className="font-semibold text-foundry-ink flex justify-between">
                <span>{s.speaker}</span>
                {v.flaggedContradictionId === s.id && <span className="font-mono text-[10px] text-foundry-signal">FLAGGED</span>}
              </div>
              <p className="mt-1 text-foundry-muted">{s.claim}</p>
            </button>
          ))}

          <h3 className="pt-3 font-poster text-xl font-bold uppercase text-foundry-ink">Physical Evidence</h3>
          {(v.evidence ?? []).map((e: any) => (
            <div key={e.id} className="border-l-2 border-foundry-teal bg-foundry-teal/[0.06] px-3.5 py-2.5 text-xs">
              <div className="font-mono font-semibold text-foundry-teal">{e.title}</div>
              <p className="mt-0.5 text-slate-200">{e.detail}</p>
            </div>
          ))}
        </div>

        <div className="foundry-card rounded-xl p-5 space-y-5">
          <div>
            <h3 className="font-poster text-xl font-bold uppercase text-foundry-ink">Chronological Timeline</h3>
            <div className="mt-2.5 space-y-2">
              {(v.timelineOrder ?? []).map((eid: string, idx: number) => {
                const ev = (v.timelineEvents ?? []).find((t: any) => t.id === eid);
                return (
                  <div key={eid} className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-foundry-bg px-3 py-2.5 text-xs">
                    <span className="text-slate-200"><strong className="font-mono text-foundry-amber mr-2">{idx + 1}.</strong>{ev?.label ?? eid}</span>
                    <div className="flex gap-1">
                      <button disabled={idx === 0 || submitting || v.solved || v.failed} onClick={() => onAction({ type: "move_timeline_event", eventId: eid, direction: "up" })} aria-label="Move event up" className="rounded border border-white/10 p-1 hover:border-foundry-amber disabled:opacity-30"><ArrowUp className="h-3 w-3" /></button>
                      <button disabled={idx === v.timelineOrder.length - 1 || submitting || v.solved || v.failed} onClick={() => onAction({ type: "move_timeline_event", eventId: eid, direction: "down" })} aria-label="Move event down" className="rounded border border-white/10 p-1 hover:border-foundry-amber disabled:opacity-30"><ArrowDown className="h-3 w-3" /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="font-poster text-xl font-bold uppercase text-foundry-ink">Accuse Suspect</h3>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(v.suspects ?? []).map((s: any) => (
                <button key={s.id} disabled={submitting || v.solved || v.failed} onClick={() => onAction({ type: "accuse", suspectId: s.id })}
                  className={`rounded-lg border px-3 py-2 text-xs font-bold ${v.accusedSuspectId === s.id ? "border-foundry-amber bg-foundry-amber/20 text-amber-200" : "border-white/10 bg-foundry-bg text-foundry-ink hover:border-white/30"}`}>
                  {s.name}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-lg bg-foundry-bg p-3 text-xs text-slate-200">{v.lastFeedback}</div>
          {v.revealedHints?.length > 0 && <ul className="space-y-1 text-xs text-amber-200">{v.revealedHints.map((h: string, i: number) => <li key={i}>• {h}</li>)}</ul>}

          <div className="flex flex-wrap gap-2">
            {!v.solved && !v.failed ? (
              <>
                <button disabled={submitting} onClick={() => onAction({ type: "submit_case" })} className="rounded-lg bg-foundry-signal px-5 py-2.5 text-sm font-bold text-white hover:brightness-110">Submit Case</button>
                <button disabled={submitting} onClick={() => onAction({ type: "hint" })} className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-4 py-2.5 text-xs font-semibold text-foundry-amber hover:bg-white/5"><HelpCircle className="h-3.5 w-3.5" /> Lead (-35)</button>
              </>
            ) : onRestart ? (
              <button onClick={onRestart} className="rounded-lg bg-foundry-amber px-5 py-2.5 text-sm font-bold text-foundry-bg">New Case</button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
