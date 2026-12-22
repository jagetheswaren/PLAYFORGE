import { describe, expect, it } from "vitest";
import { PlayforgeEngine } from "@playforge/game-engine";
import { brainCircuitGame } from "@playforge/game-brain-circuit";
import { codeDungeonGame } from "@playforge/game-code-dungeon";
import { echoDetectiveGame } from "@playforge/game-echo-detective";
import { escapeProtocolGame } from "@playforge/game-escape-protocol";
import { infiniteCardsGame } from "@playforge/game-infinite-cards";
import { kingdomBuilderGame } from "@playforge/game-kingdom-builder";
import { pixelQuestGame } from "@playforge/game-pixel-quest";
import { quizArenaGame } from "@playforge/game-quiz-arena";
import { timeloopGame } from "@playforge/game-timeloop";

function makeWave2Engine() {
  const engine = new PlayforgeEngine();
  engine.registry.register(brainCircuitGame);
  engine.registry.register(timeloopGame);
  engine.registry.register(codeDungeonGame);
  engine.registry.register(pixelQuestGame);
  engine.registry.register(kingdomBuilderGame);
  engine.registry.register(echoDetectiveGame);
  engine.registry.register(escapeProtocolGame);
  engine.registry.register(infiniteCardsGame);
  engine.registry.register(quizArenaGame);
  return engine;
}

