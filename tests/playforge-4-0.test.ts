import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PlayforgeEngine } from "@playforge/game-engine";
import { nexusFrontier3dGame, sampleIslandHeight } from "@playforge/game-nexus-frontier-3d";
import { createPlayforgeApp, createPlayforgeEngine } from "../apps/api/src/app.js";
import { loadEnv } from "../apps/api/src/config/env.js";
import { SqliteDatabase } from "../apps/api/src/db/sqlite.js";

describe("PLAYFORGE 4.0 — Real Provider Verification & NEXUS FRONTIER 3D", () => {
  let db: SqliteDatabase;
  let appRef: any;

  beforeAll(async () => {
    const env = loadEnv({
      NODE_ENV: "test",
      SESSION_SECRET: "pf4-test-secret-0123456789abcdef0123",
      SQLITE_PATH: ":memory:",
      MONGODB_URI: "",
      GEMINI_API_KEY: "",
      GOOGLE_TTS_API_KEY: "",
      IMAGE_PROVIDER_API_KEY: "",
      TWILIO_ACCOUNT_SID: "",
      TWILIO_AUTH_TOKEN: "",
      GCS_BUCKET: "",
      CLOUDINARY_URL: "",
    });
    db = new SqliteDatabase(":memory:");
    const engine = createPlayforgeEngine();
    const ctx = await createPlayforgeApp(db, env, engine);
    appRef = ctx.app;
  });

  afterAll(async () => {
    await db.close();
  });

  it("reports honest live provider verification statuses (zero fake checkmarks)", async () => {
    const res = await request(appRef).get("/api/v1/providers/verify?offline=1").expect(200);
    const byId = new Map<string, any>(res.body.providers.map((p: any) => [p.id, p]));

    expect(byId.get("sqlite")?.status).toBe("connected");
    expect(byId.get("3d-generation")?.status).toBe("local-active");
    expect(byId.get("webaudio-synth")?.status).toBe("local-active");
    expect(byId.get("local-upload")?.status).toBe("local-active");

    // Unconfigured external keys MUST report honest unconfigured
    expect(byId.get("gemini")?.status).toBe("unconfigured");
    expect(byId.get("nvidia-opencode")?.status).toBe("unconfigured");
    expect(byId.get("twilio")?.status).toBe("unconfigured");
    expect(byId.get("google-cloud-tts")?.status).toBe("unconfigured");
    expect(byId.get("gcs-storage")?.status).toBe("unconfigured");
    expect(byId.get("cloudinary")?.status).toBe("unconfigured");
    expect(byId.get("image-gen-adapter")?.status).toBe("unconfigured");

    const single = await request(appRef).post("/api/v1/providers/verify/gemini").expect(200);
    expect(single.body.provider.status).toBe("unconfigured");
  });

  it("validates 3D island height, collision clamping, collecting, NPC, relay victory & save/load", () => {
    const engine = new PlayforgeEngine();
    engine.registry.register(nexusFrontier3dGame);
    const s = engine.sessions.createSession({ gameSlug: "nexus-frontier-3d", playerIds: ["p1"], difficulty: "medium", seed: "f3d-seed" });

    // Deterministic height outside/inside island
    expect(sampleIslandHeight(0, 0)).toBeGreaterThan(-1);
    expect(sampleIslandHeight(30, 0)).toBe(-1.8);

    // Island boundary clamping (cannot fall off world at x=99)
    const clamped = engine.sessions.applyAction(s.sessionId, "p1", { type: "sync_pos", x: 99, z: 0 });
    expect(clamped.ok).toBe(true);
    expect((clamped.snapshot.view as any).player.x).toBeLessThan(20.5);

    // Distance gate prevents cheating remote collection
    const snap = engine.sessions.getSnapshot(s.sessionId, "p1").view as any;
    const farCrystal = snap.collectibles.find((c: any) => c.kind === "crystal");
    expect(engine.sessions.applyAction(s.sessionId, "p1", { type: "collect", itemId: farCrystal.id }).ok).toBe(false);

    // Talk to Archivist Nyx
    expect(engine.sessions.applyAction(s.sessionId, "p1", { type: "talk_npc" }).ok).toBe(true);

    // Collect 4 crystals + 3 wood legitimately by moving near each
    const crystals = snap.collectibles.filter((c: any) => c.kind === "crystal").slice(0, 4);
    const woods = snap.collectibles.filter((c: any) => c.kind === "wood").slice(0, 3);
    for (const item of [...crystals, ...woods]) {
      engine.sessions.applyAction(s.sessionId, "p1", { type: "sync_pos", x: item.x, z: item.z });
      expect(engine.sessions.applyAction(s.sessionId, "p1", { type: "collect", itemId: item.id }).ok).toBe(true);
    }

    // Power both 3D Solar Relays -> Victory!
    for (const relay of snap.relays) {
      engine.sessions.applyAction(s.sessionId, "p1", { type: "sync_pos", x: relay.x, z: relay.z });
      expect(engine.sessions.applyAction(s.sessionId, "p1", { type: "build_relay", relayId: relay.id }).ok).toBe(true);
    }
    const endSnap = engine.sessions.getSnapshot(s.sessionId, "p1");
    expect(endSnap.outcome.status).toBe("won");
    expect(endSnap.scores.p1).toBeGreaterThan(1000);

    // SMS commands & save/load round-trip
    expect(nexusFrontier3dGame.parseTextCommand?.("TALK")).toEqual({ type: "talk_npc" });
    expect(nexusFrontier3dGame.parseTextCommand?.("save")).toEqual({ type: "save_checkpoint" });
    const raw = JSON.parse(JSON.stringify(engine.sessions.exportRaw(s.sessionId)));
    const e2 = new PlayforgeEngine();
    e2.registry.register(nexusFrontier3dGame);
    e2.sessions.loadSession(raw);
    expect(e2.sessions.getSnapshot(s.sessionId, "p1").outcome.status).toBe("won");
  });

  it("registers nexus-frontier-3d in /api/v1/games", async () => {
    const res = await request(appRef).get("/api/v1/games").expect(200);
    expect(res.body.games.map((g: any) => g.slug)).toContain("nexus-frontier-3d");
    expect(res.body.total).toBe(17);
  });
});
