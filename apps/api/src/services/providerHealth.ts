import type { AppEnv } from "../config/env.js";
import type { DatabaseRepositories } from "../db/types.js";
import { resilientFetch, ResilientHttpError } from "./resilientFetch.js";

export type ProviderHealthStatus =
  | "connected"
  | "local-active"
  | "unconfigured"
  | "auth_failed"
  | "network_error"
  | "not_implemented";

export interface ProviderCheckResult {
  id: string;
  name: string;
  category: "ai" | "3d" | "image" | "audio" | "database" | "messaging" | "storage" | "platform";
  status: ProviderHealthStatus;
  configured: boolean;
  latencyMs: number | null;
  checkedAt: string;
  requiredEnvVars: string[];
  message: string;
}

async function timed(fn: () => Promise<Omit<ProviderCheckResult, "latencyMs" | "checkedAt">>): Promise<ProviderCheckResult> {
  const start = Date.now();
  const base = await fn();
  return {
    ...base,
    latencyMs: Date.now() - start,
    checkedAt: new Date().toISOString(),
  };
}

export class ProviderVerificationService {
  constructor(private env: AppEnv, private db: DatabaseRepositories) {}

  async verifyOne(id: string): Promise<ProviderCheckResult> {
    switch (id) {
      case "sqlite":
      case "mongodb":
        return this.checkDatabase();
      case "gemini":
        return this.checkGemini();
      case "nvidia-opencode":
        return this.checkNvidiaOpenCode();
      case "github":
        return this.checkGitHub();
      case "twilio":
        return this.checkTwilio();
      case "image-gen-adapter":
        return timed(async () => {
          const ok = Boolean(this.env.IMAGE_PROVIDER_API_KEY?.trim() || this.env.GEMINI_API_KEY?.trim());
          return {
            id: "image-gen-adapter",
            name: "AI Image Generation Adapter",
            category: "image",
            configured: ok,
            status: ok ? "not_implemented" : "unconfigured",
            requiredEnvVars: ["IMAGE_PROVIDER_API_KEY"],
            message: ok
              ? "Key detected, but live HTTP synthesis endpoint is not enabled in this server build. Local Asset Studio upload is active."
              : "No IMAGE_PROVIDER_API_KEY configured. Upload real PNG/JPG/WebP/SVG artwork locally in Asset Studio.",
          };
        });
      case "google-cloud-tts":
        return timed(async () => {
          const ok = Boolean(this.env.GOOGLE_TTS_API_KEY?.trim());
          return {
            id: "google-cloud-tts",
            name: "Google Cloud Text-to-Speech",
            category: "audio",
            configured: ok,
            status: ok ? "not_implemented" : "unconfigured",
            requiredEnvVars: ["GOOGLE_TTS_API_KEY"],
            message: ok
              ? "Key detected; billing-activated TTS client call is deferred. Web Audio synth preview works locally."
              : "GOOGLE_TTS_API_KEY is not configured. Use the built-in Web Audio 4-bus synth or upload recorded audio.",
          };
        });
      case "3d-generation":
        return timed(async () => ({
          id: "3d-generation",
          name: "3D Model Pipeline (GLB/GLTF)",
          category: "3d",
          configured: true,
          status: "local-active",
          requiredEnvVars: [],
          message:
            "Manual GLB/GLTF import via Three.js GLTFLoader + AnimationMixer is active in NEXUS FRONTIER 3D. No external AI 3D-mesh generation API key is wired.",
        }));
      case "gcs-storage":
        return timed(async () => {
          const ok = Boolean(this.env.GCS_BUCKET?.trim());
          return {
            id: "gcs-storage",
            name: "Google Cloud Storage",
            category: "storage",
            configured: ok,
            status: ok ? "not_implemented" : "unconfigured",
            requiredEnvVars: ["GCS_BUCKET"],
            message: ok
              ? "Bucket configured; signed-URL SDK upload path requires service-account ADC in production."
              : "GCS_BUCKET not set. Local disk asset storage is active.",
          };
        });
      case "cloudinary":
        return timed(async () => {
          const ok = Boolean(this.env.CLOUDINARY_URL?.trim());
          return {
            id: "cloudinary",
            name: "Cloudinary Media Storage",
            category: "storage",
            configured: ok,
            status: ok ? "not_implemented" : "unconfigured",
            requiredEnvVars: ["CLOUDINARY_URL"],
            message: ok
              ? "CLOUDINARY_URL detected; live remote upload requires deployment test."
              : "CLOUDINARY_URL not set. Local disk asset storage is active.",
          };
        });
      case "local-upload":
        return timed(async () => ({
          id: "local-upload",
          name: "Local Asset Studio Storage",
          category: "storage",
          configured: true,
          status: "local-active",
          requiredEnvVars: [],
          message: `Active local storage adapter (${this.env.UPLOAD_DIR}) supporting PNG/JPG/WebP/SVG/audio up to 5 MB.`,
        }));
      case "webaudio-synth":
        return timed(async () => ({
          id: "webaudio-synth",
          name: "Web Audio 4-Bus Synth",
          category: "audio",
          configured: true,
          status: "local-active",
          requiredEnvVars: [],
          message: "Built-in client-side procedural SFX & ambient pad engine works offline with zero credentials.",
        }));
      default:
        return timed(async () => ({
          id,
          name: id,
          category: "platform",
          configured: false,
          status: "not_implemented",
          requiredEnvVars: [],
          message: `Unknown provider "${id}".`,
        }));
    }
  }