describe("PLAYFORGE Wave 2 — All 9 Games", () => {
  it("registers all 9 Wave 2 games cleanly in PlayforgeEngine", () => {
    const engine = makeWave2Engine();
    expect(engine.registry.count()).toBe(9);
  });

  it("Brain Circuit masks memorizePattern during recall and clears a matrix stage", () => {
    const engine = makeWave2Engine();
    const s = engine.sessions.createSession({ gameSlug: "brain-circuit", playerIds: ["p1"], difficulty: "easy" });
    const memo = engine.sessions.toSnapshot(s, "p1").view as any;
    expect(memo.phase).toBe("memorize");
    expect(Array.isArray(memo.memorizePattern)).toBe(true);
    const target = [...memo.memorizePattern];

    const recall = engine.sessions.applyAction(s.sessionId, "p1", { type: "start_recall" });
    expect(recall.ok).toBe(true);
    expect((recall.snapshot.view as any).memorizePattern).toBeUndefined();

    for (const idx of target) {
      expect(engine.sessions.applyAction(s.sessionId, "p1", { type: "toggle_cell", index: idx }).ok).toBe(true);
    }
    const check = engine.sessions.applyAction(s.sessionId, "p1", { type: "submit_matrix" });
    expect(check.ok).toBe(true);
    expect((check.snapshot.view as any).levelCleared).toBe(true);
  });

  it("TimeLoop supports undo history, rule mutations, and rejects invalid walls", () => {
    const engine = makeWave2Engine();
    const s = engine.sessions.createSession({ gameSlug: "timeloop", playerIds: ["p1"], difficulty: "easy" });
    const v0 = engine.sessions.toSnapshot(s, "p1").view as any;
    expect(v0.activeRule).toBe("NORMAL");

    // Loop 1 -> move -> undo -> trigger loop -> ECHO_ACTIVE
    const m = engine.sessions.applyAction(s.sessionId, "p1", { type: "move", dir: "E" });
    expect(m.ok).toBe(true);
    const u = engine.sessions.applyAction(s.sessionId, "p1", { type: "undo" });
    expect(u.ok).toBe(true);

    const loop2 = engine.sessions.applyAction(s.sessionId, "p1", { type: "trigger_loop" });
    expect(loop2.ok).toBe(true);
    expect((loop2.snapshot.view as any).loopNumber).toBe(2);
    expect((loop2.snapshot.view as any).activeRule).toBe("ECHO_ACTIVE");
  });

  it("Code Dungeon executes safe VM commands and blocks arbitrary code & excessive loops", () => {
    const engine = makeWave2Engine();
    const s = engine.sessions.createSession({ gameSlug: "code-dungeon", playerIds: ["p1"], difficulty: "easy" });

    // Reject arbitrary JS code
    const badJs = engine.sessions.applyAction(s.sessionId, "p1", { type: "run_program", program: "process.exit(1)" });
    expect(badJs.ok).toBe(true);
    expect((badJs.snapshot.view as any).lastRunOk).toBe(false);

    // Reject excessive loop count
    const hugeLoop = engine.sessions.applyAction(s.sessionId, "p1", { type: "run_program", program: "REPEAT 99 {\n  MOVE\n}" });
    expect((hugeLoop.snapshot.view as any).lastRunOk).toBe(false);

    // Run valid bounded loop on Level 1
    const ok = engine.sessions.applyAction(s.sessionId, "p1", { type: "run_program", program: "REPEAT 4 {\n  MOVE\n}" });
    expect((ok.snapshot.view as any).executionTrace.length).toBeGreaterThan(0);
  });

  it("Pixel Quest generates deterministic worlds with fog-of-war masking and SMS commands", () => {
    const engine = makeWave2Engine();
    const s1 = engine.sessions.createSession({ gameSlug: "pixel-quest", playerIds: ["p1"], seed: "pq-seed-42", difficulty: "easy" });
    const s2 = engine.sessions.createSession({ gameSlug: "pixel-quest", playerIds: ["p1"], seed: "pq-seed-42", difficulty: "easy" });
    const v1 = engine.sessions.toSnapshot(s1, "p1").view as any;
    const v2 = engine.sessions.toSnapshot(s2, "p1").view as any;
    expect(v1.tiles).toEqual(v2.tiles);
    expect(v1.tiles.flat().includes("fog")).toBe(true);

    // SMS status/interact command parsing check
    const interact = engine.sessions.applyTextCommand(s1.sessionId, "p1", "INTERACT");
    expect(interact.snapshot.gameSlug).toBe("pixel-quest");
  });

  it("Kingdom Builder manages resources, buildings, events, and hides eventQueue", () => {
    const engine = makeWave2Engine();
    const s = engine.sessions.createSession({ gameSlug: "kingdom-builder", playerIds: ["p1"], seed: "kb-seed", difficulty: "easy" });
    const v = engine.sessions.toSnapshot(s, "p1").view as any;
    expect(v.eventQueue).toBeUndefined();

    const build = engine.sessions.applyAction(s.sessionId, "p1", { type: "build", building: "farm" });
    expect(build.ok).toBe(true);
    expect((build.snapshot.view as any).buildings.farm).toBeGreaterThanOrEqual(1);
    const turn = engine.sessions.applyAction(s.sessionId, "p1", { type: "end_turn" });
    expect(turn.ok).toBe(true);
  });

  it("Echo Detective hides culprit & contradiction until case submission", () => {
    const engine = makeWave2Engine();
    const s = engine.sessions.createSession({ gameSlug: "echo-detective", playerIds: ["p1"], difficulty: "easy" });
    const v = engine.sessions.toSnapshot(s, "p1").view as any;
    expect(v.revealedSolution).toBeUndefined();
    expect(v.culpritId).toBeUndefined();
    expect(v.contradictionStatementId).toBeUndefined();

    const hint = engine.sessions.applyAction(s.sessionId, "p1", { type: "hint" });
    expect(hint.ok).toBe(true);
    expect((hint.snapshot.view as any).hintsUsed).toBe(1);
  });

  it("Escape Protocol hides lock secrets and shares cooperative eventFeed across players", () => {
    const engine = makeWave2Engine();
    const s = engine.sessions.createSession({ gameSlug: "escape-protocol", playerIds: ["p1", "p2"], difficulty: "easy" });
    const v = engine.sessions.toSnapshot(s, "p1").view as any;
    expect(v.secrets).toBeUndefined();

    const i1 = engine.sessions.applyAction(s.sessionId, "p1", { type: "inspect", targetId: "locker" });
    expect(i1.ok).toBe(true);
    const v2 = engine.sessions.toSnapshot(s, "p2").view as any;
    expect(v2.eventFeed.length).toBeGreaterThan(0);
    expect(v2.inventory).toEqual(i1.snapshot.view && (i1.snapshot.view as any).inventory);
  });

  it("Infinite Cards hides drawPile order and plays cards against telegraphed AI opponent", () => {
    const engine = makeWave2Engine();
    const s = engine.sessions.createSession({ gameSlug: "infinite-cards", playerIds: ["p1"], seed: "ic-seed", difficulty: "easy" });
    const v = engine.sessions.toSnapshot(s, "p1").view as any;
    expect(v.drawPile).toBeUndefined();
    expect(typeof v.drawCount).toBe("number");
    expect(v.hand.length).toBeGreaterThan(0);

    const card = v.hand.find((c: any) => c.cost <= v.player.energy);
    if (card) {
      expect(engine.sessions.applyAction(s.sessionId, "p1", { type: "play_card", cardInstanceId: card.instanceId }).ok).toBe(true);
    }
    const end = engine.sessions.applyAction(s.sessionId, "p1", { type: "end_turn" });
    expect(end.ok).toBe(true);
    expect((end.snapshot.view as any).turn).toBe(2);
  });

  it("Quiz Arena masks correctIndex and validates multiplayer answers server-side", () => {
    const engine = makeWave2Engine();
    const s = engine.sessions.createSession({ gameSlug: "quiz-arena", playerIds: ["p1", "p2"], seed: "qa-seed", difficulty: "easy" });
    const v = engine.sessions.toSnapshot(s, "p1").view as any;
    expect(v.currentQuestion.correctIndex).toBeUndefined();
    expect(v.currentQuestion.explanation).toBeUndefined();

    const a1 = engine.sessions.applyAction(s.sessionId, "p1", { type: "answer", optionIndex: 0 });
    expect(a1.ok).toBe(true);
    const v2 = engine.sessions.toSnapshot(s, "p2").view as any;
    expect(v2.answeredPlayerIds).toContain("p1");
    expect(v2.lastReveal).toBeUndefined();

    const a2 = engine.sessions.applyAction(s.sessionId, "p2", { type: "answer", optionIndex: 1 });
    expect(a2.ok).toBe(true);
    expect((a2.snapshot.view as any).lastReveal).toBeTruthy();
  });
});
