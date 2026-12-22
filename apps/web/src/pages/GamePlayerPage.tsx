import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, BookOpen, Pause, Play, RotateCcw, X } from "lucide-react";
import { GameRuntimeRenderer } from "../components/GameRenderers";
import { useToast } from "../components/Toast";
import { useAuth } from "../context/AuthContext";
import { apiRequest, type GameManifestUI, type SessionSnapshotUI } from "../lib/api";

export function GamePlayerPage() {
  const { slug, sessionId } = useParams();
  const [search] = useSearchParams();
  const difficulty = (search.get("difficulty") ?? "medium") as "easy" | "medium" | "hard";
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [session, setSession] = useState<SessionSnapshotUI | null>(null);
  const [manifest, setManifest] = useState<GameManifestUI | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const pendingCreateRef = useRef<{
    key: string;
    promise: Promise<{ session: SessionSnapshotUI }>;
  } | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    const init = async () => {
      setLoading(true);
      setError("");
      try {
        if (sessionId) {
          const res = await apiRequest<{ session: SessionSnapshotUI }>(`/api/v1/sessions/${sessionId}`);
          if (!cancelled) setSession(res.session);
        } else if (slug) {
          const key = `${slug}:${difficulty}`;
          if (!pendingCreateRef.current || pendingCreateRef.current.key !== key) {
            pendingCreateRef.current = {
              key,
              promise: apiRequest<{ session: SessionSnapshotUI }>("/api/v1/sessions", {
                method: "POST",
                body: JSON.stringify({ gameSlug: slug, difficulty }),
              }),
            };
          }
          const res = await pendingCreateRef.current.promise;
          if (!cancelled) {
            pendingCreateRef.current = null;
            setSession(res.session);
            navigate(`/play/session/${res.session.sessionId}`, { replace: true });
          }
        }
      } catch (err: any) {
        if (!cancelled) {
          pendingCreateRef.current = null;
          setError(err.message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void init();
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, slug, sessionId, difficulty, navigate]);

  useEffect(() => {
    if (!session?.gameSlug) return;
    apiRequest<{ game: GameManifestUI }>(`/api/v1/games/${session.gameSlug}`)
      .then((d) => setManifest(d.game))
      .catch(() => {});
  }, [session?.gameSlug]);

  const handleAction = useCallback(
    async (action: unknown) => {
      if (!session) return;
      setSubmitting(true);
      try {
        const res = await apiRequest<{
          session: SessionSnapshotUI;
          unlockedAchievements?: Array<{ title: string }>;
        }>(`/api/v1/sessions/${session.sessionId}/action`, {
          method: "POST",
          body: JSON.stringify({ action }),
        });
        setSession(res.session);
        if (res.unlockedAchievements?.length) {
          for (const a of res.unlockedAchievements) {
            toast.push("achievement", `Achievement Unlocked: ${a.title}`);
          }
        }
      } catch (err: any) {
        toast.push("error", err.message);
      } finally {
        setSubmitting(false);
      }
    },
    [session, toast]
  );

  const handlePauseToggle = async () => {
    if (!session) return;
    try {
      const action = session.status === "paused" ? "resume" : "pause";
      const res = await apiRequest<{ session: SessionSnapshotUI }>(`/api/v1/sessions/${session.sessionId}/${action}`, {
        method: "POST",
      });
      setSession(res.session);
      toast.push("info", action === "pause" ? "Progress saved & paused." : "Session resumed.");
    } catch (err: any) {
      toast.push("error", err.message);
    }
  };

  const handleRestart = async () => {
    if (!session) return;
    try {
      const res = await apiRequest<{ session: SessionSnapshotUI }>(`/api/v1/sessions/${session.sessionId}/restart`, {
        method: "POST",
      });
      setSession(res.session);
      toast.push("info", "New run started.");
    } catch (err: any) {
      toast.push("error", err.message);
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-md foundry-card rounded-2xl p-8 text-center my-10">
        <h1 className="font-poster text-3xl font-bold uppercase text-foundry-ink">Sign in to play</h1>
        <p className="mt-2 text-sm text-foundry-muted">
          Your progress, scores, and achievements are validated and saved server-side.
        </p>
        <Link
          to="/auth"
          className="mt-6 inline-block rounded-lg bg-foundry-amber px-6 py-2.5 text-sm font-bold text-foundry-bg hover:brightness-110"
        >
          Sign In / Create Account
        </Link>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="py-20 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-foundry-amber" />
        <p className="mt-4 font-mono text-xs uppercase tracking-widest text-foundry-muted">Booting game session…</p>
      </div>
    );
  }

  if (error || !session) {
    return <div className="foundry-card rounded-xl p-8 text-foundry-signal">{error || "Session unavailable."}</div>;
  }

  const accent = manifest?.accentColor ?? "#E8A33D";

  return (
    <div className="space-y-4">
      {/* Slim Game Theater HUD Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-foundry-surface px-4 py-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to={manifest ? `/games/${manifest.slug}` : "/explore"}
            aria-label="Back to game details"
            className="rounded-md border border-white/10 p-1.5 text-foundry-muted hover:border-white/25 hover:text-foundry-ink"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <span className="h-5 w-1 rounded-full shrink-0" style={{ backgroundColor: accent }} />
          <div className="min-w-0">
            <h1 className="truncate font-display text-base font-bold text-foundry-ink leading-tight">
              {manifest?.title ?? session.gameSlug.replace(/-/g, " ")}
            </h1>
            <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-dim">
              {session.difficulty} · rev {session.revision} · {session.status}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {manifest?.instructions?.length ? (
            <button
              onClick={() => setRulesOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
                rulesOpen
                  ? "border-foundry-amber/50 bg-foundry-amber/15 text-foundry-amber"
                  : "border-white/10 bg-white/[0.03] text-foundry-muted hover:text-foundry-ink"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" /> Rules
            </button>
          ) : null}
          {session.outcome.status === "ongoing" && (
            <button
              onClick={handlePauseToggle}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-foundry-muted hover:text-foundry-ink"
            >
              {session.status === "paused" ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{session.status === "paused" ? "Resume" : "Save & Pause"}</span>
            </button>
          )}
          <button
            onClick={handleRestart}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-foundry-muted hover:border-foundry-amber/50 hover:text-foundry-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Restart</span>
          </button>
        </div>
      </div>

      {/* Collapsible Rules Drawer */}
      {rulesOpen && manifest && (
        <div className="foundry-card rounded-xl p-4 relative">
          <button
            onClick={() => setRulesOpen(false)}
            aria-label="Close rules"
            className="absolute right-3 top-3 rounded p-1 text-foundry-dim hover:text-foundry-ink"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="font-mono text-[11px] uppercase tracking-wider text-foundry-amber">Quick Rules</div>
          <ol className="mt-2 grid gap-1.5 sm:grid-cols-2 text-xs text-foundry-muted pr-6">
            {manifest.instructions.map((ins, i) => (
              <li key={i} className="flex gap-2">
                <span className="font-mono text-foundry-amber">{i + 1}.</span>
                <span>{ins}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {session.status === "paused" ? (
        <div className="foundry-card rounded-2xl p-12 text-center">
          <h2 className="font-poster text-3xl font-bold uppercase text-foundry-ink">Session Paused & Saved</h2>
          <p className="mt-2 text-sm text-foundry-muted">
            Your exact state is persisted on the server. Resume now or later from your Profile.
          </p>
          <button
            onClick={handlePauseToggle}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-foundry-amber px-5 py-2.5 text-sm font-bold text-foundry-bg"
          >
            <Play className="h-4 w-4 fill-current" /> Resume Session
          </button>
        </div>
      ) : (
        <GameRuntimeRenderer
          session={session}
          myPlayerId={user!.id}
          submitting={submitting}
          onAction={handleAction}
          onRestart={handleRestart}
        />
      )}
    </div>
  );
}
