import { lazy, Suspense, useEffect, useState } from "react";
import {
  Check,
  ChevronRight,
  HelpCircle,
  KeyRound,
  Lock,
  Radio,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import type { SessionSnapshotUI } from "../lib/api";

// Code-split Wave 2 game renderers so the main entry bundle stays lean and fast.
const BrainCircuitRenderer = lazy(() =>
  import("./GameRenderersWave2A").then((m) => ({ default: m.BrainCircuitRenderer }))
);
const TimeLoopRenderer = lazy(() =>
  import("./GameRenderersWave2A").then((m) => ({ default: m.TimeLoopRenderer }))
);
const CodeDungeonRenderer = lazy(() =>
  import("./GameRenderersWave2A").then((m) => ({ default: m.CodeDungeonRenderer }))
);
const PixelQuestRenderer = lazy(() =>
  import("./GameRenderersWave2B").then((m) => ({ default: m.PixelQuestRenderer }))
);
const KingdomBuilderRenderer = lazy(() =>
  import("./GameRenderersWave2B").then((m) => ({ default: m.KingdomBuilderRenderer }))
);
const EchoDetectiveRenderer = lazy(() =>
  import("./GameRenderersWave2B").then((m) => ({ default: m.EchoDetectiveRenderer }))
);
const EscapeProtocolRenderer = lazy(() =>
  import("./GameRenderersWave2C").then((m) => ({ default: m.EscapeProtocolRenderer }))
);
const InfiniteCardsRenderer = lazy(() =>
  import("./GameRenderersWave2C").then((m) => ({ default: m.InfiniteCardsRenderer }))
);
const QuizArenaRenderer = lazy(() =>
  import("./GameRenderersWave2C").then((m) => ({ default: m.QuizArenaRenderer }))
);
const BlueprintRenderer = lazy(() =>
  import("./BlueprintRenderer").then((m) => ({ default: m.BlueprintRenderer }))
);
const Fusion2048Renderer = lazy(() =>
  import("./Fusion2048Renderer").then((m) => ({ default: m.Fusion2048Renderer }))
);
const NexusArenaRenderer = lazy(() =>
  import("./NexusArenaRenderer").then((m) => ({ default: m.NexusArenaRenderer }))
);
const NexusFrontierRenderer = lazy(() =>
  import("./NexusFrontierRenderer").then((m) => ({ default: m.NexusFrontierRenderer }))
);
const NexusFrontier3DRenderer = lazy(() =>
  import("./NexusFrontier3DRenderer").then((m) => ({ default: m.NexusFrontier3DRenderer }))
);

interface RendererProps {
  session: SessionSnapshotUI;
  myPlayerId: string;
  submitting: boolean;
  onAction: (action: unknown) => void;
  onRestart?: () => void;
}

function RendererFallback() {
  return (
    <div className="foundry-card rounded-2xl p-12 text-center">
      <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-white/15 border-t-foundry-amber" />
      <p className="mt-3 font-mono text-xs uppercase tracking-widest text-foundry-dim">Loading game module…</p>
    </div>
  );
}

export function GameRuntimeRenderer(props: RendererProps) {
  const runtime = props.session.view?.runtime;
  if (runtime === "story") return <StoryRenderer {...props} />;
  if (runtime === "mystery-grid") return <MysteryGridRenderer {...props} />;
  if (runtime === "word-wars") return <WordWarsRenderer {...props} />;
  if (runtime === "hangman") return <HangmanRenderer {...props} />;
  if (runtime === "trivia") return <TriviaRenderer {...props} />;

  return (
    <Suspense fallback={<RendererFallback />}>
      {runtime === "brain-circuit" && <BrainCircuitRenderer {...props} />}
      {runtime === "timeloop" && <TimeLoopRenderer {...props} />}
      {runtime === "code-dungeon" && <CodeDungeonRenderer {...props} />}
      {runtime === "pixel-quest" && <PixelQuestRenderer {...props} />}
      {runtime === "kingdom-builder" && <KingdomBuilderRenderer {...props} />}
      {runtime === "echo-detective" && <EchoDetectiveRenderer {...props} />}
      {runtime === "escape-protocol" && <EscapeProtocolRenderer {...props} />}
      {runtime === "infinite-cards" && <InfiniteCardsRenderer {...props} />}
      {runtime === "quiz-arena" && <QuizArenaRenderer {...props} />}
      {runtime === "blueprint" && <BlueprintRenderer {...props} />}
      {runtime === "fusion-2048" && <Fusion2048Renderer {...props} />}
      {runtime === "nexus-arena" && <NexusArenaRenderer {...props} />}
      {runtime === "nexus-frontier" && <NexusFrontierRenderer {...props} />}
      {runtime === "nexus-frontier-3d" && <NexusFrontier3DRenderer {...props} />}
      {![
        "brain-circuit",
        "timeloop",
        "code-dungeon",
        "pixel-quest",
        "kingdom-builder",
        "echo-detective",
        "escape-protocol",
        "infinite-cards",
        "quiz-arena",
        "blueprint",
        "fusion-2048",
        "nexus-arena",
        "nexus-frontier",
        "nexus-frontier-3d",
      ].includes(runtime) && (
        <div className="foundry-card rounded-2xl p-6 font-mono text-xs text-slate-300">
          <pre className="overflow-auto">{JSON.stringify(props.session.view, null, 2)}</pre>
        </div>
      )}
    </Suspense>
  );
}

/** StoryVerse — Cinematic Atmospheric Reader with keyboard 1–6 shortcuts */
function StoryRenderer({ session, myPlayerId, submitting, onAction, onRestart }: RendererProps) {
  const v = session.view;
  const score = session.scores[myPlayerId] ?? 0;
  const hpPct = Math.max(0, Math.min(100, Math.round((v.hp / v.maxHp) * 100)));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (v.node.isEnding || submitting || session.outcome.status !== "ongoing") return;
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") return;
      const idx = Number.parseInt(e.key, 10) - 1;
      const ch = v.choices[idx];
      if (ch && !ch.locked) onAction({ type: "choose", choiceId: ch.id });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [v, submitting, session.outcome.status, onAction]);

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
      <article className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#10141B]">
        <div className="relative h-36 sm:h-44 overflow-hidden border-b border-white/[0.08]">
          <img
            src="/covers/storyverse.jpg"
            alt=""
            className="h-full w-full object-cover opacity-55"
            aria-hidden="true"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#10141B] via-[#10141B]/50 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-2 px-6 pb-4 sm:px-8">
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-foundry-teal">
              {v.node.location}
            </span>
            <span className="rounded bg-black/60 px-2.5 py-0.5 font-mono text-[11px] text-foundry-muted border border-white/10">
              Chapter {v.visitedCount} / {v.totalNodes}
            </span>
          </div>
        </div>

        <div className="p-6 sm:p-9">
          <h2 className="font-poster text-3xl sm:text-4xl font-bold uppercase tracking-tight text-foundry-ink">
            {v.node.title}
          </h2>
          <p className="mt-4 max-w-[66ch] text-[16px] leading-[1.75] text-slate-200">
            {v.node.body}
          </p>

          {v.lastFeedback && (
            <div className="mt-6 border-l-2 border-foundry-teal bg-foundry-teal/[0.07] px-4 py-2 text-sm text-teal-100">
              {v.lastFeedback}
            </div>
          )}

          {!v.node.isEnding ? (
            <div className="mt-8 space-y-2.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-foundry-dim">
                Decision — press 1–{v.choices.length} or click
              </div>
              {v.choices.map((c: any, idx: number) => (
                <button
                  key={c.id}
                  disabled={c.locked || submitting || session.outcome.status !== "ongoing"}
                  onClick={() => onAction({ type: "choose", choiceId: c.id })}
                  className={`group flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition ${
                    c.locked
                      ? "cursor-not-allowed border-white/[0.05] bg-white/[0.015] text-foundry-dim"
                      : "border-white/10 bg-[#161B23] text-foundry-ink hover:border-foundry-amber/60 hover:bg-[#1C222D]"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border border-white/15 font-mono text-xs text-foundry-amber">
                      {idx + 1}
                    </span>
                    <div>
                      <div className="font-medium text-[15px]">{c.label}</div>
                      {c.locked && (
                        <div className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-foundry-amber">
                          <Lock className="h-3 w-3" /> Requires {c.requirement}
                        </div>
                      )}
                    </div>
                  </div>
                  {!c.locked && <ChevronRight className="h-4 w-4 shrink-0 text-foundry-dim group-hover:text-foundry-amber" />}
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-8 rounded-xl border border-foundry-amber/40 bg-foundry-amber/[0.08] p-6">
              <div className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-widest text-foundry-amber">
                <Sparkles className="h-4 w-4" />
                {v.node.endingType === "secret" ? "Secret True Ending" : `Ending: ${v.node.endingType ?? "Complete"}`}
              </div>
              <div className="mt-2 font-poster text-3xl font-bold text-foundry-ink">
                Final Score: {score} pts
              </div>
              {onRestart && (
                <button
                  onClick={onRestart}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-foundry-amber px-4 py-2 text-sm font-bold text-foundry-bg"
                >
                  <RotateCcw className="h-4 w-4" /> Explore Another Branch
                </button>
              )}
            </div>
          )}
        </div>
      </article>

      <aside className="space-y-4">
        <div className="foundry-card rounded-xl p-5">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase text-foundry-dim">
            <span>Suit Integrity</span>
            <span className={hpPct < 35 ? "text-foundry-signal" : "text-foundry-teal"}>{v.hp}/{v.maxHp}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className={`h-full transition-all duration-300 ${
                hpPct < 35 ? "bg-foundry-signal" : hpPct < 65 ? "bg-foundry-amber" : "bg-foundry-teal"
              }`}
              style={{ width: `${hpPct}%` }}
            />
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-white/[0.07] pt-3">
            <span className="font-mono text-[11px] uppercase text-foundry-dim">Score</span>
            <span className="font-poster text-2xl font-bold text-foundry-ink">{score}</span>
          </div>
        </div>

        <div className="foundry-card rounded-xl p-5 space-y-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-dim">Collected Artifacts</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {v.inventory?.length ? (
                v.inventory.map((item: string) => (
                  <span key={item} className="inline-flex items-center gap-1 rounded border border-foundry-amber/35 bg-foundry-amber/10 px-2 py-0.5 text-xs font-medium text-amber-200">
                    <KeyRound className="h-3 w-3" /> {item}
                  </span>
                ))
              ) : (
                <span className="text-xs text-foundry-dim">Empty satchel</span>
              )}
            </div>
          </div>
          <div className="border-t border-white/[0.06] pt-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-dim">Flags Logged</div>
            <div className="mt-2 flex flex-wrap gap-1">
              {v.flags?.length ? (
                v.flags.map((f: string) => (
                  <span key={f} className="rounded bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] text-foundry-teal">
                    {f}
                  </span>
                ))
              ) : (
                <span className="text-xs text-foundry-dim">None yet</span>
              )}
            </div>
          </div>
        </div>

        {v.historyLog?.length > 0 && (
          <div className="foundry-card rounded-xl p-5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-dim">Journal</div>
            <ul className="mt-2.5 max-h-44 space-y-1.5 overflow-y-auto text-xs text-foundry-muted">
              {v.historyLog.slice(-6).map((h: any, i: number) => (
                <li key={i} className="border-l border-foundry-amber/40 pl-2.5">{h.choiceLabel}</li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}

/** Mystery Grid — Noir Deduction Desk & Elimination Matrix */
function MysteryGridRenderer({ session, myPlayerId, submitting, onAction, onRestart }: RendererProps) {
  const v = session.view;
  const score = session.scores[myPlayerId] ?? 0;

  const cycleMark = (suspect: string, group: "room" | "tool", item: string) => {
    const key = `${suspect}::${group}::${item}`;
    const cur = v.marks[key] ?? "unknown";
    const next = cur === "unknown" ? "no" : cur === "no" ? "yes" : "unknown";
    onAction({ type: "mark", suspect, group, item, value: next });
  };

  return (
    <div className="space-y-5">
      <div className="foundry-card foundry-paper-dots rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-2xl">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-foundry-amber">Case File</div>
          <h2 className="mt-1 font-poster text-3xl font-bold uppercase text-foundry-ink">{v.title}</h2>
          <p className="mt-1 text-sm text-foundry-muted">{v.briefing}</p>
        </div>
        <div className="flex flex-wrap gap-2 font-mono text-xs">
          <span className="rounded-md border border-white/10 bg-foundry-bg px-3 py-1.5 text-foundry-ink">
            Submissions {v.attempts}/{v.maxAttempts}
          </span>
          <span className="rounded-md border border-foundry-amber/30 bg-foundry-amber/10 px-3 py-1.5 text-foundry-amber">
            Hints {v.hintsUsed}
          </span>
          <span className="rounded-md border border-foundry-teal/30 bg-foundry-teal/10 px-3 py-1.5 text-foundry-teal">
            Score {score}
          </span>
        </div>
      </div>

      {v.lastFeedback && (
        <div className="border-l-2 border-foundry-amber bg-foundry-amber/[0.07] px-4 py-2 text-sm text-amber-100">
          {v.lastFeedback}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.25fr_0.9fr]">
        <div className="foundry-card overflow-x-auto rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-poster text-xl font-bold uppercase text-foundry-ink">Deduction Matrix</h3>
            <span className="font-mono text-[11px] text-foundry-dim">Click cell: — → ✕ → ✓</span>
          </div>
          <table className="w-full min-w-[460px] border-collapse text-xs">
            <thead>
              <tr>
                <th className="p-2 text-left font-mono text-foundry-dim">Suspect</th>
                {v.rooms.map((r: string) => (
                  <th key={`r-${r}`} className="border-b border-foundry-teal/30 p-2 font-mono text-foundry-teal">{r}</th>
                ))}
                {v.tools.map((t: string) => (
                  <th key={`t-${t}`} className="border-b border-foundry-amber/30 p-2 font-mono text-foundry-amber">{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {v.suspects.map((s: string) => (
                <tr key={s} className="border-t border-white/[0.06]">
                  <td className="p-2.5 font-semibold text-foundry-ink whitespace-nowrap">{s}</td>
                  {v.rooms.map((r: string) => {
                    const m = v.marks[`${s}::room::${r}`] ?? "unknown";
                    return (
                      <td key={`${s}-${r}`} className="p-1 text-center">
                        <button
                          disabled={submitting || v.solved || v.failed}
                          onClick={() => cycleMark(s, "room", r)}
                          aria-label={`${s} in ${r}: ${m}`}
                          className={`mx-auto flex h-9 w-9 items-center justify-center rounded-md border transition ${
                            m === "yes" ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-300"
                              : m === "no" ? "border-foundry-signal/50 bg-foundry-signal/15 text-foundry-signal"
                              : "border-white/10 bg-foundry-bg hover:border-foundry-teal/50"
                          }`}
                        >
                          {m === "yes" ? <Check className="h-4 w-4" /> : m === "no" ? <X className="h-4 w-4" /> : ""}
                        </button>
                      </td>
                    );
                  })}
                  {v.tools.map((t: string) => {
                    const m = v.marks[`${s}::tool::${t}`] ?? "unknown";
                    return (
                      <td key={`${s}-${t}`} className="p-1 text-center">
                        <button
                          disabled={submitting || v.solved || v.failed}
                          onClick={() => cycleMark(s, "tool", t)}
                          aria-label={`${s} with ${t}: ${m}`}
                          className={`mx-auto flex h-9 w-9 items-center justify-center rounded-md border transition ${
                            m === "yes" ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-300"
                              : m === "no" ? "border-foundry-signal/50 bg-foundry-signal/15 text-foundry-signal"
                              : "border-white/10 bg-foundry-bg hover:border-foundry-amber/50"
                          }`}
                        >
                          {m === "yes" ? <Check className="h-4 w-4" /> : m === "no" ? <X className="h-4 w-4" /> : ""}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-6 border-t border-white/[0.08] pt-5">
            <h3 className="font-poster text-xl font-bold uppercase text-foundry-ink">Final Dossier</h3>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {v.suspects.map((s: string) => (
                <div key={s} className="rounded-lg border border-white/[0.08] bg-foundry-bg p-3 space-y-2">
                  <div className="text-sm font-semibold text-foundry-ink">{s}</div>
                  <select
                    disabled={submitting || v.solved || v.failed}
                    value={v.guesses[s]?.room ?? ""}
                    onChange={(e) => onAction({ type: "assign", suspect: s, room: e.target.value })}
                    className="w-full rounded border border-white/10 bg-foundry-surface px-2.5 py-1.5 text-xs text-foundry-ink"
                  >
                    <option value="">Room…</option>
                    {v.rooms.map((r: string) => <option key={r} value={r}>{r}</option>)}
                  </select>
                  <select
                    disabled={submitting || v.solved || v.failed}
                    value={v.guesses[s]?.tool ?? ""}
                    onChange={(e) => onAction({ type: "assign", suspect: s, tool: e.target.value })}
                    className="w-full rounded border border-white/10 bg-foundry-surface px-2.5 py-1.5 text-xs text-foundry-ink"
                  >
                    <option value="">Tool…</option>
                    {v.tools.map((t: string) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {!v.solved && !v.failed ? (
                <>
                  <button disabled={submitting} onClick={() => onAction({ type: "submit" })} className="rounded-lg bg-foundry-amber px-5 py-2.5 text-sm font-bold text-foundry-bg hover:brightness-110">
                    Submit Dossier
                  </button>
                  <button disabled={submitting || v.hintsUsed >= v.suspects.length} onClick={() => onAction({ type: "hint" })} className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-4 py-2.5 text-xs font-semibold text-foundry-ink hover:bg-white/5 disabled:opacity-40">
                    <HelpCircle className="h-4 w-4 text-foundry-amber" /> Request Clue (-40)
                  </button>
                </>
              ) : onRestart ? (
                <button onClick={onRestart} className="inline-flex items-center gap-2 rounded-lg bg-foundry-amber px-5 py-2.5 text-sm font-bold text-foundry-bg">
                  <RotateCcw className="h-4 w-4" /> New Case Run
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="foundry-card rounded-2xl p-5">
            <h3 className="font-poster text-xl font-bold uppercase text-foundry-ink">Evidence Notes</h3>
            <ol className="mt-3 space-y-2">
              {v.clues.map((clue: string, idx: number) => (
                <li key={idx} className="flex gap-3 rounded-lg border border-white/[0.06] bg-foundry-bg p-3 text-sm text-slate-200">
                  <span className="font-mono text-xs font-bold text-foundry-amber">0{idx + 1}</span>
                  <span>{clue}</span>
                </li>
              ))}
            </ol>
          </div>
          {v.revealedHints?.length > 0 && (
            <div className="foundry-card rounded-xl border-foundry-amber/40 p-4 text-xs text-amber-200 space-y-1">
              <div className="font-mono uppercase text-foundry-amber">Verified Hints</div>
              {v.revealedHints.map((h: string, i: number) => <div key={i}>• {h}</div>)}
            </div>
          )}
          {v.revealedSolution && (
            <div className="foundry-card rounded-xl border-emerald-400/40 p-4 text-xs space-y-1.5">
              <div className="font-mono uppercase text-emerald-300">Case Solution</div>
              {v.revealedSolution.map((row: any) => (
                <div key={row.suspect} className="flex justify-between border-b border-white/[0.06] pb-1">
                  <span className="font-semibold text-white">{row.suspect}</span>
                  <span className="font-mono text-emerald-200">{row.room} · {row.tool}</span>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

/** Word Wars — Competitive Tactile Tile Arena */
function WordWarsRenderer({ session, myPlayerId, submitting, onAction, onRestart }: RendererProps) {
  const v = session.view;
  const [word, setWord] = useState("");
  const myScore = session.scores[myPlayerId] ?? 0;
  const votedNext = v.readyNext?.includes(myPlayerId);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = word.trim().toUpperCase();
    if (!cleaned) return;
    onAction({ type: "submit_word", word: cleaned });
    setWord("");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_290px]">
      <div className="foundry-card rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-4">
          <span className="font-poster text-2xl font-bold uppercase text-foundry-ink">
            Round {v.round} <span className="text-foundry-dim">/ {v.totalRounds}</span>
          </span>
          <span className="rounded bg-foundry-amber px-2.5 py-1 font-mono text-xs font-bold text-foundry-bg">
            Bonus Tile: {v.bonusLetter} (+25)
          </span>
        </div>

        {/* Tactile Brass/Obsidian Tiles */}
        <div className="my-8 flex flex-wrap justify-center gap-2 sm:gap-3">
          {v.rack.map((letter: string, idx: number) => {
            const isBonus = letter === v.bonusLetter;
            return (
              <button
                key={`${letter}-${idx}`}
                type="button"
                disabled={v.finished}
                onClick={() => setWord((prev) => (prev.length < 9 ? prev + letter : prev))}
                className={`flex h-14 w-11 sm:h-[68px] sm:w-14 flex-col items-center justify-center rounded-lg border-b-4 font-poster text-2xl sm:text-3xl font-extrabold transition active:translate-y-0.5 active:border-b-2 ${
                  isBonus
                    ? "bg-[#E8A33D] border-[#9E6716] text-[#14110B]"
                    : "bg-[#222834] border-[#11151C] text-foundry-ink hover:bg-[#2A3242]"
                }`}
              >
                {letter}
              </button>
            );
          })}
        </div>

        {v.lastFeedback && (
          <div className="mb-4 text-center font-mono text-xs text-foundry-teal">{v.lastFeedback}</div>
        )}

        {!v.finished ? (
          <>
            <form onSubmit={submit} className="flex gap-2">
              <input
                value={word}
                onChange={(e) => setWord(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
                maxLength={9}
                placeholder="TYPE OR TAP TILES"
                aria-label="Enter word"
                className="flex-1 rounded-lg border border-white/15 bg-foundry-bg px-4 py-3 font-mono text-lg uppercase tracking-[0.22em] text-foundry-ink focus:border-foundry-amber focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting || word.length < 3}
                className="inline-flex items-center gap-1.5 rounded-lg bg-foundry-amber px-5 py-3 text-sm font-bold text-foundry-bg disabled:opacity-40"
              >
                <Send className="h-4 w-4" /> Play
              </button>
            </form>
            <div className="mt-4 flex items-center justify-between">
              <button type="button" onClick={() => setWord("")} className="text-xs text-foundry-dim hover:text-foundry-ink">
                Clear rack input
              </button>
              <button
                type="button"
                disabled={submitting || votedNext}
                onClick={() => onAction({ type: "next_round" })}
                className="rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-foundry-ink hover:border-foundry-amber disabled:opacity-50"
              >
                {votedNext ? `Waiting (${v.readyNext.length}/${session.playerIds.length})` : v.round >= v.totalRounds ? "Finish Duel" : "Next Round →"}
              </button>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-foundry-amber/40 bg-foundry-amber/[0.08] p-6 text-center">
            <div className="font-poster text-3xl font-bold uppercase text-foundry-ink">Match Over</div>
            <p className="mt-1 text-sm text-amber-100">{session.outcome.summary}</p>
            {onRestart && (
              <button onClick={onRestart} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-foundry-amber px-5 py-2 text-sm font-bold text-foundry-bg">
                <RotateCcw className="h-4 w-4" /> Rematch
              </button>
            )}
          </div>
        )}

        {v.myWords?.length > 0 && (
          <div className="mt-6 border-t border-white/[0.08] pt-4 flex flex-wrap gap-1.5">
            {v.myWords.map((w: any, i: number) => (
              <span key={i} className="rounded border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs text-emerald-200">
                {w.word} +{w.points}
              </span>
            ))}
          </div>
        )}
      </div>

      <aside className="space-y-4">
        <div className="foundry-card rounded-xl p-5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-dim">Standings</div>
          <div className="mt-3 space-y-2">
            {Object.entries(session.scores).sort((a, b) => b[1] - a[1]).map(([pid, sc]) => (
              <div key={pid} className="flex items-center justify-between rounded-lg bg-foundry-bg px-3 py-2 text-sm">
                <span className={pid === myPlayerId ? "font-bold text-foundry-amber" : "text-foundry-muted"}>
                  {pid === myPlayerId ? "You" : pid.slice(0, 6)}
                </span>
                <span className="font-mono font-bold text-foundry-ink">{sc}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 text-right font-mono text-[10px] text-foundry-dim">Your Total: {myScore}</div>
        </div>

        <div className="foundry-card rounded-xl p-5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-dim">Word Log</div>
          <div className="mt-2.5 space-y-1.5 max-h-52 overflow-y-auto text-xs font-mono">
            {v.opponentFeed?.length ? (
              v.opponentFeed.slice().reverse().map((f: any, i: number) => (
                <div key={i} className="flex justify-between rounded bg-foundry-bg px-2.5 py-1.5">
                  <span className="text-foundry-ink">{f.word}</span>
                  <span className="text-foundry-amber">+{f.points}</span>
                </div>
              ))
            ) : (
              <span className="text-foundry-dim">Waiting for first word…</span>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

/** Classic Hangman — Retro Signal Relay Terminal honoring VladimirMikulic/sms-gaming */
function HangmanRenderer({ session, myPlayerId, submitting, onAction, onRestart }: RendererProps) {
  const v = session.view;
  const [solveInput, setSolveInput] = useState("");
  const score = session.scores[myPlayerId] ?? 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === "INPUT") return;
      if (v.solved || v.failed || submitting) return;
      const ch = e.key.toUpperCase();
      if (/^[A-Z]$/.test(ch) && !v.guessed.includes(ch) && !v.wrong.includes(ch)) {
        onAction({ type: "guess", letter: ch });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [v, submitting, onAction]);

  const handleSolve = (e: React.FormEvent) => {
    e.preventDefault();
    if (!solveInput.trim()) return;
    onAction({ type: "solve", word: solveInput.trim().toUpperCase() });
    setSolveInput("");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
      <div className="rounded-2xl border border-amber-500/25 bg-[#11100C] p-6 sm:p-8 text-center">
        <div className="flex items-center justify-between font-mono text-[11px] uppercase text-foundry-amber/90 border-b border-amber-500/15 pb-3">
          <span className="inline-flex items-center gap-1.5"><Radio className="h-3.5 w-3.5" /> Relay Channel · {v.category}</span>
          <span>Faults {v.wrongCount}/{v.maxWrong}</span>
        </div>

        <div className="my-7 flex flex-wrap justify-center gap-2">
          {v.letters.map((ch: string, i: number) => (
            <div
              key={i}
              className={`flex h-12 w-10 sm:h-14 sm:w-12 items-center justify-center rounded-md border-b-2 font-mono text-2xl font-bold ${
                ch === "_"
                  ? "border-amber-500/60 bg-black/40 text-amber-500/40"
                  : v.failed && !v.guessed.includes(ch)
                  ? "border-foundry-signal bg-foundry-signal/20 text-rose-200"
                  : "border-foundry-amber bg-foundry-amber/15 text-amber-200"
              }`}
            >
              {ch === "_" ? "•" : ch}
            </div>
          ))}
        </div>

        <p className="text-sm text-amber-100/80">
          <span className="font-mono text-xs uppercase text-foundry-amber/70">Clue: </span>
          {v.hint}
        </p>

        {v.lastFeedback && (
          <div className="mt-4 inline-block rounded border border-amber-500/20 bg-black/40 px-3.5 py-1.5 font-mono text-xs text-amber-200">
            {v.lastFeedback}
          </div>
        )}

        {!v.solved && !v.failed ? (
          <>
            <div className="mt-6 flex flex-wrap justify-center gap-1.5">
              {ALPHABET.map((ch) => {
                const hit = v.guessed.includes(ch);
                const miss = v.wrong.includes(ch);
                return (
                  <button
                    key={ch}
                    disabled={hit || miss || submitting}
                    onClick={() => onAction({ type: "guess", letter: ch })}
                    className={`h-10 w-10 rounded-md border font-mono text-sm font-semibold transition ${
                      hit ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-300"
                        : miss ? "border-foundry-signal/30 bg-foundry-signal/10 text-rose-400/50 line-through"
                        : "border-white/10 bg-[#1B1913] text-amber-50 hover:border-foundry-amber"
                    }`}
                  >
                    {ch}
                  </button>
                );
              })}
            </div>
            <form onSubmit={handleSolve} className="mx-auto mt-6 flex max-w-md gap-2">
              <input
                value={solveInput}
                onChange={(e) => setSolveInput(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
                placeholder="SOLVE FULL WORD"
                className="flex-1 rounded-md border border-amber-500/25 bg-black/50 px-3.5 py-2 font-mono text-sm tracking-widest text-amber-100 focus:border-foundry-amber focus:outline-none"
              />
              <button type="submit" disabled={submitting || solveInput.length < 2} className="rounded-md bg-foundry-amber px-4 py-2 text-xs font-bold uppercase text-foundry-bg disabled:opacity-40">
                Transmit
              </button>
            </form>
          </>
        ) : (
          <div className="mt-7">
            <div className="font-poster text-3xl font-bold uppercase text-foundry-ink">
              {v.solved ? `Decoded — ${score} pts` : `Lost Signal: ${v.revealedWord}`}
            </div>
            {onRestart && (
              <button onClick={onRestart} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-foundry-amber px-5 py-2 text-sm font-bold text-foundry-bg">
                <RotateCcw className="h-4 w-4" /> Next Transmission
              </button>
            )}
          </div>
        )}
      </div>

      <aside className="space-y-4">
        <div className="foundry-card rounded-xl p-5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-dim">Signal Bars</div>
          <div className="mt-3 flex gap-1.5 items-end h-12">
            {Array.from({ length: v.maxWrong }).map((_, i) => (
              <div
                key={i}
                style={{ height: `${35 + (i / Math.max(1, v.maxWrong - 1)) * 65}%` }}
                className={`flex-1 rounded-sm transition ${
                  i < v.maxWrong - v.wrongCount ? "bg-foundry-amber" : "bg-foundry-signal/25"
                }`}
              />
            ))}
          </div>
          <div className="mt-4 flex justify-between border-t border-white/[0.06] pt-3">
            <span className="font-mono text-[11px] uppercase text-foundry-dim">Score</span>
            <span className="font-poster text-2xl font-bold text-foundry-ink">{score}</span>
          </div>
        </div>
        <div className="foundry-card rounded-xl p-5 text-xs text-foundry-muted space-y-2">
          <div className="font-mono text-[10px] uppercase text-foundry-amber">SMS-Gaming Heritage</div>
          <p>This exact plugin responds to live text commands in <strong className="text-foundry-ink">Dev Hub → Messaging Bridge</strong>:</p>
          <pre className="rounded bg-foundry-bg p-2.5 font-mono text-[11px] text-foundry-teal">
{`PLAY classic-hangman
GUESS E
SOLVE ENGINE`}
          </pre>
        </div>
      </aside>
    </div>
  );
}

/** Custom Trivia Deck — Clean Broadcast Stage */
function TriviaRenderer({ session, myPlayerId, submitting, onAction, onRestart }: RendererProps) {
  const v = session.view;
  const score = session.scores[myPlayerId] ?? 0;
  const q = v.currentQuestion;
  const pct = Math.round((Math.min(v.questionIndex, v.totalQuestions) / Math.max(1, v.totalQuestions)) * 100);

  return (
    <div className="mx-auto max-w-2xl foundry-card rounded-2xl overflow-hidden">
      <div className="h-1.5 bg-white/[0.06]">
        <div className="h-full bg-foundry-amber transition-all duration-300" style={{ width: `${pct}%` }} />
      </div>
      <div className="p-6 sm:p-8">
        <div className="flex items-center justify-between font-mono text-xs text-foundry-dim">
          <span>Q{Math.min(v.questionIndex + 1, v.totalQuestions)} / {v.totalQuestions}</span>
          <span className="text-foundry-amber">Score {score} · Streak {v.streak}</span>
        </div>

        {v.lastResult && (
          <div className={`mt-4 border-l-2 px-4 py-2 text-sm ${v.lastResult.correct ? "border-emerald-400 bg-emerald-500/10 text-emerald-100" : "border-foundry-signal bg-foundry-signal/10 text-rose-100"}`}>
            {v.lastResult.correct ? "Correct! " : `Answer: ${v.lastResult.correctOption}. `}
            {v.lastResult.explanation}
          </div>
        )}

        {q ? (
          <>
            <h2 className="mt-6 font-display text-2xl font-bold text-foundry-ink">{q.prompt}</h2>
            <div className="mt-5 grid gap-2.5">
              {q.options.map((opt: string, idx: number) => (
                <button
                  key={idx}
                  disabled={submitting}
                  onClick={() => onAction({ type: "answer", optionIndex: idx })}
                  className="flex items-center gap-3 rounded-lg border border-white/10 bg-foundry-bg px-4 py-3 text-left text-sm text-foundry-ink transition hover:border-foundry-amber"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded bg-foundry-elevated font-mono text-xs text-foundry-amber">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  {opt}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="mt-8 text-center">
            <div className="font-poster text-4xl font-bold uppercase text-foundry-ink">Round Complete</div>
            <p className="mt-2 text-foundry-muted">{v.correctCount}/{v.totalQuestions} correct · {score} pts</p>
            {onRestart && (
              <button onClick={onRestart} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-foundry-amber px-5 py-2.5 text-sm font-bold text-foundry-bg">
                <RotateCcw className="h-4 w-4" /> Replay Deck
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
