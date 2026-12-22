import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Award, Play, Trophy, User, Wrench } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../lib/api";

export function ProfilePage() {
  const { user, loading: authLoading } = useAuth();
  const [data, setData] = useState<any | null>(null);

  useEffect(() => {
    if (!user) return;
    apiRequest("/api/v1/profile").then(setData).catch(() => {});
  }, [user]);

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-lg lab-card rounded-3xl p-8 text-center">
        <User className="mx-auto h-8 w-8 text-cyan-400" />
        <h1 className="mt-3 font-display text-2xl font-bold text-white">Sign in to view your profile</h1>
        <Link to="/auth" className="mt-5 inline-block rounded-xl bg-cyan-400 px-6 py-2.5 text-sm font-semibold text-slate-950">
          Sign In
        </Link>
      </div>
    );
  }

  if (!data) return <div className="py-16 text-center font-mono text-sm text-slate-400">Loading player profile…</div>;

  const unlockedSet = new Set(data.achievements.map((a: any) => a.achievementId));

  return (
    <div className="space-y-8">
      <div className="lab-card flex flex-wrap items-center justify-between gap-6 rounded-3xl p-7">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-400/40 bg-cyan-400/15 font-display text-2xl font-bold text-cyan-200">
            {data.profile.displayName.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-white">{data.profile.displayName}</h1>
            <div className="font-mono text-xs text-slate-400">@{data.user.username} · role: {data.user.role}</div>
            {data.profile.bio && <p className="mt-1 text-sm text-slate-300">{data.profile.bio}</p>}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <div className="font-display text-2xl font-bold text-cyan-300">{data.profile.totalPoints}</div>
            <div className="font-mono text-[10px] uppercase text-slate-500">Points</div>
          </div>
          <div>
            <div className="font-display text-2xl font-bold text-white">{data.profile.gamesPlayed}</div>
            <div className="font-mono text-[10px] uppercase text-slate-500">Played</div>
          </div>
          <div>
            <div className="font-display text-2xl font-bold text-amber-300">{data.achievements.length}</div>
            <div className="font-mono text-[10px] uppercase text-slate-500">Badges</div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="lab-card rounded-2xl p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <Play className="h-4 w-4 text-cyan-400" /> Saved & Recent Sessions
          </h2>
          <div className="mt-4 space-y-2">
            {data.sessions.length === 0 ? (
              <p className="text-sm text-slate-500">No sessions yet. Start playing!</p>
            ) : (
              data.sessions.map((s: any) => (
                <Link
                  key={s.sessionId}
                  to={`/play/session/${s.sessionId}`}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-sm hover:border-cyan-400/40"
                >
                  <div>
                    <div className="font-medium text-white capitalize">{s.gameSlug.replace(/-/g, " ")}</div>
                    <div className="font-mono text-[11px] text-slate-500">{s.difficulty} · {s.status}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-bold text-cyan-300">{s.score} pts</div>
                    <div className="font-mono text-[10px] uppercase text-slate-400">
                      {s.status === "paused" || s.status === "active" ? "Resume →" : s.outcomeStatus}
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>

        <section className="lab-card rounded-2xl p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <Award className="h-4 w-4 text-amber-400" /> Achievements ({unlockedSet.size}/{data.allAchievements.length})
          </h2>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {data.allAchievements.map((a: any) => {
              const unlocked = unlockedSet.has(a.id);
              return (
                <div
                  key={a.id}
                  className={`rounded-xl border p-3 text-xs ${
                    unlocked
                      ? "border-amber-400/40 bg-amber-400/10 text-amber-100"
                      : "border-white/5 bg-white/[0.02] text-slate-500"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Trophy className="h-3.5 w-3.5" /> {a.title}
                  </div>
                  <p className="mt-1 opacity-80">{a.description}</p>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {data.createdGames.length > 0 && (
        <section className="lab-card rounded-2xl p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <Wrench className="h-4 w-4 text-violet-400" /> Your Studio Games
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.createdGames.map((g: any) => (
              <Link key={g.id} to="/studio" className="rounded-xl border border-white/10 bg-white/[0.02] p-4 hover:border-violet-400/40">
                <div className="font-semibold text-white">{g.title}</div>
                <div className="mt-1 font-mono text-xs text-slate-400">v{g.version} · {g.status} · {g.playsCount} plays</div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
