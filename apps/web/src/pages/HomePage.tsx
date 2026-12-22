import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Clock,
  MessageSquare,
  Play,
  RotateCw,
  Users,
  Wrench,
} from "lucide-react";
import { GameArtwork, GameCard } from "../components/GameArtwork";
import { useAuth } from "../context/AuthContext";
import { apiRequest, type GameManifestUI } from "../lib/api";

const FEATURED_SLUGS = ["storyverse", "escape-protocol", "infinite-cards", "code-dungeon", "word-wars"];

export function HomePage() {
  const { user } = useAuth();
  const [games, setGames] = useState<GameManifestUI[]>([]);
  const [activeSlug, setActiveSlug] = useState("storyverse");
  const [sessions, setSessions] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);

  useEffect(() => {
    apiRequest<{ games: GameManifestUI[] }>("/api/v1/games")
      .then((d) => setGames(d.games))
      .catch(() => {});
    apiRequest<{ rooms: any[] }>("/api/v1/multiplayer/rooms")
      .then((d) => setRooms(d.rooms))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) {
      setSessions([]);
      return;
    }
    apiRequest<{ sessions: any[] }>("/api/v1/sessions")
      .then((d) => setSessions(d.sessions.filter((s) => s.status === "active" || s.status === "paused").slice(0, 4)))
      .catch(() => {});
  }, [user]);

  const featuredList = useMemo(() => {
    const picked = FEATURED_SLUGS.map((slug) => games.find((g) => g.slug === slug)).filter(
      (g): g is GameManifestUI => Boolean(g)
    );
    return picked.length ? picked : games.slice(0, 5);
  }, [games]);

  const activeGame = featuredList.find((g) => g.slug === activeSlug) ?? featuredList[0];

  const bySlugs = (slugs: string[]) =>
    slugs.map((s) => games.find((g) => g.slug === s)).filter((g): g is GameManifestUI => Boolean(g));

  const multiplayerGames = useMemo(
    () => games.filter((g) => g.modes.includes("multiplayer")),
    [games]
  );

  return (
    <div className="space-y-14">
      {/* Editorial Featured Showcase (real cover artwork, zero neon blob spam) */}
      {activeGame && (
        <section className="grid gap-3 lg:grid-cols-[1fr_290px]">
          <div className="relative min-h-[380px] sm:min-h-[430px] overflow-hidden rounded-2xl border border-white/10 bg-foundry-surface">
            <GameArtwork
              artworkKey={activeGame.artworkKey}
              accent={activeGame.accentColor}
              secondary={activeGame.secondaryColor}
              title={activeGame.title}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-[#0B0D10] via-[#0B0D10]/55 to-transparent"
              aria-hidden="true"
            />
            <div
              className="absolute inset-0 bg-gradient-to-r from-[#0B0D10]/90 via-[#0B0D10]/35 to-transparent"
              aria-hidden="true"
            />

            <div className="relative flex h-full flex-col justify-end p-6 sm:p-10 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em]">
                <span
                  className="rounded px-2 py-0.5 font-bold text-slate-950"
                  style={{ backgroundColor: activeGame.accentColor }}
                >
                  Featured · {activeGame.category}
                </span>
                <span className="text-foundry-muted inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" /> {activeGame.estimatedMinutes} min
                </span>
                <span className="text-foundry-muted inline-flex items-center gap-1">
                  <Users className="h-3 w-3" />
                  {activeGame.maxPlayers > 1 ? `1–${activeGame.maxPlayers} players` : "Solo"}
                </span>
              </div>

              <h1 className="mt-3 font-poster text-4xl sm:text-6xl font-extrabold uppercase tracking-tight text-foundry-ink leading-[0.95]">
                {activeGame.title}
              </h1>
              <p className="mt-3 text-sm sm:text-base text-slate-200/90 leading-relaxed line-clamp-3">
                {activeGame.description}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to={`/play/${activeGame.slug}`}
                  className="inline-flex items-center gap-2 rounded-lg bg-foundry-amber px-5 py-2.5 text-sm font-bold text-foundry-bg transition hover:brightness-110"
                >
                  <Play className="h-4 w-4 fill-current" /> Play Now
                </Link>
                <Link
                  to={`/games/${activeGame.slug}`}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/[0.06] px-4 py-2.5 text-sm font-semibold text-foundry-ink backdrop-blur-sm transition hover:bg-white/[0.12]"
                >
                  Game Details <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>

          {/* Right Quick-Switch Rail */}
          <div className="no-scrollbar flex flex-row gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
            {featuredList.map((g) => {
              const selected = g.slug === activeGame.slug;
              return (
                <button
                  key={g.slug}
                  type="button"
                  onClick={() => setActiveSlug(g.slug)}
                  className={`flex min-w-[200px] lg:min-w-0 flex-1 items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                    selected
                      ? "border-foundry-amber/70 bg-foundry-elevated"
                      : "border-white/[0.07] bg-foundry-surface hover:border-white/20 hover:bg-foundry-panel"
                  }`}
                >
                  <div className="h-12 w-20 shrink-0 overflow-hidden rounded-md bg-foundry-bg">
                    <GameArtwork artworkKey={g.artworkKey} accent={g.accentColor} secondary={g.secondaryColor} title={g.title} />
                  </div>
                  <div className="min-w-0">
                    <div className={`truncate font-display text-sm font-bold ${selected ? "text-foundry-amber" : "text-foundry-ink"}`}>
                      {g.title}
                    </div>
                    <div className="truncate font-mono text-[10px] uppercase text-foundry-dim">
                      {g.category} · {g.estimatedMinutes}m
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Continue Playing (Real Saved Sessions) */}
      {sessions.length > 0 && (
        <section>
          <div className="flex items-end justify-between gap-4 border-b border-white/[0.08] pb-3">
            <h2 className="font-poster text-2xl font-bold uppercase tracking-wide text-foundry-ink">
              Continue Playing
            </h2>
            <Link to="/profile" className="text-xs font-mono uppercase text-foundry-amber hover:underline">
              All Sessions →
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {sessions.map((s) => (
              <Link
                key={s.sessionId}
                to={`/play/session/${s.sessionId}`}
                className="foundry-card-interactive flex items-center justify-between gap-3 rounded-xl p-4"
              >
                <div className="min-w-0">
                  <div className="truncate font-display text-sm font-bold capitalize text-foundry-ink">
                    {s.gameSlug.replace(/-/g, " ")}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-foundry-dim">
                    {s.difficulty} · {s.status} · {s.score} pts
                  </div>
                </div>
                <RotateCw className="h-4 w-4 shrink-0 text-foundry-amber" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Genre Shelf 1: Logic, Code & Mind */}
      <section>
        <div className="flex items-end justify-between gap-4 border-b border-white/[0.08] pb-3">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-foundry-teal">
              Curated Shelf
            </div>
            <h2 className="mt-0.5 font-poster text-3xl font-bold uppercase tracking-wide text-foundry-ink">
              Logic, Code & Deduction
            </h2>
          </div>
          <Link to="/explore?category=puzzle" className="text-xs font-mono uppercase text-foundry-muted hover:text-foundry-ink">
            Browse Puzzles →
          </Link>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {bySlugs(["code-dungeon", "timeloop", "brain-circuit", "mystery-grid"]).map((g) => (
            <GameCard key={g.slug} game={g} />
          ))}
        </div>
      </section>

      {/* Genre Shelf 2: Narrative, Strategy & Exploration */}
      <section>
        <div className="flex items-end justify-between gap-4 border-b border-white/[0.08] pb-3">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-foundry-amber">
              Worlds & Cases
            </div>
            <h2 className="mt-0.5 font-poster text-3xl font-bold uppercase tracking-wide text-foundry-ink">
              Stories, Realms & Investigations
            </h2>
          </div>
          <Link to="/explore" className="text-xs font-mono uppercase text-foundry-muted hover:text-foundry-ink">
            Full Library →
          </Link>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {bySlugs(["storyverse", "pixel-quest", "kingdom-builder", "echo-detective"]).map((g) => (
            <GameCard key={g.slug} game={g} />
          ))}
        </div>
      </section>

      {/* Multiplayer Arena Feature Strip */}
      <section className="rounded-2xl border border-white/10 bg-foundry-surface p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-foundry-signal">
              Live Socket.IO Rooms
            </div>
            <h2 className="mt-0.5 font-poster text-3xl font-bold uppercase tracking-wide text-foundry-ink">
              Multiplayer & Co-op Arena
            </h2>
            <p className="mt-1 max-w-xl text-sm text-foundry-muted">
              Server-authoritative duels and cooperative escapes with invite codes and reconnection tokens.
              {rooms.length > 0 ? ` ${rooms.length} public room(s) open now.` : " Host a room and share the code."}
            </p>
          </div>
          <Link
            to="/multiplayer"
            className="inline-flex items-center gap-2 rounded-lg bg-foundry-signal px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-110"
          >
            <Users className="h-4 w-4" /> Enter Arena
          </Link>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {multiplayerGames.map((g) => (
            <GameCard key={g.slug} game={g} />
          ))}
        </div>
      </section>

      {/* Bottom Split: Infinite Cards + Studio + SMS Heritage */}
      <section className="grid gap-4 lg:grid-cols-3">
        {bySlugs(["infinite-cards", "classic-hangman"]).map((g) => (
          <GameCard key={g.slug} game={g} />
        ))}

        <div className="foundry-card flex flex-col justify-between rounded-xl p-6 bg-[#14171D]">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-foundry-amber">
              <Wrench className="h-3.5 w-3.5" /> Build on the Engine
            </div>
            <h3 className="mt-2 font-poster text-3xl font-bold uppercase tracking-wide text-foundry-ink leading-tight">
              Game Studio & SMS Heritage
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-foundry-muted">
              Create declarative story, trivia, and Hangman packages with live engine previews and admin moderation —
              or test text commands through the <span className="text-foundry-ink">sms-gaming</span> inspired Messaging Bridge.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link
              to="/studio"
              className="inline-flex items-center gap-1.5 rounded-lg bg-foundry-amber px-4 py-2 text-xs font-bold uppercase tracking-wider text-foundry-bg hover:brightness-110"
            >
              Open Studio
            </Link>
            <Link
              to="/developer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-semibold text-foundry-ink hover:bg-white/5"
            >
              <MessageSquare className="h-3.5 w-3.5" /> SMS Sandbox
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
