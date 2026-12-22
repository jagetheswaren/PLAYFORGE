import type {
  DeclarativeGamePackage,
  Difficulty,
  GameBlueprint,
  GameDesignDocument,
  GamePublishStatus,
  UserRole,
  SessionStatus,
} from "@playforge/shared";

export interface UserRecord {
  id: string;
  email: string;
  username: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string;
}

export interface ProfileRecord {
  userId: string;
  displayName: string;
  bio: string;
  accentColor: string;
  reducedMotion: boolean;
  soundEnabled: boolean;
  totalPoints: number;
  gamesPlayed: number;
  gamesWon: number;
  updatedAt: string;
}

export interface AuthSessionRecord {
  tokenHash: string;
  userId: string;
  expiresAt: string;
  createdAt: string;
}

export interface CustomGameRecord {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  templateType: "story" | "trivia" | "hangman";
  accentColor: string;
  authorId: string;
  authorUsername: string;
  status: GamePublishStatus;
  moderationNote?: string;
  version: string;
  content: DeclarativeGamePackage;
  playsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface GameVersionRecord {
  id: string;
  gameId: string;
  version: string;
  content: DeclarativeGamePackage;
  changeNote: string;
  createdAt: string;
}

export interface PersistedSessionRecord {
  sessionId: string;
  userId: string;
  gameSlug: string;
  mode: string;
  difficulty: Difficulty;
  status: SessionStatus;
  score: number;
  outcomeStatus: string;
  serializedState: string; // JSON InternalSession
  createdAt: string;
  updatedAt: string;
}

export interface LeaderboardEntryRecord {
  id: string;
  gameSlug: string;
  userId: string;
  username: string;
  displayName: string;
  score: number;
  difficulty: Difficulty;
  outcomeStatus: string;
  createdAt: string;
}

export interface PlayerAchievementRecord {
  userId: string;
  achievementId: string;
  unlockedAt: string;
}

export interface MatchHistoryRecord {
  id: string;
  roomCode: string;
  gameSlug: string;
  difficulty: Difficulty;
  winnerIds: string[];
  standings: Array<{ playerId: string; username: string; displayName: string; score: number; rank: number }>;
  createdAt: string;
}

export interface ReviewRecord {
  id: string;
  gameSlug: string;
  userId: string;
  username: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface AiGenerationRecord {
  id: string;
  userId: string;
  prompt: string;
  templateType: string;
  provider: string;
  valid: boolean;
  outputJson: string;
  createdAt: string;
}

export interface MessagingSessionRecord {
  channel: string;
  senderId: string;
  sessionId: string;
  gameSlug: string;
  updatedAt: string;
}

export interface DatabaseRepositories {
  driver: "sqlite" | "mongodb";
  ping(): Promise<{ ok: boolean; details: string }>;
  close(): Promise<void>;

