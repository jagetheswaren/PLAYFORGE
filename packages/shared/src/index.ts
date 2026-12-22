export * from "./blueprint.js";

import { z } from "zod";

export const UserRoleSchema = z.enum(["player", "developer", "admin"]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const GameCategorySchema = z.enum([
  "story",
  "mystery",
  "word",
  "puzzle",
  "trivia",
  "strategy",
  "adventure",
  "coding",
  "cards",
  "classic",
]);
export type GameCategory = z.infer<typeof GameCategorySchema>;

export const GameModeSchema = z.enum([
  "single-player",
  "multiplayer",
  "turn-based",
  "real-time",
  "messaging",
]);
export type GameMode = z.infer<typeof GameModeSchema>;

export const GameCapabilitySchema = z.enum([
  "story-graph",
  "evidence-grid",
  "multiplayer-sync",
  "save-resume",
  "sms-commands",
  "undo-history",
  "timed-rounds",
  "declarative-content",
  "pattern-memory",
  "rule-mutation",
  "code-sandbox",
  "procedural-world",
  "resource-strategy",
  "timeline-evidence",
  "cooperative-sync",
  "deck-building",
  "tournament-rounds",
]);
export type GameCapability = z.infer<typeof GameCapabilitySchema>;

export const DifficultySchema = z.enum(["easy", "medium", "hard"]);
export type Difficulty = z.infer<typeof DifficultySchema>;

export const SessionStatusSchema = z.enum([
  "waiting",
  "active",
  "paused",
  "completed",
  "abandoned",
]);
export type SessionStatus = z.infer<typeof SessionStatusSchema>;

export const GameOutcomeStatusSchema = z.enum([
  "ongoing",
  "won",
  "lost",
  "draw",
  "completed",
]);
export type GameOutcomeStatus = z.infer<typeof GameOutcomeStatusSchema>;

export const GamePublishStatusSchema = z.enum([
  "draft",
  "pending_review",
  "published",
  "rejected",
  "unpublished",
]);
export type GamePublishStatus = z.infer<typeof GamePublishStatusSchema>;

export interface GameManifest {
  id: string;
  slug: string;
  version: string;
  title: string;
  tagline: string;
  description: string;
  category: GameCategory;
  modes: GameMode[];
  capabilities: GameCapability[];
  difficulties: Difficulty[];
  minPlayers: number;
  maxPlayers: number;
  estimatedMinutes: number;
  accentColor: string;
  secondaryColor: string;
  artworkKey: string;
  instructions: string[];
  tags: string[];
  author: string;
  isPlugin?: boolean;
  isCustom?: boolean;
}

export interface CommandHint {
  command: string;
  description: string;
}

export interface GameOutcome {
  status: GameOutcomeStatus;
  winnerIds?: string[];
  summary?: string;
  endingId?: string;
}

export interface EngineEvent {
  type:
    | "session.created"
    | "action.applied"
    | "action.rejected"
    | "turn.changed"
    | "score.updated"
    | "game.paused"
    | "game.resumed"
    | "game.restarted"
    | "game.completed"
    | "achievement.unlocked"
    | "player.joined"
    | "player.left"
    | "player.reconnected";
  timestamp: string;
  sessionId: string;
  gameSlug: string;
  actorId?: string;
  payload?: Record<string, unknown>;
}

export interface SessionSnapshot<TPublicView = unknown> {
  sessionId: string;
  gameSlug: string;
  gameVersion: string;
  mode: GameMode;
  difficulty: Difficulty;
  status: SessionStatus;
  playerIds: string[];
  activePlayerId?: string;
  revision: number;
  scores: Record<string, number>;
  outcome: GameOutcome;
  view: TPublicView;
  availableCommands: CommandHint[];
  createdAt: string;
  updatedAt: string;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  icon: string;
  rarity: "common" | "rare" | "epic" | "legendary";
  points: number;
  category: string;
}

export const PLATFORM_ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: "first-victory",
    title: "First Ignition",
    description: "Complete and win your first game on PLAYFORGE.",
    icon: "zap",
    rarity: "common",
    points: 50,
    category: "general",
  },
  {
    id: "story-explorer",
    title: "Archivist of the Rift",
    description: "Reach an ending in StoryVerse: The Forgotten Observatory.",
    icon: "book-open",
    rarity: "common",
    points: 75,
    category: "story",
  },
  {
    id: "story-true-ending",
    title: "Signal Restored",
    description: "Discover the secret true ending in StoryVerse.",
    icon: "sparkles",
    rarity: "epic",
    points: 200,
    category: "story",
  },
  {
    id: "grid-sleuth",
    title: "Zero-Fault Deduction",
    description: "Solve a Mystery Grid case.",
    icon: "grid",
    rarity: "common",
    points: 75,
    category: "mystery",
  },
  {
    id: "grid-master",
    title: "Grand Inquisitor",
    description: "Solve a Mystery Grid case on Hard difficulty.",
    icon: "shield",
    rarity: "rare",
    points: 150,
    category: "mystery",
  },
  {
    id: "word-duelist",
    title: "Lexicon Duelist",
    description: "Win a match of Word Wars.",
    icon: "swords",
    rarity: "rare",
    points: 120,
    category: "word",
  },
  {
    id: "word-streak",
    title: "Hyper-Lexicon",
    description: "Score 300 or more points in a single Word Wars game.",
    icon: "flame",
    rarity: "epic",
    points: 180,
    category: "word",
  },
  {
    id: "sms-pioneer",
    title: "Heritage Signal",
    description: "Play Classic Hangman via browser or the Messaging Bridge.",
    icon: "message-square",
    rarity: "common",
    points: 60,
    category: "classic",
  },
  {
    id: "creator-forge",
    title: "Architect",
    description: "Create and validate a custom game package in Game Studio.",
    icon: "wrench",
    rarity: "rare",
    points: 125,
    category: "studio",
  },
  {
    id: "lab-veteran",
    title: "Lab Veteran",
    description: "Complete 5 game sessions across PLAYFORGE.",
    icon: "award",
    rarity: "rare",
    points: 150,
    category: "general",
  },
  {
    id: "circuit-savant",
    title: "Circuit Savant",
    description: "Complete a Brain Circuit session.",
    icon: "cpu",
    rarity: "common",
    points: 80,
    category: "puzzle",
  },
  {
    id: "chrononaut",
    title: "Chrononaut",
    description: "Break the loop and win a TimeLoop puzzle.",
    icon: "clock",
    rarity: "rare",
    points: 120,
    category: "puzzle",
  },
  {
    id: "dungeon-coder",
    title: "Kernel Delver",
    description: "Clear a Code Dungeon stage using the safe command VM.",
    icon: "terminal",
    rarity: "rare",
    points: 130,
    category: "coding",
  },
  {
    id: "pixel-pioneer",
    title: "Frontier Mapper",
    description: "Complete a procedural quest in Pixel Quest.",
    icon: "compass",
    rarity: "rare",
    points: 125,
    category: "adventure",
  },
  {
    id: "sovereign-builder",
    title: "Sovereign Architect",
    description: "Lead your realm to victory in Kingdom Builder.",
    icon: "crown",
    rarity: "epic",
    points: 180,
    category: "strategy",
  },
  {
    id: "echo-analyst",
    title: "Contradiction Finder",
    description: "Reconstruct a timeline and solve an Echo Detective case.",
    icon: "search",
    rarity: "rare",
    points: 140,
    category: "mystery",
  },
  {
    id: "protocol-breaker",
    title: "Protocol Breaker",
    description: "Unlock every stage and escape in Escape Protocol.",
    icon: "unlock",
    rarity: "epic",
    points: 175,
    category: "puzzle",
  },
  {
    id: "deck-tactician",
    title: "Arcane Tactician",
    description: "Defeat the rival core in Infinite Cards.",
    icon: "layers",
    rarity: "rare",
    points: 150,
    category: "cards",
  },
  {
    id: "arena-champion",
    title: "Arena Champion",
    description: "Win a Quiz Arena match.",
    icon: "trophy",
    rarity: "rare",
    points: 140,
    category: "trivia",
  },
];

