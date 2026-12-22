import { randomUUID } from "node:crypto";
import type { Server as HttpServer } from "node:http";
import { Server as SocketServer } from "socket.io";
import type { PlayforgeEngine, RoomState } from "@playforge/game-engine";
import { resolveAuthUser, SESSION_COOKIE_NAME } from "../auth/index.js";
import type { AppEnv } from "../config/env.js";
import type { DatabaseRepositories } from "../db/types.js";
import { logger } from "../services/logger.js";

function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = decodeURIComponent(part.slice(idx + 1).trim());
    out[k] = v;
  }
  return out;
}

function sanitizeRoom(room: RoomState, viewerId: string) {
  return {
    ...room,
    players: room.players.map((p) => ({
      playerId: p.playerId,
      username: p.username,
      displayName: p.displayName,
      ready: p.ready,
      connected: p.connected,
      joinedAt: p.joinedAt,
      reconnectToken: p.playerId === viewerId ? p.reconnectToken : undefined,
    })),
  };
}

export function attachSocketServer(
  httpServer: HttpServer,
  engine: PlayforgeEngine,
  db: DatabaseRepositories,
  env: AppEnv
): SocketServer {
  const allowedOrigins = env.CORS_ORIGIN.split(",").map((o) => o.trim());
  const io = new SocketServer(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
  });

  // Authenticate socket connections using session cookie or handshake auth token
  io.use(async (socket, next) => {
    try {
      const cookies = parseCookieHeader(socket.handshake.headers.cookie);
      const token =
        (typeof socket.handshake.auth?.token === "string" ? socket.handshake.auth.token : undefined) ??
        cookies[SESSION_COOKIE_NAME];
      const resolved = await resolveAuthUser(db, env.SESSION_SECRET, token);
      if (!resolved) {
        next(new Error("Unauthorized: please sign in to join multiplayer rooms."));
        return;
      }
      socket.data.user = resolved.user;
      next();
    } catch (err) {
      next(err as Error);
    }
  });

  const emitRoomState = async (code: string) => {
    const room = engine.multiplayer.getRoom(code);
    if (!room) return;
    const sockets = await io.in(`room:${room.code}`).fetchSockets();
    for (const s of sockets) {
      s.emit("room:state", sanitizeRoom(room, s.data.user.id));
    }
  };

  const emitGameState = async (room: RoomState) => {
    if (!room.sessionId) return;
    const sockets = await io.in(`room:${room.code}`).fetchSockets();
    for (const s of sockets) {
      const snap = engine.sessions.getSnapshot(room.sessionId, s.data.user.id);
      if (snap) s.emit("game:state", snap);
    }
  };

  io.on("connection", (socket) => {
    const user = socket.data.user as { id: string; username: string; displayName: string };
    logger.metrics.multiplayerConnectionsActive += 1;
    let currentRoomCode: string | null = null;

    socket.on("room:join", async (payload: { code: string }) => {
      try {
        const code = String(payload?.code ?? "").trim().toUpperCase();
        const room = engine.multiplayer.joinRoom(code, {
          playerId: user.id,
          username: user.username,
          displayName: user.displayName,
        });
        currentRoomCode = room.code;
        await socket.join(`room:${room.code}`);
        await emitRoomState(room.code);
        if (room.sessionId) {
          const snap = engine.sessions.getSnapshot(room.sessionId, user.id);
          if (snap) socket.emit("game:state", snap);
        }
      } catch (err: any) {
        socket.emit("room:error", { message: err.message ?? "Unable to join room." });
      }
    });

    socket.on("room:reconnect", async (payload: { code: string; reconnectToken: string }) => {
      try {
        const code = String(payload?.code ?? "").trim().toUpperCase();
        const room = engine.multiplayer.reconnectPlayer(code, user.id, String(payload?.reconnectToken ?? ""));
        currentRoomCode = room.code;
        await socket.join(`room:${room.code}`);
        engine.events.emit({
          type: "player.reconnected",
          timestamp: new Date().toISOString(),
          sessionId: room.sessionId ?? room.code,
          gameSlug: room.gameSlug,
          actorId: user.id,
        });
        await emitRoomState(room.code);
        if (room.sessionId) {
          const snap = engine.sessions.getSnapshot(room.sessionId, user.id);
          if (snap) socket.emit("game:state", snap);
        }
      } catch (err: any) {
        socket.emit("room:error", { message: err.message ?? "Reconnect failed." });
      }
    });

    socket.on("room:ready", async (payload: { code: string; ready: boolean }) => {
      try {
        const code = String(payload?.code ?? currentRoomCode ?? "").toUpperCase();
        engine.multiplayer.setReady(code, user.id, Boolean(payload?.ready));
        await emitRoomState(code);
      } catch (err: any) {
        socket.emit("room:error", { message: err.message ?? "Unable to update ready state." });
      }
    });

    socket.on("room:start", async (payload: { code: string }) => {
      try {
        const code = String(payload?.code ?? currentRoomCode ?? "").toUpperCase();
        const room = engine.multiplayer.getRoom(code);
        if (!room) throw new Error("Room not found.");
        if (room.hostId !== user.id) throw new Error("Only the room host can start the match.");
        if (room.players.length < 2) throw new Error("At least 2 real players are required to start a multiplayer duel.");
        const session = engine.sessions.createSession({
          gameSlug: room.gameSlug,
          playerIds: room.players.map((p) => p.playerId),
          difficulty: room.difficulty,
          mode: "multiplayer",
        });
        engine.multiplayer.startMatch(code, session.sessionId);
        await emitRoomState(code);
        await emitGameState(room);
      } catch (err: any) {
        socket.emit("room:error", { message: err.message ?? "Unable to start match." });
      }
    });

    socket.on("game:action", async (payload: { code: string; action: unknown }) => {
      try {
        const code = String(payload?.code ?? currentRoomCode ?? "").toUpperCase();
        const room = engine.multiplayer.getRoom(code);
        if (!room || !room.sessionId) throw new Error("No active match in this room.");
        const result = engine.sessions.applyAction(room.sessionId, user.id, payload.action);
        if (!result.ok) {
          socket.emit("room:error", { message: result.reason ?? "Action rejected." });
          return;
        }
        await emitGameState(room);
        io.to(`room:${code}`).emit("game:event", {
          actorId: user.id,
          username: user.username,
          feedback: result.feedback,
          revision: result.snapshot.revision,
        });

        if (result.snapshot.outcome.status !== "ongoing") {
          engine.multiplayer.finishMatch(code);
          await emitRoomState(code);
          const ranked = engine.scoring.rankPlayers(result.snapshot.scores);
          const standings = ranked.map((r) => {
            const p = room.players.find((pl) => pl.playerId === r.playerId);
            return {
              playerId: r.playerId,
              username: p?.username ?? "player",
              displayName: p?.displayName ?? "Player",
              score: r.score,
              rank: r.rank,
            };
          });
          const now = new Date().toISOString();
          await db.addMatchHistory({
            id: randomUUID(),
            roomCode: room.code,
            gameSlug: room.gameSlug,
            difficulty: room.difficulty,
            winnerIds: result.snapshot.outcome.winnerIds ?? [],
            standings,
            createdAt: now,
          });
          for (const st of standings) {
            const won = (result.snapshot.outcome.winnerIds ?? []).includes(st.playerId);
            await db.addLeaderboardEntry({
              id: randomUUID(),
              gameSlug: room.gameSlug,
              userId: st.playerId,
              username: st.username,
              displayName: st.displayName,
              score: st.score,
              difficulty: room.difficulty,
              outcomeStatus: won ? "won" : result.snapshot.outcome.status,
              createdAt: now,
            });
            await db.incrementProfileStats(st.playerId, {
              points: st.score,
              played: 1,
              won: won ? 1 : 0,
            });
            const existing = new Set((await db.getUserAchievements(st.playerId)).map((a) => a.achievementId));
            const completedCount = await db.countUserCompletedSessions(st.playerId);
            const unlocks = engine.achievements.evaluateUnlocks({
              gameSlug: room.gameSlug,
              difficulty: room.difficulty,
              outcome: { status: won ? "won" : "completed" },
              score: st.score,
              completedSessionsCount: completedCount + 1,
              existingIds: existing,
            });
            for (const u of unlocks) {
              await db.unlockAchievement({ userId: st.playerId, achievementId: u.id, unlockedAt: now });
            }
          }
          io.to(`room:${code}`).emit("match:completed", {
            outcome: result.snapshot.outcome,
            standings,
          });
        }
      } catch (err: any) {
        logger.metrics.sessionFailuresTotal += 1;
        socket.emit("room:error", { message: err.message ?? "Action error." });
      }
    });

    socket.on("room:leave", async (payload: { code?: string }) => {
      const code = String(payload?.code ?? currentRoomCode ?? "").toUpperCase();
      if (!code) return;
      await socket.leave(`room:${code}`);
      const updated = engine.multiplayer.leaveRoom(code, user.id);
      if (updated) await emitRoomState(code);
      currentRoomCode = null;
    });

    socket.on("disconnect", async () => {
      logger.metrics.multiplayerConnectionsActive = Math.max(
        0,
        logger.metrics.multiplayerConnectionsActive - 1
      );
      logger.metrics.multiplayerDisconnectsTotal += 1;
      if (currentRoomCode) {
        const room = engine.multiplayer.markDisconnected(currentRoomCode, user.id);
        if (room) await emitRoomState(room.code);
      }
    });
  });

  return io;
}
