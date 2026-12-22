import { useEffect, useState } from "react";
import { CheckCircle2, Shield, XCircle } from "lucide-react";
import { useToast } from "../components/Toast";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../lib/api";

export function AdminPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [overview, setOverview] = useState<any | null>(null);
  const [games, setGames] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);

  const load = async () => {
    const [o, g, u] = await Promise.all([
      apiRequest("/api/v1/admin/overview"),
      apiRequest<{ games: any[] }>("/api/v1/admin/moderation"),
      apiRequest<{ users: any[] }>("/api/v1/admin/users"),
    ]);
    setOverview(o);
    setGames(g.games);
    setUsers(u.users);
  };

  useEffect(() => {
    if (user?.role === "admin") void load();
  }, [user]);

  if (!user || user.role !== "admin") {
    return (
      <div className="mx-auto max-w-lg lab-card rounded-3xl p-8 text-center">
        <Shield className="mx-auto h-8 w-8 text-amber-400" />
        <h1 className="mt-3 font-display text-2xl font-bold text-white">Admin Access Required</h1>
        <p className="mt-2 text-sm text-slate-400">
          This route is strictly role-protected on both server and client.
        </p>
      </div>
    );
  }

  const moderate = async (id: string, decision: "publish" | "reject" | "unpublish") => {
    try {
      await apiRequest(`/api/v1/admin/moderation/${id}`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      toast.push("success", `Game updated: ${decision}`);
      await load();
    } catch (err: any) {
      toast.push("error", err.message);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-amber-400">Role-Protected Console</div>
        <h1 className="mt-1 font-display text-3xl font-bold text-white">Admin & Moderation</h1>
      </div>

      {overview && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Users", val: overview.counts.users },
            { label: "Engine Sessions", val: overview.counts.sessions },
            { label: "Pending Moderation", val: overview.counts.pendingReviews },
            { label: "API Errors / Disconnects", val: `${overview.metrics.apiErrorsTotal} / ${overview.metrics.multiplayerDisconnectsTotal}` },
          ].map((c) => (
            <div key={c.label} className="lab-card rounded-2xl p-4">
              <div className="font-mono text-[11px] uppercase text-slate-400">{c.label}</div>
              <div className="mt-1 font-display text-2xl font-bold text-white">{c.val}</div>
            </div>
          ))}
        </div>
      )}

      <section className="lab-card rounded-2xl p-6">
        <h2 className="font-display text-lg font-bold text-white">Studio Moderation Queue</h2>
        <div className="mt-4 space-y-2.5">
          {games.length === 0 ? (
            <p className="text-sm text-slate-500">No custom Studio games submitted yet.</p>
          ) : (
            games.map((g) => (
              <div key={g.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <div>
                  <div className="font-semibold text-white">{g.title} <span className="font-mono text-xs text-slate-500">v{g.version}</span></div>
                  <div className="font-mono text-xs text-slate-400">by @{g.authorUsername} · status: <span className="text-cyan-300">{g.status}</span></div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => void moderate(g.id, "publish")}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Publish
                  </button>
                  <button
                    onClick={() => void moderate(g.id, "reject")}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/30"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="lab-card rounded-2xl p-6 overflow-x-auto">
        <h2 className="font-display text-lg font-bold text-white">Registered Users ({users.length})</h2>
        <table className="mt-3 w-full text-left text-xs">
          <thead className="border-b border-white/10 font-mono uppercase text-slate-400">
            <tr>
              <th className="py-2 pr-4">User</th>
              <th className="py-2 pr-4">Email</th>
              <th className="py-2 pr-4">Role</th>
              <th className="py-2 text-right">Points</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t border-white/5">
                <td className="py-2 pr-4 text-white">{u.displayName} (@{u.username})</td>
                <td className="py-2 pr-4 font-mono text-slate-400">{u.email}</td>
                <td className="py-2 pr-4 font-mono uppercase text-amber-300">{u.role}</td>
                <td className="py-2 text-right font-mono text-cyan-300">{u.totalPoints}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
