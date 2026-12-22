import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import express, { type Request } from "express";
import { z } from "zod";
import type { PlayforgeEngine } from "@playforge/game-engine";
import {
  compileBlueprintToGame,
  createDefaultBlueprint,
  createDefaultGdd,
  validateGameBlueprint,
} from "@playforge/game-sdk";
import {
  AssetCategorySchema,
  GameBlueprintSchema,
  GameDesignDocumentSchema,
  GOOGLE_FONTS_LIBRARY,
} from "@playforge/shared";
import type { StudioTestReport } from "@playforge/shared";
import { requireAuth } from "../auth/index.js";
import type { AppEnv } from "../config/env.js";
import type { DatabaseRepositories, ProjectBlueprintRecord } from "../db/types.js";
import { CreatorProvidersService } from "../services/providers.js";

const ALLOWED_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
  "audio/mpeg",
  "audio/wav",
  "audio/ogg",
]);

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

function pstr(req: Request, key: string): string {
  const v = req.params[key];
  return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
}

function bumpPatch(v: string): string {
  const p = v.split(".").map((n) => Number.parseInt(n, 10));
  if (p.length !== 3 || p.some(Number.isNaN)) return "2.0.1";
  return `${p[0]}.${p[1]}.${(p[2] ?? 0) + 1}`;
}

export function mountBlueprint(engine: PlayforgeEngine, rec: ProjectBlueprintRecord): void {
  const def = compileBlueprintToGame(rec.content, {
    slug: rec.slug,
    version: rec.version,
    author: rec.ownerUsername,
    accentColor: rec.content.visualBible.colorPalette[1] ?? "#E8A33D",
  });
  engine.registry.register(def);
}

const CreateProjectSchema = z.object({
  title: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(3).max(48).regex(/^[a-z0-9-]+$/),
  genre: z.string().trim().min(2).max(40).default("adventure"),
});

const AssetUploadSchema = z.object({
  name: z.string().trim().min(1).max(120),
  category: AssetCategorySchema.default("environment"),
  mimeType: z.string().trim(),
  dataBase64: z.string().min(4),
  license: z.string().trim().max(120).default("Original / Creator Owned"),
  prompt: z.string().trim().max(400).optional(),
});

const AiPromptSchema = z.object({
  prompt: z.string().trim().min(8).max(1500),
  titleHint: z.string().trim().max(80).optional(),
  genreHint: z.string().trim().max(40).optional(),
});

