import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  ExternalLink,
  GitBranch,
  Layers,
  Play,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { apiRequest } from "../lib/api";

interface GitHubGameSummary {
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
  eligibility: string;
}

interface GitHubRepoAnalysis {
  repo: GitHubGameSummary;
  pinnedCommitSha: string;
  commitDate: string;
  rootFiles: string[];
  detectedEngine: string;
  hasPackageJson: boolean;
  installScriptsRisk: string[];
  dependencies: string[];
  licenseCheck: { spdxId: string; eligible: boolean; reason: string };
  compatibility: string;
  compatibilityReason: string;
  recommendedStrategy: string;
  securityFindings: string[];
  provenanceTemplate: Record<string, unknown>;
}

interface CuratedRepo {
  fullName: string;
  url: string;
  group: string;
  pillarFit: string[];
  stars: number;
  forks: number;
  language: string;
  license: string;
  pinnedSha: string;
  pushedAt: string;
  sizeKb: number;
  archived: boolean;
  auditStatus: string;
  notes: string;
  redevIdea: string;
}

function eligibilityBadge(status: string) {
  if (status === "READY_TO_IMPORT" || status === "VERIFIED_MIT_REMIXED") {
    return "bg-emerald-500/15 text-emerald-300 border-emerald-400/35";
  }
  if (status === "IMPORTABLE_WITH_ADAPTATION" || status === "VERIFIED_MIT_READY" || status === "VERIFIED_MIT_REFERENCE") {
    return "bg-foundry-teal/15 text-teal-200 border-foundry-teal/35";
  }
  if (status === "VERIFIED_CATALOGUE") {
    return "bg-white/[0.06] text-slate-200 border-white/15";
  }
  if (status === "SECURITY_REVIEW_REQUIRED" || status === "LICENSE_REVIEW_REQUIRED") {
    return "bg-foundry-amber/15 text-amber-200 border-foundry-amber/40";
  }
  return "bg-foundry-signal/15 text-rose-200 border-foundry-signal/35";
}

