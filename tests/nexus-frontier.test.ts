import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PlayforgeEngine } from "@playforge/game-engine";
import { nexusFrontierGame } from "@playforge/game-nexus-frontier";
import { createPlayforgeApp, createPlayforgeEngine } from "../apps/api/src/app.js";
import { loadEnv } from "../apps/api/src/config/env.js";
import { SqliteDatabase } from "../apps/api/src/db/sqlite.js";

describe("PLAYFORGE 3.1 — NEXUS FRONTIER (Procedural Island, Building, NPCs, Co-op & Provenance)", () => {
  let db: SqliteDatabase;
  let appRef: any;

  beforeAll(async () => {
    const env = loadEnv({
      NODE_ENV: "test",
      SESSION_SECRET: "frontier-test-secret-0123456789abcdef",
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

  it("generates deterministic islands, masks unexplored fog-of-war, and blocks export until explored", () => {
    const engine = new PlayforgeEngine();
    engine.registry.register(nexusFrontierGame);
    const s1 = engine.sessions.createSession({ gameSlug: "nexus-frontier", playerIds: ["p1"], difficulty: "easy", seed: "fr-seed" });
    const s2 = engine.sessions.createSession({ gameSlug: "nexus-frontier", playerIds: ["p1"], difficulty: "easy", seed: "fr-seed" });
    const v1 = engine.sessions.toSnapshot(s1, "p1").view as any;
    const v2 = engine.sessions.toSnapshot(s2, "p1").view as any;

    expect(v1.visibleTerrain).toEqual(v2.visibleTerrain);
    expect(v1.size).toBe(9);
    // Unexplored edge tiles MUST be masked as fog
    expect(v1.visibleTerrain[0][0]).toBe("fog");
    // Full island export withheld until >= 45% explored or won
    expect(v1.islandExportJson).toBeNull();
    expect(v1.npcs).toHaveLength(3);
  });

  it("supports movement, gathering, building, NPC talk, events, victory, and multiplayer shared world", () => {
    const engine = new PlayforgeEngine();
    engine.registry.register(nexusFrontierGame);
    const s = engine.sessions.createSession({ gameSlug: "nexus-frontier", playerIds: ["p1", "p2"], mode: "multiplayer", difficulty: "easy", seed: "coop-1" });

    // Talk to Quartermaster Vex & accept mission
    const talk = engine.sessions.applyAction(s.sessionId, "p1", { type: "talk", npcId: "npc-vex" });
    expect(talk.ok).toBe(true);
    expect((talk.snapshot.view as any).missions.find((m: any) => m.id === "m-timber").status).toBe("active");

    // Move West onto guaranteed forest tile -> gather +2 wood -> completes Timber Supply Run mission!
    expect(engine.sessions.applyAction(s.sessionId, "p1", { type: "move", dir: "W" }).ok).toBe(true);
    const g = engine.sessions.applyAction(s.sessionId, "p1", { type: "gather" });
    expect(g.ok).toBe(true);
    expect((g.snapshot.view as any).resources.wood).toBeGreaterThanOrEqual(4);
    expect((g.snapshot.view as any).missions.find((m: any) => m.id === "m-timber").status).toBe("completed");

    // Build outpost on forest tile (costs 2W, 1S)
    const b = engine.sessions.applyAction(s.sessionId, "p1", { type: "build", structure: "outpost" });
    expect(b.ok).toBe(true);
    expect((b.snapshot.view as any).structures).toHaveLength(1);
    // p2 immediately sees p1's constructed structure in shared state
    expect((engine.sessions.getSnapshot(s.sessionId, "p2").view as any).structures).toHaveLength(1);

    // Trigger environmental event
    const evt = engine.sessions.applyAction(s.sessionId, "p2", { type: "trigger_event" });
    expect(evt.ok).toBe(true);
    expect((evt.snapshot.view as any).activeEvent).not.toBeNull();

    // SMS command parser checks
    expect(nexusFrontierGame.parseTextCommand?.("BUILD RELAY")).toEqual({ type: "build", structure: "solar_relay" });
    expect(nexusFrontierGame.parseTextCommand?.("gather")).toEqual({ type: "gather" });
    expect(nexusFrontierGame.parseTextCommand?.("TALK")).toEqual({ type: "talk" });
  });

  it("validates custom island JSON strictly and rejects malformed payloads", () => {
    const engine = new PlayforgeEngine();
    engine.registry.register(nexusFrontierGame);
    const s = engine.sessions.createSession({ gameSlug: "nexus-frontier", playerIds: ["p1"], seed: "imp-1" });

    expect(engine.sessions.applyAction(s.sessionId, "p1", { type: "import_island", island: { name: "bad" } }).ok).toBe(false);

    const terrain = Array.from({ length: 7 }, () => Array.from({ length: 7 }, () => "grass"));
    terrain[3]![3] = "relic_site";
    const ok = engine.sessions.applyAction(s.sessionId, "p1", {
      type: "import_island",
      island: { name: "Shared Atoll", biome: "amber-mesa", size: 7, terrain },
    });
    expect(ok.ok).toBe(true);
    expect((ok.snapshot.view as any).islandName).toBe("Shared Atoll");
    expect((ok.snapshot.view as any).biome).toBe("amber-mesa");
  });

  it("exposes nexus-frontier in /api/v1/games and lists Net Forge provenance at /api/v1/github/provenance", async () => {
    const g = await request(appRef).get("/api/v1/games").expect(200);
    expect(g.body.games.map((x: any) => x.slug)).toContain("nexus-frontier");
    expect(g.body.total).toBeGreaterThanOrEqual(16);

    const p = await request(appRef).get("/api/v1/github/provenance").expect(200);
    const nf = p.body.records.find((r: any) => r.gameSlug === "nexus-frontier");
    expect(nf).toBeTruthy();
    expect(nf.referenceRepositories[0].fullName).toBe("netnetdev/net-forge");
    expect(nf.referenceRepositories[0].pinnedCommitSha).toBe("243b7cd59852a70725d7393c2864e59e657a927c");
  });
});
