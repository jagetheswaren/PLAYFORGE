import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import type { AppEnv } from "../config/env.js";
import { CURATED_AUDITED_REPOS } from "../data/curatedRepos.js";
import { GitHubRemixService } from "../services/githubRemix.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadProvenanceRecords(): Array<Record<string, unknown>> {
  const files = [
    "games/fusion-2048/PROVENANCE.json",
    "games/nexus-frontier/PROVENANCE.json",
  ];
  const records: Array<Record<string, unknown>> = [];
  for (const rel of files) {
    const candidates = [
      path.resolve(process.cwd(), rel),
      path.resolve(process.cwd(), `../../${rel}`),
      path.resolve(__dirname, `../../../../${rel}`),
    ];
    for (const p of candidates) {
      if (existsSync(p)) {
        try {
          records.push(JSON.parse(readFileSync(p, "utf8")) as Record<string, unknown>);
          break;
        } catch {
          // ignore malformed file
        }
      }
    }
  }
  return records;
}

function pstr(req: express.Request, key: string): string {
  const val = req.params[key];
  return Array.isArray(val) ? (val[0] ?? "") : (val ?? "");
}

export function createGitHubRemixRouter(env: AppEnv): express.Router {
  const router = express.Router();
  const service = new GitHubRemixService(env);

  router.get("/github/search", async (req, res, next) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q : undefined;
      const language = typeof req.query.language === "string" ? req.query.language : undefined;
      const license = typeof req.query.license === "string" ? req.query.license : undefined;
      const engine = typeof req.query.engine === "string" ? req.query.engine : undefined;
      const sort = req.query.sort === "updated" ? "updated" : "stars";
      const result = await service.searchGames({ q, language, license, engine, sort });
      res.json({
        ...result,
        authenticated: Boolean(process.env.GITHUB_TOKEN?.trim()),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get("/github/analyze/:owner/:repo", async (req, res, next) => {
    try {
      const owner = pstr(req, "owner");
      const repo = pstr(req, "repo");
      const analysis = await service.analyzeRepository(owner, repo);
      res.json({ analysis });
    } catch (err) {
      next(err);
    }
  });

  router.get("/github/provenance", (_req, res) => {
    const records = loadProvenanceRecords();
    res.json({
      policyDoc: "docs/GAME_IMPORT_LICENSE_POLICY.md",
      count: records.length,
      records,
    });
  });

  router.get("/github/curated", (req, res) => {
    const group = typeof req.query.group === "string" ? req.query.group : "";
    const pillar = typeof req.query.pillar === "string" ? req.query.pillar : "";
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const filtered = CURATED_AUDITED_REPOS.filter((r) => {
      if (group && r.group !== group) return false;
      if (pillar && !r.pillarFit.includes(pillar as any)) return false;
      if (status && r.auditStatus !== status) return false;
      return true;
    });
    res.json({
      auditedAt: "2026-12-22",
      total: CURATED_AUDITED_REPOS.length,
      count: filtered.length,
      verifiedMitCount: CURATED_AUDITED_REPOS.filter((r) => r.auditStatus.startsWith("VERIFIED_MIT")).length,
      repos: filtered,
    });
  });

  return router;
}