export function GitHubRemixPage() {
  const [q, setQ] = useState("browser game");
  const [language, setLanguage] = useState("TypeScript");
  const [license, setLicense] = useState("mit");
  const [sort, setSort] = useState<"stars" | "updated">("stars");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<GitHubGameSummary[]>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [authenticated, setAuthenticated] = useState(false);

  const [analyzing, setAnalyzing] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<GitHubRepoAnalysis | null>(null);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const [provenance, setProvenance] = useState<any[]>([]);
  const [curated, setCurated] = useState<CuratedRepo[]>([]);
  const [curatedAuditedAt, setCuratedAuditedAt] = useState("");
  const [pillarFilter, setPillarFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  useEffect(() => {
    apiRequest<{ records: any[] }>("/api/v1/github/provenance")
      .then((d) => setProvenance(d.records))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const qs = new URLSearchParams();
    if (pillarFilter) qs.set("pillar", pillarFilter);
    if (statusFilter) qs.set("status", statusFilter);
    apiRequest<{ auditedAt: string; repos: CuratedRepo[] }>(`/api/v1/github/curated?${qs.toString()}`)
      .then((d) => {
        setCurated(d.repos);
        setCuratedAuditedAt(d.auditedAt);
      })
      .catch(() => {});
  }, [pillarFilter, statusFilter]);

  const runSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (q.trim()) qs.set("q", q.trim());
      if (language) qs.set("language", language);
      if (license) qs.set("license", license);
      qs.set("sort", sort);
      const data = await apiRequest<{
        totalCount: number;
        items: GitHubGameSummary[];
        authenticated: boolean;
      }>(`/api/v1/github/search?${qs.toString()}`);
      setResults(data.items);
      setTotalCount(data.totalCount);
      setAuthenticated(data.authenticated);
    } catch (err: any) {
      setError(err?.message ?? "Failed to query GitHub Search API.");
    } finally {
      setLoading(false);
    }
  };

  const inspectRepo = async (owner: string, repo: string) => {
    const key = `${owner}/${repo}`;
    setAnalyzing(key);
    setAnalyzeError(null);
    setAnalysis(null);
    try {
      const data = await apiRequest<{ analysis: GitHubRepoAnalysis }>(
        `/api/v1/github/analyze/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
      );
      setAnalysis(data.analysis);
    } catch (err: any) {
      setAnalyzeError(err?.message ?? "Repository analysis failed.");
    } finally {
      setAnalyzing(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-foundry-amber">
            <GitBranch className="h-3.5 w-3.5" /> PLAYFORGE 3.0 · NEXUS &amp; GitHub Remix Engine
          </div>
          <h1 className="mt-1.5 font-poster text-4xl sm:text-5xl font-bold uppercase tracking-tight text-foundry-ink">
            Discover, Audit &amp; Remix Open-Source Games
          </h1>
          <p className="mt-2 text-sm text-foundry-muted leading-relaxed">
            Live GitHub API search paired with a real-verified 20-repo catalogue, SPDX license classification,
            pinned commit SHA provenance, and install-script security screening.
          </p>
        </div>
        <div className="rounded-lg border border-white/10 bg-foundry-surface px-3.5 py-2 font-mono text-[11px]">
          <span className="text-foundry-dim">GitHub API: </span>
          <span className={authenticated ? "text-emerald-300" : "text-foundry-amber"}>
            {authenticated ? "Token Auth" : "Public Rate Limit"}
          </span>
        </div>
      </section>

      {/* PLAYFORGE NEXUS Spotlight */}
      <section className="relative overflow-hidden rounded-2xl border border-foundry-teal/35 bg-[#11161D]">
        <div className="grid md:grid-cols-[1.25fr_0.95fr] items-stretch">
          <div className="p-6 sm:p-8 flex flex-col justify-center space-y-3">
            <div className="inline-flex items-center gap-2">
              <span className="rounded bg-foundry-teal px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-foundry-bg">
                Unified Flagship
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-foundry-amber">
                <Layers className="h-3 w-3" /> 3 Pillars · 1 Engine
              </span>
            </div>
            <h2 className="font-poster text-3xl sm:text-4xl font-bold uppercase text-foundry-ink">
              PLAYFORGE NEXUS
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Combines <strong className="text-foundry-amber">DreamLevel</strong> (procedural biome generator &amp; live JSON tile editor),{" "}
              <strong className="text-foundry-teal">CodeArena</strong> (safe deterministic bot duel — zero eval), and{" "}
              <strong className="text-emerald-300">WatchParty Arena</strong> (2–8 player Socket.IO blitz) on one shared level schema.
            </p>
            <div className="pt-2 flex flex-wrap gap-2.5">
              <Link
                to="/play/nexus-arena"
                className="inline-flex items-center gap-2 rounded-lg bg-foundry-amber px-5 py-2.5 text-sm font-bold text-foundry-bg hover:brightness-110"
              >
                <Play className="h-4 w-4 fill-current" /> Launch NEXUS Arena
              </Link>
              <Link
                to="/multiplayer"
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-xs font-semibold text-foundry-ink hover:border-foundry-teal/60"
              >
                Host WatchParty Room
              </Link>
            </div>
          </div>
          <div className="relative min-h-[200px] overflow-hidden">
            <img
              src="/covers/nexus-arena.jpg"
              alt="PLAYFORGE NEXUS floating archipelago artwork"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#11161D] via-transparent to-transparent md:block hidden" />
          </div>
        </div>
      </section>

      {/* Flagship Verified Remix & Architectural Reference Showcases */}
      {provenance.map((rec) => {
        const isRemix = Boolean(rec.originalRepository);
        const refRepo = rec.referenceRepositories?.[0];
        const repoUrl = isRemix ? rec.originalRepository.url : refRepo?.url;
        const repoLabel = isRemix
          ? `${rec.originalRepository.owner}/${rec.originalRepository.name}`
          : refRepo?.fullName ?? "PLAYFORGE Original";
        const repoLicense = isRemix ? rec.originalRepository.license : refRepo?.license ?? "MIT";
        const repoSha = String(isRemix ? rec.originalRepository.pinnedCommitSha : refRepo?.pinnedCommitSha ?? "");
        const repoOwner = isRemix ? rec.originalRepository.owner : refRepo?.fullName?.split("/")?.[0];
        const repoName = isRemix ? rec.originalRepository.name : refRepo?.fullName?.split("/")?.[1];
        const highlights: string[] = isRemix
          ? rec.enhancements ?? []
          : refRepo?.adoptedPatterns ?? [];

        return (
          <section
            key={rec.gameSlug}
            className="foundry-card rounded-2xl p-6 sm:p-7 border-foundry-amber/30 bg-gradient-to-br from-[#161920] to-[#12151B]"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-2xl space-y-2">
                <div className="inline-flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-foundry-bg ${
                      isRemix ? "bg-foundry-amber" : "bg-foundry-teal"
                    }`}
                  >
                    {isRemix ? "Verified Remix Live" : "Architectural Reference"}
                  </span>
                  <span className="rounded border border-emerald-400/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                    {repoLicense} Licensed
                  </span>
                  <span className="font-mono text-[11px] text-foundry-dim">
                    Strategy: {String(rec.strategy).toUpperCase().replace(/-/g, " ")}
                  </span>
                </div>
                <h2 className="font-poster text-3xl font-bold uppercase text-foundry-ink">
                  {rec.title} — {isRemix ? "rebuilt from" : "inspired by"} {repoLabel}
                </h2>
                <p className="text-sm text-foundry-muted leading-relaxed">
                  {isRemix ? (
                    <>
                      Inspected original source files ({(rec.inspectedUpstreamFiles ?? []).join(", ")}) at pinned commit{" "}
                      <code className="text-foundry-teal">{repoSha.slice(0, 10)}</code>, then rebuilt strictly in TypeScript onto{" "}
                      <code className="text-foundry-amber">@playforge/game-engine</code>.
                    </>
                  ) : (
                    <>
                      {rec.originalCodeNotice} Evaluated upstream architecture at pinned commit{" "}
                      <code className="text-foundry-teal">{repoSha.slice(0, 10)}</code> with zero copied source or assets.
                    </>
                  )}
                </p>
                <ul className="mt-2 grid gap-1.5 sm:grid-cols-2 text-xs text-slate-300">
                  {highlights.map((item) => (
                    <li key={item} className="flex items-start gap-1.5">
                      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foundry-amber" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-col gap-2 shrink-0">
                <Link
                  to={`/play/${rec.gameSlug}`}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-foundry-amber px-5 py-2.5 text-sm font-bold text-foundry-bg hover:brightness-110"
                >
                  <Play className="h-4 w-4 fill-current" /> Play {rec.title}
                </Link>
                {repoOwner && repoName && (
                  <button
                    type="button"
                    onClick={() => inspectRepo(repoOwner, repoName)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-foundry-ink hover:border-foundry-teal/60"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-foundry-teal" /> Re-Analyze Upstream
                  </button>
                )}
                {repoUrl && (
                  <a
                    href={repoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1 text-[11px] font-mono text-foundry-dim hover:text-foundry-amber"
                  >
                    Original MIT Repo <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          </section>
        );
      })}

      {/* Live-Audited 20-Repository Catalogue */}
      <section className="foundry-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-foundry-teal">
              <Compass className="h-3.5 w-3.5" /> Live GitHub API Audit ({curatedAuditedAt || "2026-12-22"})
            </div>
            <h2 className="mt-1 font-poster text-3xl font-bold uppercase text-foundry-ink">
              Audited Remix Candidate Catalogue ({curated.length})
            </h2>
            <p className="mt-1 text-xs text-foundry-muted">
              Verified directly via GitHub API — repos claiming MIT externally but returning SPDX{" "}
              <code className="text-foundry-amber">NONE</code>, <code className="text-foundry-amber">NOASSERTION</code>,{" "}
              <code className="text-foundry-amber">GPL-3.0</code>, or <code className="text-foundry-signal">404</code> are flagged honestly.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              id="curated-pillar"
              name="curated-pillar"
              aria-label="Filter by NEXUS pillar"
              value={pillarFilter}
              onChange={(e) => setPillarFilter(e.target.value)}
              className="rounded-lg border border-white/15 bg-foundry-bg px-3 py-1.5 text-xs text-foundry-ink"
            >
              <option value="">All Pillars</option>
              <option value="DreamLevel">DreamLevel</option>
              <option value="CodeArena">CodeArena</option>
              <option value="WatchParty">WatchParty</option>
              <option value="Engine">Engine / Catalogues</option>
            </select>
            <select
              id="curated-status"
              name="curated-status"
              aria-label="Filter by audit status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-white/15 bg-foundry-bg px-3 py-1.5 text-xs text-foundry-ink"
            >
              <option value="">All Audit Statuses</option>
              <option value="VERIFIED_MIT_REMIXED">Verified MIT (Remixed)</option>
              <option value="VERIFIED_MIT_READY">Verified MIT (Ready)</option>
              <option value="VERIFIED_MIT_REFERENCE">Verified MIT (Reference)</option>
              <option value="VERIFIED_CATALOGUE">Catalogues</option>
              <option value="LICENSE_REVIEW_REQUIRED">License Review Required</option>
              <option value="NOT_FOUND">404 Not Found</option>
            </select>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {curated.map((r) => {
            const [owner, repo] = r.fullName.split("/");
            return (
              <article key={r.fullName} className="flex flex-col rounded-xl border border-white/10 bg-foundry-bg p-4">
                <div className="flex items-start justify-between gap-2">
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-display text-[14px] font-bold text-foundry-ink hover:text-foundry-amber break-all"
                  >
                    {r.fullName}
                  </a>
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-amber-300">
                    <Star className="h-3 w-3" /> {r.stars.toLocaleString()}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap gap-1 font-mono text-[10px]">
                  <span className={`rounded border px-1.5 py-0.5 uppercase ${eligibilityBadge(r.auditStatus)}`}>
                    {r.auditStatus.replace(/_/g, " ")}
                  </span>
                  <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-slate-200">{r.license}</span>
                  <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-foundry-teal">{r.language}</span>
                  {r.archived && (
                    <span className="rounded bg-foundry-signal/20 px-1.5 py-0.5 text-rose-200">ARCHIVED</span>
                  )}
                </div>

                <p className="mt-2 text-xs text-slate-300 leading-relaxed">{r.notes}</p>
                <p className="mt-1.5 text-[11px] text-foundry-dim">
                  <strong className="text-foundry-amber">Redev Plan:</strong> {r.redevIdea}
                </p>

                <div className="mt-auto pt-3 flex items-center justify-between gap-2 border-t border-white/[0.06] text-[10px] font-mono text-foundry-dim">
                  <span>SHA: {r.pinnedSha.slice(0, 7)} · {(r.sizeKb / 1024).toFixed(1)} MB</span>
                  {r.auditStatus !== "NOT_FOUND" && owner && repo && (
                    <button
                      type="button"
                      disabled={analyzing === r.fullName}
                      onClick={() => inspectRepo(owner, repo)}
                      className="rounded bg-white/[0.07] px-2 py-1 text-foundry-amber hover:bg-foundry-amber hover:text-foundry-bg transition"
                    >
                      {analyzing === r.fullName ? "Auditing…" : "Live Inspect"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Live GitHub Search Controls */}
      <section className="foundry-card rounded-2xl p-5 sm:p-6">
        <div className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-foundry-amber">
          Search Any Open-Source Game Live on GitHub
        </div>
        <form onSubmit={runSearch} className="grid gap-3 md:grid-cols-[1.6fr_0.8fr_0.8fr_0.7fr_auto]">
          <div>
            <label htmlFor="gh-q" className="mb-1 block font-mono text-[10px] uppercase text-foundry-dim">
              Search Query
            </label>
            <input
              id="gh-q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="2048, platformer, puzzle, phaser…"
              className="w-full rounded-lg border border-white/15 bg-foundry-bg px-3.5 py-2 text-sm text-foundry-ink focus:border-foundry-amber focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="gh-lang" className="mb-1 block font-mono text-[10px] uppercase text-foundry-dim">
              Language
            </label>
            <select
              id="gh-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-foundry-bg px-3 py-2 text-sm text-foundry-ink"
            >
              <option value="">Any Language</option>
              <option value="TypeScript">TypeScript</option>
              <option value="JavaScript">JavaScript</option>
              <option value="GDScript">GDScript</option>
              <option value="C#">C#</option>
            </select>
          </div>
          <div>
            <label htmlFor="gh-lic" className="mb-1 block font-mono text-[10px] uppercase text-foundry-dim">
              License
            </label>
            <select
              id="gh-lic"
              value={license}
              onChange={(e) => setLicense(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-foundry-bg px-3 py-2 text-sm text-foundry-ink"
            >
              <option value="">Any License</option>
              <option value="mit">MIT</option>
              <option value="apache-2.0">Apache-2.0</option>
              <option value="bsd-3-clause">BSD-3-Clause</option>
              <option value="isc">ISC</option>
            </select>
          </div>
          <div>
            <label htmlFor="gh-sort" className="mb-1 block font-mono text-[10px] uppercase text-foundry-dim">
              Sort
            </label>
            <select
              id="gh-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value as "stars" | "updated")}
              className="w-full rounded-lg border border-white/15 bg-foundry-bg px-3 py-2 text-sm text-foundry-ink"
            >
              <option value="stars">Stars</option>
              <option value="updated">Recently Updated</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full md:w-auto items-center justify-center gap-2 rounded-lg bg-foundry-amber px-5 py-2 text-sm font-bold text-foundry-bg hover:brightness-110 disabled:opacity-50"
            >
              <Search className="h-4 w-4" /> {loading ? "Searching…" : "Search GitHub"}
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-4 rounded-lg border border-foundry-signal/40 bg-foundry-signal/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        {totalCount !== null && (
          <div className="mt-4 font-mono text-xs text-foundry-dim">
            Showing {results.length} of {totalCount.toLocaleString()} live GitHub matches
          </div>
        )}

        {results.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((repo) => (
              <article
                key={repo.fullName}
                className="flex flex-col rounded-xl border border-white/10 bg-foundry-bg p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <a
                    href={repo.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-display text-[15px] font-bold text-foundry-ink hover:text-foundry-amber break-all"
                  >
                    {repo.fullName}
                  </a>
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-amber-300">
                    <Star className="h-3 w-3" /> {repo.stars.toLocaleString()}
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-xs text-foundry-muted">{repo.description || "No description."}</p>
                <div className="mt-3 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                  <span className="rounded bg-white/[0.06] px-2 py-0.5 text-foundry-ink">{repo.language}</span>
                  <span className="rounded bg-white/[0.06] px-2 py-0.5 text-foundry-teal">{repo.engineHint}</span>
                  <span className="rounded bg-white/[0.06] px-2 py-0.5 text-amber-200">{repo.licenseSpdx}</span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 pt-3 border-t border-white/[0.06]">
                  <span className={`rounded border px-2 py-0.5 font-mono text-[9px] uppercase ${eligibilityBadge(repo.eligibility)}`}>
                    {repo.eligibility.replace(/_/g, " ")}
                  </span>
                  <button
                    type="button"
                    disabled={analyzing === repo.fullName}
                    onClick={() => inspectRepo(repo.owner, repo.name)}
                    className="rounded-md bg-white/[0.07] px-2.5 py-1 font-mono text-[11px] font-semibold text-foundry-amber hover:bg-foundry-amber hover:text-foundry-bg transition disabled:opacity-40"
                  >
                    {analyzing === repo.fullName ? "Auditing…" : "Analyze"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Repository Analysis Report */}
      {analyzeError && (
        <div className="rounded-xl border border-foundry-signal/40 bg-foundry-signal/10 p-4 text-sm text-rose-200">
          {analyzeError}
        </div>
      )}

      {analysis && (
        <section className="foundry-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-foundry-teal">
                Repository Analysis Report
              </div>
              <h2 className="mt-1 font-poster text-3xl font-bold uppercase text-foundry-ink">
                {analysis.repo.fullName}
              </h2>
              <div className="mt-1 font-mono text-xs text-foundry-dim">
                Pinned SHA: <span className="text-foundry-amber">{analysis.pinnedCommitSha}</span> · Engine:{" "}
                <span className="text-foundry-ink">{analysis.detectedEngine}</span> · Strategy:{" "}
                <span className="uppercase text-foundry-teal">{analysis.recommendedStrategy}</span>
              </div>
            </div>
            <span className={`rounded-md border px-3 py-1.5 font-mono text-xs font-semibold ${eligibilityBadge(analysis.compatibility)}`}>
              {analysis.compatibility.replace(/_/g, " ")}
            </span>
          </div>

          <p className="text-sm text-slate-200">{analysis.compatibilityReason}</p>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/[0.08] bg-foundry-bg p-4 space-y-2">
              <div className="flex items-center gap-2 font-mono text-xs uppercase text-foundry-amber">
                <Scale className="h-4 w-4" /> License Check ({analysis.licenseCheck.spdxId})
              </div>
              <div className="flex items-start gap-2 text-xs text-slate-200">
                {analysis.licenseCheck.eligible ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-foundry-amber" />
                )}
                <span>{analysis.licenseCheck.reason}</span>
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-foundry-bg p-4 space-y-2">
              <div className="flex items-center gap-2 font-mono text-xs uppercase text-foundry-teal">
                <ShieldCheck className="h-4 w-4" /> Security Findings
              </div>
              <ul className="space-y-1 text-xs text-slate-200">
                {analysis.securityFindings.map((f, i) => (
                  <li key={i}>• {f}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/[0.08] bg-foundry-bg p-4">
              <div className="font-mono text-[10px] uppercase text-foundry-dim mb-2">
                Root Files ({analysis.rootFiles.length})
              </div>
              <div className="flex flex-wrap gap-1.5 font-mono text-[11px] text-slate-300">
                {analysis.rootFiles.slice(0, 24).map((f) => (
                  <span key={f} className="rounded bg-white/[0.05] px-2 py-0.5">{f}</span>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-foundry-bg p-4">
              <div className="font-mono text-[10px] uppercase text-foundry-dim mb-2">
                Provenance Record Template
              </div>
              <pre className="max-h-40 overflow-auto font-mono text-[10px] text-teal-200">
                {JSON.stringify(analysis.provenanceTemplate, null, 2)}
              </pre>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
