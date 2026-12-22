import { randomUUID } from "node:crypto";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { brainCircuitGame } from "@playforge/game-brain-circuit";
import { codeDungeonGame } from "@playforge/game-code-dungeon";
import { echoDetectiveGame } from "@playforge/game-echo-detective";
import { PlayforgeEngine } from "@playforge/game-engine";
import { escapeProtocolGame } from "@playforge/game-escape-protocol";
import { fusion2048Game } from "@playforge/game-fusion-2048";
import { infiniteCardsGame } from "@playforge/game-infinite-cards";
import { kingdomBuilderGame } from "@playforge/game-kingdom-builder";
import { compileDeclarativeGame, STUDIO_TEMPLATES, validateGamePackage } from "@playforge/game-sdk";
import { mysteryGridGame } from "@playforge/game-mystery-grid";
import { nexusArenaGame } from "@playforge/game-nexus-arena";
import { nexusFrontierGame } from "@playforge/game-nexus-frontier";
import { nexusFrontier3dGame } from "@playforge/game-nexus-frontier-3d";
import { pixelQuestGame } from "@playforge/game-pixel-quest";
import { quizArenaGame } from "@playforge/game-quiz-arena";
import { classicHangmanPlugin } from "@playforge/plugin-classic-hangman";
import { storyverseGame } from "@playforge/game-storyverse";
import { timeloopGame } from "@playforge/game-timeloop";
import { wordWarsGame } from "@playforge/game-word-wars";
import {
  AiGenerateRequestSchema,
  CreateRoomSchema,
  CreateSessionSchema,
  GameActionRequestSchema,
  LoginSchema,
  MessagingCommandSchema,
  ModerationActionSchema,
  PLATFORM_ACHIEVEMENTS,
  ProfileUpdateSchema,
  RegisterSchema,
  ReviewSchema,
  StudioProjectCreateSchema,
  StudioProjectUpdateSchema,
} from "@playforge/shared";
import type { GameCapability, GameCategory, GameMode } from "@playforge/shared";
import {
  attachAuth,
  buildAuthUser,
  createSessionExpiry,
  generateSessionToken,
  hashPassword,
  hashToken,
  requireAuth,
  requireRole,
  SESSION_COOKIE_NAME,
  verifyPassword,
} from "./auth/index.js";
import type { AppEnv } from "./config/env.js";
import type { CustomGameRecord, DatabaseRepositories } from "./db/types.js";
import { AiCreatorService } from "./services/aiCreator.js";
import { logger } from "./services/logger.js";
import { formatTwiml, MessagingService, verifyTwilioSignature } from "./services/messaging.js";
import { createCreatorRouter, mountBlueprint } from "./routes/creator.js";
import { createGitHubRemixRouter } from "./routes/github.js";
import { createProviderHealthRouter } from "./routes/providers.js";

export interface PlayforgeAppContext {
  app: express.Express;
  engine: PlayforgeEngine;
  db: DatabaseRepositories;
  env: AppEnv;
  ai: AiCreatorService;
  messaging: MessagingService;
}

export function createPlayforgeEngine(): PlayforgeEngine {
  const engine = new PlayforgeEngine();
  // Wave 1 proof games
  engine.registry.register(storyverseGame);
  engine.registry.register(mysteryGridGame);
  engine.registry.register(wordWarsGame);
  // Wave 2 full expansion
  engine.registry.register(brainCircuitGame);
  engine.registry.register(timeloopGame);
  engine.registry.register(codeDungeonGame);
  engine.registry.register(pixelQuestGame);
  engine.registry.register(kingdomBuilderGame);
  engine.registry.register(echoDetectiveGame);
  engine.registry.register(escapeProtocolGame);
  engine.registry.register(infiniteCardsGame);
  engine.registry.register(quizArenaGame);
  // PLAYFORGE 3.0–4.0 GitHub Remixes, NEXUS Arena, Frontier 2D & Frontier 3D
  engine.registry.register(fusion2048Game);
  engine.registry.register(nexusArenaGame);
  engine.registry.register(nexusFrontierGame);
  engine.registry.register(nexusFrontier3dGame);
  // Heritage plugins
  engine.plugins.registerPlugin(classicHangmanPlugin);
  return engine;
}

function mountCustomGame(engine: PlayforgeEngine, game: CustomGameRecord): void {
  const compiled = compileDeclarativeGame(game.content, {
    slug: game.slug,
    version: game.version,
    author: game.authorUsername,
    accentColor: game.accentColor,
  });
  engine.registry.register(compiled);
}

