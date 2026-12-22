import { randomUUID } from "node:crypto";
import type {
  Difficulty,
  GameMode,
  GameOutcome,
  SessionSnapshot,
  SessionStatus,
} from "@playforge/shared";
import type { GameDefinition } from "./contracts.js";
import type { EventBus } from "./events.js";
import { GameLifecycleManager, ScoreManager } from "./managers.js";
import type { GameRegistry } from "./registry.js";

export interface InternalSession<TState = unknown> {
  sessionId: string;
  gameSlug: string;
  gameVersion: string;
  mode: GameMode;
  difficulty: Difficulty;
  seed: string;
  config: Record<string, unknown>;
  status: SessionStatus;
  playerIds: string[];
  revision: number;
  state: TState;
  history: TState[];
  scores: Record<string, number>;
  outcome: GameOutcome;
  createdAt: string;
  updatedAt: string;
}

export interface ActionExecutionResult {
  ok: boolean;
  reason?: string;
  feedback?: string;
  snapshot: SessionSnapshot;
}

export class SessionManager {
  private sessions = new Map<string, InternalSession>();
  private lifecycle = new GameLifecycleManager();
  private scorer = new ScoreManager();

  constructor(
    private registry: GameRegistry,
    private events: EventBus
  ) {}

  createSession(params: {
    sessionId?: string;
    gameSlug: string;
    playerIds: string[];
    difficulty?: Difficulty;
    mode?: GameMode;
    seed?: string;
    config?: Record<string, unknown>;
  }): InternalSession {
    const def = this.requireGame(params.gameSlug);
    const difficulty = params.difficulty ?? def.manifest.difficulties[0] ?? "medium";
    const mode = params.mode ?? def.manifest.modes[0] ?? "single-player";
    const sessionId = params.sessionId ?? randomUUID();
    const seed = params.seed ?? randomUUID().slice(0, 8);
    const config = params.config ?? {};
    const now = new Date().toISOString();

    const state = def.createInitialState({
      sessionId,
      playerIds: params.playerIds,
      difficulty,
      mode,
      seed,
      config,
    });

    const scores = this.scorer.computeScores(params.playerIds, (pid) =>
      def.scorePlayer(state, pid)
    );
    const outcome = def.evaluateOutcome(state);
    const status: SessionStatus = outcome.status === "ongoing" ? "active" : "completed";

    const session: InternalSession = {
      sessionId,
      gameSlug: def.manifest.slug,
      gameVersion: def.manifest.version,
      mode,
      difficulty,
      seed,
      config,
      status,
      playerIds: [...params.playerIds],
      revision: 1,
      state,
      history: [],
      scores,
      outcome,
      createdAt: now,
      updatedAt: now,
    };

    this.sessions.set(sessionId, session);
    this.events.emit({
      type: "session.created",
      timestamp: now,
      sessionId,
      gameSlug: session.gameSlug,
      actorId: params.playerIds[0],
      payload: { mode, difficulty, playerCount: params.playerIds.length },
    });
    return session;
  }

  loadSession(serialized: InternalSession): InternalSession {
    this.sessions.set(serialized.sessionId, structuredClone(serialized));
    return this.sessions.get(serialized.sessionId)!;
  }

  getRaw(sessionId: string): InternalSession | undefined {
    return this.sessions.get(sessionId);
  }

  exportRaw(sessionId: string): InternalSession | undefined {
    const raw = this.sessions.get(sessionId);
    return raw ? structuredClone(raw) : undefined;
  }

  applyAction(sessionId: string, actorId: string, action: unknown): ActionExecutionResult {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }
    const def = this.requireGame(session.gameSlug);
    const now = new Date().toISOString();

    if (session.status !== "active") {
      this.events.emit({
        type: "action.rejected",
        timestamp: now,
        sessionId,
        gameSlug: session.gameSlug,
        actorId,
        payload: { reason: `Session is ${session.status}` },
      });
      return {
        ok: false,
        reason: `Session is currently ${session.status}.`,
        snapshot: this.toSnapshot(session, actorId),
      };
    }

    if (!session.playerIds.includes(actorId)) {
      return {
        ok: false,
        reason: "Actor is not a participant in this session.",
        snapshot: this.toSnapshot(session, actorId),
      };
    }

    const validation = def.validateAction(session.state, action, actorId);
    if (!validation.ok) {
      this.events.emit({
        type: "action.rejected",
        timestamp: now,
        sessionId,
        gameSlug: session.gameSlug,
        actorId,
        payload: { reason: validation.reason },
      });
      return {
        ok: false,
        reason: validation.reason ?? "Invalid action.",
        snapshot: this.toSnapshot(session, actorId),
      };
    }

    const keepHistory = def.manifest.capabilities.includes("undo-history");
    if (keepHistory) {
      session.history.push(structuredClone(session.state));
      if (session.history.length > 30) session.history.shift();
    }

    const transition = def.reduce(session.state, action, actorId);
    session.state = transition.state;
    session.revision += 1;
    session.scores = this.scorer.computeScores(session.playerIds, (pid) =>
      def.scorePlayer(session.state, pid)
    );
    session.outcome = def.evaluateOutcome(session.state);
    session.updatedAt = now;

