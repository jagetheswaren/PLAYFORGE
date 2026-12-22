import { GoogleGenAI } from "@google/genai";
import { validateGameBlueprint } from "@playforge/game-sdk";
import { GameDesignDocumentSchema } from "@playforge/shared";
import type { GameBlueprint, GameDesignDocument, ProviderDescriptor } from "@playforge/shared";
import type { AppEnv } from "../config/env.js";

function unconfiguredError(code: string, message: string) {
  const err = new Error(message) as Error & { statusCode?: number; code?: string };
  err.statusCode = 503;
  err.code = code;
  return err;
}

export class CreatorProvidersService {
  constructor(private env: AppEnv) {}

  listProviders(): ProviderDescriptor[] {
    const geminiOk = Boolean(this.env.GEMINI_API_KEY?.trim());
    const imageOk = Boolean(this.env.IMAGE_PROVIDER_API_KEY?.trim() || this.env.GEMINI_API_KEY?.trim());
    const ttsOk = Boolean(this.env.GOOGLE_TTS_API_KEY?.trim());
    const gcsOk = Boolean(this.env.GCS_BUCKET?.trim());
    const cloudOk = Boolean(this.env.CLOUDINARY_URL?.trim());
    const nvidiaRaw = process.env.NVIDIA_API_KEY?.trim() ?? "";
    const nvidiaOk = nvidiaRaw.length > 0 && !nvidiaRaw.includes("YOUR_API_KEY");

    return [
      {
        id: "gemini",
        name: "Google Gemini API",
        category: "ai",
        description: "Generates structured Game Design Documents (GDD), dialogues, levels, and Zod-validated Game Blueprints.",
        status: geminiOk ? "connected" : "unconfigured",
        features: ["Structured JSON", "GDD Generation", "Blueprint Drafts", "Balancing Suggestions"],
        requiredEnvVars: ["GEMINI_API_KEY"],
        notes: geminiOk
          ? `Model: ${this.env.GEMINI_MODEL}`
          : "Unconfigured locally (no fake AI responses). Add GEMINI_API_KEY to .env to enable live generation.",
      },
      {
        id: "nvidia-opencode",
        name: "NVIDIA Nemotron (OpenCode)",
        category: "ai",
        description: "OpenAI-compatible NVIDIA-hosted endpoint configured in opencode.json for coding & multimodal workflows.",
        status: nvidiaOk ? "connected" : "unconfigured",
        features: ["OpenCode Provider", "Model: nemotron-3.5-super-vl-120b-a12b", "Env-only Secret"],
        requiredEnvVars: ["NVIDIA_API_KEY"],
        notes: nvidiaOk
          ? "NVIDIA_API_KEY is configured in environment (value never displayed). Base URL: https://integrate.api.nvidia.com/v1"
          : "Unconfigured. Save your key in ~/.config/nvidia/agent.env, load it into your shell, and restart the server.",
      },
      {
        id: "google-ai-studio",
        name: "Google AI Studio Workflow",
        category: "ai",
        description: "Prompt prototyping and schema testing workflow exported into PLAYFORGE Studio.",
        status: "local-active",
        features: ["Prompt Guide", "Schema Export", "Zero Vendor Lock-in"],
        requiredEnvVars: [],
        notes: "See docs/GOOGLE_AI_STUDIO_GUIDE.md for testing structured prompts externally.",
      },
      {
        id: "local-upload",
        name: "Local Asset Library & Uploader",
        category: "image",
        description: "Real disk-backed PNG, JPEG, WebP, SVG (sanitized), and audio uploader with SHA-256 verification and ownership checks.",
        status: "local-active",
        features: ["Image Upload", "Audio Upload", "SHA-256 Integrity", "Ownership Control"],
        requiredEnvVars: [],
        notes: `Active storage directory: ${this.env.UPLOAD_DIR}`,
      },
      {
        id: "image-gen-adapter",
        name: "AI Image Generation Adapter",
        category: "image",
        description: "Replaceable server-side raster asset generator aligned with your project's Visual Bible.",
        status: imageOk ? "connected" : "unconfigured",
        features: ["Cover Art", "Environments", "Character Concepts", "Props"],
        requiredEnvVars: ["IMAGE_PROVIDER_API_KEY (or GEMINI_API_KEY)"],
        notes: imageOk ? "Adapter credentials detected." : "Unconfigured. Upload real assets locally or set IMAGE_PROVIDER_API_KEY.",
      },
      {
        id: "webaudio-synth",
        name: "Web Audio Synth Engine",
        category: "audio",
        description: "Built-in client-side procedural sound effect & ambient pad previewer with 4-bus mixer (Master/Music/SFX/Voice).",
        status: "local-active",
        features: ["SFX Preview", "Ambient Pad", "4-Bus Mixer", "Mute & Volume"],
        requiredEnvVars: [],
        notes: "Works immediately offline in modern browsers — zero external keys needed.",
      },
      {
        id: "google-cloud-tts",
        name: "Google Cloud Text-to-Speech",
        category: "audio",
        description: "Optional narration and character dialogue audio synthesis adapter (does not fake music/SFX).",
        status: ttsOk ? "connected" : "unconfigured",
        features: ["Story Narration", "Character Dialogue", "Voice & Speed Controls"],
        requiredEnvVars: ["GOOGLE_TTS_API_KEY"],
        notes: ttsOk ? "TTS key detected." : "Unconfigured. Use Web Audio Synth or upload recorded audio files.",
      },
      {
        id: "canvas-vfx-engine",
        name: "PLAYFORGE Animation & Particle VFX",
        category: "animation",
        description: "Lightweight browser CSS keyframe animation clips and Canvas particle emitter respecting prefers-reduced-motion.",
        status: "local-active",
        features: ["Idle/Float/Pulse/Bounce", "Sparks/Dust/Snow/Embers", "Event Triggers", "Reduced Motion"],
        requiredEnvVars: [],
        notes: "Live interactive preview directly inside Studio.",
      },
      {
        id: "gcs-storage",
        name: "Google Cloud Storage",
        category: "storage",
        description: "Optional production object storage adapter for exported games, images, and audio assets.",
        status: gcsOk ? "connected" : "unconfigured",
        features: ["Signed URLs", "Asset CDN", "Large Exports"],
        requiredEnvVars: ["GCS_BUCKET"],
        notes: gcsOk ? `Bucket: ${this.env.GCS_BUCKET}` : "Local disk asset adapter is active by default.",
      },
      {
        id: "cloudinary",
        name: "Cloudinary Media Storage",
        category: "storage",
        description: "Alternative optional CDN image/media storage adapter.",
        status: cloudOk ? "connected" : "unconfigured",
        features: ["Image Transforms", "CDN Delivery"],
        requiredEnvVars: ["CLOUDINARY_URL"],
        notes: cloudOk ? "Configured." : "Optional — local disk storage active.",
      },
      {
        id: "github-ci",
        name: "GitHub Actions CI/CD",
        category: "development",
        description: "Automated typecheck, Vitest suite, and monorepo build pipeline.",
        status: "local-active",
        features: ["Typecheck", "Vitest Suite", "Build Gate"],
        requiredEnvVars: [],
        notes: "Workflow configured at .github/workflows/ci.yml.",
      },
    ];
  }

