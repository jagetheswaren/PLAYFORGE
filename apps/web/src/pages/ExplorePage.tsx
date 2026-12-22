import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, SlidersHorizontal } from "lucide-react";
import { GameCard } from "../components/GameArtwork";
import { apiRequest, type GameManifestUI } from "../lib/api";

const CATEGORIES = [
  { id: "", label: "All" },
  { id: "story", label: "Story" },
  { id: "puzzle", label: "Puzzle" },
  { id: "coding", label: "Coding" },
  { id: "mystery", label: "Mystery" },
  { id: "adventure", label: "Adventure" },
  { id: "strategy", label: "Strategy" },
  { id: "cards", label: "Cards" },
  { id: "word", label: "Word" },
  { id: "trivia", label: "Trivia" },
  { id: "classic", label: "Classic" },
];

export function ExplorePage() {
  const [searchParams] = useSearchParams();
  const [games, setGames] = useState<GameManifestUI[]>([]);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState(searchParams.get("category") ?? "");
  const [mode, setMode] = useState("");
  const [sort, setSort] = useState<"title" | "short" | "multiplayer">("title");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (category) params.set("category", category);
    if (mode) params.set("mode", mode);
    setLoading(true);
    apiRequest<{ games: GameManifestUI[] }>(`/api/v1/games?${params.toString()}`)
      .then((d) => setGames(d.games))
      .finally(() => setLoading(false));
  }, [q, category, mode]);

  const sorted = useMemo(() => {
    const copy = [...games];
    if (sort === "short") return copy.sort((a, b) => a.estimatedMinutes - b.estimatedMinutes);
    if (sort === "multiplayer") {
      return copy.sort((a, b) => Number(b.modes.includes("multiplayer")) - Number(a.modes.includes("multiplayer")) || a.title.localeCompare(b.title));
    }
    return copy.sort((a, b) => a.title.localeCompare(b.title));
  }, [games, sort]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-foundry-amber">Game Library</div>
          <h1 className="mt-1 font-poster text-4xl font-extrabold uppercase tracking-wide text-foundry-ink">
            Explore All Titles
          </h1>
        </div>
        <span className="font-mono text-xs text-foundry-dim">{sorted.length} playable module(s)</span>
      </div>

      {/* Category Pill Rail */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.map((c) => {
          const active = category === c.id;
          return (
            <button
              key={c.id || "all"}
              onClick={() => setCategory(c.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? "bg-foundry-amber text-foundry-bg"
                  : "border border-white/10 bg-foundry-surface text-foundry-muted hover:border-white/25 hover:text-foundry-ink"
              }`}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      {/* Search + Mode + Sort Bar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-foundry-dim" />
          <input
            id="explore-search"
            name="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by title, genre, or mechanic…"
            aria-label="Search games"
            className="w-full rounded-lg border border-white/10 bg-foundry-surface py-2.5 pl-10 pr-4 text-sm text-foundry-ink placeholder:text-foundry-dim focus:border-foundry-amber focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-foundry-dim hidden sm:block" />
          <select
            id="explore-mode"
            name="mode"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            aria-label="Filter by mode"
            className="rounded-lg border border-white/10 bg-foundry-surface px-3 py-2.5 text-sm text-foundry-ink focus:border-foundry-amber focus:outline-none"
          >
            <option value="">All Modes</option>
            <option value="single-player">Solo</option>
            <option value="multiplayer">Multiplayer</option>
            <option value="messaging">SMS / Messaging</option>
          </select>
          <select
            id="explore-sort"
            name="sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as any)}
            aria-label="Sort games"
            className="rounded-lg border border-white/10 bg-foundry-surface px-3 py-2.5 text-sm text-foundry-ink focus:border-foundry-amber focus:outline-none"
          >
            <option value="title">Sort: A–Z</option>
            <option value="short">Sort: Shortest</option>
            <option value="multiplayer">Sort: Multiplayer First</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-72 animate-pulse rounded-xl bg-foundry-surface border border-white/[0.06]" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <div className="foundry-card rounded-xl py-16 text-center text-sm text-foundry-muted">
          No games matched those filters. Try clearing your search.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {sorted.map((g) => (
            <GameCard key={g.slug} game={g} />
          ))}
        </div>
      )}
    </div>
  );
}
