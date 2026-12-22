import type { AppEnv } from "../config/env.js";
import { resilientFetch } from "./resilientFetch.js";

export type CompatibilityClass =
  | "READY_TO_IMPORT"
  | "IMPORTABLE_WITH_ADAPTATION"
  | "REQUIRES_MAJOR_REBUILD"
  | "INCOMPATIBLE"
  | "LICENSE_REVIEW_REQUIRED"
  | "SECURITY_REVIEW_REQUIRED";

export interface GitHubGameSummary {
  fullName: string;
  owner: string;
  name: string;
  url: string;
  description: string;
  language: string;
  engineHint: string;
  stars: number;
  forks: number;
  sizeKb: number;
  updatedAt: string;
  defaultBranch: string;
  licenseSpdx: string;
  topics: string[];
  eligibility: CompatibilityClass;
}

export interface GitHubRepoAnalysis {
  repo: GitHubGameSummary;
  pinnedCommitSha: string;
  commitDate: string;
  rootFiles: string[];
  detectedEngine: string;
  hasPackageJson: boolean;
  installScriptsRisk: string[];
  dependencies: string[];
  licenseCheck: {
    spdxId: string;
    eligible: boolean;
    reason: string;
  };
  compatibility: CompatibilityClass;
  compatibilityReason: string;
  recommendedStrategy: "preserve" | "adapt" | "rebuild" | "wrap";
  securityFindings: string[];
  provenanceTemplate: Record<string, unknown>;
}

const PERMISSIVE_LICENSES = new Set(["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC"]);
const COPYLEFT_LICENSES = new Set(["GPL-2.0", "GPL-3.0", "AGPL-3.0", "LGPL-2.1", "LGPL-3.0", "MPL-2.0"]);

export function classifyLicense(spdxId?: string | null): {
  spdxId: string;
  eligible: boolean;
  reason: string;
} {
  const id = (spdxId ?? "NONE").trim();
  if (PERMISSIVE_LICENSES.has(id)) {
    return { spdxId: id, eligible: true, reason: `Permissive ${id} license — retain attribution and NOTICE.md.` };
  }
  if (COPYLEFT_LICENSES.has(id)) {
    return { spdxId: id, eligible: false, reason: `${id} requires license review to meet copyleft obligations.` };
  }
  return { spdxId: id, eligible: false, reason: "No approved SPDX license detected — manual permission required." };
}

function detectEngineHint(text: string, lang: string): string {
  const lower = text.toLowerCase();
  if (lower.includes("phaser")) return "Phaser";
  if (lower.includes("three")) return "Three.js";
  if (lower.includes("babylon")) return "Babylon.js";
  if (lower.includes("pixi")) return "PixiJS";
  if (lower.includes("godot")) return "Godot";
  if (lower.includes("unity")) return "Unity";
  if (lower.includes("react")) return "React / Web";
  if (lower.includes("canvas") || lang === "JavaScript" || lang === "TypeScript") return "HTML5 / JS-TS";
  return lang || "Unknown";
}

function assessCompatibility(
  lic: { eligible: boolean; spdxId: string },
  engine: string,
  sizeKb: number,
  riskFlags: string[]
): { compatibility: CompatibilityClass; strategy: "preserve" | "adapt" | "rebuild" | "wrap"; reason: string } {
  if (!lic.eligible) {
    return {
      compatibility: "LICENSE_REVIEW_REQUIRED",
      strategy: "wrap",
      reason: `License (${lic.spdxId}) is not automatically approved; complete legal review before import.`,
    };
  }
  if (riskFlags.length > 0) {
    return {
      compatibility: "SECURITY_REVIEW_REQUIRED",
      strategy: "rebuild",
      reason: `Detected install/script risk flags (${riskFlags.join(", ")}); inspect in isolation before execution.`,
    };
  }
  if (engine === "Unity" || engine === "Godot" || sizeKb > 40000) {
    return {
      compatibility: "REQUIRES_MAJOR_REBUILD",
      strategy: "wrap",
      reason: `${engine} or large repository (${sizeKb} KB) cannot run directly inside PLAYFORGE's Node engine.`,
    };
  }
  if (engine === "HTML5 / JS-TS" && sizeKb <= 2500) {
    return {
      compatibility: "READY_TO_IMPORT",
      strategy: "rebuild",
      reason: "Compact permissively-licensed web game — ideal candidate to rebuild onto @playforge/game-engine.",
    };
  }
  return {
    compatibility: "IMPORTABLE_WITH_ADAPTATION",
    strategy: "adapt",
    reason: `${engine} project requires adapter layer and manifest mapping before mounting into PLAYFORGE.`,
  };
}