  private async checkDatabase(): Promise<ProviderCheckResult> {
    return timed(async () => {
      try {
        const ping = await this.db.ping();
        return {
          id: this.db.driver,
          name: this.db.driver === "mongodb" ? "MongoDB Atlas" : "SQLite (node:sqlite)",
          category: "database",
          configured: true,
          status: ping.ok ? "connected" : "network_error",
          requiredEnvVars: this.db.driver === "mongodb" ? ["MONGODB_URI"] : [],
          message: ping.ok
            ? `Live ping succeeded (${ping.details}, driver=${this.db.driver}).`
            : `Database ping failed (${ping.details}, driver=${this.db.driver}).`,
        };
      } catch (err) {
        return {
          id: this.db.driver,
          name: this.db.driver === "mongodb" ? "MongoDB Atlas" : "SQLite (node:sqlite)",
          category: "database",
          configured: true,
          status: "network_error",
          requiredEnvVars: this.db.driver === "mongodb" ? ["MONGODB_URI"] : [],
          message: err instanceof Error ? err.message : "Database check failed.",
        };
      }
    });
  }

  private async checkGemini(): Promise<ProviderCheckResult> {
    return timed(async () => {
      const key = this.env.GEMINI_API_KEY?.trim();
      if (!key) {
        return {
          id: "gemini",
          name: "Google Gemini API",
          category: "ai",
          configured: false,
          status: "unconfigured",
          requiredEnvVars: ["GEMINI_API_KEY"],
          message: "GEMINI_API_KEY is not set. Returning honest unconfigured status (no fake AI responses).",
        };
      }
      try {
        const res = await resilientFetch(
          `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`,
          { timeoutMs: 8000, maxRetries: 1 }
        );
        if (res.status === 401 || res.status === 403) {
          return {
            id: "gemini",
            name: "Google Gemini API",
            category: "ai",
            configured: true,
            status: "auth_failed",
            requiredEnvVars: ["GEMINI_API_KEY"],
            message: `Gemini rejected credentials (HTTP ${res.status}). Verify GEMINI_API_KEY.`,
          };
        }
        return {
          id: "gemini",
          name: "Google Gemini API",
          category: "ai",
          configured: true,
          status: res.ok ? "connected" : "network_error",
          requiredEnvVars: ["GEMINI_API_KEY"],
          message: res.ok ? `Connected and verified (model=${this.env.GEMINI_MODEL}).` : `Gemini returned HTTP ${res.status}.`,
        };
      } catch (err) {
        const msg = err instanceof ResilientHttpError ? err.message : "Unable to reach Gemini endpoint.";
        return {
          id: "gemini",
          name: "Google Gemini API",
          category: "ai",
          configured: true,
          status: "network_error",
          requiredEnvVars: ["GEMINI_API_KEY"],
          message: msg,
        };
      }
    });
  }

  private async checkNvidiaOpenCode(): Promise<ProviderCheckResult> {
    return timed(async () => {
      const rawKey = process.env.NVIDIA_API_KEY?.trim() ?? "";
      if (!rawKey || rawKey.includes("YOUR_API_KEY")) {
        return {
          id: "nvidia-opencode",
          name: "NVIDIA Nemotron (OpenCode)",
          category: "ai",
          configured: false,
          status: "unconfigured",
          requiredEnvVars: ["NVIDIA_API_KEY"],
          message:
            "NVIDIA_API_KEY is not configured in the runtime environment. Enter it in ~/.config/nvidia/agent.env and load it from your shell.",
        };
      }
      try {
        const res = await resilientFetch("https://integrate.api.nvidia.com/v1/models", {
          headers: { Authorization: `Bearer ${rawKey}` },
          timeoutMs: 8000,
          maxRetries: 1,
        });
        if (res.status === 401 || res.status === 403) {
          return {
            id: "nvidia-opencode",
            name: "NVIDIA Nemotron (OpenCode)",
            category: "ai",
            configured: true,
            status: "auth_failed",
            requiredEnvVars: ["NVIDIA_API_KEY"],
            message: `NVIDIA endpoint rejected credentials (HTTP ${res.status}). Check ~/.config/nvidia/agent.env.`,
          };
        }
        return {
          id: "nvidia-opencode",
          name: "NVIDIA Nemotron (OpenCode)",
          category: "ai",
          configured: true,
          status: res.ok ? "connected" : "network_error",
          requiredEnvVars: ["NVIDIA_API_KEY"],
          message: res.ok
            ? "Connected to integrate.api.nvidia.com/v1 (key configured; value never logged)."
            : `NVIDIA endpoint returned HTTP ${res.status}.`,
        };
      } catch (err) {
        const msg = err instanceof ResilientHttpError ? err.message : "Unable to reach NVIDIA endpoint.";
        return {
          id: "nvidia-opencode",
          name: "NVIDIA Nemotron (OpenCode)",
          category: "ai",
          configured: true,
          status: "network_error",
          requiredEnvVars: ["NVIDIA_API_KEY"],
          message: msg,
        };
      }
    });
  }

