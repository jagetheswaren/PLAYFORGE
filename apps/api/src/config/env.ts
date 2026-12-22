import dotenv from "dotenv";
import path from "node:path";
import { z } from "zod";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), "../../.env") });

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  SESSION_SECRET: z.string().min(16).default("playforge-dev-session-secret-change-in-prod"),
  SQLITE_PATH: z.string().default("./data/playforge.sqlite"),
  MONGODB_URI: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-2.5-flash"),
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_WEBHOOK_URL: z.string().optional(),
  GOOGLE_TTS_API_KEY: z.string().optional(),
  IMAGE_PROVIDER_API_KEY: z.string().optional(),
  GCS_BUCKET: z.string().optional(),
  CLOUDINARY_URL: z.string().optional(),
  UPLOAD_DIR: z.string().default("./data/uploads"),
  ENABLE_MESSAGING_SANDBOX: z
    .string()
    .optional()
    .transform((v) => v !== "false"),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function loadEnv(overrides: Record<string, string | undefined> = {}): AppEnv {
  return EnvSchema.parse({ ...process.env, ...overrides });
}