export function createCreatorRouter(
  db: DatabaseRepositories,
  engine: PlayforgeEngine,
  env: AppEnv
): express.Router {
  const router = express.Router();
  const providers = new CreatorProvidersService(env);
  const uploadRoot = path.resolve(env.UPLOAD_DIR);
  fs.mkdirSync(uploadRoot, { recursive: true });

  // Provider Marketplace & Fonts Library
  router.get("/providers", (_req, res) => {
    res.json({ providers: providers.listProviders() });
  });

  router.get("/creator/fonts", (_req, res) => {
    res.json({ fonts: GOOGLE_FONTS_LIBRARY });
  });

  // List / Create PLAYFORGE 2.0 Blueprint Projects
  router.get("/creator/projects", requireAuth, async (req, res, next) => {
    try {
      const projects = await db.listProjectBlueprints(req.user!.id);
      res.json({ projects });
    } catch (err) {
      next(err);
    }
  });

  router.post("/creator/projects", requireAuth, async (req, res, next) => {
    try {
      const parsed = CreateProjectSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid project payload.", details: parsed.error.issues });
        return;
      }
      const { title, slug, genre } = parsed.data;
      if (engine.registry.has(slug)) {
        res.status(409).json({ error: `Slug "${slug}" is already in use.` });
        return;
      }
      const projectId = crypto.randomUUID();
      const now = new Date().toISOString();
      const blueprint = createDefaultBlueprint(title);
      blueprint.genre = genre;
      const gdd = createDefaultGdd(title, genre);

      const bpRec: ProjectBlueprintRecord = {
        projectId,
        slug,
        ownerId: req.user!.id,
        ownerUsername: req.user!.username,
        title,
        status: "draft",
        version: "2.0.0",
        content: blueprint,
        createdAt: now,
        updatedAt: now,
      };
      await db.upsertProjectBlueprint(bpRec);
      await db.addBlueprintVersion({
        id: crypto.randomUUID(),
        projectId,
        version: bpRec.version,
        content: blueprint,
        note: "Initial PLAYFORGE 2.0 Blueprint scaffold",
        createdAt: now,
      });
      await db.upsertProjectGdd({
        projectId,
        ownerId: req.user!.id,
        version: 1,
        content: gdd,
        updatedAt: now,
      });
      res.status(201).json({ project: bpRec, gdd });
    } catch (err) {
      next(err);
    }
  });

  // GDD read / update (with locked-section protection)
  router.get("/creator/projects/:id/gdd", requireAuth, async (req, res, next) => {
    try {
      const project = await db.getProjectBlueprint(pstr(req, "id"));
      if (!project) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      if (project.ownerId !== req.user!.id && req.user!.role !== "admin") {
        res.status(403).json({ error: "Forbidden." });
        return;
      }
      const gdd = await db.getProjectGdd(project.projectId);
      res.json({ gdd });
    } catch (err) {
      next(err);
    }
  });

  router.put("/creator/projects/:id/gdd", requireAuth, async (req, res, next) => {
    try {
      const project = await db.getProjectBlueprint(pstr(req, "id"));
      if (!project) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      if (project.ownerId !== req.user!.id && req.user!.role !== "admin") {
        res.status(403).json({ error: "Forbidden." });
        return;
      }
      const parsed = GameDesignDocumentSchema.safeParse(req.body?.content);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid GDD schema.", details: parsed.error.issues });
        return;
      }
      const prev = await db.getProjectGdd(project.projectId);
      const confirmOverwriteLocked = Boolean(req.body?.confirmOverwriteLocked);
      if (prev && !confirmOverwriteLocked) {
        for (const oldSec of prev.content.sections) {
          if (!oldSec.locked) continue;
          const nextSec = parsed.data.sections.find((s) => s.key === oldSec.key);
          if (nextSec && nextSec.content !== oldSec.content) {
            res.status(409).json({
              error: `Section "${oldSec.title}" is locked. Unlock or confirm overwrite to modify it.`,
              lockedSectionKey: oldSec.key,
            });
            return;
          }
        }
      }
      const nextRec = {
        projectId: project.projectId,
        ownerId: project.ownerId,
        version: (prev?.version ?? 0) + 1,
        content: { ...parsed.data, updatedAt: new Date().toISOString() },
        updatedAt: new Date().toISOString(),
      };
      await db.upsertProjectGdd(nextRec);
      res.json({ gdd: nextRec });
    } catch (err) {
      next(err);
    }
  });

  // Blueprint save / validate / versions / rollback
  router.get("/creator/projects/:id/blueprint", requireAuth, async (req, res, next) => {
    try {
      const project = await db.getProjectBlueprint(pstr(req, "id"));
      if (!project) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      if (project.ownerId !== req.user!.id && req.user!.role !== "admin") {
        res.status(403).json({ error: "Forbidden." });
        return;
      }
      const [assets, versions, gdd] = await Promise.all([
        db.listProjectAssets(project.projectId),
        db.listBlueprintVersions(project.projectId),
        db.getProjectGdd(project.projectId),
      ]);
      const validation = validateGameBlueprint(project.content, new Set(assets.map((a) => a.id)));
      res.json({ project, gdd, assets, versions, validation });
    } catch (err) {
      next(err);
    }
  });

  router.put("/creator/projects/:id/blueprint", requireAuth, async (req, res, next) => {
    try {
      const existing = await db.getProjectBlueprint(pstr(req, "id"));
      if (!existing) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      if (existing.ownerId !== req.user!.id && req.user!.role !== "admin") {
        res.status(403).json({ error: "Forbidden." });
        return;
      }
      const parsed = GameBlueprintSchema.safeParse(req.body?.content);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid Blueprint schema.", details: parsed.error.issues });
        return;
      }
      const assets = await db.listProjectAssets(existing.projectId);
      const validation = validateGameBlueprint(parsed.data, new Set(assets.map((a) => a.id)));
      const now = new Date().toISOString();
      const nextVersion = bumpPatch(existing.version);
      const updated: ProjectBlueprintRecord = {
        ...existing,
        title: parsed.data.title,
        version: nextVersion,
        content: parsed.data,
        updatedAt: now,
      };
      await db.upsertProjectBlueprint(updated);
      if (req.body?.snapshotVersion !== false) {
        await db.addBlueprintVersion({
          id: crypto.randomUUID(),
          projectId: updated.projectId,
          version: nextVersion,
          content: parsed.data,
          note: String(req.body?.note ?? "Saved Studio Blueprint"),
          createdAt: now,
        });
      }
      if (updated.status === "published" && validation.valid) {
        mountBlueprint(engine, updated);
      }
      res.json({ project: updated, validation });
    } catch (err) {
      next(err);
    }
  });

  router.post("/creator/projects/:id/rollback", requireAuth, async (req, res, next) => {
    try {
      const existing = await db.getProjectBlueprint(pstr(req, "id"));
      if (!existing) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      if (existing.ownerId !== req.user!.id && req.user!.role !== "admin") {
        res.status(403).json({ error: "Forbidden." });
        return;
      }
      const targetVersionId = String(req.body?.versionId ?? "");
      const versions = await db.listBlueprintVersions(existing.projectId);
      const match = versions.find((v) => v.id === targetVersionId);
      if (!match) {
        res.status(404).json({ error: "Target version not found." });
        return;
      }
      const now = new Date().toISOString();
      const nextVersion = bumpPatch(existing.version);
      const restored: ProjectBlueprintRecord = {
        ...existing,
        title: match.content.title,
        version: nextVersion,
        content: match.content,
        updatedAt: now,
      };
      await db.upsertProjectBlueprint(restored);
      await db.addBlueprintVersion({
        id: crypto.randomUUID(),
        projectId: restored.projectId,
        version: nextVersion,
        content: match.content,
        note: `Rolled back to v${match.version}`,
        createdAt: now,
      });
      if (restored.status === "published") mountBlueprint(engine, restored);
      res.json({ project: restored });
    } catch (err) {
      next(err);
    }
  });

  // Real Server-Side Smoke Test & Validation Report
  router.post("/creator/projects/:id/test-report", requireAuth, async (req, res, next) => {
    try {
      const existing = await db.getProjectBlueprint(pstr(req, "id"));
      if (!existing) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      if (existing.ownerId !== req.user!.id && req.user!.role !== "admin") {
        res.status(403).json({ error: "Forbidden." });
        return;
      }
      const assets = await db.listProjectAssets(existing.projectId);
      const validation = validateGameBlueprint(existing.content, new Set(assets.map((a) => a.id)));
      const checks: StudioTestReport["checks"] = [];

      checks.push({
        name: "Blueprint Schema & Safety",
        status: validation.valid ? "pass" : "fail",
        detail: validation.valid
          ? `Valid v2.0 Blueprint (${validation.stats.scenes} scenes, ${validation.stats.objects} objects, zero unsafe markup).`
          : `${validation.issues.filter((i) => i.severity === "error").length} error(s) found.`,
      });
      for (const issue of validation.issues.slice(0, 8)) {
        checks.push({
          name: `Issue: ${issue.path}`,
          status: issue.severity === "error" ? "fail" : "warn",
          detail: issue.message,
        });
      }

      let compileOk = false;
      let smokeStepOk = false;
      if (validation.valid) {
        try {
          const compiled = compileBlueprintToGame(existing.content, {
            slug: `smoke-${existing.slug}`,
            version: existing.version,
            author: existing.ownerUsername,
          });
          compileOk = true;
          checks.push({ name: "Safe Declarative Compilation", status: "pass", detail: "Compiled cleanly with zero eval()." });
          const init = compiled.createInitialState({
            sessionId: "smoke",
            playerIds: ["smoke-tester"],
            difficulty: "medium",
            mode: "single-player",
            seed: "smoke",
            config: {},
          });
          const pub = compiled.getPublicView(init, "smoke-tester") as any;
          smokeStepOk = Boolean(pub && pub.runtime === "blueprint" && pub.scene);
          checks.push({
            name: "Runtime Init Smoke Check",
            status: smokeStepOk ? "pass" : "fail",
            detail: smokeStepOk ? `Start scene "${pub.scene.title}" initialized cleanly.` : "Public view missing scene.",
          });
        } catch (err: any) {
          checks.push({ name: "Safe Declarative Compilation", status: "fail", detail: err?.message ?? "Compilation failed." });
        }
      }

      const report: StudioTestReport = {
        timestamp: new Date().toISOString(),
        passed: validation.valid && compileOk && smokeStepOk,
        checks,
        stats: {
          scenes: validation.stats.scenes,
          objects: validation.stats.objects,
          nodes: validation.stats.nodes,
          edges: validation.stats.edges,
          assetsReferenced: validation.stats.assetsReferenced,
          compileOk,
          smokeStepOk,
        },
      };
      res.json({ report });
    } catch (err) {
      next(err);
    }
  });

  // Live Preview & Publish Blueprint
  router.post("/creator/projects/:id/preview", requireAuth, async (req, res, next) => {
    try {
      const existing = await db.getProjectBlueprint(pstr(req, "id"));
      if (!existing) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      if (existing.ownerId !== req.user!.id && req.user!.role !== "admin") {
        res.status(403).json({ error: "Forbidden." });
        return;
      }
      const assets = await db.listProjectAssets(existing.projectId);
      const validation = validateGameBlueprint(existing.content, new Set(assets.map((a) => a.id)));
      if (!validation.valid) {
        res.status(400).json({ error: "Fix validation errors before previewing.", issues: validation.issues });
        return;
      }
      const previewSlug = `bp-preview-${existing.slug}`;
      engine.registry.register(
        compileBlueprintToGame(existing.content, {
          slug: previewSlug,
          version: existing.version,
          author: existing.ownerUsername,
        })
      );
      const session = engine.sessions.createSession({
        gameSlug: previewSlug,
        playerIds: [req.user!.id],
        difficulty: "medium",
        mode: "single-player",
      });
      await db.upsertGameSession({
        sessionId: session.sessionId,
        userId: req.user!.id,
        gameSlug: previewSlug,
        mode: "single-player",
        difficulty: "medium",
        status: session.status,
        score: 0,
        outcomeStatus: "ongoing",
        serializedState: JSON.stringify(engine.sessions.exportRaw(session.sessionId)),
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
      });
      res.status(201).json({ session: engine.sessions.toSnapshot(session, req.user!.id) });
    } catch (err) {
      next(err);
    }
  });

  router.post("/creator/projects/:id/publish", requireAuth, async (req, res, next) => {
    try {
      const existing = await db.getProjectBlueprint(pstr(req, "id"));
      if (!existing) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      if (existing.ownerId !== req.user!.id && req.user!.role !== "admin") {
        res.status(403).json({ error: "Forbidden." });
        return;
      }
      const assets = await db.listProjectAssets(existing.projectId);
      const validation = validateGameBlueprint(existing.content, new Set(assets.map((a) => a.id)));
      if (!validation.valid) {
        res.status(400).json({ error: "Blueprint must pass validation before publishing.", issues: validation.issues });
        return;
      }
      const nextStatus = req.user!.role === "admin" ? "published" : "pending_review";
      const updated: ProjectBlueprintRecord = {
        ...existing,
        status: nextStatus,
        moderationNote: nextStatus === "published" ? "Published by admin creator." : "Submitted for moderation review.",
        updatedAt: new Date().toISOString(),
      };
      await db.upsertProjectBlueprint(updated);
      if (nextStatus === "published") mountBlueprint(engine, updated);
      res.json({ project: updated });
    } catch (err) {
      next(err);
    }
  });

  // Real Local Asset Upload, Listing, Serving & Deletion
  router.get("/creator/projects/:id/assets", requireAuth, async (req, res, next) => {
    try {
      const existing = await db.getProjectBlueprint(pstr(req, "id"));
      if (!existing) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      if (existing.ownerId !== req.user!.id && req.user!.role !== "admin") {
        res.status(403).json({ error: "Forbidden." });
        return;
      }
      res.json({ assets: await db.listProjectAssets(existing.projectId) });
    } catch (err) {
      next(err);
    }
  });

  router.post("/creator/projects/:id/assets", requireAuth, async (req, res, next) => {
    try {
      const existing = await db.getProjectBlueprint(pstr(req, "id"));
      if (!existing) {
        res.status(404).json({ error: "Project not found." });
        return;
      }
      if (existing.ownerId !== req.user!.id && req.user!.role !== "admin") {
        res.status(403).json({ error: "Forbidden." });
        return;
      }
      const parsed = AssetUploadSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid asset upload payload.", details: parsed.error.issues });
        return;
      }
      if (!ALLOWED_MIMES.has(parsed.data.mimeType)) {
        res.status(400).json({ error: `Unsupported file type: ${parsed.data.mimeType}` });
        return;
      }
      const cleanBase64 = parsed.data.dataBase64.replace(/^data:[^;]+;base64,/, "");
      const buf = Buffer.from(cleanBase64, "base64");
      if (buf.length === 0 || buf.length > MAX_UPLOAD_BYTES) {
        res.status(400).json({ error: `File size must be between 1 byte and 5 MB.` });
        return;
      }
      if (parsed.data.mimeType === "image/svg+xml") {
        const text = buf.toString("utf8");
        if (/<\s*script|onerror\s*=|onload\s*=|javascript:/i.test(text)) {
          res.status(400).json({ error: "Unsafe SVG rejected (script markup detected)." });
          return;
        }
      }
      const assetId = crypto.randomUUID();
      const ext = parsed.data.mimeType.split("/")[1]?.replace("+xml", "") ?? "bin";
      const fileName = `${assetId}.${ext}`;
      const absPath = path.join(uploadRoot, fileName);
      fs.writeFileSync(absPath, buf);
      const sha256 = crypto.createHash("sha256").update(buf).digest("hex");

      const rec = {
        id: assetId,
        projectId: existing.projectId,
        ownerId: req.user!.id,
        category: parsed.data.category,
        name: parsed.data.name,
        mimeType: parsed.data.mimeType,
        sizeBytes: buf.length,
        sha256,
        storageDriver: "local" as const,
        filePath: fileName,
        provider: "local-upload",
        prompt: parsed.data.prompt,
        license: parsed.data.license,
        createdAt: new Date().toISOString(),
      };
      await db.addProjectAsset(rec);
      res.status(201).json({ asset: rec, url: `/api/v1/assets/${assetId}/file` });
    } catch (err) {
      next(err);
    }
  });

  router.delete("/creator/assets/:assetId", requireAuth, async (req, res, next) => {
    try {
      const asset = await db.findProjectAsset(pstr(req, "assetId"));
      if (!asset) {
        res.status(404).json({ error: "Asset not found." });
        return;
      }
      if (asset.ownerId !== req.user!.id && req.user!.role !== "admin") {
        res.status(403).json({ error: "Forbidden." });
        return;
      }
      const absPath = path.join(uploadRoot, path.basename(asset.filePath));
      if (fs.existsSync(absPath)) fs.rmSync(absPath, { force: true });
      await db.deleteProjectAsset(asset.id);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.get("/assets/:assetId/file", async (req, res, next) => {
    try {
      const asset = await db.findProjectAsset(pstr(req, "assetId"));
      if (!asset) {
        res.status(404).json({ error: "Asset not found." });
        return;
      }
      const absPath = path.join(uploadRoot, path.basename(asset.filePath));
      if (!fs.existsSync(absPath)) {
        res.status(404).json({ error: "Asset file missing from storage." });
        return;
      }
      res.setHeader("Content-Type", asset.mimeType);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.sendFile(absPath);
    } catch (err) {
      next(err);
    }
  });

  // Honest AI / Image / TTS Provider Endpoints
  router.post("/creator/ai/gdd", requireAuth, async (req, res, next) => {
    try {
      const parsed = AiPromptSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Prompt must be at least 8 characters." });
        return;
      }
      const gdd = await providers.generateGdd(parsed.data.prompt, parsed.data.titleHint, parsed.data.genreHint);
      res.json({ gdd });
    } catch (err: any) {
      res.status(err?.statusCode ?? 500).json({ error: err?.message ?? "AI error.", code: err?.code, details: err?.details });
    }
  });

  router.post("/creator/ai/blueprint", requireAuth, async (req, res, next) => {
    try {
      const parsed = AiPromptSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Prompt must be at least 8 characters." });
        return;
      }
      const blueprint = await providers.generateBlueprint(parsed.data.prompt, parsed.data.titleHint);
      res.json({ blueprint });
    } catch (err: any) {
      res.status(err?.statusCode ?? 500).json({ error: err?.message ?? "AI error.", code: err?.code, details: err?.details });
    }
  });

  router.post("/creator/ai/image", requireAuth, async (_req, res) => {
    try {
      await providers.generateImage();
    } catch (err: any) {
      res.status(err?.statusCode ?? 503).json({ error: err?.message, code: err?.code });
    }
  });

  router.post("/creator/ai/tts", requireAuth, async (_req, res) => {
    try {
      await providers.generateNarrationTts();
    } catch (err: any) {
      res.status(err?.statusCode ?? 503).json({ error: err?.message, code: err?.code });
    }
  });

  return router;
}