  private async checkGitHub(): Promise<ProviderCheckResult> {
    return timed(async () => {
      const token = process.env.GITHUB_TOKEN?.trim();
      try {
        const headers: Record<string, string> = {
          Accept: "application/vnd.github+json",
          "User-Agent": "PLAYFORGE-4.0-Provider-Verifier",
        };
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await resilientFetch("https://api.github.com/rate_limit", {
          headers,
          timeoutMs: 8000,
          maxRetries: 1,
        });
        if (res.status === 401) {
          return {
            id: "github",
            name: "GitHub REST API",
            category: "platform",
            configured: true,
            status: "auth_failed",
            requiredEnvVars: ["GITHUB_TOKEN (optional)"],
            message: "GITHUB_TOKEN rejected (HTTP 401).",
          };
        }
        if (!res.ok) {
          return {
            id: "github",
            name: "GitHub REST API",
            category: "platform",
            configured: Boolean(token),
            status: "network_error",
            requiredEnvVars: ["GITHUB_TOKEN (optional)"],
            message: `GitHub API returned HTTP ${res.status}.`,
          };
        }
        const data = (await res.json()) as { rate?: { remaining?: number; limit?: number } };
        return {
          id: "github",
          name: "GitHub REST API",
          category: "platform",
          configured: true,
          status: "connected",
          requiredEnvVars: ["GITHUB_TOKEN (optional)"],
          message: `Connected (${token ? "authenticated" : "public"} quota: ${data.rate?.remaining ?? "?"}/${data.rate?.limit ?? "?"} remaining).`,
        };
      } catch (err) {
        const msg = err instanceof ResilientHttpError ? err.message : "GitHub API unreachable.";
        return {
          id: "github",
          name: "GitHub REST API",
          category: "platform",
          configured: Boolean(token),
          status: "network_error",
          requiredEnvVars: ["GITHUB_TOKEN (optional)"],
          message: msg,
        };
      }
    });
  }

  private async checkTwilio(): Promise<ProviderCheckResult> {
    return timed(async () => {
      const sid = this.env.TWILIO_ACCOUNT_SID?.trim();
      const token = this.env.TWILIO_AUTH_TOKEN?.trim();
      if (!sid || !token) {
        return {
          id: "twilio",
          name: "Twilio SMS / WhatsApp Bridge",
          category: "messaging",
          configured: false,
          status: "unconfigured",
          requiredEnvVars: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_WEBHOOK_URL"],
          message: "Twilio credentials not set. Dev messaging sandbox uses the exact same game engine locally.",
        };
      }
      try {
        const auth = Buffer.from(`${sid}:${token}`).toString("base64");
        const res = await resilientFetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}.json`, {
          headers: { Authorization: `Basic ${auth}` },
          timeoutMs: 8000,
          maxRetries: 1,
        });
        if (res.status === 401) {
          return {
            id: "twilio",
            name: "Twilio SMS / WhatsApp Bridge",
            category: "messaging",
            configured: true,
            status: "auth_failed",
            requiredEnvVars: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_WEBHOOK_URL"],
            message: "Twilio rejected credentials (HTTP 401).",
          };
        }
        return {
          id: "twilio",
          name: "Twilio SMS / WhatsApp Bridge",
          category: "messaging",
          configured: true,
          status: res.ok ? "connected" : "network_error",
          requiredEnvVars: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_WEBHOOK_URL"],
          message: res.ok ? "Twilio account verified and reachable." : `Twilio returned HTTP ${res.status}.`,
        };
      } catch (err) {
        const msg = err instanceof ResilientHttpError ? err.message : "Twilio endpoint unreachable.";
        return {
          id: "twilio",
          name: "Twilio SMS / WhatsApp Bridge",
          category: "messaging",
          configured: true,
          status: "network_error",
          requiredEnvVars: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_WEBHOOK_URL"],
          message: msg,
        };
      }
    });
  }

  async verifyAll(skipExternal = false): Promise<ProviderCheckResult[]> {
    const ids = [
      this.db.driver,
      "3d-generation",
      "local-upload",
      "webaudio-synth",
      "gemini",
      "nvidia-opencode",
      "image-gen-adapter",
      "google-cloud-tts",
      "twilio",
      "gcs-storage",
      "cloudinary",
      ...(skipExternal ? [] : ["github"]),
    ];
    return Promise.all(ids.map((id) => this.verifyOne(id)));
  }
}
