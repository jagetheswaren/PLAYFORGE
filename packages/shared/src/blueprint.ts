import { z } from "zod";

// ============================================================================
// PLAYFORGE 2.0 — Game Design Document (GDD), Visual Bible, Assets, Audio,
// Animation/VFX, Declarative Logic Node Graph & Versioned Game Blueprint
// ============================================================================

export const VisualBibleSchema = z.object({
  artStyle: z.string().max(160).default("Matte industrial sci-fi concept art"),
  colorPalette: z.array(z.string().regex(/^#[0-9a-fA-F]{6}$/)).min(1).max(8).default(["#0B0D10", "#E8A33D", "#4EC4B6", "#E05246"]),
  environmentStyle: z.string().max(200).default("Architectural interiors with directional key lighting"),
  lightingRules: z.string().max(200).default("High-contrast rim lighting with readable foreground silhouettes"),
  cameraRules: z.string().max(160).default("Crisp framed 16:9 viewport"),
  fontFamily: z.string().max(80).default("Space Grotesk"),
  characters: z
    .array(
      z.object({
        id: z.string().min(1).max(60),
        name: z.string().min(1).max(80),
        role: z.string().max(80),
        appearance: z.string().max(300),
        referenceAssetId: z.string().max(80).optional(),
      })
    )
    .max(20)
    .default([]),
});
export type VisualBible = z.infer<typeof VisualBibleSchema>;

export const GddSectionSchema = z.object({
  key: z.string().min(1).max(60),
  title: z.string().min(1).max(100),
  content: z.string().max(3000),
  locked: z.boolean().default(false),
  approved: z.boolean().default(false),
});
export type GddSection = z.infer<typeof GddSectionSchema>;

export const GameDesignDocumentSchema = z.object({
  title: z.string().min(2).max(100),
  genre: z.string().min(2).max(60),
  targetPlatform: z.string().max(80).default("Web (Desktop, Tablet, Mobile) + Optional SMS"),
  overview: z.string().max(1500),
  coreLoop: z.string().max(1200),
  visualBible: VisualBibleSchema,
  sections: z.array(GddSectionSchema).min(1).max(30),
  updatedAt: z.string(),
});
export type GameDesignDocument = z.infer<typeof GameDesignDocumentSchema>;

export const AssetCategorySchema = z.enum([
  "character",
  "environment",
  "object",
  "ui",
  "cover",
  "audio-music",
  "audio-sfx",
  "audio-voice",
  "animation",
]);
export type AssetCategory = z.infer<typeof AssetCategorySchema>;

export const AnimationPresetSchema = z.enum([
  "none",
  "idle",
  "float",
  "pulse",
  "bounce",
  "shake",
  "fade-in",
]);
export type AnimationPreset = z.infer<typeof AnimationPresetSchema>;

export const AnimationClipSchema = z.object({
  id: z.string().min(1).max(60),
  name: z.string().min(1).max(80),
  preset: AnimationPresetSchema,
  durationMs: z.number().int().min(100).max(10000).default(1200),
  loop: z.boolean().default(true),
  easing: z.enum(["linear", "ease-in-out", "ease-out", "spring"]).default("ease-in-out"),
  targetRole: z.enum(["character", "environment", "ui", "object"]).default("object"),
});
export type AnimationClip = z.infer<typeof AnimationClipSchema>;

export const VfxPresetSchema = z.object({
  id: z.string().min(1).max(60),
  name: z.string().min(1).max(80),
  kind: z.enum(["sparks", "dust", "snow", "embers", "ring", "glow"]),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#E8A33D"),
  intensity: z.number().min(0.1).max(1).default(0.6),
  speed: z.number().min(0.2).max(3).default(1),
  scale: z.number().min(0.4).max(2.5).default(1),
  opacity: z.number().min(0.1).max(1).default(0.75),
  durationMs: z.number().int().min(200).max(10000).default(2400),
  emissionRate: z.number().int().min(4).max(60).default(20),
  triggerEvent: z.string().max(60).default("scene.enter"),
});
export type VfxPreset = z.infer<typeof VfxPresetSchema>;

export const AudioTrackSchema = z.object({
  id: z.string().min(1).max(60),
  name: z.string().min(1).max(80),
  bus: z.enum(["music", "sfx", "voice"]),
  source: z.enum(["synth", "upload", "tts"]),
  synthPreset: z.enum(["click", "pickup", "unlock", "alert", "victory", "defeat", "ambient-pad"]).optional(),
  assetId: z.string().max(80).optional(),
  volume: z.number().min(0).max(1).default(0.65),
  loop: z.boolean().default(false),
  triggerEvent: z.string().max(60).default("ui.click"),
});
export type AudioTrack = z.infer<typeof AudioTrackSchema>;

export const BlueprintObjectSchema = z.object({
  id: z.string().min(1).max(60),
  label: z.string().min(1).max(80),
  kind: z.enum(["prop", "character", "door", "collectible", "terminal", "text"]),
  x: z.number().min(0).max(100), // percentage coordinate for responsive canvas
  y: z.number().min(0).max(100),
  w: z.number().min(4).max(80).default(18),
  h: z.number().min(4).max(80).default(18),
  layer: z.number().int().min(0).max(20).default(1),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#E8A33D"),
  description: z.string().max(300).default(""),
  assetId: z.string().max(80).optional(),
  animationId: z.string().max(60).optional(),
  vfxId: z.string().max(60).optional(),
  audioId: z.string().max(60).optional(),
  grantsItem: z.string().max(60).optional(),
  grantsFlag: z.string().max(60).optional(),
  requiresItem: z.string().max(60).optional(),
  scoreDelta: z.number().int().min(-500).max(500).default(0),
  targetSceneId: z.string().max(60).optional(),
});
export type BlueprintObject = z.infer<typeof BlueprintObjectSchema>;

export const BlueprintSceneSchema = z.object({
  id: z.string().min(1).max(60),
  title: z.string().min(1).max(100),
  description: z.string().max(1000).default(""),
  backgroundColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#111419"),
  backgroundAssetId: z.string().max(80).optional(),
  ambientVfxId: z.string().max(60).optional(),
  musicTrackId: z.string().max(60).optional(),
  isEnding: z.boolean().default(false),
  endingType: z.enum(["victory", "secret", "neutral", "defeat"]).optional(),
  objects: z.array(BlueprintObjectSchema).max(30).default([]),
});
export type BlueprintScene = z.infer<typeof BlueprintSceneSchema>;

// Safe Declarative Logic Node Graph (zero eval / zero arbitrary JS)
export const LogicNodeSchema = z.object({
  id: z.string().min(1).max(60),
  type: z.enum([
    "event.interact",
    "event.scene_enter",
    "condition.has_item",
    "condition.has_flag",
    "action.grant_item",
    "action.grant_flag",
    "action.add_score",
    "action.goto_scene",
    "action.trigger_vfx",
    "action.play_audio",
    "action.win",
  ]),
  label: z.string().min(1).max(80),
  x: z.number().min(0).max(2000).default(80),
  y: z.number().min(0).max(2000).default(80),
  params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
});
export type LogicNode = z.infer<typeof LogicNodeSchema>;

export const LogicEdgeSchema = z.object({
  id: z.string().min(1).max(60),
  from: z.string().min(1).max(60),
  to: z.string().min(1).max(60),
  branch: z.enum(["next", "true", "false"]).default("next"),
});
export type LogicEdge = z.infer<typeof LogicEdgeSchema>;

export const LogicGraphSchema = z.object({
  nodes: z.array(LogicNodeSchema).max(80).default([]),
  edges: z.array(LogicEdgeSchema).max(160).default([]),
});
export type LogicGraph = z.infer<typeof LogicGraphSchema>;

export const GameBlueprintSchema = z.object({
  schemaVersion: z.literal("2.0"),
  title: z.string().min(2).max(80),
  tagline: z.string().min(2).max(160),
  description: z.string().min(10).max(1000),
  genre: z.string().min(2).max(40).default("adventure"),
  startSceneId: z.string().min(1).max(60),
  startingHp: z.number().int().min(1).max(200).default(100),
  visualBible: VisualBibleSchema,
  scenes: z.array(BlueprintSceneSchema).min(1).max(40),
  animations: z.array(AnimationClipSchema).max(30).default([]),
  vfx: z.array(VfxPresetSchema).max(20).default([]),
  audio: z.array(AudioTrackSchema).max(30).default([]),
  audioMix: z
    .object({
      master: z.number().min(0).max(1).default(0.8),
      music: z.number().min(0).max(1).default(0.5),
      sfx: z.number().min(0).max(1).default(0.8),
      voice: z.number().min(0).max(1).default(0.9),
      muted: z.boolean().default(false),
    })
    .default({ master: 0.8, music: 0.5, sfx: 0.8, voice: 0.9, muted: false }),
  logicGraph: LogicGraphSchema.default({ nodes: [], edges: [] }),
  variables: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
});
export type GameBlueprint = z.infer<typeof GameBlueprintSchema>;

export interface ProviderDescriptor {
  id: string;
  name: string;
  category: "ai" | "image" | "audio" | "animation" | "storage" | "development";
  description: string;
  status: "connected" | "local-active" | "unconfigured";
  features: string[];
  requiredEnvVars: string[];
  notes: string;
}

export interface StudioTestReport {
  timestamp: string;
  passed: boolean;
  checks: Array<{
    name: string;
    status: "pass" | "warn" | "fail";
    detail: string;
  }>;
  stats: {
    scenes: number;
    objects: number;
    nodes: number;
    edges: number;
    assetsReferenced: number;
    compileOk: boolean;
    smokeStepOk: boolean;
  };
}

export const GOOGLE_FONTS_LIBRARY = [
  { family: "Space Grotesk", category: "Display", weights: [500, 600, 700] },
  { family: "Barlow Condensed", category: "Poster", weights: [600, 700, 800] },
  { family: "Inter", category: "UI Sans", weights: [400, 500, 600, 700] },
  { family: "JetBrains Mono", category: "Terminal", weights: [400, 500, 600] },
  { family: "Cinzel", category: "Fantasy Serif", weights: [600, 700] },
  { family: "Orbitron", category: "Sci-Fi", weights: [600, 700] },
] as const;

export const DEFAULT_GDD_SECTIONS: GddSection[] = [
  { key: "concept", title: "Core Concept & Fantasy", content: "Describe the core player fantasy, tone, and what makes this game distinct.", locked: false, approved: false },
  { key: "mechanics", title: "Core Mechanics & Controls", content: "Define player verbs, interaction rules, win/loss conditions, and controls.", locked: false, approved: false },
  { key: "world", title: "World, Characters & Story", content: "List key environments, NPC roles, dialogue style, and progression arc.", locked: false, approved: false },
  { key: "balancing", title: "Difficulty, Scoring & Rewards", content: "Specify scoring formulas, risk/reward balance, and achievement triggers.", locked: false, approved: false },
  { key: "art-audio", title: "Art, Animation & Audio Direction", content: "Align visual bible, lighting, VFX triggers, SFX cues, and narration tone.", locked: false, approved: false },
  { key: "qa", title: "Testing & Acceptance Criteria", content: "Document critical paths, edge cases, mobile touch controls, and accessibility checks.", locked: false, approved: false },
];
