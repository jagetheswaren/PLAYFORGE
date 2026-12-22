import crypto from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { io as ioClient, type Socket } from "socket.io-client";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPlayforgeApp, createPlayforgeEngine } from "../apps/api/src/app.js";
import { loadEnv } from "../apps/api/src/config/env.js";
import { SqliteDatabase } from "../apps/api/src/db/sqlite.js";
import { attachSocketServer } from "../apps/api/src/realtime/socket.js";
import { verifyTwilioSignature } from "../apps/api/src/services/messaging.js";

function waitForEvent<T = any>(socket: Socket, event: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for ${event}`)), 5000);
    socket.once(event, (data) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

describe("PLAYFORGE API, Persistence, Studio, Messaging & Real 2-Client Multiplayer", () => {
  let db: SqliteDatabase;
  let server: http.Server;
  let baseUrl: string;
  let appRef: any;
  let adminToken = "";
  let player2Token = "";

  beforeAll(async () => {
    const env = loadEnv({
      NODE_ENV: "test",
      SESSION_SECRET: "test-session-secret-0123456789abcdef",
      SQLITE_PATH: ":memory:",
      MONGODB_URI: "",
      GEMINI_API_KEY: "",
      TWILIO_ACCOUNT_SID: "",
      TWILIO_AUTH_TOKEN: "",
      ENABLE_MESSAGING_SANDBOX: "true",
    });
    db = new SqliteDatabase(":memory:");
    const engine = createPlayforgeEngine();
    const ctx = await createPlayforgeApp(db, env, engine);
    appRef = ctx.app;
    server = http.createServer(ctx.app);
    attachSocketServer(server, engine, db, env);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await db.close();
  });

  it("reports honest health and unconfigured Gemini/Twilio statuses", async () => {
    const res = await request(appRef).get("/api/v1/health").expect(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.db.driver).toBe("sqlite");
    expect(res.body.integrations.ai.configured).toBe(false);
    expect(res.body.integrations.messaging.twilioConfigured).toBe(false);
  });

  it("registers real accounts, grants first account admin role, and protects admin routes", async () => {
    const r1 = await request(appRef)
      .post("/api/v1/auth/register")
      .send({ email: "admin@playforge.test", username: "labadmin", password: "StrongPassword123!" })
      .expect(201);
    expect(r1.body.user.role).toBe("admin");
    adminToken = r1.body.token;

    const r2 = await request(appRef)
      .post("/api/v1/auth/register")
      .send({ email: "player2@playforge.test", username: "challenger", password: "StrongPassword123!" })
      .expect(201);
    expect(r2.body.user.role).toBe("developer");
    player2Token = r2.body.token;

    // Non-admin blocked from /admin/overview
    await request(appRef)
      .get("/api/v1/admin/overview")
      .set("Authorization", `Bearer ${player2Token}`)
      .expect(403);

    // Admin allowed
    await request(appRef)
      .get("/api/v1/admin/overview")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);
  });

  it("runs complete StoryVerse vertical slice: start -> save -> pause -> resume -> complete -> leaderboard", async () => {
    const created = await request(appRef)
      .post("/api/v1/sessions")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ gameSlug: "storyverse", difficulty: "easy" })
      .expect(201);
    const sid = created.body.session.sessionId;

    await request(appRef)
      .post(`/api/v1/sessions/${sid}/action`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ action: { type: "choose", choiceId: "crawl-vent" } })
      .expect(200);

    const paused = await request(appRef)
      .post(`/api/v1/sessions/${sid}/pause`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);
    expect(paused.body.session.status).toBe("paused");

    const resumed = await request(appRef)
      .post(`/api/v1/sessions/${sid}/resume`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);
    expect(resumed.body.session.status).toBe("active");

    await request(appRef)
      .post(`/api/v1/sessions/${sid}/action`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ action: { type: "choose", choiceId: "take-prism" } })
      .expect(200);
    await request(appRef)
      .post(`/api/v1/sessions/${sid}/action`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ action: { type: "choose", choiceId: "sprint-bridge" } })
      .expect(200);
    const done = await request(appRef)
      .post(`/api/v1/sessions/${sid}/action`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ action: { type: "choose", choiceId: "align-prism" } })
      .expect(200);

    expect(done.body.session.outcome.status).toBe("won");
    expect(done.body.unlockedAchievements.length).toBeGreaterThan(0);

    const lb = await request(appRef).get("/api/v1/leaderboards?gameSlug=storyverse").expect(200);
    expect(lb.body.entries.length).toBe(1);
    expect(lb.body.entries[0].username).toBe("labadmin");
  });

  it("enforces Studio moderation workflow and publishes validated games to /api/v1/games", async () => {
    const draft = await request(appRef)
      .post("/api/v1/studio/projects")
      .set("Authorization", `Bearer ${player2Token}`)
      .send({ title: "Community Quiz", slug: "community-quiz", templateType: "trivia" })
      .expect(201);

    const submitted = await request(appRef)
      .post(`/api/v1/studio/projects/${draft.body.project.id}/submit`)
      .set("Authorization", `Bearer ${player2Token}`)
      .expect(200);
    expect(submitted.body.project.status).toBe("pending_review");

    // Admin approves & publishes
    await request(appRef)
      .post(`/api/v1/admin/moderation/${draft.body.project.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ decision: "publish", note: "Looks clean!" })
      .expect(200);

    const list = await request(appRef).get("/api/v1/games").expect(200);
    expect(list.body.games.some((g: any) => g.slug === "community-quiz")).toBe(true);
  });

  it("returns honest 503 AI_UNCONFIGURED when GEMINI_API_KEY is absent", async () => {
    const res = await request(appRef)
      .post("/api/v1/ai/generate")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ prompt: "Create an underwater mystery adventure with oxygen mechanics.", templateType: "story" })
      .expect(503);
    expect(res.body.code).toBe("AI_UNCONFIGURED");
  });

  it("drives Classic Hangman over Messaging Bridge sandbox and validates Twilio HMAC signatures", async () => {
    const start = await request(appRef)
      .post("/api/v1/messaging/sandbox/command")
      .send({ channel: "sandbox", senderId: "+15551234", body: "PLAY classic-hangman" })
      .expect(200);
    expect(start.body.response.gameSlug).toBe("classic-hangman");

    const status = await request(appRef)
      .post("/api/v1/messaging/sandbox/command")
      .send({ channel: "sandbox", senderId: "+15551234", body: "GUESS E" })
      .expect(200);
    expect(status.body.response.text).toBeTruthy();

    // Verify Twilio HMAC-SHA1 logic directly
    const token = "secret-twilio-token";
    const url = "https://example.com/api/v1/messaging/twilio/webhook";
    const params = { Body: "HELP", From: "+15551234" };
    const sig = crypto
      .createHmac("sha1", token)
      .update(`${url}BodyHELPFrom+15551234`, "utf-8")
      .digest("base64");
    expect(verifyTwilioSignature(token, url, params, sig)).toBe(true);
    expect(verifyTwilioSignature(token, url, params, "bad-sig")).toBe(false);
  });

  it("synchronizes a real two-client Socket.IO Word Wars match and persists standings", async () => {
    const created = await request(appRef)
      .post("/api/v1/multiplayer/rooms")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ gameSlug: "word-wars", difficulty: "easy", title: "Integration Duel" })
      .expect(201);
    const code = created.body.room.code;

    const c1 = ioClient(baseUrl, { auth: { token: adminToken }, transports: ["websocket"] });
    const c2 = ioClient(baseUrl, { auth: { token: player2Token }, transports: ["websocket"] });

    try {
      await Promise.all([waitForEvent(c1, "connect"), waitForEvent(c2, "connect")]);

      const r1StateP = waitForEvent(c1, "room:state");
      c1.emit("room:join", { code });
      await r1StateP;

      const r2JoinedP = waitForEvent(c1, "room:state");
      const r2SelfP = waitForEvent(c2, "room:state");
      c2.emit("room:join", { code });
      const [, r2Self] = await Promise.all([r2JoinedP, r2SelfP]);
      expect(r2Self.players).toHaveLength(2);

      // Start match as host
      const g1P = waitForEvent(c1, "game:state");
      const g2P = waitForEvent(c2, "game:state");
      c1.emit("room:start", { code });
      const [g1] = await Promise.all([g1P, g2P]);
      expect(g1.view.round).toBe(1);

      // Advance through rounds 1 & 2 with both clients voting ready
      const round2P1 = waitForEvent(c1, "game:state");
      c1.emit("game:action", { code, action: { type: "next_round" } });
      await round2P1;

      const round2P2 = waitForEvent(c1, "game:state");
      c2.emit("game:action", { code, action: { type: "next_round" } });
      const afterR1 = await round2P2;
      expect(afterR1.view.round).toBe(2);

      const finishP = waitForEvent(c1, "match:completed");
      c1.emit("game:action", { code, action: { type: "next_round" } });
      c2.emit("game:action", { code, action: { type: "next_round" } });
      const completed = await finishP;
      expect(completed.standings).toHaveLength(2);

      const matches = await request(appRef).get("/api/v1/multiplayer/matches").expect(200);
      expect(matches.body.matches.length).toBeGreaterThanOrEqual(1);
      expect(matches.body.matches[0].roomCode).toBe(code);
    } finally {
      c1.disconnect();
      c2.disconnect();
    }
  });
});
