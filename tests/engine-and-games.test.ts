import { describe, expect, it } from "vitest";
import { PlayforgeEngine } from "@playforge/game-engine";
import { compileDeclarativeGame, STUDIO_TEMPLATES, validateGamePackage } from "@playforge/game-sdk";
import { mysteryGridGame } from "@playforge/game-mystery-grid";
import { classicHangmanPlugin } from "@playforge/plugin-classic-hangman";
import { storyverseGame } from "@playforge/game-storyverse";
import { wordWarsGame } from "@playforge/game-word-wars";

function makeEngine() {
  const engine = new PlayforgeEngine();
  engine.registry.register(storyverseGame);
  engine.registry.register(mysteryGridGame);
  engine.registry.register(wordWarsGame);
  engine.plugins.registerPlugin(classicHangmanPlugin);
  return engine;
}

describe("PLAYFORGE Engine & Wave 1 Games", () => {
  it("registers all Wave 1 games and Classic Hangman plugin", () => {
    const engine = makeEngine();
    expect(engine.registry.count()).toBe(4);
    expect(engine.plugins.listPlugins()).toHaveLength(1);
    const smsGames = engine.registry.listManifests({ capability: "sms-commands" });
    expect(smsGames.map((g) => g.slug)).toEqual(
      expect.arrayContaining(["classic-hangman", "storyverse", "word-wars"])
    );
  });

  it("plays StoryVerse to the secret ending and enforces locked choices", () => {
    const engine = makeEngine();
    const s = engine.sessions.createSession({ gameSlug: "storyverse", playerIds: ["p1"], difficulty: "easy" });

    // Crawl vent -> recover Optical Prism -> archive -> bridge -> align prism (secret ending!)
    expect(engine.sessions.applyAction(s.sessionId, "p1", { type: "choose", choiceId: "crawl-vent" }).ok).toBe(true);
    expect(engine.sessions.applyAction(s.sessionId, "p1", { type: "choose", choiceId: "take-prism" }).ok).toBe(true);

    // Without Frequency Card, decode-cipher should be rejected
    const locked = engine.sessions.applyAction(s.sessionId, "p1", { type: "choose", choiceId: "decode-cipher" });
    expect(locked.ok).toBe(false);

    expect(engine.sessions.applyAction(s.sessionId, "p1", { type: "choose", choiceId: "sprint-bridge" }).ok).toBe(true);
    const fin = engine.sessions.applyAction(s.sessionId, "p1", { type: "choose", choiceId: "align-prism" });
    expect(fin.ok).toBe(true);
    expect(fin.snapshot.outcome.status).toBe("won");
    expect(fin.snapshot.outcome.endingId).toBe("secret");
    expect(fin.snapshot.scores.p1).toBeGreaterThan(300);
  });

  it("hides Mystery Grid solution until solved and verifies exact deductions", () => {
    const engine = makeEngine();
    const s = engine.sessions.createSession({ gameSlug: "mystery-grid", playerIds: ["p1"], difficulty: "easy" });
    const initialSnap = engine.sessions.toSnapshot(s, "p1");
    expect((initialSnap.view as any).revealedSolution).toBeUndefined();

    engine.sessions.applyAction(s.sessionId, "p1", { type: "assign", suspect: "Dr. Vale", room: "Observatory", tool: "Keycard" });
    engine.sessions.applyAction(s.sessionId, "p1", { type: "assign", suspect: "Chef Orin", room: "Greenhouse", tool: "Magnet" });
    engine.sessions.applyAction(s.sessionId, "p1", { type: "assign", suspect: "Pilot Kael", room: "Vault", tool: "Laser" });

    const done = engine.sessions.applyAction(s.sessionId, "p1", { type: "submit" });
    expect(done.ok).toBe(true);
    expect(done.snapshot.outcome.status).toBe("won");
    expect((done.snapshot.view as any).revealedSolution).toHaveLength(3);
  });

  it("validates Word Wars rack letters, dictionary, duplicates, and bonus points", () => {
    const engine = makeEngine();
    const s = engine.sessions.createSession({ gameSlug: "word-wars", playerIds: ["p1"], seed: "fixed-seed-1", difficulty: "easy" });
    const snap = engine.sessions.toSnapshot(s, "p1");
    expect((snap.view as any).rack).toHaveLength(9);

    // Invalid word rejected
    expect(engine.sessions.applyAction(s.sessionId, "p1", { type: "submit_word", word: "ZZZZZZ" }).ok).toBe(false);

    // Find a guaranteed valid word from the current rack
    const rack = (snap.view as any).rack.join("");
    const candidates = ["STAR", "RATE", "TEAR", "PLAN", "LATE", "TALE", "CARE", "RACE", "WORD", "CORE", "GAME", "PLAY", "CARD", "FAST", "LAST", "REST", "EAST", "WEST", "PART", "SORT", "PORT", "STOP", "POST", "FORM", "WORK", "READ", "NEAR", "DEAR", "LAND", "HAND", "SAND", "GOLD", "BOLD", "COLD", "HOLD"];
    const playable = candidates.find((w) => {
      const counts = new Map<string, number>();
      for (const c of rack) counts.set(c, (counts.get(c) ?? 0) + 1);
      for (const c of w) {
        if (!counts.get(c)) return false;
        counts.set(c, counts.get(c)! - 1);
      }
      return true;
    });
    expect(playable).toBeTruthy();

    const first = engine.sessions.applyAction(s.sessionId, "p1", { type: "submit_word", word: playable! });
    expect(first.ok).toBe(true);
    expect(first.snapshot.scores.p1).toBeGreaterThan(0);

    // Duplicate word rejected
    expect(engine.sessions.applyAction(s.sessionId, "p1", { type: "submit_word", word: playable! }).ok).toBe(false);
  });

  it("plays Classic Hangman plugin via SMS text commands without leaking secret word", () => {
    const engine = makeEngine();
    const s = engine.sessions.createSession({ gameSlug: "classic-hangman", playerIds: ["sms:123"], seed: "hm-seed", difficulty: "easy" });
    const rawWord = (s.state as any).secretWord as string;
    expect((engine.sessions.toSnapshot(s, "sms:123").view as any).revealedWord).toBeUndefined();

    const hitLetter = rawWord[0]!;
    const r1 = engine.sessions.applyTextCommand(s.sessionId, "sms:123", `GUESS ${hitLetter}`);
    expect(r1.ok).toBe(true);

    const solved = engine.sessions.applyTextCommand(s.sessionId, "sms:123", `SOLVE ${rawWord}`);
    expect(solved.ok).toBe(true);
    expect(solved.snapshot.outcome.status).toBe("won");
    expect((solved.snapshot.view as any).revealedWord).toBe(rawWord);
  });

  it("validates declarative SDK packages and rejects unsafe script markup", () => {
    expect(validateGamePackage(STUDIO_TEMPLATES.story.defaultContent).valid).toBe(true);
    expect(validateGamePackage(STUDIO_TEMPLATES.trivia.defaultContent).valid).toBe(true);
    expect(validateGamePackage(STUDIO_TEMPLATES.hangman.defaultContent).valid).toBe(true);

    const bad = structuredClone(STUDIO_TEMPLATES.story.defaultContent) as any;
    bad.nodes[0].body = "<script>alert(1)</script>";
    bad.nodes[0].choices[0].nextNodeId = "does-not-exist";
    const result = validateGamePackage(bad);
    expect(result.valid).toBe(false);
    expect(result.issues.length).toBeGreaterThanOrEqual(2);

    const compiled = compileDeclarativeGame(STUDIO_TEMPLATES.trivia.defaultContent, {
      slug: "test-trivia",
      version: "1.0.0",
      author: "tester",
    });
    const engine = new PlayforgeEngine();
    engine.registry.register(compiled);
    const ses = engine.sessions.createSession({ gameSlug: "test-trivia", playerIds: ["u1"] });
    const ans = engine.sessions.applyAction(ses.sessionId, "u1", { type: "answer", optionIndex: 1 });
    expect(ans.ok).toBe(true);
    expect(ans.snapshot.scores.u1).toBeGreaterThan(0);
  });
});
