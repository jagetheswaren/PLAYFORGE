import { randomBytes } from "node:crypto";
import type { Difficulty } from "@playforge/shared";

export interface RoomPlayer {
  playerId: string;
  username: string;
  displayName: string;
  ready: boolean;
  connected: boolean;
  reconnectToken: string;
  joinedAt: string;
}

export interface RoomState {
  code: string;
  title: string;
  gameSlug: string;
  difficulty: Difficulty;
  hostId: string;
  maxPlayers: number;
  isPublic: boolean;
  status: "waiting" | "playing" | "finished";
  sessionId?: string;
  players: RoomPlayer[];
  createdAt: string;
  updatedAt: string;
}

const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export class MultiplayerManager {
  private rooms = new Map<string, RoomState>();

  generateCode(): string {
    const bytes = randomBytes(6);
    let code = "";
    for (let i = 0; i < 6; i++) {
      code += ROOM_ALPHABET[(bytes[i] ?? 0) % ROOM_ALPHABET.length];
    }
    return this.rooms.has(code) ? this.generateCode() : code;
  }

  createRoom(params: {
    gameSlug: string;
    difficulty: Difficulty;
    hostId: string;
    hostUsername: string;
    hostDisplayName: string;
    maxPlayers?: number;
    isPublic?: boolean;
    title?: string;
  }): RoomState {
    const code = this.generateCode();
    const now = new Date().toISOString();
    const room: RoomState = {
      code,
      title: params.title ?? `${params.hostDisplayName}'s Arena`,
      gameSlug: params.gameSlug,
      difficulty: params.difficulty,
      hostId: params.hostId,
      maxPlayers: Math.max(2, Math.min(8, params.maxPlayers ?? 4)),
      isPublic: params.isPublic ?? true,
      status: "waiting",
      players: [
        {
          playerId: params.hostId,
          username: params.hostUsername,
          displayName: params.hostDisplayName,
          ready: true,
          connected: true,
          reconnectToken: randomBytes(16).toString("hex"),
          joinedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    this.rooms.set(code, room);
    return room;
  }

  getRoom(code: string): RoomState | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  listPublicRooms(gameSlug?: string): RoomState[] {
    return Array.from(this.rooms.values()).filter(
      (r) => r.isPublic && r.status === "waiting" && (!gameSlug || r.gameSlug === gameSlug)
    );
  }

  joinRoom(
    code: string,
    player: { playerId: string; username: string; displayName: string }
  ): RoomState {
    const room = this.requireRoom(code);
    const existing = room.players.find((p) => p.playerId === player.playerId);
    if (existing) {
      existing.connected = true;
      room.updatedAt = new Date().toISOString();
      return room;
    }
    if (room.status !== "waiting") {
      throw new Error("Match has already started.");
    }
    if (room.players.length >= room.maxPlayers) {
      throw new Error("Room is full.");
    }
    const now = new Date().toISOString();
    room.players.push({
      playerId: player.playerId,
      username: player.username,
      displayName: player.displayName,
      ready: false,
      connected: true,
      reconnectToken: randomBytes(16).toString("hex"),
      joinedAt: now,
    });
    room.updatedAt = now;
    return room;
  }

  reconnectPlayer(code: string, playerId: string, reconnectToken: string): RoomState {
    const room = this.requireRoom(code);
    const player = room.players.find((p) => p.playerId === playerId);
    if (!player || player.reconnectToken !== reconnectToken) {
      throw new Error("Invalid reconnect credentials.");
    }
    player.connected = true;
    room.updatedAt = new Date().toISOString();
    return room;
  }

  markDisconnected(code: string, playerId: string): RoomState | undefined {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return undefined;
    const player = room.players.find((p) => p.playerId === playerId);
    if (player) {
      player.connected = false;
      room.updatedAt = new Date().toISOString();
    }
    return room;
  }

  setReady(code: string, playerId: string, ready: boolean): RoomState {
    const room = this.requireRoom(code);
    const player = room.players.find((p) => p.playerId === playerId);
    if (!player) throw new Error("Player not in room.");
    player.ready = ready;
    room.updatedAt = new Date().toISOString();
    return room;
  }

  leaveRoom(code: string, playerId: string): RoomState | null {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return null;
    room.players = room.players.filter((p) => p.playerId !== playerId);
    if (room.players.length === 0) {
      this.rooms.delete(room.code);
      return null;
    }
    if (room.hostId === playerId) {
      room.hostId = room.players[0]!.playerId;
    }
    room.updatedAt = new Date().toISOString();
    return room;
  }

  startMatch(code: string, sessionId: string): RoomState {
    const room = this.requireRoom(code);
    room.status = "playing";
    room.sessionId = sessionId;
    room.updatedAt = new Date().toISOString();
    return room;
  }

  finishMatch(code: string): RoomState | undefined {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return undefined;
    room.status = "finished";
    room.updatedAt = new Date().toISOString();
    return room;
  }

  private requireRoom(code: string): RoomState {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) throw new Error(`Room not found: ${code}`);
    return room;
  }
}
