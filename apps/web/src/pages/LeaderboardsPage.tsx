import { useEffect, useState } from "react";
import { Award, Trophy } from "lucide-react";
import { apiRequest } from "../lib/api";

export function LeaderboardsPage() {
  const [entries, setEntries] = useState<any[]>([]);
  const [achievements, setAchievements] = useState<any[]>([]);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    const q = filter ? `?gameSlug=${filter}` : "";
    apiRequest<{ entries: any[] }>(`/api/v1/leaderboards${q}`).then((d) => setEntries(d.entries));
    apiRequest<{ achievements: any[] }>("/api/v1/achievements").then((d) => setAchievements(d.achievements));
  }, [filter]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="font-mono text-xs uppercase tracking-[0.2em] text-amber-400">Global Telemetry</div>
          <h1 className="mt-1 font-display text-3xl font-bold text-white">Leaderboards & Achievements</h1>
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="rounded-xl border border-white/10 bg-lab-panel px-3 py-2 text-sm text-slate-200"
        >
          <option value="">All Games</option>
          <option value="storyverse">StoryVerse</option>
          <option value="mystery-grid">Mystery Grid</option>
          <option value="word-wars">Word Wars</option>
          <option value="classic-hangman">Classic Hangman</option>
          <option value="brain-circuit">Brain Circuit</option>
          <option value="timeloop">TimeLoop</option>
          <option value="code-dungeon">Code Dungeon</option>
          <option value="pixel-quest">Pixel Quest</option>
          <option value="kingdom-builder">Kingdom Builder</option>
          <option value="echo-detective">Echo Detective</option>
          <option value="escape-protocol">Escape Protocol</option>
          <option value="infinite-cards">Infinite Cards</option>
          <option value="quiz-arena">Quiz Arena</option>
          <option value="fusion-2048">Fusion 2048 (Remix)</option>
          <option value="nexus-arena">PLAYFORGE NEXUS</option>
          <option value="nexus-frontier">NEXUS FRONTIER</option>
          <option value="nexus-frontier-3d">NEXUS FRONTIER 3D</option>
        </select>
      </div>

      <div className="lab-card overflow-x-auto rounded-2xl">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-white/10 bg-white/[0.02] font-mono text-xs uppercase text-slate-400">
            <tr>
              <th className="px-5 py-3">Rank</th>
              <th className="px-5 py-3">Player</th>
              <th className="px-5 py-3">Game</th>
              <th className="px-5 py-3">Difficulty</th>
              <th className="px-5 py-3 text-right">Score</th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center text-slate-500">
                  No completed runs recorded yet. Play a game to claim #1!
                </td>
              </tr>
            ) : (
              entries.map((e, i) => (
                <tr key={e.id} className="border-t border-white/5 hover:bg-white/[0.02]">
                  <td className="px-5 py-3 font-mono text-xs text-slate-400">#{i + 1}</td>
                  <td className="px-5 py-3 font-medium text-white">
                    {e.displayName} <span className="font-mono text-xs text-slate-500">@{e.username}</span>
                  </td>
                  <td className="px-5 py-3 text-cyan-300 capitalize">{e.gameSlug.replace(/-/g, " ")}</td>
                  <td className="px-5 py-3 font-mono text-xs uppercase text-slate-400">{e.difficulty}</td>
                  <td className="px-5 py-3 text-right font-mono font-bold text-amber-300">{e.score}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <section>
        <h2 className="flex items-center gap-2 font-display text-xl font-bold text-white">
          <Award className="h-5 w-5 text-violet-400" /> Achievement Catalog
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {achievements.map((a) => (
            <div key={a.id} className="lab-card rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <Trophy className="h-4 w-4 text-amber-300" />
                <span className="font-mono text-[10px] uppercase text-violet-300">{a.rarity} · {a.points} pts</span>
              </div>
              <div className="mt-2 font-display font-bold text-white">{a.title}</div>
              <p className="mt-1 text-xs text-slate-400">{a.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
