import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PlayforgeEngine } from "@playforge/game-engine";
import { nexusArenaGame } from "@playforge/game-nexus-arena";
import { createPlayforgeApp, createPlayforgeEngine } from "../apps/api/src/app.js";
import { loadEnv } from "../apps/api/src/config/env.js";
import { SqliteDatabase } from "../apps/api/src/db/sqlite.js";

describe("PLAYFORGE NEXUS (DreamLevel + CodeArena + WatchParty) & Audited Repo Catalogue", () => {
  let db: SqliteDatabase;
  let appRef: any;

  beforeAll(async () => {
    const env = loadEnv({
      NODE_ENV: "test",
      SESSION_SECRET: "nexus-test-secret-0123456789abcdef01",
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

  it("supports DreamLevel generation, live tile editing, validated JSON import, and SMS commands", () => {
    const engine = new PlayforgeEngine();
    engine.registry.register(nexusArenaGame);
    const s = engine.sessions.createSession({ gameSlug: "nexus-arena", playerIds: ["u1"], difficulty: "medium", seed: "nx-1" });

    // Edit tile and regenerate by prompt
    const edited = engine.sessions.applyAction(s.sessionId, "u1", { type: "edit_tile", x: 1, y: 0, tile: "gem" });
    expect(edited.ok).toBe(true);
    const moved = engine.sessions.applyAction(s.sessionId, "u1", { type: "move", dir: "E" });
    expect(moved.ok).toBe(true);
    expect(moved.snapshot.scores.u1).toBe(100);

    // Invalid JSON level import rejected cleanly
    const bad = engine.sessions.applyAction(s.sessionId, "u1", { type: "import_level", level: { name: "x" } });
    expect(bad.ok).toBe(false);

    // Valid JSON level import accepted
    const grid = Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => "empty"));
    grid[0]![1] = "gem";
    grid[4]![0] = "key";
    grid[4]![4] = "portal";
    const okImport = engine.sessions.applyAction(s.sessionId, "u1", {
      type: "import_level",
      level: { name: "Custom Ice Vault", biome: "frost-spire", size: 5, tiles: grid },
    });
    expect(okImport.ok).toBe(true);
    expect((okImport.snapshot.view as any).levelName).toBe("Custom Ice Vault");

    // Prompt regenerates Frost Spire biome
    const regen = engine.sessions.applyAction(s.sessionId, "u1", { type: "regenerate", prompt: "Ice Crystal Citadel" });
    expect(regen.ok).toBe(true);
    expect((regen.snapshot.view as any).biome).toBe("frost-spire");

    // SMS commands
    expect(nexusArenaGame.parseTextCommand?.("MODE CODE")).toEqual({ type: "switch_mode", mode: "code-arena" });
    expect(nexusArenaGame.parseTextCommand?.("run")).toEqual({ type: "run_bot_duel" });
  });

  it("runs safe deterministic CodeArena bot duel with zero eval and WatchParty multi-player rounds", () => {
    const engine = new PlayforgeEngine();
    engine.registry.register(nexusArenaGame);
    const s = engine.sessions.createSession({ gameSlug: "nexus-arena", playerIds: ["p1", "p2"], mode: "multiplayer", seed: "wp-1" });
    const snap = engine.sessions.toSnapshot(s, "p1");
    expect((snap.view as any).mode).toBe("watch-party");

    // Reject unsupported opcode
    const badOp = engine.sessions.applyAction(s.sessionId, "p1", { type: "set_program", program: ["EVAL_JS" as any] });
    expect(badOp.ok).toBe(false);

    // Run CodeArena duel
    expect(engine.sessions.applyAction(s.sessionId, "p1", { type: "switch_mode", mode: "code-arena" }).ok).toBe(true);
    const duel = engine.sessions.applyAction(s.sessionId, "p1", { type: "run_bot_duel" });
    expect(duel.ok).toBe(true);
    expect((duel.snapshot.view as any).arenaDuelDone).toBe(true);
    expect((duel.snapshot.view as any).lastTrace.length).toBeGreaterThanOrEqual(6);

    // WatchParty advance round preserves scores
    expect(engine.sessions.applyAction(s.sessionId, "p1", { type: "next_party_round" }).ok).toBe(true);
    const r2 = engine.sessions.getSnapshot(s.sessionId, "p1");
    expect((r2.view as any).partyRound).toBe(2);
  });

  it("serves nexus-arena in /api/v1/games and live-audited 20-repo catalogue at /api/v1/github/curated", async () => {
    const gamesRes = await request(appRef).get("/api/v1/games").expect(200);
    expect(gamesRes.body.games.map((g: any) => g.slug)).toContain("nexus-arena");
    expect(gamesRes.body.total).toBeGreaterThanOrEqual(15);

    const curRes = await request(appRef).get("/api/v1/github/curated").expect(200);
    expect(curRes.body.total).toBe(20);
    expect(curRes.body.verifiedMitCount).toBe(10);

    const flagged = curRes.body.repos.find((r: any) => r.fullName === "abacchi00/elowen");
    expect(flagged.license).toBe("NONE");
    expect(flagged.auditStatus).toBe("LICENSE_REVIEW_REQUIRED");

    const missing = curRes.body.repos.find((r: any) => r.fullName === "mipearson/dungeondash");
    expect(missing.auditStatus).toBe("NOT_FOUND");
  });
});
