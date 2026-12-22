import { MongoClient, type Db } from "mongodb";
import type { GamePublishStatus } from "@playforge/shared";
import type {
  AiGenerationRecord,
  AuthSessionRecord,
  BlueprintVersionRecord,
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
  ReviewRecord,
  UserRecord,
} from "./types.js";

/**
 * Production MongoDB adapter implementing the exact same DatabaseRepositories
 * contract as SqliteDatabase. Activated automatically when MONGODB_URI is set.
 */
export class MongoDatabase implements DatabaseRepositories {
  readonly driver = "mongodb" as const;
  private client: MongoClient;
  private db!: Db;

  constructor(private uri: string) {
    this.client = new MongoClient(uri);
  }

  async connect(): Promise<void> {
    await this.client.connect();
    this.db = this.client.db();
    await this.ensureIndexes();
  }

  private async ensureIndexes(): Promise<void> {
    await Promise.all([
      this.db.collection("users").createIndex({ email: 1 }, { unique: true }),
      this.db.collection("users").createIndex({ username: 1 }, { unique: true }),
      this.db.collection("profiles").createIndex({ userId: 1 }, { unique: true }),
      this.db.collection("auth_sessions").createIndex({ tokenHash: 1 }, { unique: true }),
      this.db.collection("auth_sessions").createIndex({ userId: 1 }),
      this.db.collection("games").createIndex({ slug: 1 }, { unique: true }),
      this.db.collection("games").createIndex({ status: 1, authorId: 1 }),
      this.db.collection("game_sessions").createIndex({ sessionId: 1 }, { unique: true }),
      this.db.collection("game_sessions").createIndex({ userId: 1, updatedAt: -1 }),
      this.db.collection("leaderboards").createIndex({ gameSlug: 1, score: -1 }),
      this.db.collection("player_achievements").createIndex({ userId: 1, achievementId: 1 }, { unique: true }),
      this.db.collection("game_reviews").createIndex({ gameSlug: 1, userId: 1 }, { unique: true }),
      this.db.collection("messaging_sessions").createIndex({ channel: 1, senderId: 1 }, { unique: true }),
      this.db.collection("gdd_documents").createIndex({ projectId: 1 }, { unique: true }),
      this.db.collection("project_blueprints").createIndex({ projectId: 1 }, { unique: true }),
      this.db.collection("project_blueprints").createIndex({ slug: 1 }, { unique: true }),
      this.db.collection("project_assets").createIndex({ projectId: 1, createdAt: -1 }),
    ]);
  }

  async ping() {
    await this.db.command({ ping: 1 });
    return { ok: true, details: "MongoDB connected" };
  }

  async close() {
    await this.client.close();
  }

  async createUser(user: UserRecord, profile: ProfileRecord) {
    await this.db.collection<UserRecord>("users").insertOne({ ...user, email: user.email.toLowerCase() });
    await this.db.collection<ProfileRecord>("profiles").insertOne({ ...profile });
  }

  async findUserByEmail(email: string) {
    return this.db.collection<UserRecord>("users").findOne({ email: email.toLowerCase() }, { projection: { _id: 0 } });
  }