    this.events.emit({
      type: "action.applied",
      timestamp: now,
      sessionId,
      gameSlug: session.gameSlug,
      actorId,
      payload: { revision: session.revision, feedback: transition.feedback },
    });

    if (transition.events) {
      for (const ev of transition.events) {
        this.events.emit({
          type: ev.type,
          timestamp: now,
          sessionId,
          gameSlug: session.gameSlug,
          actorId,
          payload: ev.payload,
        });
      }
    }

    this.events.emit({
      type: "score.updated",
      timestamp: now,
      sessionId,
      gameSlug: session.gameSlug,
      actorId,
      payload: { scores: session.scores },
    });

    if (session.outcome.status !== "ongoing") {
      this.lifecycle.assertTransition(session.status, "completed");
      session.status = "completed";
      this.events.emit({
        type: "game.completed",
        timestamp: now,
        sessionId,
        gameSlug: session.gameSlug,
        actorId,
        payload: {
          outcome: session.outcome,
          scores: session.scores,
          difficulty: session.difficulty,
        },
      });
    }

    return {
      ok: true,
      feedback: transition.feedback,
      snapshot: this.toSnapshot(session, actorId),
    };
  }

  pauseSession(sessionId: string): SessionSnapshot {
    const session = this.requireSession(sessionId);
    this.lifecycle.assertTransition(session.status, "paused");
    session.status = "paused";
    session.updatedAt = new Date().toISOString();
    this.events.emit({
      type: "game.paused",
      timestamp: session.updatedAt,
      sessionId,
      gameSlug: session.gameSlug,
    });
    return this.toSnapshot(session, session.playerIds[0] ?? "");
  }

  resumeSession(sessionId: string): SessionSnapshot {
    const session = this.requireSession(sessionId);
    this.lifecycle.assertTransition(session.status, "active");
    session.status = "active";
    session.updatedAt = new Date().toISOString();
    this.events.emit({
      type: "game.resumed",
      timestamp: session.updatedAt,
      sessionId,
      gameSlug: session.gameSlug,
    });
    return this.toSnapshot(session, session.playerIds[0] ?? "");
  }

  restartSession(sessionId: string, newSeed?: string): SessionSnapshot {
    const session = this.requireSession(sessionId);
    const def = this.requireGame(session.gameSlug);
    const seed = newSeed ?? randomUUID().slice(0, 8);
    const now = new Date().toISOString();

    session.seed = seed;
    session.state = def.createInitialState({
      sessionId,
      playerIds: session.playerIds,
      difficulty: session.difficulty,
      mode: session.mode,
      seed,
      config: session.config,
    });
    session.history = [];
    session.revision += 1;
    session.status = "active";
    session.scores = this.scorer.computeScores(session.playerIds, (pid) =>
      def.scorePlayer(session.state, pid)
    );
    session.outcome = def.evaluateOutcome(session.state);
    session.updatedAt = now;

    this.events.emit({
      type: "game.restarted",
      timestamp: now,
      sessionId,
      gameSlug: session.gameSlug,
    });
    return this.toSnapshot(session, session.playerIds[0] ?? "");
  }

  applyTextCommand(sessionId: string, actorId: string, input: string): ActionExecutionResult {
    const session = this.requireSession(sessionId);
    const def = this.requireGame(session.gameSlug);
    if (!def.parseTextCommand) {
      return {
        ok: false,
        reason: `${def.manifest.title} does not accept text commands.`,
        snapshot: this.toSnapshot(session, actorId),
      };
    }
    const action = def.parseTextCommand(input, session.state, actorId);
    if (action === null) {
      return {
        ok: false,
        reason: `Unrecognized command "${input}". Reply STATUS for options.`,
        snapshot: this.toSnapshot(session, actorId),
      };
    }
    return this.applyAction(sessionId, actorId, action);
  }

  toSnapshot(session: InternalSession, viewerId: string): SessionSnapshot {
    const def = this.requireGame(session.gameSlug);
    return {
      sessionId: session.sessionId,
      gameSlug: session.gameSlug,
      gameVersion: session.gameVersion,
      mode: session.mode,
      difficulty: session.difficulty,
      status: session.status,
      playerIds: [...session.playerIds],
      activePlayerId: def.getActivePlayerId?.(session.state),
      revision: session.revision,
      scores: { ...session.scores },
      outcome: session.outcome,
      view: def.getPublicView(session.state, viewerId),
      availableCommands: def.getAvailableCommands?.(session.state, viewerId) ?? [],
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    };
  }

  getSnapshot(sessionId: string, viewerId: string): SessionSnapshot | undefined {
    const session = this.sessions.get(sessionId);
    return session ? this.toSnapshot(session, viewerId) : undefined;
  }

  private requireGame(slug: string): GameDefinition<any, any, any, any> {
    const def = this.registry.get(slug);
    if (!def) throw new Error(`Game not registered in engine: ${slug}`);
    return def;
  }

  private requireSession(sessionId: string): InternalSession {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`Session not found: ${sessionId}`);
    return session;
  }
}
