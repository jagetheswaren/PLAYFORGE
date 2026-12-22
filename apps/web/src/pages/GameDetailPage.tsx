import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Clock, MessageSquare, Play, Star, Trophy, Users } from "lucide-react";
import { GameArtwork } from "../components/GameArtwork";
import { useToast } from "../components/Toast";
import { useAuth } from "../context/AuthContext";
import { apiRequest, type GameManifestUI } from "../lib/api";

export function GameDetailPage() {
  const { slug } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [game, setGame] = useState<GameManifestUI | null>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [avgRating, setAvgRating] = useState<number | null>(null);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!slug) return;
    apiRequest(`/api/v1/games/${slug}`)
      .then((d) => {
        setGame(d.game);
        setReviews(d.reviews);
        setAvgRating(d.avgRating);
        setLeaderboard(d.leaderboard);
      })
      .catch((e) => setError(e.message));
  }, [slug]);

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate("/auth");
      return;
    }
    try {
      const res = await apiRequest(`/api/v1/games/${slug}/reviews`, {
        method: "POST",
        body: JSON.stringify({ rating, comment }),
      });
      setReviews(res.reviews);
      setComment("");
      toast.push("success", "Review published!");
    } catch (err: any) {
      toast.push("error", err.message);
    }
  };

  if (error) return <div className="foundry-card rounded-xl p-8 text-foundry-signal">{error}</div>;
  if (!game) return <div className="h-80 animate-pulse rounded-2xl bg-foundry-surface" />;

  return (
    <div className="space-y-8">
      <Link to="/explore" className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-foundry-muted hover:text-foundry-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Library
      </Link>

      {/* Full-bleed Game Identity Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-foundry-surface">
        <div className="relative h-72 sm:h-96 w-full">
          <GameArtwork
            artworkKey={game.artworkKey}
            accent={game.accentColor}
            secondary={game.secondaryColor}
            title={game.title}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D10] via-[#0B0D10]/55 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase">
                <span className="rounded px-2 py-0.5 font-bold text-slate-950" style={{ backgroundColor: game.accentColor }}>
                  {game.category}
                </span>
                {avgRating !== null && (
                  <span className="inline-flex items-center gap-1 text-foundry-amber">
                    <Star className="h-3.5 w-3.5 fill-current" /> {avgRating} ({reviews.length})
                  </span>
                )}
                <span className="text-foundry-muted">v{game.version} · {game.author}</span>
              </div>
              <h1 className="mt-2 font-poster text-4xl sm:text-6xl font-extrabold uppercase tracking-tight text-foundry-ink leading-[0.95]">
                {game.title}
              </h1>
              <p className="mt-2.5 text-sm sm:text-base text-slate-200/90">{game.tagline}</p>
            </div>

            <div className="flex shrink-0 flex-wrap gap-2.5">
              <button
                onClick={() => navigate(`/play/${game.slug}?difficulty=${difficulty}`)}
                className="inline-flex items-center gap-2 rounded-lg bg-foundry-amber px-6 py-3 text-sm font-bold text-foundry-bg transition hover:brightness-110"
              >
                <Play className="h-4 w-4 fill-current" /> Start Game
              </button>
              {game.modes.includes("multiplayer") && (
                <Link
                  to={`/multiplayer?game=${game.slug}`}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-[#0B0D10]/70 px-4 py-3 text-sm font-semibold text-foundry-ink backdrop-blur hover:bg-white/10"
                >
                  <Users className="h-4 w-4" /> Host Room
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="foundry-card rounded-xl p-6">
            <h2 className="font-poster text-2xl font-bold uppercase tracking-wide text-foundry-ink">Overview</h2>
            <p className="mt-3 text-sm leading-relaxed text-foundry-muted">{game.description}</p>

            <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-white/[0.08] pt-5 text-xs">
              <div>
                <div className="font-mono uppercase text-foundry-dim">Players</div>
                <div className="mt-1 font-semibold text-foundry-ink inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-foundry-amber" /> {game.maxPlayers > 1 ? `1–${game.maxPlayers}` : "Solo"}
                </div>
              </div>
              <div>
                <div className="font-mono uppercase text-foundry-dim">Session</div>
                <div className="mt-1 font-semibold text-foundry-ink inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-foundry-teal" /> ~{game.estimatedMinutes} min
                </div>
              </div>
              <div>
                <div className="font-mono uppercase text-foundry-dim">Modes</div>
                <div className="mt-1 font-semibold text-foundry-ink capitalize">{game.modes.join(", ")}</div>
              </div>
              <div>
                <div className="font-mono uppercase text-foundry-dim">SMS Ready</div>
                <div className="mt-1 font-semibold text-foundry-ink inline-flex items-center gap-1">
                  <MessageSquare className="h-3.5 w-3.5 text-foundry-amber" />
                  {game.capabilities.includes("sms-commands") ? "Yes" : "Web Only"}
                </div>
              </div>
            </div>
          </div>

          <div className="foundry-card rounded-xl p-6">
            <h2 className="font-poster text-2xl font-bold uppercase tracking-wide text-foundry-ink">Rules & Controls</h2>
            <ol className="mt-4 space-y-2.5 text-sm text-foundry-muted">
              {game.instructions.map((line, i) => (
                <li key={i} className="flex gap-3">
                  <span className="font-mono text-xs font-bold text-foundry-amber">0{i + 1}</span>
                  <span>{line}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="foundry-card rounded-xl p-6">
            <h2 className="font-poster text-2xl font-bold uppercase tracking-wide text-foundry-ink">Player Reviews</h2>
            <form onSubmit={submitReview} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="rounded-lg border border-white/10 bg-foundry-bg px-3 py-2 text-sm text-foundry-amber"
              >
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>{r} ★</option>
                ))}
              </select>
              <input
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Write a concise review…"
                className="flex-1 rounded-lg border border-white/10 bg-foundry-bg px-3.5 py-2 text-sm text-foundry-ink focus:border-foundry-amber focus:outline-none"
              />
              <button
                type="submit"
                disabled={comment.trim().length < 2}
                className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold text-foundry-ink hover:bg-white/15 disabled:opacity-40"
              >
                {user ? "Post" : "Sign in to Post"}
              </button>
            </form>
            <div className="mt-5 space-y-2.5">
              {reviews.length === 0 ? (
                <p className="text-sm text-foundry-dim">No reviews posted yet.</p>
              ) : (
                reviews.map((r) => (
                  <div key={r.id} className="rounded-lg border border-white/[0.06] bg-foundry-bg/60 p-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-foundry-ink">{r.username}</span>
                      <span className="font-mono text-foundry-amber">{"★".repeat(r.rating)}</span>
                    </div>
                    <p className="mt-1 text-sm text-foundry-muted">{r.comment}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <aside className="space-y-5">
          <div className="foundry-card rounded-xl p-5">
            <div className="font-mono text-[11px] uppercase tracking-wider text-foundry-dim">Select Difficulty</div>
            <div className="mt-2.5 grid grid-cols-3 gap-1.5">
              {game.difficulties.map((d) => (
                <button
                  key={d}
                  onClick={() => setDifficulty(d)}
                  className={`rounded-lg border py-2 text-xs font-bold uppercase transition ${
                    difficulty === d
                      ? "border-foundry-amber bg-foundry-amber/15 text-foundry-amber"
                      : "border-white/10 bg-foundry-bg text-foundry-muted hover:text-foundry-ink"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {game.capabilities.map((cap) => (
                <span key={cap} className="rounded border border-white/[0.08] bg-foundry-bg px-2 py-0.5 font-mono text-[10px] text-foundry-muted">
                  {cap}
                </span>
              ))}
            </div>
          </div>

          <div className="foundry-card rounded-xl p-5">
            <div className="flex items-center gap-2 font-poster text-xl font-bold uppercase text-foundry-ink">
              <Trophy className="h-4 w-4 text-foundry-amber" /> Top Rankings
            </div>
            <div className="mt-3 space-y-1.5 text-sm">
              {leaderboard.length === 0 ? (
                <p className="text-xs text-foundry-dim">No recorded completions yet.</p>
              ) : (
                leaderboard.slice(0, 8).map((entry, idx) => (
                  <div key={entry.id} className="flex items-center justify-between rounded-lg bg-foundry-bg/70 px-3 py-2">
                    <span className="truncate text-foundry-ink">
                      <span className="mr-2 font-mono text-xs text-foundry-dim">#{idx + 1}</span>
                      {entry.displayName}
                    </span>
                    <span className="font-mono font-bold text-foundry-amber">{entry.score}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
