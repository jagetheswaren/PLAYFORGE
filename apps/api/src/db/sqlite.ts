import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { GamePublishStatus } from "@playforge/shared";
import type {
  AiGenerationRecord,
  AuthSessionRecord,
  CustomGameRecord,
  DatabaseRepositories,
  GameVersionRecord,
  LeaderboardEntryRecord,
  MatchHistoryRecord,
  MessagingSessionRecord,
  PersistedSessionRecord,
  PlayerAchievementRecord,
  ProfileRecord,
  ProjectAssetRecord,
  ProjectBlueprintRecord,
  ProjectGddRecord,
  BlueprintVersionRecord,
  ReviewRecord,
  UserRecord,
} from "./types.js";

export class SqliteDatabase implements DatabaseRepositories {
  readonly driver = "sqlite" as const;
  private db: DatabaseSync;
  readonly dbPath: string;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
    if (dbPath !== ":memory:") {
      fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA foreign_keys = ON;");
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'player',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS profiles (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        display_name TEXT NOT NULL,
        bio TEXT NOT NULL DEFAULT '',
        accent_color TEXT NOT NULL DEFAULT '#22D3EE',
        reduced_motion INTEGER NOT NULL DEFAULT 0,
        sound_enabled INTEGER NOT NULL DEFAULT 1,
        total_points INTEGER NOT NULL DEFAULT 0,
        games_played INTEGER NOT NULL DEFAULT 0,
        games_won INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS auth_sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id);

      CREATE TABLE IF NOT EXISTS games (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        tagline TEXT NOT NULL,
        description TEXT NOT NULL,
        template_type TEXT NOT NULL,
        accent_color TEXT NOT NULL,
        author_id TEXT NOT NULL,
        author_username TEXT NOT NULL,
        status TEXT NOT NULL,
        moderation_note TEXT,
        version TEXT NOT NULL,
        content_json TEXT NOT NULL,
        plays_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_games_status ON games(status);
      CREATE INDEX IF NOT EXISTS idx_games_author ON games(author_id);

      CREATE TABLE IF NOT EXISTS game_versions (
        id TEXT PRIMARY KEY,
        game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
        version TEXT NOT NULL,
        content_json TEXT NOT NULL,
        change_note TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS game_sessions (
        session_id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        game_slug TEXT NOT NULL,
        mode TEXT NOT NULL,
        difficulty TEXT NOT NULL,
        status TEXT NOT NULL,
        score INTEGER NOT NULL DEFAULT 0,
        outcome_status TEXT NOT NULL,
        serialized_state TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_gs_user ON game_sessions(user_id, updated_at DESC);

      CREATE TABLE IF NOT EXISTS leaderboards (
        id TEXT PRIMARY KEY,
        game_slug TEXT NOT NULL,
        user_id TEXT NOT NULL,
        username TEXT NOT NULL,
        display_name TEXT NOT NULL,
        score INTEGER NOT NULL,
        difficulty TEXT NOT NULL,
        outcome_status TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_lb_game_score ON leaderboards(game_slug, score DESC);

      CREATE TABLE IF NOT EXISTS player_achievements (
        user_id TEXT NOT NULL,
        achievement_id TEXT NOT NULL,
        unlocked_at TEXT NOT NULL,
        PRIMARY KEY (user_id, achievement_id)
      );

      CREATE TABLE IF NOT EXISTS multiplayer_matches (
        id TEXT PRIMARY KEY,
        room_code TEXT NOT NULL,
        game_slug TEXT NOT NULL,
        difficulty TEXT NOT NULL,
        winner_ids_json TEXT NOT NULL,
        standings_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS game_reviews (
        id TEXT PRIMARY KEY,
        game_slug TEXT NOT NULL,
        user_id TEXT NOT NULL,
        username TEXT NOT NULL,
        rating INTEGER NOT NULL,
        comment TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(game_slug, user_id)
      );

      CREATE TABLE IF NOT EXISTS ai_generations (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        prompt TEXT NOT NULL,
        template_type TEXT NOT NULL,
        provider TEXT NOT NULL,
        valid INTEGER NOT NULL,
        output_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS messaging_sessions (
        channel TEXT NOT NULL,
        sender_id TEXT NOT NULL,
        session_id TEXT NOT NULL,
        game_slug TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (channel, sender_id)
      );

      CREATE TABLE IF NOT EXISTS gdd_documents (
        project_id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        content_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS project_blueprints (
        project_id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        owner_id TEXT NOT NULL,
        owner_username TEXT NOT NULL,
        title TEXT NOT NULL,
        status TEXT NOT NULL,
        moderation_note TEXT,
        version TEXT NOT NULL,
        content_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_bp_owner ON project_blueprints(owner_id);
      CREATE INDEX IF NOT EXISTS idx_bp_status ON project_blueprints(status);

      CREATE TABLE IF NOT EXISTS blueprint_versions (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        version TEXT NOT NULL,
        content_json TEXT NOT NULL,
        note TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_bpv_proj ON blueprint_versions(project_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS project_assets (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        owner_id TEXT NOT NULL,
        category TEXT NOT NULL,
        name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        sha256 TEXT NOT NULL,
        storage_driver TEXT NOT NULL,
        file_path TEXT NOT NULL,
        provider TEXT NOT NULL,
        prompt TEXT,
        license TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_assets_proj ON project_assets(project_id, created_at DESC);
    `);
  }

  async ping() {
    const row = this.db.prepare("SELECT 1 as ok").get() as { ok: number };
    return { ok: row?.ok === 1, details: `SQLite (${this.dbPath})` };
  }

  async close() {
    this.db.close();
  }

  async createUser(user: UserRecord, profile: ProfileRecord) {
    this.db
      .prepare(
        "INSERT INTO users (id, email, username, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)"
      )
      .run(user.id, user.email.toLowerCase(), user.username, user.passwordHash, user.role, user.createdAt);
    this.db
      .prepare(
        `INSERT INTO profiles (user_id, display_name, bio, accent_color, reduced_motion, sound_enabled, total_points, games_played, games_won, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        profile.userId,
        profile.displayName,
        profile.bio,
        profile.accentColor,
        profile.reducedMotion ? 1 : 0,
        profile.soundEnabled ? 1 : 0,
        profile.totalPoints,
        profile.gamesPlayed,
        profile.gamesWon,
        profile.updatedAt
      );
  }

  private mapUser(row: any): UserRecord | null {
    if (!row) return null;
    return {
      id: row.id,
      email: row.email,
      username: row.username,
      passwordHash: row.password_hash,
      role: row.role,
      createdAt: row.created_at,
    };
  }

  async findUserByEmail(email: string) {
    return this.mapUser(this.db.prepare("SELECT * FROM users WHERE email = ?").get(email.toLowerCase()));
  }

  async findUserByUsername(username: string) {
    return this.mapUser(this.db.prepare("SELECT * FROM users WHERE lower(username) = lower(?)").get(username));
  }

  async findUserById(id: string) {
    return this.mapUser(this.db.prepare("SELECT * FROM users WHERE id = ?").get(id));
  }

  async listUsers() {
    const rows = this.db
      .prepare(
        `SELECT u.id, u.email, u.username, u.role, u.created_at, p.display_name, p.games_played, p.total_points
         FROM users u LEFT JOIN profiles p ON p.user_id = u.id ORDER BY u.created_at DESC LIMIT 200`
      )
      .all() as any[];
    return rows.map((r) => ({
      id: r.id,
      email: r.email,
      username: r.username,
      role: r.role,
      createdAt: r.created_at,
      displayName: r.display_name ?? r.username,
      gamesPlayed: r.games_played ?? 0,
      totalPoints: r.total_points ?? 0,
    }));
  }

  async getProfile(userId: string): Promise<ProfileRecord | null> {
    const r = this.db.prepare("SELECT * FROM profiles WHERE user_id = ?").get(userId) as any;
    if (!r) return null;
    return {
      userId: r.user_id,
      displayName: r.display_name,
      bio: r.bio,
      accentColor: r.accent_color,
      reducedMotion: Boolean(r.reduced_motion),
      soundEnabled: Boolean(r.sound_enabled),
      totalPoints: r.total_points,
      gamesPlayed: r.games_played,
      gamesWon: r.games_won,
      updatedAt: r.updated_at,
    };
  }

  async updateProfile(
    userId: string,
    patch: Partial<Pick<ProfileRecord, "displayName" | "bio" | "accentColor" | "reducedMotion" | "soundEnabled">>
  ) {
    const cur = await this.getProfile(userId);
    if (!cur) return null;
    const next: ProfileRecord = {
      ...cur,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.db
      .prepare(
        `UPDATE profiles SET display_name=?, bio=?, accent_color=?, reduced_motion=?, sound_enabled=?, updated_at=? WHERE user_id=?`
      )
      .run(
        next.displayName,
        next.bio,
        next.accentColor,
        next.reducedMotion ? 1 : 0,
        next.soundEnabled ? 1 : 0,
        next.updatedAt,
        userId
      );
    return next;
  }

  async incrementProfileStats(userId: string, delta: { points: number; played: number; won: number }) {
    this.db
      .prepare(
        `UPDATE profiles SET total_points = total_points + ?, games_played = games_played + ?, games_won = games_won + ?, updated_at = ? WHERE user_id = ?`
      )
      .run(delta.points, delta.played, delta.won, new Date().toISOString(), userId);
  }

  async createAuthSession(session: AuthSessionRecord) {
    this.db
      .prepare("INSERT INTO auth_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
      .run(session.tokenHash, session.userId, session.expiresAt, session.createdAt);
  }

  async findAuthSession(tokenHash: string): Promise<AuthSessionRecord | null> {
    const r = this.db.prepare("SELECT * FROM auth_sessions WHERE token_hash = ?").get(tokenHash) as any;
    if (!r) return null;
    return { tokenHash: r.token_hash, userId: r.user_id, expiresAt: r.expires_at, createdAt: r.created_at };
  }

  async deleteAuthSession(tokenHash: string) {
    this.db.prepare("DELETE FROM auth_sessions WHERE token_hash = ?").run(tokenHash);
  }

  private mapCustomGame(r: any): CustomGameRecord {
    return {
      id: r.id,
      slug: r.slug,
      title: r.title,
      tagline: r.tagline,
      description: r.description,
      templateType: r.template_type,
      accentColor: r.accent_color,
      authorId: r.author_id,
      authorUsername: r.author_username,
      status: r.status,
      moderationNote: r.moderation_note ?? undefined,
      version: r.version,
      content: JSON.parse(r.content_json),
      playsCount: r.plays_count,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  async createCustomGame(game: CustomGameRecord) {
    this.db
      .prepare(
        `INSERT INTO games (id, slug, title, tagline, description, template_type, accent_color, author_id, author_username, status, moderation_note, version, content_json, plays_count, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        game.id,
        game.slug,
        game.title,
        game.tagline,
        game.description,
        game.templateType,
        game.accentColor,
        game.authorId,
        game.authorUsername,
        game.status,
        game.moderationNote ?? null,
        game.version,
        JSON.stringify(game.content),
        game.playsCount,
        game.createdAt,
        game.updatedAt
      );
  }

  async updateCustomGame(game: CustomGameRecord) {
    this.db
      .prepare(
        `UPDATE games SET title=?, tagline=?, description=?, accent_color=?, status=?, moderation_note=?, version=?, content_json=?, updated_at=? WHERE id=?`
      )
      .run(
        game.title,
        game.tagline,
        game.description,
        game.accentColor,
        game.status,
        game.moderationNote ?? null,
        game.version,
        JSON.stringify(game.content),
        game.updatedAt,
        game.id
      );
  }

  async findCustomGameById(id: string) {
    const r = this.db.prepare("SELECT * FROM games WHERE id = ?").get(id) as any;
    return r ? this.mapCustomGame(r) : null;
  }

  async findCustomGameBySlug(slug: string) {
    const r = this.db.prepare("SELECT * FROM games WHERE slug = ?").get(slug) as any;
    return r ? this.mapCustomGame(r) : null;
  }

  async listCustomGames(filter: { authorId?: string; status?: GamePublishStatus[] } = {}) {
    const clauses: string[] = [];
    const args: any[] = [];
    if (filter.authorId) {
      clauses.push("author_id = ?");
      args.push(filter.authorId);
    }
    if (filter.status && filter.status.length > 0) {
      clauses.push(`status IN (${filter.status.map(() => "?").join(",")})`);
      args.push(...filter.status);
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = this.db
      .prepare(`SELECT * FROM games ${where} ORDER BY updated_at DESC`)
      .all(...args) as any[];
    return rows.map((r) => this.mapCustomGame(r));
  }

  async incrementGamePlays(slug: string) {
    this.db.prepare("UPDATE games SET plays_count = plays_count + 1 WHERE slug = ?").run(slug);
  }

  async addGameVersion(ver: GameVersionRecord) {
    this.db
      .prepare(
        "INSERT INTO game_versions (id, game_id, version, content_json, change_note, created_at) VALUES (?, ?, ?, ?, ?, ?)"
      )
      .run(ver.id, ver.gameId, ver.version, JSON.stringify(ver.content), ver.changeNote, ver.createdAt);
  }

  async listGameVersions(gameId: string): Promise<GameVersionRecord[]> {
    const rows = this.db
      .prepare("SELECT * FROM game_versions WHERE game_id = ? ORDER BY created_at DESC")
      .all(gameId) as any[];
    return rows.map((r) => ({
      id: r.id,
      gameId: r.game_id,
      version: r.version,
      content: JSON.parse(r.content_json),
      changeNote: r.change_note,
      createdAt: r.created_at,
    }));
  }

  async upsertGameSession(rec: PersistedSessionRecord) {
    this.db
      .prepare(
        `INSERT INTO game_sessions (session_id, user_id, game_slug, mode, difficulty, status, score, outcome_status, serialized_state, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(session_id) DO UPDATE SET
           status=excluded.status, score=excluded.score, outcome_status=excluded.outcome_status,
           serialized_state=excluded.serialized_state, updated_at=excluded.updated_at`
      )
      .run(
        rec.sessionId,
        rec.userId,
        rec.gameSlug,
        rec.mode,
        rec.difficulty,
        rec.status,
        rec.score,
        rec.outcomeStatus,
        rec.serializedState,
        rec.createdAt,
        rec.updatedAt
      );
  }

  private mapSession(r: any): PersistedSessionRecord {
    return {
      sessionId: r.session_id,
      userId: r.user_id,
      gameSlug: r.game_slug,
      mode: r.mode,
      difficulty: r.difficulty,
      status: r.status,
      score: r.score,
      outcomeStatus: r.outcome_status,
      serializedState: r.serialized_state,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  async findGameSession(sessionId: string) {
    const r = this.db.prepare("SELECT * FROM game_sessions WHERE session_id = ?").get(sessionId) as any;
    return r ? this.mapSession(r) : null;
  }

  async listUserGameSessions(userId: string, limit = 30) {
    const rows = this.db
      .prepare("SELECT * FROM game_sessions WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?")
      .all(userId, limit) as any[];
    return rows.map((r) => this.mapSession(r));
  }

  async countUserCompletedSessions(userId: string) {
    const r = this.db
      .prepare("SELECT COUNT(*) as c FROM game_sessions WHERE user_id = ? AND status = 'completed'")
      .get(userId) as { c: number };
    return r?.c ?? 0;
  }

  async addLeaderboardEntry(entry: LeaderboardEntryRecord) {
    this.db
      .prepare(
        `INSERT INTO leaderboards (id, game_slug, user_id, username, display_name, score, difficulty, outcome_status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        entry.id,
        entry.gameSlug,
        entry.userId,
        entry.username,
        entry.displayName,
        entry.score,
        entry.difficulty,
        entry.outcomeStatus,
        entry.createdAt
      );
  }

  async getLeaderboard(gameSlug?: string, limit = 25): Promise<LeaderboardEntryRecord[]> {
    const rows = gameSlug
      ? (this.db
          .prepare("SELECT * FROM leaderboards WHERE game_slug = ? ORDER BY score DESC, created_at ASC LIMIT ?")
          .all(gameSlug, limit) as any[])
      : (this.db
          .prepare("SELECT * FROM leaderboards ORDER BY score DESC, created_at ASC LIMIT ?")
          .all(limit) as any[]);
    return rows.map((r) => ({
      id: r.id,
      gameSlug: r.game_slug,
      userId: r.user_id,
      username: r.username,
      displayName: r.display_name,
      score: r.score,
      difficulty: r.difficulty,
      outcomeStatus: r.outcome_status,
      createdAt: r.created_at,
    }));
  }

  async getUserAchievements(userId: string): Promise<PlayerAchievementRecord[]> {
    const rows = this.db
      .prepare("SELECT * FROM player_achievements WHERE user_id = ? ORDER BY unlocked_at DESC")
      .all(userId) as any[];
    return rows.map((r) => ({
      userId: r.user_id,
      achievementId: r.achievement_id,
      unlockedAt: r.unlocked_at,
    }));
  }

  async unlockAchievement(rec: PlayerAchievementRecord): Promise<boolean> {
    const res = this.db
      .prepare(
        "INSERT OR IGNORE INTO player_achievements (user_id, achievement_id, unlocked_at) VALUES (?, ?, ?)"
      )
      .run(rec.userId, rec.achievementId, rec.unlockedAt);
    return Number(res.changes) > 0;
  }

  async addMatchHistory(match: MatchHistoryRecord) {
    this.db
      .prepare(
        `INSERT INTO multiplayer_matches (id, room_code, game_slug, difficulty, winner_ids_json, standings_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        match.id,
        match.roomCode,
        match.gameSlug,
        match.difficulty,
        JSON.stringify(match.winnerIds),
        JSON.stringify(match.standings),
        match.createdAt
      );
  }

  async listMatchHistory(gameSlug?: string, limit = 20): Promise<MatchHistoryRecord[]> {
    const rows = gameSlug
      ? (this.db
          .prepare("SELECT * FROM multiplayer_matches WHERE game_slug = ? ORDER BY created_at DESC LIMIT ?")
          .all(gameSlug, limit) as any[])
      : (this.db
          .prepare("SELECT * FROM multiplayer_matches ORDER BY created_at DESC LIMIT ?")
          .all(limit) as any[]);
    return rows.map((r) => ({
      id: r.id,
      roomCode: r.room_code,
      gameSlug: r.game_slug,
      difficulty: r.difficulty,
      winnerIds: JSON.parse(r.winner_ids_json),
      standings: JSON.parse(r.standings_json),
      createdAt: r.created_at,
    }));
  }

  async upsertReview(review: ReviewRecord) {
    this.db
      .prepare(
        `INSERT INTO game_reviews (id, game_slug, user_id, username, rating, comment, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(game_slug, user_id) DO UPDATE SET rating=excluded.rating, comment=excluded.comment, created_at=excluded.created_at`
      )
      .run(review.id, review.gameSlug, review.userId, review.username, review.rating, review.comment, review.createdAt);
  }

  async listReviews(gameSlug: string): Promise<ReviewRecord[]> {
    const rows = this.db
      .prepare("SELECT * FROM game_reviews WHERE game_slug = ? ORDER BY created_at DESC")
      .all(gameSlug) as any[];
    return rows.map((r) => ({
      id: r.id,
      gameSlug: r.game_slug,
      userId: r.user_id,
      username: r.username,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.created_at,
    }));
  }

  async addAiGeneration(rec: AiGenerationRecord) {
    this.db
      .prepare(
        "INSERT INTO ai_generations (id, user_id, prompt, template_type, provider, valid, output_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(rec.id, rec.userId, rec.prompt, rec.templateType, rec.provider, rec.valid ? 1 : 0, rec.outputJson, rec.createdAt);
  }

  async listAiGenerations(userId: string): Promise<AiGenerationRecord[]> {
    const rows = this.db
      .prepare("SELECT * FROM ai_generations WHERE user_id = ? ORDER BY created_at DESC LIMIT 20")
      .all(userId) as any[];
    return rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      prompt: r.prompt,
      templateType: r.template_type,
      provider: r.provider,
      valid: Boolean(r.valid),
      outputJson: r.output_json,
      createdAt: r.created_at,
    }));
  }

  async upsertMessagingSession(rec: MessagingSessionRecord) {
    this.db
      .prepare(
        `INSERT INTO messaging_sessions (channel, sender_id, session_id, game_slug, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(channel, sender_id) DO UPDATE SET session_id=excluded.session_id, game_slug=excluded.game_slug, updated_at=excluded.updated_at`
      )
      .run(rec.channel, rec.senderId, rec.sessionId, rec.gameSlug, rec.updatedAt);
  }

  async findMessagingSession(channel: string, senderId: string): Promise<MessagingSessionRecord | null> {
    const r = this.db
      .prepare("SELECT * FROM messaging_sessions WHERE channel = ? AND sender_id = ?")
      .get(channel, senderId) as any;
    if (!r) return null;
    return {
      channel: r.channel,
      senderId: r.sender_id,
      sessionId: r.session_id,
      gameSlug: r.game_slug,
      updatedAt: r.updated_at,
    };
  }

  async deleteMessagingSession(channel: string, senderId: string) {
    this.db.prepare("DELETE FROM messaging_sessions WHERE channel = ? AND sender_id = ?").run(channel, senderId);
  }

  async getOverviewCounts() {
    const count = (sql: string) => (this.db.prepare(sql).get() as { c: number })?.c ?? 0;
    return {
      users: count("SELECT COUNT(*) as c FROM users"),
      sessions: count("SELECT COUNT(*) as c FROM game_sessions"),
      customGames: count("SELECT COUNT(*) as c FROM games"),
      pendingReviews: count("SELECT COUNT(*) as c FROM games WHERE status = 'pending_review'"),
      publishedCustomGames: count("SELECT COUNT(*) as c FROM games WHERE status = 'published'"),
      matches: count("SELECT COUNT(*) as c FROM multiplayer_matches"),
    };
  }

  async upsertProjectGdd(rec: ProjectGddRecord) {
    this.db
      .prepare(
        `INSERT INTO gdd_documents (project_id, owner_id, version, content_json, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(project_id) DO UPDATE SET version=excluded.version, content_json=excluded.content_json, updated_at=excluded.updated_at`
      )
      .run(rec.projectId, rec.ownerId, rec.version, JSON.stringify(rec.content), rec.updatedAt);
  }

  async getProjectGdd(projectId: string): Promise<ProjectGddRecord | null> {
    const r = this.db.prepare("SELECT * FROM gdd_documents WHERE project_id = ?").get(projectId) as any;
    if (!r) return null;
    return {
      projectId: r.project_id,
      ownerId: r.owner_id,
      version: r.version,
      content: JSON.parse(r.content_json),
      updatedAt: r.updated_at,
    };
  }

  private mapBlueprint(r: any): ProjectBlueprintRecord {
    return {
      projectId: r.project_id,
      slug: r.slug,
      ownerId: r.owner_id,
      ownerUsername: r.owner_username,
      title: r.title,
      status: r.status,
      moderationNote: r.moderation_note ?? undefined,
      version: r.version,
      content: JSON.parse(r.content_json),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  async upsertProjectBlueprint(rec: ProjectBlueprintRecord) {
    this.db
      .prepare(
        `INSERT INTO project_blueprints (project_id, slug, owner_id, owner_username, title, status, moderation_note, version, content_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(project_id) DO UPDATE SET
           title=excluded.title, status=excluded.status, moderation_note=excluded.moderation_note,
           version=excluded.version, content_json=excluded.content_json, updated_at=excluded.updated_at`
      )
      .run(
        rec.projectId,
        rec.slug,
        rec.ownerId,
        rec.ownerUsername,
        rec.title,
        rec.status,
        rec.moderationNote ?? null,
        rec.version,
        JSON.stringify(rec.content),
        rec.createdAt,
        rec.updatedAt
      );
  }

  async getProjectBlueprint(projectId: string) {
    const r = this.db.prepare("SELECT * FROM project_blueprints WHERE project_id = ?").get(projectId) as any;
    return r ? this.mapBlueprint(r) : null;
  }

  async listProjectBlueprints(ownerId: string) {
    const rows = this.db.prepare("SELECT * FROM project_blueprints WHERE owner_id = ? ORDER BY updated_at DESC").all(ownerId) as any[];
    return rows.map((r) => this.mapBlueprint(r));
  }

  async listPublishedBlueprints() {
    const rows = this.db.prepare("SELECT * FROM project_blueprints WHERE status = 'published' ORDER BY updated_at DESC").all() as any[];
    return rows.map((r) => this.mapBlueprint(r));
  }

  async addBlueprintVersion(rec: BlueprintVersionRecord) {
    this.db
      .prepare("INSERT INTO blueprint_versions (id, project_id, version, content_json, note, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(rec.id, rec.projectId, rec.version, JSON.stringify(rec.content), rec.note, rec.createdAt);
  }

  async listBlueprintVersions(projectId: string): Promise<BlueprintVersionRecord[]> {
    const rows = this.db.prepare("SELECT * FROM blueprint_versions WHERE project_id = ? ORDER BY created_at DESC LIMIT 30").all(projectId) as any[];
    return rows.map((r) => ({
      id: r.id,
      projectId: r.project_id,
      version: r.version,
      content: JSON.parse(r.content_json),
      note: r.note,
      createdAt: r.created_at,
    }));
  }

  private mapAsset(r: any): ProjectAssetRecord {
    return {
      id: r.id,
      projectId: r.project_id,
      ownerId: r.owner_id,
      category: r.category,
      name: r.name,
      mimeType: r.mime_type,
      sizeBytes: r.size_bytes,
      sha256: r.sha256,
      storageDriver: r.storage_driver,
      filePath: r.file_path,
      provider: r.provider,
      prompt: r.prompt ?? undefined,
      license: r.license,
      createdAt: r.created_at,
    };
  }

  async addProjectAsset(rec: ProjectAssetRecord) {
    this.db
      .prepare(
        `INSERT INTO project_assets (id, project_id, owner_id, category, name, mime_type, size_bytes, sha256, storage_driver, file_path, provider, prompt, license, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        rec.id,
        rec.projectId,
        rec.ownerId,
        rec.category,
        rec.name,
        rec.mimeType,
        rec.sizeBytes,
        rec.sha256,
        rec.storageDriver,
        rec.filePath,
        rec.provider,
        rec.prompt ?? null,
        rec.license,
        rec.createdAt
      );
  }

  async findProjectAsset(assetId: string) {
    const r = this.db.prepare("SELECT * FROM project_assets WHERE id = ?").get(assetId) as any;
    return r ? this.mapAsset(r) : null;
  }

  async listProjectAssets(projectId: string) {
    const rows = this.db.prepare("SELECT * FROM project_assets WHERE project_id = ? ORDER BY created_at DESC").all(projectId) as any[];
    return rows.map((r) => this.mapAsset(r));
  }

  async deleteProjectAsset(assetId: string) {
    const res = this.db.prepare("DELETE FROM project_assets WHERE id = ?").run(assetId);
    return Number(res.changes) > 0;
  }
}