  async generateGdd(prompt: string, titleHint?: string, genreHint?: string): Promise<GameDesignDocument> {
    if (!this.env.GEMINI_API_KEY?.trim()) {
      throw unconfiguredError(
        "AI_UNCONFIGURED",
        "GEMINI_API_KEY is not configured. Live GDD generation is disabled (no fake AI responses)."
      );
    }
    const ai = new GoogleGenAI({ apiKey: this.env.GEMINI_API_KEY });
    const instruction = `You are PLAYFORGE 2.0's Game Design Director. Return ONLY valid JSON matching:
{
  "title": "string",
  "genre": "string",
  "targetPlatform": "Web (Desktop, Tablet, Mobile)",
  "overview": "string",
  "coreLoop": "string",
  "visualBible": {
    "artStyle": "string",
    "colorPalette": ["#0B0D10","#E8A33D","#4EC4B6","#E05246"],
    "environmentStyle": "string",
    "lightingRules": "string",
    "cameraRules": "string",
    "fontFamily": "Space Grotesk",
    "characters": [{"id":"c1","name":"string","role":"string","appearance":"string"}]
  },
  "sections": [
    {"key":"concept","title":"Core Concept & Fantasy","content":"string","locked":false,"approved":false},
    {"key":"mechanics","title":"Core Mechanics & Controls","content":"string","locked":false,"approved":false},
    {"key":"world","title":"World, Characters & Story","content":"string","locked":false,"approved":false},
    {"key":"balancing","title":"Difficulty, Scoring & Rewards","content":"string","locked":false,"approved":false},
    {"key":"art-audio","title":"Art, Animation & Audio Direction","content":"string","locked":false,"approved":false},
    {"key":"qa","title":"Testing & Acceptance Criteria","content":"string","locked":false,"approved":false}
  ],
  "updatedAt": "${new Date().toISOString()}"
}`;
    const res = await ai.models.generateContent({
      model: this.env.GEMINI_MODEL,
      contents: `${instruction}\nTitle hint: ${titleHint ?? ""}\nGenre hint: ${genreHint ?? ""}\nConcept: ${prompt}`,
      config: { responseMimeType: "application/json" },
    });
    let rawGdd: unknown;
    try {
      rawGdd = JSON.parse(res.text?.trim() ?? "{}");
    } catch {
      const err = new Error("Gemini returned non-JSON output for GDD.") as Error & { statusCode?: number };
      err.statusCode = 502;
      throw err;
    }
    const parsed = GameDesignDocumentSchema.safeParse(rawGdd);
    if (!parsed.success) {
      const err = new Error("Gemini returned invalid GDD schema.") as Error & { statusCode?: number; details?: unknown };
      err.statusCode = 422;
      err.details = parsed.error.issues;
      throw err;
    }
    return parsed.data;
  }

