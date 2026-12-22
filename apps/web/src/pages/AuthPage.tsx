import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "../components/Toast";
import { useAuth } from "../context/AuthContext";

export function AuthPage() {
  const { login, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "login") {
        await login(email, password);
        toast.push("success", "Welcome back to PLAYFORGE!");
      } else {
        await register({ email, username, password, displayName: displayName || undefined });
        toast.push("success", "Account created! First registered account receives Admin role for local lab management.");
      }
      navigate("/explore");
    } catch (err: any) {
      toast.push("error", err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="foundry-card rounded-2xl p-8">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-foundry-amber text-foundry-bg font-poster text-2xl font-extrabold">
            PF
          </div>
          <h1 className="mt-4 font-poster text-3xl font-extrabold uppercase tracking-wide text-foundry-ink">
            {mode === "login" ? "Sign in to PLAYFORGE" : "Create Account"}
          </h1>
          <p className="mt-1 text-xs text-foundry-muted">
            Save progress, compete in live Socket.IO rooms, and publish games in Studio.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 rounded-lg border border-white/10 bg-foundry-bg p-1 text-xs font-bold uppercase tracking-wider">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`rounded-md py-2 transition ${mode === "login" ? "bg-foundry-amber text-foundry-bg" : "text-foundry-muted hover:text-foundry-ink"}`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode("register")}
            className={`rounded-md py-2 transition ${mode === "register" ? "bg-foundry-amber text-foundry-bg" : "text-foundry-muted hover:text-foundry-ink"}`}
          >
            Register
          </button>
        </div>

        <form onSubmit={submit} className="mt-6 space-y-3.5">
          <div>
            <label htmlFor="auth-email" className="font-mono text-[11px] uppercase text-foundry-muted">Email</label>
            <input
              id="auth-email"
              name="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-foundry-bg px-3.5 py-2.5 text-sm text-foundry-ink focus:border-foundry-amber focus:outline-none"
            />
          </div>

          {mode === "register" && (
            <>
              <div>
                <label htmlFor="auth-username" className="font-mono text-[11px] uppercase text-foundry-muted">Username</label>
                <input
                  id="auth-username"
                  name="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="pilot_01"
                  className="mt-1 w-full rounded-lg border border-white/10 bg-foundry-bg px-3.5 py-2.5 text-sm text-foundry-ink focus:border-foundry-amber focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="auth-display" className="font-mono text-[11px] uppercase text-foundry-muted">Display Name (optional)</label>
                <input
                  id="auth-display"
                  name="displayName"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-foundry-bg px-3.5 py-2.5 text-sm text-foundry-ink focus:border-foundry-amber focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label htmlFor="auth-password" className="font-mono text-[11px] uppercase text-foundry-muted">Password</label>
            <input
              id="auth-password"
              name="password"
              type="password"
              required
              minLength={mode === "register" ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-foundry-bg px-3.5 py-2.5 text-sm text-foundry-ink focus:border-foundry-amber focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="mt-2 w-full rounded-lg bg-foundry-amber py-2.5 text-sm font-bold uppercase tracking-wider text-foundry-bg transition hover:brightness-110 disabled:opacity-50"
          >
            {busy ? "Please wait…" : mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