function bumpPatchVersion(version: string): string {
  const parts = version.split(".").map((n) => Number.parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return "1.0.1";
  return `${parts[0]}.${parts[1]}.${(parts[2] ?? 0) + 1}`;
}

function pstr(req: Request, key: string): string {
  const val = req.params[key];
  return Array.isArray(val) ? (val[0] ?? "") : (val ?? "");
}

export async function createPlayforgeApp(
  db: DatabaseRepositories,
  env: AppEnv,
  engine: PlayforgeEngine = createPlayforgeEngine()
): Promise<PlayforgeAppContext> {
  // Mount all published custom games & PLAYFORGE 2.0 Blueprints from DB on boot
  const [publishedCustom, publishedBlueprints] = await Promise.all([
    db.listCustomGames({ status: ["published"] }),
    db.listPublishedBlueprints(),
  ]);
  for (const g of publishedCustom) {
    try {
      mountCustomGame(engine, g);
    } catch (err) {
      logger.warn("Failed to mount published custom game", { slug: g.slug, error: String(err) });
    }
  }
  for (const bp of publishedBlueprints) {
    try {
      mountBlueprint(engine, bp);
    } catch (err) {
      logger.warn("Failed to mount published blueprint", { slug: bp.slug, error: String(err) });
    }
  }

  const ai = new AiCreatorService(env);
  const messaging = new MessagingService(engine, db, env);

  const app = express();
  app.set("trust proxy", 1);

  const allowedOrigins = env.CORS_ORIGIN.split(",").map((s) => s.trim());
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.includes(origin) || env.NODE_ENV !== "production") {
          cb(null, true);
        } else {
          cb(new Error("Origin not allowed by CORS"));
        }
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: "8mb" }));
  app.use(express.urlencoded({ extended: false }));
  app.use(cookieParser());

  // Request logging & metrics
  app.use((req, res, next) => {
    logger.metrics.requestsTotal += 1;
    const start = Date.now();
    res.on("finish", () => {
      if (res.statusCode >= 500) logger.metrics.apiErrorsTotal += 1;
      logger.info("http_request", {
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Date.now() - start,
      });
    });
    next();
  });

  if (env.NODE_ENV !== "test") {
    app.use(
      "/api/",
      rateLimit({
        windowMs: 60 * 1000,
        max: 240,
        standardHeaders: true,
        legacyHeaders: false,
      })
    );
  }

  app.use(attachAuth(db, env.SESSION_SECRET));

  const setSessionCookie = (res: Response, token: string) => {
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: env.NODE_ENV === "production" ? "none" : "lax",
      secure: env.NODE_ENV === "production",
      maxAge: 1000 * 60 * 60 * 24 * 7,
      path: "/",
    });
  };

  // Helper to persist engine sessions & award completions/achievements
  const persistSession = async (userId: string, sessionId: string) => {
    const raw = engine.sessions.exportRaw(sessionId);
    if (!raw) return;
    const score = raw.scores[userId] ?? 0;
    await db.upsertGameSession({
      sessionId: raw.sessionId,
      userId,
      gameSlug: raw.gameSlug,
      mode: raw.mode,
      difficulty: raw.difficulty,
      status: raw.status,
      score,
      outcomeStatus: raw.outcome.status,
      serializedState: JSON.stringify(raw),
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  };

  const restoreSessionIfNeeded = async (sessionId: string) => {
    if (engine.sessions.getRaw(sessionId)) return true;
    const rec = await db.findGameSession(sessionId);
    if (!rec) return false;
    const parsed = JSON.parse(rec.serializedState);
    if (!engine.registry.has(parsed.gameSlug)) {
      const custom = await db.findCustomGameBySlug(parsed.gameSlug);
      if (custom) mountCustomGame(engine, custom);
    }
    engine.sessions.loadSession(parsed);
    return true;
  };

  const handleCompletionSideEffects = async (
    userId: string,
    username: string,
    displayName: string,
    sessionId: string
  ) => {
    const raw = engine.sessions.getRaw(sessionId);
    if (!raw || raw.outcome.status === "ongoing") return [];
    const score = raw.scores[userId] ?? 0;
    const won = raw.outcome.status === "won" || raw.outcome.endingId === "secret";
    const now = new Date().toISOString();

    await db.addLeaderboardEntry({
      id: randomUUID(),
      gameSlug: raw.gameSlug,
      userId,
      username,
      displayName,
      score,
      difficulty: raw.difficulty,
      outcomeStatus: raw.outcome.status,
      createdAt: now,
    });

    await db.incrementProfileStats(userId, {
      points: score,
      played: 1,
      won: won ? 1 : 0,
    });

    const existing = new Set((await db.getUserAchievements(userId)).map((a) => a.achievementId));
    const completedCount = await db.countUserCompletedSessions(userId);
    const unlocks = engine.achievements.evaluateUnlocks({
      gameSlug: raw.gameSlug,
      difficulty: raw.difficulty,
      outcome: raw.outcome,
      score,
      completedSessionsCount: completedCount,
      existingIds: existing,
    });
    for (const u of unlocks) {
      await db.unlockAchievement({ userId, achievementId: u.id, unlockedAt: now });
      engine.events.emit({
        type: "achievement.unlocked",
        timestamp: now,
        sessionId,
        gameSlug: raw.gameSlug,
        actorId: userId,
        payload: { achievementId: u.id, title: u.title },
      });
    }
    return unlocks;
  };

  const router = express.Router();

  // ---- HEALTH & OBSERVABILITY ----
  router.get("/health", async (_req, res) => {
    const dbPing = await db.ping();
    res.json({
      status: dbPing.ok ? "ok" : "degraded",
      version: "0.1.0",
      nodeVersion: process.version,
      db: { driver: db.driver, ...dbPing },
      engine: {
        registeredGames: engine.registry.count(),
        registeredPlugins: engine.plugins.listPlugins().length,
      },
      integrations: {
        ai: ai.getStatus(),
        messaging: messaging.getStatus(),
      },
      metrics: logger.metrics,
    });
  });

  // ---- AUTH ----
  router.post("/auth/register", async (req, res, next) => {
    try {
      const parsed = RegisterSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Validation failed", details: parsed.error.issues });
        return;
      }
      const { email, username, password, displayName } = parsed.data;
      if (await db.findUserByEmail(email)) {
        res.status(409).json({ error: "An account with this email already exists." });
        return;
      }
      if (await db.findUserByUsername(username)) {
        res.status(409).json({ error: "This username is already taken." });
        return;
      }
      const now = new Date().toISOString();
      const existingUsers = await db.getOverviewCounts();
      // First registered account becomes admin so local setups have a real admin role without hardcoded passwords.
      const role = existingUsers.users === 0 ? "admin" : "developer";
      const userId = randomUUID();
      const userRec = {
        id: userId,
        email: email.toLowerCase(),
        username,
        passwordHash: hashPassword(password),
        role: role as "admin" | "developer" | "player",
        createdAt: now,
      };
      const profileRec = {
        userId,
        displayName: displayName ?? username,
        bio: "",
        accentColor: "#22D3EE",
        reducedMotion: false,
        soundEnabled: true,
        totalPoints: 0,
        gamesPlayed: 0,
        gamesWon: 0,
        updatedAt: now,
      };
      await db.createUser(userRec, profileRec);

      const token = generateSessionToken();
      await db.createAuthSession({
        tokenHash: hashToken(token, env.SESSION_SECRET),
        userId,
        expiresAt: createSessionExpiry(),
        createdAt: now,
      });
      setSessionCookie(res, token);
      res.status(201).json({ user: buildAuthUser(userRec, profileRec), token });
    } catch (err) {
      next(err);
    }
  });

  router.post("/auth/login", async (req, res, next) => {
    try {
      const parsed = LoginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid email or password format." });
        return;
      }
      const user = await db.findUserByEmail(parsed.data.email);
      if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
        res.status(401).json({ error: "Invalid email or password." });
        return;
      }
      const profile = await db.getProfile(user.id);
      const token = generateSessionToken();
      await db.createAuthSession({
        tokenHash: hashToken(token, env.SESSION_SECRET),
        userId: user.id,
        expiresAt: createSessionExpiry(),
        createdAt: new Date().toISOString(),
      });
      setSessionCookie(res, token);
      res.json({ user: buildAuthUser(user, profile), token });
    } catch (err) {
      next(err);
    }
  });

  router.post("/auth/logout", async (req, res, next) => {
    try {
      if (req.sessionTokenHash) {
        await db.deleteAuthSession(req.sessionTokenHash);
      }
      res.clearCookie(SESSION_COOKIE_NAME, { path: "/" });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.get("/auth/me", async (req, res) => {
    if (!req.user) {
      res.json({ user: null, profile: null });
      return;
    }
    const profile = await db.getProfile(req.user.id);
    res.json({ user: req.user, profile });
  });

  // ---- GAMES & DISCOVERY ----
  router.get("/games", (_req, res) => {
    const q = typeof _req.query.q === "string" ? _req.query.q : undefined;
    const category = typeof _req.query.category === "string" ? (_req.query.category as GameCategory) : undefined;
    const mode = typeof _req.query.mode === "string" ? (_req.query.mode as GameMode) : undefined;
    const capability =
      typeof _req.query.capability === "string" ? (_req.query.capability as GameCapability) : undefined;
    const games = engine.registry.listManifests({ q, category, mode, capability });
    res.json({ games, total: games.length });
  });

  router.get("/games/:slug", async (req, res, next) => {
    try {
      const slug = pstr(req, "slug");
      const def = engine.registry.get(slug);
      if (!def) {
        res.status(404).json({ error: "Game not found." });
        return;
      }
      const [reviews, leaderboard] = await Promise.all([
        db.listReviews(slug),
        db.getLeaderboard(slug, 10),
      ]);
      const avgRating =
        reviews.length > 0
          ? Number((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1))
          : null;
      res.json({ game: def.manifest, reviews, avgRating, leaderboard });
    } catch (err) {
      next(err);
    }
  });

  router.post("/games/:slug/reviews", requireAuth, async (req, res, next) => {
    try {
      const slug = pstr(req, "slug");
      const def = engine.registry.get(slug);
      if (!def) {
        res.status(404).json({ error: "Game not found." });
        return;
      }
      const parsed = ReviewSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid review", details: parsed.error.issues });
        return;
      }
      await db.upsertReview({
        id: randomUUID(),
        gameSlug: slug,
        userId: req.user!.id,
        username: req.user!.username,
        rating: parsed.data.rating,
        comment: parsed.data.comment,
        createdAt: new Date().toISOString(),
      });
      res.status(201).json({ reviews: await db.listReviews(slug) });
    } catch (err) {
      next(err);
    }
  });

  // ---- ENGINE SESSIONS ----
  router.post("/sessions", requireAuth, async (req, res, next) => {
    try {
      const parsed = CreateSessionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid session payload", details: parsed.error.issues });
        return;
      }
      const { gameSlug, difficulty, config } = parsed.data;
      if (!engine.registry.has(gameSlug)) {
        res.status(404).json({ error: `Game "${gameSlug}" not found in registry.` });
        return;
      }
      const session = engine.sessions.createSession({
        gameSlug,
        playerIds: [req.user!.id],
        difficulty,
        mode: "single-player",
        config,
      });
      await persistSession(req.user!.id, session.sessionId);
      await db.incrementGamePlays(gameSlug).catch(() => {});
      res.status(201).json({ session: engine.sessions.toSnapshot(session, req.user!.id) });
    } catch (err) {
      logger.metrics.sessionFailuresTotal += 1;
      next(err);
    }
  });

  router.get("/sessions", requireAuth, async (req, res, next) => {
    try {
      const list = await db.listUserGameSessions(req.user!.id, 40);
      res.json({
        sessions: list.map((s) => ({
          sessionId: s.sessionId,
          gameSlug: s.gameSlug,
          mode: s.mode,
          difficulty: s.difficulty,
          status: s.status,
          score: s.score,
          outcomeStatus: s.outcomeStatus,
          createdAt: s.createdAt,
          updatedAt: s.updatedAt,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get("/sessions/:id", requireAuth, async (req, res, next) => {
    try {
      const id = pstr(req, "id");
      const ok = await restoreSessionIfNeeded(id);
      if (!ok) {
        res.status(404).json({ error: "Session not found." });
        return;
      }
      const raw = engine.sessions.getRaw(id)!;
      if (!raw.playerIds.includes(req.user!.id) && req.user!.role !== "admin") {
        res.status(403).json({ error: "Access denied to this session." });
        return;
      }
      res.json({ session: engine.sessions.toSnapshot(raw, req.user!.id) });
    } catch (err) {
      next(err);
    }
  });

  router.post("/sessions/:id/action", requireAuth, async (req, res, next) => {
    try {
      const id = pstr(req, "id");
      const ok = await restoreSessionIfNeeded(id);
      if (!ok) {
        res.status(404).json({ error: "Session not found." });
        return;
      }
      const rawBefore = engine.sessions.getRaw(id)!;
      if (!rawBefore.playerIds.includes(req.user!.id)) {
        res.status(403).json({ error: "Access denied to this session." });
        return;
      }
      const wasOngoing = rawBefore.outcome.status === "ongoing";
      const parsed = GameActionRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid action body." });
        return;
      }
      const result = engine.sessions.applyAction(id, req.user!.id, parsed.data.action);
      await persistSession(req.user!.id, id);

      let unlockedAchievements: any[] = [];
      if (wasOngoing && result.snapshot.outcome.status !== "ongoing") {
        unlockedAchievements = await handleCompletionSideEffects(
          req.user!.id,
          req.user!.username,
          req.user!.displayName,
          id
        );
      }

      if (!result.ok) {
        res.status(400).json({ error: result.reason, session: result.snapshot });
        return;
      }
      res.json({
        ok: true,
        feedback: result.feedback,
        session: result.snapshot,
        unlockedAchievements,
      });
    } catch (err) {
      logger.metrics.sessionFailuresTotal += 1;
      next(err);
    }
  });

  router.post("/sessions/:id/pause", requireAuth, async (req, res, next) => {
    try {
      const id = pstr(req, "id");
      if (!(await restoreSessionIfNeeded(id))) {
        res.status(404).json({ error: "Session not found." });
        return;
      }
      const raw = engine.sessions.getRaw(id)!;
      if (!raw.playerIds.includes(req.user!.id)) {
        res.status(403).json({ error: "Access denied." });
        return;
      }
      const snap = engine.sessions.pauseSession(id);
      await persistSession(req.user!.id, id);
      res.json({ session: snap });
    } catch (err) {
      next(err);
    }
  });

  router.post("/sessions/:id/resume", requireAuth, async (req, res, next) => {
    try {
      const id = pstr(req, "id");
      if (!(await restoreSessionIfNeeded(id))) {
        res.status(404).json({ error: "Session not found." });
        return;
      }
      const raw = engine.sessions.getRaw(id)!;
      if (!raw.playerIds.includes(req.user!.id)) {
        res.status(403).json({ error: "Access denied." });
        return;
      }
      const snap = engine.sessions.resumeSession(id);
      await persistSession(req.user!.id, id);
      res.json({ session: snap });
    } catch (err) {
      next(err);
    }
  });

  router.post("/sessions/:id/restart", requireAuth, async (req, res, next) => {
    try {
      const id = pstr(req, "id");
      if (!(await restoreSessionIfNeeded(id))) {
        res.status(404).json({ error: "Session not found." });
        return;
      }
      const raw = engine.sessions.getRaw(id)!;
      if (!raw.playerIds.includes(req.user!.id)) {
        res.status(403).json({ error: "Access denied." });
        return;
      }
      const snap = engine.sessions.restartSession(id);
      await persistSession(req.user!.id, id);
      res.json({ session: snap });
    } catch (err) {
      next(err);
    }
  });

  // ---- LEADERBOARDS, ACHIEVEMENTS & PROFILE ----
  router.get("/leaderboards", async (req, res, next) => {
    try {
      const gameSlug = typeof req.query.gameSlug === "string" && req.query.gameSlug.length > 0 ? req.query.gameSlug : undefined;
      const entries = await db.getLeaderboard(gameSlug, 30);
      res.json({ entries });
    } catch (err) {
      next(err);
    }
  });

  router.get("/achievements", (_req, res) => {
    res.json({ achievements: PLATFORM_ACHIEVEMENTS });
  });

  router.get("/profile", requireAuth, async (req, res, next) => {
    try {
      const [profile, sessions, achievements, studioGames] = await Promise.all([
        db.getProfile(req.user!.id),
        db.listUserGameSessions(req.user!.id, 25),
        db.getUserAchievements(req.user!.id),
        db.listCustomGames({ authorId: req.user!.id }),
      ]);
      res.json({
        user: req.user,
        profile,
        sessions: sessions.map((s) => ({
          sessionId: s.sessionId,
          gameSlug: s.gameSlug,
          difficulty: s.difficulty,
          status: s.status,
          score: s.score,
          outcomeStatus: s.outcomeStatus,
          updatedAt: s.updatedAt,
        })),
        achievements,
        allAchievements: PLATFORM_ACHIEVEMENTS,
        createdGames: studioGames.map((g) => ({
          id: g.id,
          slug: g.slug,
          title: g.title,
          status: g.status,
          version: g.version,
          playsCount: g.playsCount,
          updatedAt: g.updatedAt,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch("/profile", requireAuth, async (req, res, next) => {
    try {
      const parsed = ProfileUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid profile fields.", details: parsed.error.issues });
        return;
      }
      const updated = await db.updateProfile(req.user!.id, parsed.data);
      res.json({ profile: updated });
    } catch (err) {
      next(err);
    }
  });

  router.get("/plugins", (_req, res) => {
    res.json({
      plugins: engine.plugins.listPlugins(),
      templates: Object.values(STUDIO_TEMPLATES).map((t) => ({
        id: t.id,
        name: t.name,
        description: t.description,
      })),
    });
  });

  // ---- MULTIPLAYER LOBBY REST ----
  router.get("/multiplayer/rooms", (req, res) => {
    const gameSlug = typeof req.query.gameSlug === "string" ? req.query.gameSlug : undefined;
    const rooms = engine.multiplayer.listPublicRooms(gameSlug).map((r) => ({
      code: r.code,
      title: r.title,
      gameSlug: r.gameSlug,
      difficulty: r.difficulty,
      status: r.status,
      maxPlayers: r.maxPlayers,
      playerCount: r.players.length,
      players: r.players.map((p) => ({ username: p.username, displayName: p.displayName, ready: p.ready, connected: p.connected })),
      createdAt: r.createdAt,
    }));
    res.json({ rooms });
  });

  router.post("/multiplayer/rooms", requireAuth, (req, res) => {
    const parsed = CreateRoomSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid room settings", details: parsed.error.issues });
      return;
    }
    const def = engine.registry.get(parsed.data.gameSlug);
    if (!def || !def.manifest.modes.includes("multiplayer")) {
      res.status(400).json({ error: "Selected game does not support multiplayer rooms." });
      return;
    }
    const room = engine.multiplayer.createRoom({
      gameSlug: parsed.data.gameSlug,
      difficulty: parsed.data.difficulty,
      hostId: req.user!.id,
      hostUsername: req.user!.username,
      hostDisplayName: req.user!.displayName,
      maxPlayers: parsed.data.maxPlayers,
      isPublic: parsed.data.isPublic,
      title: parsed.data.title,
    });
    res.status(201).json({ room });
  });

  router.get("/multiplayer/rooms/:code", (req, res) => {
    const room = engine.multiplayer.getRoom(pstr(req, "code"));
    if (!room) {
      res.status(404).json({ error: "Room not found." });
      return;
    }
    res.json({
      room: {
        ...room,
        players: room.players.map((p) => ({
          playerId: p.playerId,
          username: p.username,
          displayName: p.displayName,
          ready: p.ready,
          connected: p.connected,
        })),
      },
    });
  });

  router.get("/multiplayer/matches", async (req, res, next) => {
    try {
      const gameSlug = typeof req.query.gameSlug === "string" ? req.query.gameSlug : undefined;
      res.json({ matches: await db.listMatchHistory(gameSlug, 25) });
    } catch (err) {
      next(err);
    }
  });

  // ---- GAME STUDIO ----
  router.get("/studio/templates", (_req, res) => {
    res.json({ templates: Object.values(STUDIO_TEMPLATES) });
  });

  router.get("/studio/projects", requireAuth, async (req, res, next) => {
    try {
      const projects = await db.listCustomGames({ authorId: req.user!.id });
      res.json({ projects });
    } catch (err) {
      next(err);
    }
  });

  router.post("/studio/projects", requireAuth, async (req, res, next) => {
    try {
      const parsed = StudioProjectCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid studio project", details: parsed.error.issues });
        return;
      }
      const { title, slug, templateType, accentColor, content } = parsed.data;
      if (engine.registry.has(slug) || (await db.findCustomGameBySlug(slug))) {
        res.status(409).json({ error: `Slug "${slug}" is already reserved or in use.` });
        return;
      }
      const pkg = content ?? structuredClone(STUDIO_TEMPLATES[templateType].defaultContent);
      pkg.title = title;
      const validation = validateGamePackage(pkg);
      if (!validation.valid) {
        res.status(400).json({ error: "Package validation failed", issues: validation.issues });
        return;
      }
      const now = new Date().toISOString();
      const rec: CustomGameRecord = {
        id: randomUUID(),
        slug,
        title,
        tagline: pkg.tagline,
        description: pkg.description,
        templateType,
        accentColor: accentColor ?? "#22D3EE",
        authorId: req.user!.id,
        authorUsername: req.user!.username,
        status: "draft",
        version: "1.0.0",
        content: pkg,
        playsCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      await db.createCustomGame(rec);
      await db.addGameVersion({
        id: randomUUID(),
        gameId: rec.id,
        version: rec.version,
        content: rec.content,
        changeNote: "Initial draft created from template",
        createdAt: now,
      });
      res.status(201).json({ project: rec, validation });
    } catch (err) {
      next(err);
    }
  });

  router.put("/studio/projects/:id", requireAuth, async (req, res, next) => {
    try {
      const existing = await db.findCustomGameById(pstr(req, "id"));
      if (!existing) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      if (existing.authorId !== req.user!.id && req.user!.role !== "admin") {
        res.status(403).json({ error: "Only the author can edit this project." });
        return;
      }
      const parsed = StudioProjectUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid update payload", details: parsed.error.issues });
        return;
      }
      const validation = validateGamePackage(parsed.data.content);
      const nextVersion = bumpPatchVersion(existing.version);
      const now = new Date().toISOString();
      const updated: CustomGameRecord = {
        ...existing,
        title: parsed.data.title ?? parsed.data.content.title,
        tagline: parsed.data.tagline ?? parsed.data.content.tagline,
        description: parsed.data.description ?? parsed.data.content.description,
        accentColor: parsed.data.accentColor ?? existing.accentColor,
        content: parsed.data.content,
        version: nextVersion,
        updatedAt: now,
      };
      await db.updateCustomGame(updated);
      await db.addGameVersion({
        id: randomUUID(),
        gameId: updated.id,
        version: nextVersion,
        content: updated.content,
        changeNote: parsed.data.changeNote ?? "Saved studio changes",
        createdAt: now,
      });
      if (updated.status === "published" && validation.valid) {
        mountCustomGame(engine, updated);
      }
      res.json({ project: updated, validation });
    } catch (err) {
      next(err);
    }
  });

  router.post("/studio/projects/:id/validate", requireAuth, async (req, res, next) => {
    try {
      const existing = await db.findCustomGameById(pstr(req, "id"));
      if (!existing) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      if (existing.authorId !== req.user!.id && req.user!.role !== "admin") {
        res.status(403).json({ error: "Forbidden." });
        return;
      }
      const validation = validateGamePackage(existing.content);
      if (validation.valid) {
        await db.unlockAchievement({
          userId: req.user!.id,
          achievementId: "creator-forge",
          unlockedAt: new Date().toISOString(),
        });
      }
      res.json({ validation });
    } catch (err) {
      next(err);
    }
  });

  router.post("/studio/projects/:id/preview", requireAuth, async (req, res, next) => {
    try {
      const existing = await db.findCustomGameById(pstr(req, "id"));
      if (!existing) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      if (existing.authorId !== req.user!.id && req.user!.role !== "admin") {
        res.status(403).json({ error: "Forbidden." });
        return;
      }
      const validation = validateGamePackage(existing.content);
      if (!validation.valid) {
        res.status(400).json({ error: "Fix validation errors before previewing.", issues: validation.issues });
        return;
      }
      const tempEngine = createPlayforgeEngine();
      const previewSlug = `preview-${existing.slug}`;
      const compiled = compileDeclarativeGame(existing.content, {
        slug: previewSlug,
        version: existing.version,
        author: existing.authorUsername,
        accentColor: existing.accentColor,
      });
      // Register preview under owner-scoped slug in main engine without publishing publicly
      engine.registry.register(compiled);
      void tempEngine;
      const session = engine.sessions.createSession({
        gameSlug: previewSlug,
        playerIds: [req.user!.id],
        difficulty: "medium",
        mode: "single-player",
      });
      await persistSession(req.user!.id, session.sessionId);
      res.status(201).json({ session: engine.sessions.toSnapshot(session, req.user!.id) });
    } catch (err) {
      next(err);
    }
  });

  router.post("/studio/projects/:id/submit", requireAuth, async (req, res, next) => {
    try {
      const existing = await db.findCustomGameById(pstr(req, "id"));
      if (!existing) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      if (existing.authorId !== req.user!.id && req.user!.role !== "admin") {
        res.status(403).json({ error: "Forbidden." });
        return;
      }
      const validation = validateGamePackage(existing.content);
      if (!validation.valid) {
        res.status(400).json({ error: "Package must pass validation before submission.", issues: validation.issues });
        return;
      }
      // Admins can self-publish immediately; others go through moderation queue (pending_review)
      const nextStatus = req.user!.role === "admin" ? "published" : "pending_review";
      const updated: CustomGameRecord = {
        ...existing,
        status: nextStatus,
        moderationNote: nextStatus === "published" ? "Auto-approved by admin author." : "Awaiting admin review.",
        updatedAt: new Date().toISOString(),
      };
      await db.updateCustomGame(updated);
      if (nextStatus === "published") mountCustomGame(engine, updated);
      res.json({ project: updated });
    } catch (err) {
      next(err);
    }
  });

  router.post("/studio/projects/:id/unpublish", requireAuth, async (req, res, next) => {
    try {
      const existing = await db.findCustomGameById(pstr(req, "id"));
      if (!existing) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      if (existing.authorId !== req.user!.id && req.user!.role !== "admin") {
        res.status(403).json({ error: "Forbidden." });
        return;
      }
      const updated: CustomGameRecord = {
        ...existing,
        status: "unpublished",
        updatedAt: new Date().toISOString(),
      };
      await db.updateCustomGame(updated);
      engine.registry.unregister(existing.slug);
      res.json({ project: updated });
    } catch (err) {
      next(err);
    }
  });

  router.get("/studio/projects/:id/versions", requireAuth, async (req, res, next) => {
    try {
      const existing = await db.findCustomGameById(pstr(req, "id"));
      if (!existing) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      if (existing.authorId !== req.user!.id && req.user!.role !== "admin") {
        res.status(403).json({ error: "Forbidden." });
        return;
      }
      res.json({ versions: await db.listGameVersions(existing.id) });
    } catch (err) {
      next(err);
    }
  });

  // ---- AI GAME CREATOR ----
  router.get("/ai/status", (_req, res) => {
    res.json(ai.getStatus());
  });

  router.post("/ai/generate", requireAuth, async (req, res, next) => {
    try {
      const parsed = AiGenerateRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid AI prompt payload", details: parsed.error.issues });
        return;
      }
      const result = await ai.generateDraft(parsed.data.prompt, parsed.data.templateType);
      await db.addAiGeneration({
        id: randomUUID(),
        userId: req.user!.id,
        prompt: parsed.data.prompt,
        templateType: parsed.data.templateType,
        provider: result.provider,
        valid: result.validation.valid,
        outputJson: JSON.stringify(result.package),
        createdAt: new Date().toISOString(),
      });
      res.json(result);
    } catch (err: any) {
      if (err?.statusCode === 503) {
        res.status(503).json({ error: err.message, code: err.code ?? "AI_UNCONFIGURED" });
        return;
      }
      if (err?.statusCode === 422) {
        res.status(422).json({ error: err.message, issues: err.details });
        return;
      }
      next(err);
    }
  });

  router.get("/ai/generations", requireAuth, async (req, res, next) => {
    try {
      res.json({ generations: await db.listAiGenerations(req.user!.id) });
    } catch (err) {
      next(err);
    }
  });

  // ---- MESSAGING BRIDGE (SMS / WHATSAPP) ----
  router.get("/messaging/status", (_req, res) => {
    res.json(messaging.getStatus());
  });

  router.post("/messaging/twilio/webhook", async (req, res, next) => {
    try {
      const status = messaging.getStatus();
      if (!status.twilioConfigured) {
        res.status(503).type("text/xml").send(formatTwiml("Twilio messaging bridge is not configured on this server."));
        return;
      }
      const signature = req.header("X-Twilio-Signature");
      const params: Record<string, string> = {};
      for (const [k, v] of Object.entries(req.body ?? {})) {
        params[k] = String(v);
      }
      const valid = verifyTwilioSignature(env.TWILIO_AUTH_TOKEN!, env.TWILIO_WEBHOOK_URL!, params, signature);
      if (!valid) {
        res.status(403).json({ error: "Invalid Twilio webhook signature." });
        return;
      }
      const from = String(params.From ?? "unknown");
      const body = String(params.Body ?? "HELP");
      const channel = from.startsWith("whatsapp:") ? "whatsapp" : "sms";
      const outbound = await messaging.handleInbound(channel, from, body);
      res.type("text/xml").send(formatTwiml(outbound.text));
    } catch (err) {
      next(err);
    }
  });

  router.post("/messaging/sandbox/command", async (req, res, next) => {
    try {
      if (!messaging.getStatus().sandboxEnabled) {
        res.status(403).json({ error: "Messaging sandbox is disabled in this environment." });
        return;
      }
      const parsed = MessagingCommandSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid messaging command", details: parsed.error.issues });
        return;
      }
      const outbound = await messaging.handleInbound(
        parsed.data.channel,
        parsed.data.senderId,
        parsed.data.body
      );
      res.json({ environment: "dev-sandbox", response: outbound });
    } catch (err) {
      next(err);
    }
  });

  // ---- ADMIN CONSOLE (Role-Protected) ----
  router.get("/admin/overview", requireRole("admin"), async (_req, res, next) => {
    try {
      const counts = await db.getOverviewCounts();
      res.json({
        counts,
        metrics: logger.metrics,
        db: await db.ping(),
        driver: db.driver,
        integrations: { ai: ai.getStatus(), messaging: messaging.getStatus() },
        engineGames: engine.registry.count(),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get("/admin/moderation", requireRole("admin"), async (_req, res, next) => {
    try {
      const games = await db.listCustomGames();
      res.json({ games });
    } catch (err) {
      next(err);
    }
  });

  router.post("/admin/moderation/:id", requireRole("admin"), async (req, res, next) => {
    try {
      const existing = await db.findCustomGameById(pstr(req, "id"));
      if (!existing) {
        res.status(404).json({ error: "Game project not found." });
        return;
      }
      const parsed = ModerationActionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid moderation decision." });
        return;
      }
      const { decision, note } = parsed.data;
      if (decision === "publish") {
        const validation = validateGamePackage(existing.content);
        if (!validation.valid) {
          res.status(400).json({ error: "Cannot publish invalid package.", issues: validation.issues });
          return;
        }
        const updated: CustomGameRecord = {
          ...existing,
          status: "published",
          moderationNote: note ?? "Approved by moderator.",
          updatedAt: new Date().toISOString(),
        };
        await db.updateCustomGame(updated);
        mountCustomGame(engine, updated);
        res.json({ project: updated });
        return;
      }
      if (decision === "reject") {
        const updated: CustomGameRecord = {
          ...existing,
          status: "rejected",
          moderationNote: note ?? "Rejected during moderation review.",
          updatedAt: new Date().toISOString(),
        };
        await db.updateCustomGame(updated);
        engine.registry.unregister(existing.slug);
        res.json({ project: updated });
        return;
      }
      const updated: CustomGameRecord = {
        ...existing,
        status: "unpublished",
        moderationNote: note ?? "Unpublished by admin.",
        updatedAt: new Date().toISOString(),
      };
      await db.updateCustomGame(updated);
      engine.registry.unregister(existing.slug);
      res.json({ project: updated });
    } catch (err) {
      next(err);
    }
  });

  router.get("/admin/users", requireRole("admin"), async (_req, res, next) => {
    try {
      res.json({ users: await db.listUsers() });
    } catch (err) {
      next(err);
    }
  });

  app.use("/api/v1", router);
  app.use("/api/v1", createCreatorRouter(db, engine, env));
  app.use("/api/v1", createGitHubRemixRouter(env));
  app.use("/api/v1", createProviderHealthRouter(env, db));

  // Centralized error handler
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    logger.metrics.apiErrorsTotal += 1;
    logger.error("unhandled_api_error", { message: err?.message, stack: env.NODE_ENV === "development" ? err?.stack : undefined });
    const status = typeof err?.statusCode === "number" ? err.statusCode : 500;
    res.status(status).json({
      error: status === 500 ? "Internal server error." : err.message,
    });
  });

  return { app, engine, db, env, ai, messaging };
}