  async findUserByUsername(username: string) {
    return this.db.collection<UserRecord>("users").findOne(
      { username: { $regex: new RegExp(`^${username.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") } },
      { projection: { _id: 0 } }
    );
  }

  async findUserById(id: string) {
    return this.db.collection<UserRecord>("users").findOne({ id }, { projection: { _id: 0 } });
  }

  async listUsers() {
    const users = await this.db
      .collection<UserRecord>("users")
      .find({}, { projection: { _id: 0, passwordHash: 0 } })
      .sort({ createdAt: -1 })
      .limit(200)
      .toArray();
    const profiles = await this.db.collection<ProfileRecord>("profiles").find({}, { projection: { _id: 0 } }).toArray();
    const pMap = new Map(profiles.map((p) => [p.userId, p]));
    return users.map((u) => {
      const p = pMap.get(u.id);
      return {
        ...u,
        displayName: p?.displayName ?? u.username,
        gamesPlayed: p?.gamesPlayed ?? 0,
        totalPoints: p?.totalPoints ?? 0,
      };
    });
  }

  async getProfile(userId: string) {
    return this.db.collection<ProfileRecord>("profiles").findOne({ userId }, { projection: { _id: 0 } });
  }

  async updateProfile(
    userId: string,
    patch: Partial<Pick<ProfileRecord, "displayName" | "bio" | "accentColor" | "reducedMotion" | "soundEnabled">>
  ) {
    const updatedAt = new Date().toISOString();
    const res = await this.db
      .collection<ProfileRecord>("profiles")
      .findOneAndUpdate(
        { userId },
        { $set: { ...patch, updatedAt } },
        { returnDocument: "after", projection: { _id: 0 } }
      );
    return res ?? null;
  }

  async incrementProfileStats(userId: string, delta: { points: number; played: number; won: number }) {
    await this.db.collection<ProfileRecord>("profiles").updateOne(
      { userId },
      {
        $inc: { totalPoints: delta.points, gamesPlayed: delta.played, gamesWon: delta.won },
        $set: { updatedAt: new Date().toISOString() },
      }
    );
  }

  async createAuthSession(session: AuthSessionRecord) {
    await this.db.collection<AuthSessionRecord>("auth_sessions").insertOne({ ...session });
  }

  async findAuthSession(tokenHash: string) {
    return this.db.collection<AuthSessionRecord>("auth_sessions").findOne({ tokenHash }, { projection: { _id: 0 } });
  }

  async deleteAuthSession(tokenHash: string) {
    await this.db.collection("auth_sessions").deleteOne({ tokenHash });
  }

  async createCustomGame(game: CustomGameRecord) {
    await this.db.collection<CustomGameRecord>("games").insertOne({ ...game });
  }

  async updateCustomGame(game: CustomGameRecord) {
    await this.db.collection<CustomGameRecord>("games").replaceOne({ id: game.id }, { ...game });
  }

  async findCustomGameById(id: string) {
    return this.db.collection<CustomGameRecord>("games").findOne({ id }, { projection: { _id: 0 } });
  }

  async findCustomGameBySlug(slug: string) {
    return this.db.collection<CustomGameRecord>("games").findOne({ slug }, { projection: { _id: 0 } });
  }

  async listCustomGames(filter: { authorId?: string; status?: GamePublishStatus[] } = {}) {
    const query: Record<string, unknown> = {};
    if (filter.authorId) query.authorId = filter.authorId;
    if (filter.status?.length) query.status = { $in: filter.status };
    return this.db
      .collection<CustomGameRecord>("games")
      .find(query, { projection: { _id: 0 } })
      .sort({ updatedAt: -1 })
      .toArray();
  }

  async incrementGamePlays(slug: string) {
    await this.db.collection("games").updateOne({ slug }, { $inc: { playsCount: 1 } });
  }

  async addGameVersion(ver: GameVersionRecord) {
    await this.db.collection<GameVersionRecord>("game_versions").insertOne({ ...ver });
  }

  async listGameVersions(gameId: string) {
    return this.db
      .collection<GameVersionRecord>("game_versions")
      .find({ gameId }, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .toArray();
  }

  async upsertGameSession(rec: PersistedSessionRecord) {
    await this.db
      .collection<PersistedSessionRecord>("game_sessions")
      .replaceOne({ sessionId: rec.sessionId }, { ...rec }, { upsert: true });
  }

  async findGameSession(sessionId: string) {
    return this.db
      .collection<PersistedSessionRecord>("game_sessions")
      .findOne({ sessionId }, { projection: { _id: 0 } });
  }

  async listUserGameSessions(userId: string, limit = 30) {
    return this.db
      .collection<PersistedSessionRecord>("game_sessions")
      .find({ userId }, { projection: { _id: 0 } })
      .sort({ updatedAt: -1 })
      .limit(limit)
      .toArray();
  }

  async countUserCompletedSessions(userId: string) {
    return this.db.collection("game_sessions").countDocuments({ userId, status: "completed" });
  }

  async addLeaderboardEntry(entry: LeaderboardEntryRecord) {
    await this.db.collection<LeaderboardEntryRecord>("leaderboards").insertOne({ ...entry });
  }

  async getLeaderboard(gameSlug?: string, limit = 25) {
    const query = gameSlug ? { gameSlug } : {};
    return this.db
      .collection<LeaderboardEntryRecord>("leaderboards")
      .find(query, { projection: { _id: 0 } })
      .sort({ score: -1, createdAt: 1 })
      .limit(limit)
      .toArray();
  }

  async getUserAchievements(userId: string) {
    return this.db
      .collection<PlayerAchievementRecord>("player_achievements")
      .find({ userId }, { projection: { _id: 0 } })
      .sort({ unlockedAt: -1 })
      .toArray();
  }

  async unlockAchievement(rec: PlayerAchievementRecord) {
    try {
      await this.db.collection<PlayerAchievementRecord>("player_achievements").insertOne({ ...rec });
      return true;
    } catch {
      return false;
    }
  }

  async addMatchHistory(match: MatchHistoryRecord) {
    await this.db.collection<MatchHistoryRecord>("multiplayer_matches").insertOne({ ...match });
  }

  async listMatchHistory(gameSlug?: string, limit = 20) {
    const query = gameSlug ? { gameSlug } : {};
    return this.db
      .collection<MatchHistoryRecord>("multiplayer_matches")
      .find(query, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
  }

  async upsertReview(review: ReviewRecord) {
    await this.db
      .collection<ReviewRecord>("game_reviews")
      .replaceOne({ gameSlug: review.gameSlug, userId: review.userId }, { ...review }, { upsert: true });
  }

  async listReviews(gameSlug: string) {
    return this.db
      .collection<ReviewRecord>("game_reviews")
      .find({ gameSlug }, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .toArray();
  }

  async addAiGeneration(rec: AiGenerationRecord) {
    await this.db.collection<AiGenerationRecord>("ai_generations").insertOne({ ...rec });
  }

  async listAiGenerations(userId: string) {
    return this.db
      .collection<AiGenerationRecord>("ai_generations")
      .find({ userId }, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .limit(20)
      .toArray();
  }

  async upsertMessagingSession(rec: MessagingSessionRecord) {
    await this.db
      .collection<MessagingSessionRecord>("messaging_sessions")
      .replaceOne({ channel: rec.channel, senderId: rec.senderId }, { ...rec }, { upsert: true });
  }

  async findMessagingSession(channel: string, senderId: string) {
    return this.db
      .collection<MessagingSessionRecord>("messaging_sessions")
      .findOne({ channel, senderId }, { projection: { _id: 0 } });
  }

  async deleteMessagingSession(channel: string, senderId: string) {
    await this.db.collection("messaging_sessions").deleteOne({ channel, senderId });
  }

  async getOverviewCounts() {
    const [users, sessions, customGames, pendingReviews, publishedCustomGames, matches] = await Promise.all([
      this.db.collection("users").countDocuments(),
      this.db.collection("game_sessions").countDocuments(),
      this.db.collection("games").countDocuments(),
      this.db.collection("games").countDocuments({ status: "pending_review" }),
      this.db.collection("games").countDocuments({ status: "published" }),
      this.db.collection("multiplayer_matches").countDocuments(),
    ]);
    return { users, sessions, customGames, pendingReviews, publishedCustomGames, matches };
  }

  async upsertProjectGdd(rec: ProjectGddRecord) {
    await this.db.collection<ProjectGddRecord>("gdd_documents").replaceOne({ projectId: rec.projectId }, { ...rec }, { upsert: true });
  }

  async getProjectGdd(projectId: string) {
    return this.db.collection<ProjectGddRecord>("gdd_documents").findOne({ projectId }, { projection: { _id: 0 } });
  }

  async upsertProjectBlueprint(rec: ProjectBlueprintRecord) {
    await this.db.collection<ProjectBlueprintRecord>("project_blueprints").replaceOne({ projectId: rec.projectId }, { ...rec }, { upsert: true });
  }

  async getProjectBlueprint(projectId: string) {
    return this.db.collection<ProjectBlueprintRecord>("project_blueprints").findOne({ projectId }, { projection: { _id: 0 } });
  }

  async listProjectBlueprints(ownerId: string) {
    return this.db.collection<ProjectBlueprintRecord>("project_blueprints").find({ ownerId }, { projection: { _id: 0 } }).sort({ updatedAt: -1 }).toArray();
  }

  async listPublishedBlueprints() {
    return this.db.collection<ProjectBlueprintRecord>("project_blueprints").find({ status: "published" }, { projection: { _id: 0 } }).sort({ updatedAt: -1 }).toArray();
  }

  async addBlueprintVersion(rec: BlueprintVersionRecord) {
    await this.db.collection<BlueprintVersionRecord>("blueprint_versions").insertOne({ ...rec });
  }

  async listBlueprintVersions(projectId: string) {
    return this.db.collection<BlueprintVersionRecord>("blueprint_versions").find({ projectId }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(30).toArray();
  }

  async addProjectAsset(rec: ProjectAssetRecord) {
    await this.db.collection<ProjectAssetRecord>("project_assets").insertOne({ ...rec });
  }

  async findProjectAsset(assetId: string) {
    return this.db.collection<ProjectAssetRecord>("project_assets").findOne({ id: assetId }, { projection: { _id: 0 } });
  }

  async listProjectAssets(projectId: string) {
    return this.db.collection<ProjectAssetRecord>("project_assets").find({ projectId }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray();
  }

  async deleteProjectAsset(assetId: string) {
    const res = await this.db.collection("project_assets").deleteOne({ id: assetId });
    return res.deletedCount > 0;
  }
}