// Auth schemas
export const RegisterSchema = z.object({
  email: z.string().trim().email().max(180),
  username: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[a-zA-Z0-9_-]+$/, "Username may only contain letters, numbers, _ and -"),
  password: z.string().min(8).max(128),
  displayName: z.string().trim().min(2).max(40).optional(),
});

export const LoginSchema = z.object({
  email: z.string().trim().email().max(180),
  password: z.string().min(1).max(128),
});

export const ProfileUpdateSchema = z.object({
  displayName: z.string().trim().min(2).max(40).optional(),
  bio: z.string().trim().max(240).optional(),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  reducedMotion: z.boolean().optional(),
  soundEnabled: z.boolean().optional(),
});

export const ReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(2).max(500),
});

// Declarative Game Package Schemas (STRICT — zero executable code allowed)
export const StoryChoiceSchema = z.object({
  id: z.string().min(1).max(60),
  label: z.string().min(1).max(160),
  nextNodeId: z.string().min(1).max(60),
  requiresFlag: z.string().max(60).optional(),
  requiresItem: z.string().max(60).optional(),
  grantsFlag: z.string().max(60).optional(),
  grantsItem: z.string().max(60).optional(),
  scoreDelta: z.number().int().min(-500).max(500).default(0),
  hpDelta: z.number().int().min(-50).max(50).default(0),
});