  async generateBlueprint(prompt: string, titleHint?: string): Promise<GameBlueprint> {
    if (!this.env.GEMINI_API_KEY?.trim()) {
      throw unconfiguredError(
        "AI_UNCONFIGURED",
        "GEMINI_API_KEY is not configured. Live Blueprint generation is disabled (no fake AI responses)."
      );
    }
    const ai = new GoogleGenAI({ apiKey: this.env.GEMINI_API_KEY });
    const instruction = `You are PLAYFORGE 2.0's Blueprint Architect. Return ONLY valid JSON matching schemaVersion "2.0" with at least 2 scenes, one ending scene (isEnding:true), interactive objects (x/y 0..100), and a valid acyclic logicGraph (nodes + edges). Never include HTML/script/JS code.`;
    const res = await ai.models.generateContent({
      model: this.env.GEMINI_MODEL,
      contents: `${instruction}\nTitle hint: ${titleHint ?? ""}\nConcept: ${prompt}`,
      config: { responseMimeType: "application/json" },
    });
    let raw: unknown;
    try {
      raw = JSON.parse(res.text?.trim() ?? "{}");
    } catch {
      const err = new Error("Gemini returned non-JSON output for Blueprint.") as Error & { statusCode?: number };
      err.statusCode = 502;
      throw err;
    }
    const validation = validateGameBlueprint(raw);
    if (!validation.valid) {
      const err = new Error("Gemini Blueprint failed strict schema validation.") as Error & { statusCode?: number; details?: unknown };
      err.statusCode = 422;
      err.details = validation.issues;
      throw err;
    }
    return raw as GameBlueprint;
  }

  async generateImage(): Promise<never> {
    if (!this.env.IMAGE_PROVIDER_API_KEY?.trim() && !this.env.GEMINI_API_KEY?.trim()) {
      throw unconfiguredError(
        "IMAGE_PROVIDER_UNCONFIGURED",
        "No external image-generation API key is configured. Upload real PNG/JPG/WebP/SVG assets locally in Asset Studio."
      );
    }
    throw unconfiguredError(
      "IMAGE_MODEL_UNAVAILABLE",
      "Direct external image synthesis endpoint is not enabled in this server configuration. Upload verified local artwork into Asset Studio."
    );
  }

  async generateNarrationTts(): Promise<never> {
    if (!this.env.GOOGLE_TTS_API_KEY?.trim()) {
      throw unconfiguredError(
        "TTS_UNCONFIGURED",
        "GOOGLE_TTS_API_KEY is not configured. Use the built-in Web Audio Synth Engine or upload recorded voice files."
      );
    }
    throw unconfiguredError(
      "TTS_NOT_ENABLED",
      "Google Cloud Text-to-Speech API client is pending billing activation. Use uploaded audio or Web Audio Synth preview."
    );
  }
}