export class GitHubRemixService {
  constructor(private env: AppEnv) {}

  private headers(): Record<string, string> {
    const h: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "PLAYFORGE-3.0-Game-Remix-Engine",
    };
    const token = process.env.GITHUB_TOKEN?.trim();
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }

  async searchGames(params: {
    q?: string;
    language?: string;
    license?: string;
    engine?: string;
    sort?: "stars" | "updated";
  }): Promise<{ totalCount: number; items: GitHubGameSummary[] }> {
    const parts = [params.q?.trim() || "browser game", "topic:game"];
    if (params.engine) parts.push(params.engine);
    if (params.language) parts.push(`language:${params.language}`);
    if (params.license) parts.push(`license:${params.license}`);
    const query = encodeURIComponent(parts.join(" "));
    const sort = params.sort === "updated" ? "updated" : "stars";

    const res = await resilientFetch(
      `https://api.github.com/search/repositories?q=${query}&sort=${sort}&order=desc&per_page=12`,
      { headers: this.headers(), timeoutMs: 12000, maxRetries: 1 }
    );
    if (!res.ok) {
      const err = new Error(`GitHub Search API error (${res.status}).`) as Error & { statusCode?: number };
      err.statusCode = res.status === 403 ? 429 : 502;
      throw err;
    }
    const data = (await res.json()) as { total_count: number; items: any[] };
    const items: GitHubGameSummary[] = (data.items ?? []).map((r) => {
      const lic = classifyLicense(r.license?.spdx_id);
      const engineHint = detectEngineHint(
        `${r.name} ${r.description ?? ""} ${(r.topics ?? []).join(" ")}`,
        r.language ?? ""
      );
      const assessed = assessCompatibility(lic, engineHint, r.size ?? 0, []);
      return {
        fullName: r.full_name,
        owner: r.owner?.login ?? "",
        name: r.name,
        url: r.html_url,
        description: r.description ?? "",
        language: r.language ?? "Unknown",
        engineHint,
        stars: r.stargazers_count ?? 0,
        forks: r.forks_count ?? 0,
        sizeKb: r.size ?? 0,
        updatedAt: r.updated_at,
        defaultBranch: r.default_branch ?? "main",
        licenseSpdx: lic.spdxId,
        topics: Array.isArray(r.topics) ? r.topics.slice(0, 6) : [],
        eligibility: assessed.compatibility,
      };
    });
    return { totalCount: data.total_count ?? items.length, items };
  }

  async analyzeRepository(owner: string, repoName: string): Promise<GitHubRepoAnalysis> {
    if (!/^[a-zA-Z0-9_.-]+$/.test(owner) || !/^[a-zA-Z0-9_.-]+$/.test(repoName)) {
      const err = new Error("Invalid repository owner or name.") as Error & { statusCode?: number };
      err.statusCode = 400;
      throw err;
    }
    const base = `https://api.github.com/repos/${owner}/${repoName}`;
    const [repoRes, contentsRes] = await Promise.all([
      resilientFetch(base, { headers: this.headers(), timeoutMs: 12000, maxRetries: 1 }),
      resilientFetch(`${base}/contents`, { headers: this.headers(), timeoutMs: 12000, maxRetries: 1 }),
    ]);
    if (!repoRes.ok) {
      const err = new Error(`GitHub repository not found or inaccessible (${repoRes.status}).`) as Error & { statusCode?: number };
      err.statusCode = repoRes.status === 404 ? 404 : 502;
      throw err;
    }
    const r = (await repoRes.json()) as any;
    const branch = r.default_branch ?? "main";
    const commitRes = await resilientFetch(`${base}/commits/${encodeURIComponent(branch)}`, {
      headers: this.headers(),
      timeoutMs: 10000,
      maxRetries: 1,
    });
    const commit = commitRes.ok ? ((await commitRes.json()) as any) : {};
    const contents = contentsRes.ok ? ((await contentsRes.json()) as any[]) : [];
    const rootFiles = Array.isArray(contents) ? contents.map((f) => String(f.name)) : [];

    const hasPackageJson = rootFiles.includes("package.json");
    let dependencies: string[] = [];
    const installScriptsRisk: string[] = [];
    const securityFindings: string[] = [];

    if (hasPackageJson) {
      const pkgRes = await resilientFetch(`${base}/contents/package.json`, {
        headers: this.headers(),
        timeoutMs: 10000,
        maxRetries: 1,
      });
      if (pkgRes.ok) {
        const pkgMeta = (await pkgRes.json()) as any;
        try {
          const pkgJson = JSON.parse(Buffer.from(pkgMeta.content ?? "", "base64").toString("utf8"));
          dependencies = Object.keys({ ...(pkgJson.dependencies ?? {}), ...(pkgJson.devDependencies ?? {}) }).slice(0, 30);
          const scripts = pkgJson.scripts ?? {};
          for (const hook of ["preinstall", "install", "postinstall", "prepare"]) {
            if (scripts[hook]) {
              installScriptsRisk.push(`${hook}: ${String(scripts[hook]).slice(0, 80)}`);
            }
          }
        } catch {
          securityFindings.push("package.json could not be parsed as valid JSON.");
        }
      }
    }

    if (installScriptsRisk.length > 0) {
      securityFindings.push(`Lifecycle install hooks detected: ${installScriptsRisk.join("; ")}`);
    } else {
      securityFindings.push("No lifecycle install hooks found in root package.json (still inspect source before execution).");
    }

    const lic = classifyLicense(r.license?.spdx_id);
    if (!lic.eligible) securityFindings.push(lic.reason);

    const detectedEngine = detectEngineHint(
      `${r.name} ${r.description ?? ""} ${dependencies.join(" ")} ${rootFiles.join(" ")}`,
      r.language ?? ""
    );
    const assessed = assessCompatibility(lic, detectedEngine, r.size ?? 0, installScriptsRisk);

    const summary: GitHubGameSummary = {
      fullName: r.full_name,
      owner: r.owner?.login ?? owner,
      name: r.name,
      url: r.html_url,
      description: r.description ?? "",
      language: r.language ?? "Unknown",
      engineHint: detectedEngine,
      stars: r.stargazers_count ?? 0,
      forks: r.forks_count ?? 0,
      sizeKb: r.size ?? 0,
      updatedAt: r.updated_at,
      defaultBranch: branch,
      licenseSpdx: lic.spdxId,
      topics: Array.isArray(r.topics) ? r.topics.slice(0, 6) : [],
      eligibility: assessed.compatibility,
    };

    return {
      repo: summary,
      pinnedCommitSha: commit.sha ?? "unknown",
      commitDate: commit.commit?.committer?.date ?? r.updated_at,
      rootFiles,
      detectedEngine,
      hasPackageJson,
      installScriptsRisk,
      dependencies,
      licenseCheck: lic,
      compatibility: assessed.compatibility,
      compatibilityReason: assessed.reason,
      recommendedStrategy: assessed.strategy,
      securityFindings,
      provenanceTemplate: {
        sourceUrl: r.html_url,
        owner: summary.owner,
        pinnedCommitSha: commit.sha ?? "unknown",
        license: lic.spdxId,
        importedAt: new Date().toISOString(),
        strategy: assessed.strategy,
        attributionRequired: lic.eligible,
      },
    };
  }
}
