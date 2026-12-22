import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { PlayforgeEngine } from "@playforge/game-engine";
import { createPlayforgeEngine } from "../apps/api/src/app.js";
import {
  getCircuitBreakerState,
  resetCircuitBreakers,
  resilientFetch,
  ResilientHttpError,
} from "../apps/api/src/services/resilientFetch.js";

describe("PLAYFORGE Master Audit — Resilience, Plugin Isolation, A11y & 16-Game Smoke Matrix", () => {
  beforeEach(() => {
    resetCircuitBreakers();
  });

  it("short-circuits DNS ENOTFOUND without blind retry storms", async () => {
    let calls = 0;
    const mockFetch = (async () => {
      calls += 1;
      const err = new Error("fetch failed") as Error & { cause?: { code: string } };
      err.cause = { code: "ENOTFOUND" };
      throw err;
    }) as typeof fetch;

    await expect(
      resilientFetch("https://dns-fail.example.test/api", {
        maxRetries: 3,
        baseDelayMs: 5,
        fetchImpl: mockFetch,
      })
    ).rejects.toMatchObject({ kind: "dns", retryable: false, statusCode: 503 });
    expect(calls).toBe(1);
  });

  it("retries transient HTTP 503 with backoff and recovers cleanly", async () => {
    let calls = 0;
    const mockFetch = (async () => {
      calls += 1;
      if (calls === 1) return new Response("unavailable", { status: 503 });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;

    const res = await resilientFetch("https://recover.example.test/health", {
      maxRetries: 2,
      baseDelayMs: 5,
      fetchImpl: mockFetch,
    });
    expect(res.status).toBe(200);
    expect(calls).toBe(2);
    expect(getCircuitBreakerState("recover.example.test").open).toBe(false);
  });

  it("opens per-host circuit breaker after repeated failures", async () => {
    let calls = 0;
    const mockFetch = (async () => {
      calls += 1;
      const err = new Error("wsasend reset") as Error & { cause?: { code: string } };
      err.cause = { code: "ECONNRESET" };
      throw err;
    }) as typeof fetch;

    for (let i = 0; i < 4; i++) {
      await resilientFetch("https://flaky.example.test/data", {
        maxRetries: 0,
        baseDelayMs: 1,
        fetchImpl: mockFetch,
      }).catch(() => {});
    }
    expect(calls).toBe(4);
    expect(getCircuitBreakerState("flaky.example.test").open).toBe(true);

    try {
      await resilientFetch("https://flaky.example.test/data", { maxRetries: 0, fetchImpl: mockFetch });
      throw new Error("expected circuit_open error");
    } catch (err) {
      expect(err).toBeInstanceOf(ResilientHttpError);
      expect((err as ResilientHttpError).kind).toBe("circuit_open");
    }
    // Call count stayed at 4 because circuit breaker blocked outbound call
    expect(calls).toBe(4);
  });

  it("isolates faulty plugins atomically and supports clean unregisterPlugin", () => {
    const engine = new PlayforgeEngine();
    const badPlugin = {
      pluginId: "broken-plugin",
      name: "Broken",
      version: "0.0.1",
      description: "Malformed",
      author: "test",
      games: [{ manifest: { slug: "", version: "1.0.0" } } as any],
    };

    const result = engine.plugins.registerPluginSafe(badPlugin);
    expect(result.ok).toBe(false);
    expect(engine.plugins.hasPlugin("broken-plugin")).toBe(false);
    expect(engine.plugins.getQuarantinedErrors()).toHaveLength(1);

    const validPlugin = {
      pluginId: "ok-plugin",
      name: "OK",
      version: "1.0.0",
      description: "Minimal",
      author: "test",
      games: [
        {
          manifest: {
            id: "ok-id",
            slug: "ok-mini",
            version: "1.0.0",
            title: "OK Mini",
            tagline: "t",
            description: "d",
            category: "classic",
            modes: ["single-player"],
            capabilities: [],
            difficulties: ["easy"],
            minPlayers: 1,
            maxPlayers: 1,
            estimatedMinutes: 1,
            accentColor: "#E8A33D",
            secondaryColor: "#4EC4B6",
            artworkKey: "ok-mini",
            instructions: [],
            tags: [],
            author: "test",
          },
          createInitialState: () => ({ v: 0 }),
          validateAction: () => ({ ok: true }),
          reduce: (s: { v: number }) => ({ state: { v: s.v + 1 } }),
          getPublicView: (s: { v: number }) => s,
          scorePlayer: (s: { v: number }) => s.v,
          evaluateOutcome: () => ({ status: "ongoing" as const }),
        },
      ],
    };
    expect(engine.plugins.registerPluginSafe(validPlugin).ok).toBe(true);
    expect(engine.registry.has("ok-mini")).toBe(true);
    expect(engine.plugins.unregisterPlugin("ok-plugin")).toBe(true);
    expect(engine.registry.has("ok-mini")).toBe(false);
  });

  it("smoke-tests all 16 registered games through create -> invalid action -> save/load -> restart", () => {
    const engine = createPlayforgeEngine();
    const manifests = engine.registry.listManifests();
    expect(manifests.length).toBe(16);

    for (const m of manifests) {
      const s = engine.sessions.createSession({ gameSlug: m.slug, playerIds: ["audit-u1"], difficulty: "medium", seed: `audit-${m.slug}` });
      const snap = engine.sessions.toSnapshot(s, "audit-u1");
      expect(snap.view, `${m.slug} missing public view`).toBeDefined();

      // Invalid action must be rejected safely, never throwing uncaught exception
      const bad = engine.sessions.applyAction(s.sessionId, "audit-u1", { type: "__invalid_audit__" });
      expect(bad.ok, `${m.slug} unexpectedly accepted invalid action`).toBe(false);

      // Save & reload round-trip
      const raw = JSON.parse(JSON.stringify(engine.sessions.exportRaw(s.sessionId)));
      const engine2 = createPlayforgeEngine();
      engine2.sessions.loadSession(raw);
      expect(engine2.sessions.getSnapshot(s.sessionId, "audit-u1").gameSlug).toBe(m.slug);

      // Clean restart
      const restarted = engine.sessions.restartSession(s.sessionId);
      expect(restarted.outcome.status).toBe("ongoing");
    }
  });

  it("ensures every input and textarea in NEXUS renderers declares id & name attributes", () => {
    for (const rel of [
      "apps/web/src/components/NexusArenaRenderer.tsx",
      "apps/web/src/components/NexusFrontierRenderer.tsx",
    ]) {
      const src = readFileSync(path.resolve(process.cwd(), rel), "utf8");
      const tags = [...src.matchAll(/<(input|textarea)\b[\s\S]*?>/g)].map((m) => m[0]);
      expect(tags.length).toBeGreaterThan(0);
      for (const tag of tags) {
        expect(tag, `${rel} field missing id=`).toMatch(/\bid=/);
        expect(tag, `${rel} field missing name=`).toMatch(/\bname=/);
      }
    }
  });
});
