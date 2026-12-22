import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PlayforgeEngine } from "@playforge/game-engine";
import { fusion2048Game } from "@playforge/game-fusion-2048";
import { createPlayforgeApp, createPlayforgeEngine } from "../apps/api/src/app.js";
import { loadEnv } from "../apps/api/src/config/env.js";
import { SqliteDatabase } from "../apps/api/src/db/sqlite.js";
import { classifyLicense } from "../apps/api/src/services/githubRemix.js";

describe("PLAYFORGE 3.0 — Fusion 2048 Remix & GitHub Remix Engine", () => {
  let db: SqliteDatabase;
  let appRef: any;

  beforeAll(async () => {
    const env = loadEnv({
      NODE_ENV: "test",
      SESSION_SECRET: "pf3-test-secret-0123456789abcdef01",
      SQLITE_PATH: ":memory:",
      MONGODB_URI: "",
      GEMINI_API_KEY: "",
      GOOGLE_TTS_API_KEY: "",
      IMAGE_PROVIDER_API_KEY: "",
      GCS_BUCKET: "",
    });
    db = new SqliteDatabase(":memory:");
    const engine = createPlayforgeEngine();
    const ctx = await createPlayforgeApp(db, env, engine);
    appRef = ctx.app;
  });

  afterAll(async () => {
    await db.close();
  });

  it("initializes Fusion 2048 deterministically with difficulty grids, attribution, and seeded tiles", () => {
    const engine = new PlayforgeEngine();
    engine.registry.register(fusion2048Game);

    const easy = engine.sessions.createSession({ gameSlug: "fusion-2048", playerIds: ["p1"], difficulty: "easy", seed: "seed-a" });
    const easySnap = engine.sessions.toSnapshot(easy, "p1");
    expect((easySnap.view as any).size).toBe(5);
    expect((easySnap.view as any).target).toBe(1024);
    expect((easySnap.view as any).attribution.license).toBe("MIT");
    expect((easySnap.view as any).attribution.pinnedSha).toBe("478b6ec346e3787f589e4af751378d06ded4cbbc");

    const med1 = engine.sessions.createSession({ gameSlug: "fusion-2048", playerIds: ["p1"], difficulty: "medium", seed: "det-seed" });
    const med2 = engine.sessions.createSession({ gameSlug: "fusion-2048", playerIds: ["p1"], difficulty: "medium", seed: "det-seed" });
    expect((engine.sessions.toSnapshot(med1, "p1").view as any).grid).toEqual(
      (engine.sessions.toSnapshot(med2, "p1").view as any).grid
    );
  });

  it("slides tiles, supports bounded Undo, validates invalid moves, and parses SMS commands", () => {
    const engine = new PlayforgeEngine();
    engine.registry.register(fusion2048Game);

    const s = engine.sessions.createSession({ gameSlug: "fusion-2048", playerIds: ["p1"], difficulty: "medium", seed: "move-test" });
    const before = structuredClone((engine.sessions.toSnapshot(s, "p1").view as any).grid);

    // Undo before any move fails cleanly
    expect(engine.sessions.applyAction(s.sessionId, "p1", { type: "undo" }).ok).toBe(false);

    // Try directions until one moves
    let moved = false;
    for (const dir of ["L", "R", "U", "D"] as const) {
      const res = engine.sessions.applyAction(s.sessionId, "p1", { type: "move", dir });
      if (res.ok) {
        moved = true;
        expect((res.snapshot.view as any).moves).toBe(1);
        expect((res.snapshot.view as any).canUndo).toBe(true);
        break;
      }
    }
    expect(moved).toBe(true);

    // Undo restores exact prior board state
    const undone = engine.sessions.applyAction(s.sessionId, "p1", { type: "undo" });
    expect(undone.ok).toBe(true);
    expect((undone.snapshot.view as any).moves).toBe(0);
    expect((undone.snapshot.view as any).grid).toEqual(before);

    // SMS/WhatsApp command parser
    expect(fusion2048Game.parseTextCommand?.("l")).toEqual({ type: "move", dir: "L" });
    expect(fusion2048Game.parseTextCommand?.("UP")).toEqual({ type: "move", dir: "U" });
    expect(fusion2048Game.parseTextCommand?.("undo")).toEqual({ type: "undo" });
    expect(fusion2048Game.parseTextCommand?.("INVALID")).toBeNull();
  });

  it("classifies SPDX licenses honestly according to GAME_IMPORT_LICENSE_POLICY", () => {
    expect(classifyLicense("MIT").eligible).toBe(true);
    expect(classifyLicense("Apache-2.0").eligible).toBe(true);
    expect(classifyLicense("BSD-3-Clause").eligible).toBe(true);
    expect(classifyLicense("GPL-3.0").eligible).toBe(false);
    expect(classifyLicense("GPL-3.0").reason).toMatch(/copyleft/i);
    expect(classifyLicense(null).eligible).toBe(false);
    expect(classifyLicense("NONE").eligible).toBe(false);
  });

  it("exposes fusion-2048 in /api/v1/games and returns verified provenance at /api/v1/github/provenance", async () => {
    const gamesRes = await request(appRef).get("/api/v1/games").expect(200);
    const slugs = gamesRes.body.games.map((g: any) => g.slug);
    expect(slugs).toContain("fusion-2048");
    expect(gamesRes.body.total).toBeGreaterThanOrEqual(14);

    const provRes = await request(appRef).get("/api/v1/github/provenance").expect(200);
    expect(provRes.body.count).toBeGreaterThanOrEqual(2);
    const f2048 = provRes.body.records.find((r: any) => r.gameSlug === "fusion-2048");
    expect(f2048).toBeTruthy();
    expect(f2048.originalRepository.license).toBe("MIT");
    expect(f2048.originalRepository.pinnedCommitSha).toBe(
      "478b6ec346e3787f589e4af751378d06ded4cbbc"
    );
  });
});
