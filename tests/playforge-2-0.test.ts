import http from "node:http";
import type { AddressInfo } from "node:net";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  compileBlueprintToGame,
  createDefaultBlueprint,
  validateGameBlueprint,
} from "@playforge/game-sdk";
import { PlayforgeEngine } from "@playforge/game-engine";
import { createPlayforgeApp, createPlayforgeEngine } from "../apps/api/src/app.js";
import { loadEnv } from "../apps/api/src/config/env.js";
import { SqliteDatabase } from "../apps/api/src/db/sqlite.js";

describe("PLAYFORGE 2.0 — Blueprint, GDD, Assets, VFX/Audio, Logic Graph & Providers", () => {
  let db: SqliteDatabase;
  let server: http.Server;
  let appRef: any;
  let adminToken = "";
  let devToken = "";

  beforeAll(async () => {
    const env = loadEnv({
      NODE_ENV: "test",
      SESSION_SECRET: "pf2-test-secret-0123456789abcdef01",
      SQLITE_PATH: ":memory:",
      MONGODB_URI: "",
      GEMINI_API_KEY: "",
      GOOGLE_TTS_API_KEY: "",
      IMAGE_PROVIDER_API_KEY: "",
      GCS_BUCKET: "",
      UPLOAD_DIR: "./data-test-uploads",
    });
    db = new SqliteDatabase(":memory:");
    const engine = createPlayforgeEngine();
    const ctx = await createPlayforgeApp(db, env, engine);
    appRef = ctx.app;
    server = http.createServer(ctx.app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    void (server.address() as AddressInfo);

    const a = await request(appRef)
      .post("/api/v1/auth/register")
      .send({ email: "pf2admin@test.io", username: "pf2admin", password: "StrongPassword123!" })
      .expect(201);
    adminToken = a.body.token;

    const d = await request(appRef)
      .post("/api/v1/auth/register")
      .send({ email: "pf2dev@test.io", username: "pf2dev", password: "StrongPassword123!" })
      .expect(201);
    devToken = d.body.token;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await db.close();
  });

  it("validates default Blueprint v2.0, compiles safely, plays to victory, and rejects cyclic logic graphs", () => {
    const bp = createDefaultBlueprint("Vault Proof");
    const v = validateGameBlueprint(bp);
    expect(v.valid).toBe(true);
    expect(v.stats.scenes).toBe(2);
    expect(v.stats.endings).toBe(1);

    const compiled = compileBlueprintToGame(bp, { slug: "vault-proof", version: "2.0.0", author: "tester" });
    const engine = new PlayforgeEngine();
    engine.registry.register(compiled);
    const s = engine.sessions.createSession({ gameSlug: "vault-proof", playerIds: ["u1"] });

    // Door locked without Access Key
    expect(engine.sessions.applyAction(s.sessionId, "u1", { type: "interact", objectId: "obj-door" }).ok).toBe(false);
    // Collect Access Key -> open door -> win!
    expect(engine.sessions.applyAction(s.sessionId, "u1", { type: "interact", objectId: "obj-key" }).ok).toBe(true);
    const win = engine.sessions.applyAction(s.sessionId, "u1", { type: "interact", objectId: "obj-door" });
    expect(win.ok).toBe(true);
    expect(win.snapshot.outcome.status).toBe("won");
    expect((win.snapshot.view as any).logicTrace.length).toBeGreaterThan(0);

    // Cycle detection rejects cyclic DAG
    const cyclic = structuredClone(bp);
    cyclic.logicGraph.edges.push({ id: "cyc", from: "n-a2", to: "n-ev1", branch: "next" });
    expect(validateGameBlueprint(cyclic).valid).toBe(false);

    // Script markup rejected
    const xss = structuredClone(bp);
    xss.scenes[0]!.description = "<script>alert(1)</script>";
    expect(validateGameBlueprint(xss).valid).toBe(false);
  });

  it("lists Provider Marketplace honestly and returns 503 for unconfigured Gemini / Image / TTS adapters", async () => {
    const prov = await request(appRef).get("/api/v1/providers").expect(200);
    expect(prov.body.providers.length).toBeGreaterThanOrEqual(8);
    expect(prov.body.providers.find((p: any) => p.id === "gemini").status).toBe("unconfigured");
    expect(prov.body.providers.find((p: any) => p.id === "google-cloud-tts").status).toBe("unconfigured");
    expect(prov.body.providers.find((p: any) => p.id === "local-upload").status).toBe("local-active");

    await request(appRef)
      .post("/api/v1/creator/ai/gdd")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ prompt: "A subterranean mystery vault with glowing doors" })
      .expect(503);

    await request(appRef)
      .post("/api/v1/creator/ai/blueprint")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ prompt: "A subterranean mystery vault with glowing doors" })
      .expect(503);

    await request(appRef)
      .post("/api/v1/creator/ai/image")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({})
      .expect(503);

    await request(appRef)
      .post("/api/v1/creator/ai/tts")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({})
      .expect(503);
  });

  it("supports full creator lifecycle: create -> lock GDD -> upload asset -> reject bad SVG -> test report -> rollback -> publish", async () => {
    const created = await request(appRef)
      .post("/api/v1/creator/projects")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ title: "Signal Chamber", slug: "signal-chamber", genre: "mystery" })
      .expect(201);
    const pid = created.body.project.projectId;

    // Lock GDD section & verify overwrite is rejected (409) without confirm
    const lockedGdd = structuredClone(created.body.gdd);
    lockedGdd.sections[0].locked = true;
    await request(appRef)
      .put(`/api/v1/creator/projects/${pid}/gdd`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ content: lockedGdd })
      .expect(200);

    const modified = structuredClone(lockedGdd);
    modified.sections[0].content = "Attempted silent overwrite";
    await request(appRef)
      .put(`/api/v1/creator/projects/${pid}/gdd`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ content: modified })
      .expect(409);

    // Real PNG upload + safe SVG rejection + ownership guard
    const pngBase64 = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      "base64"
    ).toString("base64");
    const up = await request(appRef)
      .post(`/api/v1/creator/projects/${pid}/assets`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "pixel.png", category: "object", mimeType: "image/png", dataBase64: pngBase64 })
      .expect(201);
    expect(up.body.asset.sha256).toBeTruthy();

    // Non-owner cannot delete admin's asset
    await request(appRef)
      .delete(`/api/v1/creator/assets/${up.body.asset.id}`)
      .set("Authorization", `Bearer ${devToken}`)
      .expect(403);

    // Malicious SVG rejected
    await request(appRef)
      .post(`/api/v1/creator/projects/${pid}/assets`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "bad.svg",
        category: "ui",
        mimeType: "image/svg+xml",
        dataBase64: Buffer.from("<svg><script>alert(1)</script></svg>").toString("base64"),
      })
      .expect(400);

    // Real server-side smoke test report passes
    const report = await request(appRef)
      .post(`/api/v1/creator/projects/${pid}/test-report`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);
    expect(report.body.report.passed).toBe(true);
    expect(report.body.report.stats.compileOk).toBe(true);

    // Update blueprint -> rollback to initial version
    const bpEdit = structuredClone(created.body.project.content);
    bpEdit.title = "Signal Chamber v2";
    await request(appRef)
      .put(`/api/v1/creator/projects/${pid}/blueprint`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ content: bpEdit, note: "Rename test" })
      .expect(200);

    const detail = await request(appRef)
      .get(`/api/v1/creator/projects/${pid}/blueprint`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);
    const origVer = detail.body.versions[detail.body.versions.length - 1];
    const rb = await request(appRef)
      .post(`/api/v1/creator/projects/${pid}/rollback`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ versionId: origVer.id })
      .expect(200);
    expect(rb.body.project.title).toBe("Signal Chamber");

    // Publish -> discoverable in /api/v1/games!
    const pub = await request(appRef)
      .post(`/api/v1/creator/projects/${pid}/publish`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);
    expect(pub.body.project.status).toBe("published");

    const catalog = await request(appRef).get("/api/v1/games").expect(200);
    expect(catalog.body.games.some((g: any) => g.slug === "signal-chamber")).toBe(true);

    // Clean up test asset file
    await request(appRef)
      .delete(`/api/v1/creator/assets/${up.body.asset.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);
  });
});
