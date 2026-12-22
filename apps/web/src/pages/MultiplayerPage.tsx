import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { io, type Socket } from "socket.io-client";
import { Copy, Play, Plus, Users, Wifi, WifiOff } from "lucide-react";
import { GameRuntimeRenderer } from "../components/GameRenderers";
import { useToast } from "../components/Toast";
import { useAuth } from "../context/AuthContext";
import { apiRequest, getSocketUrl, type SessionSnapshotUI } from "../lib/api";

export function MultiplayerPage() {
  const { code: routeCode } = useParams();
  const [search] = useSearchParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [rooms, setRooms] = useState<any[]>([]);
  const [matches, setMatches] = useState<any[]>([]);
  const [joinCode, setJoinCode] = useState("");
  const [title, setTitle] = useState("");
  const [selectedGame, setSelectedGame] = useState(search.get("game") ?? "word-wars");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [roomState, setRoomState] = useState<any | null>(null);
  const [gameState, setGameState] = useState<SessionSnapshotUI | null>(null);
  const [connected, setConnected] = useState(false);
  const [standings, setStandings] = useState<any[] | null>(null);
  const socketRef = useRef<Socket | null>(null);

  const loadLobby = async () => {
    const [r, m] = await Promise.all([
      apiRequest<{ rooms: any[] }>("/api/v1/multiplayer/rooms"),
      apiRequest<{ matches: any[] }>("/api/v1/multiplayer/matches"),
    ]);
    setRooms(r.rooms);
    setMatches(m.matches);
  };

  useEffect(() => {
    if (!routeCode) {
      void loadLobby();
    }
  }, [routeCode]);

  useEffect(() => {
    if (!routeCode || !user) return;
    const socket = io(getSocketUrl(), { withCredentials: true });
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("room:join", { code: routeCode.toUpperCase() });
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("room:state", (rs) => setRoomState(rs));
    socket.on("game:state", (gs) => setGameState(gs));
    socket.on("room:error", (err) => toast.push("error", err.message));
    socket.on("match:completed", (data) => {
      setStandings(data.standings);
      toast.push("success", "Match completed! Standings saved to database.");
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setRoomState(null);
      setGameState(null);
      setStandings(null);
    };
  }, [routeCode, user, toast]);

  const createRoom = async () => {
    if (!user) {
      navigate("/auth");
      return;
    }
    try {
      const res = await apiRequest<{ room: { code: string } }>("/api/v1/multiplayer/rooms", {
        method: "POST",
        body: JSON.stringify({
          gameSlug: selectedGame,
          difficulty,
          title: title.trim() || undefined,
          maxPlayers: 4,
          isPublic: true,
        }),
      });
      navigate(`/multiplayer/${res.room.code}`);
    } catch (err: any) {
      toast.push("error", err.message);
    }
  };

  const copyCode = async (c: string) => {
    await navigator.clipboard.writeText(`${window.location.origin}/multiplayer/${c}`);
    toast.push("info", `Invite link copied for room ${c}!`);
  };

  if (routeCode) {
    if (!user) {
      return (
        <div className="mx-auto max-w-lg lab-card rounded-3xl p-8 text-center">
          <h1 className="font-display text-2xl font-bold text-white">Sign in to join room {routeCode.toUpperCase()}</h1>
          <p className="mt-2 text-sm text-slate-400">Real-time Socket.IO rooms verify authenticated player identity.</p>
          <Link to="/auth" className="mt-5 inline-block rounded-xl bg-cyan-400 px-6 py-2.5 text-sm font-semibold text-slate-950">
            Sign In
          </Link>
        </div>
      );
    }

    const isHost = roomState?.hostId === user.id;
    const myPlayer = roomState?.players?.find((p: any) => p.playerId === user.id);

    return (
      <div className="space-y-6">
        <div className="lab-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs uppercase text-cyan-300">
              {connected ? <Wifi className="h-3.5 w-3.5 text-emerald-400" /> : <WifiOff className="h-3.5 w-3.5 text-rose-400" />}
              <span>{connected ? "Socket.IO Live" : "Reconnecting…"}</span>
              <span>·</span>
              <span>Room {routeCode.toUpperCase()}</span>
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold text-white">
              {roomState?.title ?? "Connecting to arena…"}
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => void copyCode(routeCode.toUpperCase())}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400/40"
            >
              <Copy className="h-3.5 w-3.5" /> Copy Invite Link
            </button>
            <button
              onClick={() => {
                socketRef.current?.emit("room:leave", { code: routeCode.toUpperCase() });
                navigate("/multiplayer");
              }}
              className="rounded-xl border border-rose-500/30 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/10"
            >
              Leave Room
            </button>
          </div>
        </div>

        {!gameState && roomState && (
          <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
            <div className="lab-card rounded-2xl p-6">
              <h2 className="font-display text-lg font-bold text-white">Players ({roomState.players.length}/{roomState.maxPlayers})</h2>
              <div className="mt-4 space-y-2.5">
                {roomState.players.map((p: any) => (
                  <div key={p.playerId} className="flex items-center justify-between rounded-xl border border-white/10 bg-lab-panel px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className={`h-2.5 w-2.5 rounded-full ${p.connected ? "bg-emerald-400" : "bg-slate-600"}`} />
                      <span className="font-medium text-white">{p.displayName}</span>
                      <span className="font-mono text-xs text-slate-500">@{p.username}</span>
                      {roomState.hostId === p.playerId && (
                        <span className="rounded bg-amber-400/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">HOST</span>
                      )}
                    </div>
                    <span className={`font-mono text-xs ${p.ready ? "text-emerald-300" : "text-slate-500"}`}>
                      {p.ready ? "READY" : "WAITING"}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lab-card rounded-2xl p-6 space-y-3">
              <div className="font-mono text-xs uppercase text-slate-400">Match Controls</div>
              <p className="text-xs text-slate-400">
                Real multiplayer requires at least <strong className="text-white">2 authenticated players</strong>. Open a second browser/incognito window with another account and join using code{" "}
                <strong className="font-mono text-cyan-300">{routeCode.toUpperCase()}</strong>.
              </p>
              <button
                onClick={() => socketRef.current?.emit("room:ready", { code: routeCode.toUpperCase(), ready: !myPlayer?.ready })}
                className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
              >
                {myPlayer?.ready ? "Set Not Ready" : "Mark Ready"}
              </button>
              {isHost && (
                <button
                  disabled={roomState.players.length < 2}
                  onClick={() => socketRef.current?.emit("room:start", { code: routeCode.toUpperCase() })}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:opacity-40"
                >
                  <Play className="h-4 w-4 fill-current" /> Start Live Match
                </button>
              )}
            </div>
          </div>
        )}

        {gameState && (
          <GameRuntimeRenderer
            session={gameState}
            myPlayerId={user.id}
            submitting={false}
            onAction={(action) => socketRef.current?.emit("game:action", { code: routeCode.toUpperCase(), action })}
          />
        )}

        {standings && (
          <div className="lab-card rounded-2xl border-amber-400/40 p-6">
            <h3 className="font-display text-lg font-bold text-amber-200">Official Match Standings</h3>
            <div className="mt-3 space-y-2">
              {standings.map((s) => (
                <div key={s.playerId} className="flex justify-between rounded-lg bg-white/5 px-4 py-2 text-sm">
                  <span className="text-white">#{s.rank} {s.displayName} (@{s.username})</span>
                  <span className="font-mono font-bold text-cyan-300">{s.score} pts</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-white/[0.08] pb-5">
        <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-foundry-signal">Live Socket.IO Arena</div>
        <h1 className="mt-1 font-poster text-4xl font-extrabold uppercase tracking-wide text-foundry-ink">Multiplayer Rooms</h1>
        <p className="mt-1 text-sm text-foundry-muted">
          Server-authoritative duels and co-op matches for Word Wars, Quiz Arena, and Escape Protocol with invite codes and reconnect tokens.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="lab-card rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <Plus className="h-5 w-5 text-cyan-400" /> Host a New Room
          </h2>
          <select
            id="mp-game"
            name="game"
            value={selectedGame}
            onChange={(e) => setSelectedGame(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-foundry-bg px-4 py-2.5 text-sm text-foundry-ink focus:border-foundry-amber focus:outline-none"
          >
            <option value="word-wars">Word Wars — Vocabulary Duel</option>
            <option value="quiz-arena">Quiz Arena — Trivia Tournament</option>
            <option value="escape-protocol">Escape Protocol — Co-op Escape Room</option>
          </select>
          <input
            id="mp-title"
            name="roomTitle"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Room name (optional)"
            className="w-full rounded-lg border border-white/10 bg-foundry-bg px-4 py-2.5 text-sm text-foundry-ink focus:border-foundry-amber focus:outline-none"
          />
          <div className="grid grid-cols-3 gap-2">
            {(["easy", "medium", "hard"] as const).map((d) => (
              <button
                key={d}
                onClick={() => setDifficulty(d)}
                className={`rounded-lg border py-2 text-xs font-bold uppercase ${
                  difficulty === d ? "border-foundry-amber bg-foundry-amber/15 text-foundry-amber" : "border-white/10 bg-foundry-bg text-foundry-muted"
                }`}
              >
                {d}
              </button>
            ))}
          </div>
          <button
            onClick={() => void createRoom()}
            className="w-full rounded-lg bg-foundry-amber py-2.5 text-sm font-bold uppercase tracking-wider text-foundry-bg hover:brightness-110"
          >
            Create {selectedGame === "quiz-arena" ? "Quiz Arena" : selectedGame === "escape-protocol" ? "Escape Protocol" : "Word Wars"} Room
          </button>
        </div>

        <div className="lab-card rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <Users className="h-5 w-5 text-violet-400" /> Join by Invite Code
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (joinCode.trim()) navigate(`/multiplayer/${joinCode.trim().toUpperCase()}`);
            }}
            className="flex gap-2"
          >
            <input
              id="mp-join-code"
              name="joinCode"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              maxLength={8}
              placeholder="e.g. X7K9P2"
              className="flex-1 rounded-lg border border-white/10 bg-foundry-bg px-4 py-2.5 font-mono text-sm uppercase tracking-widest text-foundry-ink focus:border-foundry-amber focus:outline-none"
            />
            <button type="submit" className="rounded-lg bg-foundry-signal px-5 py-2.5 text-sm font-bold text-white hover:brightness-110">
              Join
            </button>
          </form>

          <div className="border-t border-white/10 pt-3">
            <div className="font-mono text-xs uppercase text-slate-500">Public Waiting Rooms</div>
            <div className="mt-2 space-y-2">
              {rooms.length === 0 ? (
                <p className="text-xs text-slate-500">No open rooms right now. Host one!</p>
              ) : (
                rooms.map((r) => (
                  <Link
                    key={r.code}
                    to={`/multiplayer/${r.code}`}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-sm hover:border-cyan-400/40"
                  >
                    <div>
                      <span className="font-medium text-white">{r.title}</span>
                      <span className="ml-2 font-mono text-xs text-cyan-300">{r.code}</span>
                    </div>
                    <span className="font-mono text-xs text-slate-400">{r.playerCount}/{r.maxPlayers}</span>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {matches.length > 0 && (
        <div className="lab-card rounded-2xl p-6">
          <h2 className="font-display text-lg font-bold text-white">Recent Multiplayer Match History</h2>
          <div className="mt-3 space-y-2 text-sm">
            {matches.slice(0, 8).map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/[0.025] px-4 py-2.5">
                <span className="font-mono text-xs text-cyan-300">{m.roomCode} · {m.gameSlug}</span>
                <span className="text-slate-300">
                  Winner: <strong className="text-white">{m.standings?.[0]?.displayName ?? "—"}</strong> ({m.standings?.[0]?.score ?? 0} pts)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