  // Users & Profiles
  createUser(user: UserRecord, profile: ProfileRecord): Promise<void>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserByUsername(username: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  listUsers(): Promise<Array<Omit<UserRecord, "passwordHash"> & { displayName: string; gamesPlayed: number; totalPoints: number }>>;
  getProfile(userId: string): Promise<ProfileRecord | null>;
  updateProfile(userId: string, patch: Partial<Pick<ProfileRecord, "displayName" | "bio" | "accentColor" | "reducedMotion" | "soundEnabled">>): Promise<ProfileRecord | null>;
  incrementProfileStats(userId: string, delta: { points: number; played: number; won: number }): Promise<void>;

  // Auth Sessions
  createAuthSession(session: AuthSessionRecord): Promise<void>;
  findAuthSession(tokenHash: string): Promise<AuthSessionRecord | null>;
  deleteAuthSession(tokenHash: string): Promise<void>;

  // Custom Studio Games & Versioning
  createCustomGame(game: CustomGameRecord): Promise<void>;
  updateCustomGame(game: CustomGameRecord): Promise<void>;
  findCustomGameById(id: string): Promise<CustomGameRecord | null>;
  findCustomGameBySlug(slug: string): Promise<CustomGameRecord | null>;
  listCustomGames(filter?: { authorId?: string; status?: GamePublishStatus[] }): Promise<CustomGameRecord[]>;
  incrementGamePlays(slug: string): Promise<void>;
  addGameVersion(ver: GameVersionRecord): Promise<void>;
  listGameVersions(gameId: string): Promise<GameVersionRecord[]>;

  // Engine Sessions
  upsertGameSession(rec: PersistedSessionRecord): Promise<void>;
  findGameSession(sessionId: string): Promise<PersistedSessionRecord | null>;
  listUserGameSessions(userId: string, limit?: number): Promise<PersistedSessionRecord[]>;
  countUserCompletedSessions(userId: string): Promise<number>;

  // Leaderboards & Achievements
  addLeaderboardEntry(entry: LeaderboardEntryRecord): Promise<void>;
  getLeaderboard(gameSlug?: string, limit?: number): Promise<LeaderboardEntryRecord[]>;
  getUserAchievements(userId: string): Promise<PlayerAchievementRecord[]>;
  unlockAchievement(rec: PlayerAchievementRecord): Promise<boolean>;

  // Multiplayer Matches
  addMatchHistory(match: MatchHistoryRecord): Promise<void>;
  listMatchHistory(gameSlug?: string, limit?: number): Promise<MatchHistoryRecord[]>;

  // Reviews
  upsertReview(review: ReviewRecord): Promise<void>;
  listReviews(gameSlug: string): Promise<ReviewRecord[]>;

  // AI & Messaging
  addAiGeneration(rec: AiGenerationRecord): Promise<void>;
  listAiGenerations(userId: string): Promise<AiGenerationRecord[]>;
  upsertMessagingSession(rec: MessagingSessionRecord): Promise<void>;
  findMessagingSession(channel: string, senderId: string): Promise<MessagingSessionRecord | null>;
  deleteMessagingSession(channel: string, senderId: string): Promise<void>;

  // Admin counts
  getOverviewCounts(): Promise<{
    users: number;
    sessions: number;
    customGames: number;
    pendingReviews: number;
    publishedCustomGames: number;
    matches: number;
  }>;

  // PLAYFORGE 2.0 Creator Ecosystem (GDD, Blueprints, Project Assets)
  upsertProjectGdd(rec: ProjectGddRecord): Promise<void>;
  getProjectGdd(projectId: string): Promise<ProjectGddRecord | null>;
  upsertProjectBlueprint(rec: ProjectBlueprintRecord): Promise<void>;
  getProjectBlueprint(projectId: string): Promise<ProjectBlueprintRecord | null>;
  listProjectBlueprints(ownerId: string): Promise<ProjectBlueprintRecord[]>;
  listPublishedBlueprints(): Promise<ProjectBlueprintRecord[]>;
  addBlueprintVersion(rec: BlueprintVersionRecord): Promise<void>;
  listBlueprintVersions(projectId: string): Promise<BlueprintVersionRecord[]>;
  addProjectAsset(rec: ProjectAssetRecord): Promise<void>;
  findProjectAsset(assetId: string): Promise<ProjectAssetRecord | null>;
  listProjectAssets(projectId: string): Promise<ProjectAssetRecord[]>;
  deleteProjectAsset(assetId: string): Promise<boolean>;
}

export interface ProjectGddRecord {
  projectId: string;
  ownerId: string;
  version: number;
  content: GameDesignDocument;
  updatedAt: string;
}

export interface ProjectBlueprintRecord {
  projectId: string;
  slug: string;
  ownerId: string;
  ownerUsername: string;
  title: string;
  status: GamePublishStatus;
  moderationNote?: string;
  version: string;
  content: GameBlueprint;
  updatedAt: string;
  createdAt: string;
}

export interface BlueprintVersionRecord {
  id: string;
  projectId: string;
  version: string;
  content: GameBlueprint;
  note: string;
  createdAt: string;
}

export interface ProjectAssetRecord {
  id: string;
  projectId: string;
  ownerId: string;
  category: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  storageDriver: "local" | "gcs" | "cloudinary";
  filePath: string;
  provider: string;
  prompt?: string;
  license: string;
  createdAt: string;
}