export const StoryNodeSchema = z.object({
  id: z.string().min(1).max(60),
  title: z.string().min(1).max(120),
  body: z.string().min(1).max(2000),
  location: z.string().max(80).optional(),
  isEnding: z.boolean().optional(),
  endingType: z.enum(["victory", "secret", "neutral", "defeat"]).optional(),
  choices: z.array(StoryChoiceSchema).max(6),
});

export const StoryPackageSchema = z.object({
  templateType: z.literal("story"),
  title: z.string().min(2).max(80),
  tagline: z.string().min(2).max(160),
  description: z.string().min(10).max(1000),
  startNodeId: z.string().min(1).max(60),
  startingHp: z.number().int().min(1).max(100).default(100),
  nodes: z.array(StoryNodeSchema).min(2).max(60),
});

export const TriviaQuestionSchema = z.object({
  id: z.string().min(1).max(60),
  prompt: z.string().min(4).max(300),
  options: z.array(z.string().min(1).max(120)).min(2).max(6),
  correctIndex: z.number().int().min(0).max(5),
  points: z.number().int().min(10).max(500).default(100),
  explanation: z.string().max(300).optional(),
});

export const TriviaPackageSchema = z.object({
  templateType: z.literal("trivia"),
  title: z.string().min(2).max(80),
  tagline: z.string().min(2).max(160),
  description: z.string().min(10).max(1000),
  questions: z.array(TriviaQuestionSchema).min(2).max(50),
});

export const HangmanPackageSchema = z.object({
  templateType: z.literal("hangman"),
  title: z.string().min(2).max(80),
  tagline: z.string().min(2).max(160),
  description: z.string().min(10).max(1000),
  words: z
    .array(
      z.object({
        word: z
          .string()
          .min(3)
          .max(20)
          .regex(/^[A-Za-z]+$/, "Words must contain letters A-Z only"),
        hint: z.string().min(3).max(140),
        category: z.string().min(2).max(40).default("General"),
      })
    )
    .min(2)
    .max(100),
});

export const DeclarativeGamePackageSchema = z.discriminatedUnion("templateType", [
  StoryPackageSchema,
  TriviaPackageSchema,
  HangmanPackageSchema,
]);
export type DeclarativeGamePackage = z.infer<typeof DeclarativeGamePackageSchema>;
export type StoryPackage = z.infer<typeof StoryPackageSchema>;
export type TriviaPackage = z.infer<typeof TriviaPackageSchema>;
export type HangmanPackage = z.infer<typeof HangmanPackageSchema>;

export const StudioProjectCreateSchema = z.object({
  title: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(48)
    .regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers, and hyphens"),
  templateType: z.enum(["story", "trivia", "hangman"]),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  content: DeclarativeGamePackageSchema.optional(),
});

export const StudioProjectUpdateSchema = z.object({
  title: z.string().trim().min(2).max(80).optional(),
  tagline: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().min(10).max(1000).optional(),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  content: DeclarativeGamePackageSchema,
  changeNote: z.string().trim().max(180).optional(),
});

export const AiGenerateRequestSchema = z.object({
  prompt: z.string().trim().min(10).max(1200),
  templateType: z.enum(["story", "trivia", "hangman"]).default("story"),
});

export const ModerationActionSchema = z.object({
  decision: z.enum(["publish", "reject", "unpublish"]),
  note: z.string().trim().max(300).optional(),
});

export const CreateSessionSchema = z.object({
  gameSlug: z.string().trim().min(2).max(60),
  difficulty: DifficultySchema.default("medium"),
  config: z.record(z.unknown()).optional(),
});

export const GameActionRequestSchema = z.object({
  action: z.unknown(),
});

export const CreateRoomSchema = z.object({
  gameSlug: z.string().trim().min(2).max(60),
  difficulty: DifficultySchema.default("medium"),
  maxPlayers: z.number().int().min(2).max(8).default(4),
  isPublic: z.boolean().default(true),
  title: z.string().trim().min(2).max(60).optional(),
});

export const MessagingCommandSchema = z.object({
  channel: z.enum(["sms", "whatsapp", "sandbox"]).default("sandbox"),
  senderId: z.string().trim().min(2).max(64),
  body: z.string().trim().min(1).max(300),
});

export interface MessagingOutbound {
  channel: "sms" | "whatsapp" | "sandbox";
  recipientId: string;
  text: string;
  sessionId?: string;
  gameSlug?: string;
  commands?: CommandHint[];
}

export interface ValidationIssue {
  path: string;
  message: string;
  severity: "error" | "warning";
}

export interface PackageValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
  stats: {
    templateType?: string;
    itemCount: number;
    reachableNodes?: number;
    endings?: number;
  };
}
