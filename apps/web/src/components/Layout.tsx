import { useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Code2,
  Flame,
  GitBranch,
  LayoutGrid,
  LogOut,
  Menu,
  Shield,
  Sparkles,
  Trophy,
  User,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const NAV_ITEMS = [
  { to: "/", label: "Discover", end: true },
  { to: "/explore", label: "Library" },
  { to: "/multiplayer", label: "Arena" },
  { to: "/studio", label: "Studio" },
  { to: "/remix", label: "Remix" },
  { to: "/ai-creator", label: "AI Forge" },
  { to: "/leaderboards", label: "Ranks" },
  { to: "/developer", label: "Dev Hub" },
];

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const isPlayTheater = location.pathname.startsWith("/play/");

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  return (
    <div className="foundry-canvas min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0B0D10]/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-foundry-amber text-foundry-bg font-poster text-base font-extrabold tracking-tight">
              PF
            </span>
            <span className="font-display text-[15px] font-bold tracking-[0.06em] text-foundry-ink">
              PLAY<span className="text-foundry-amber">FORGE</span>
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative px-3 py-1.5 text-[13px] font-medium transition-colors rounded-md ${
                    isActive
                      ? "text-foundry-ink bg-white/[0.07]"
                      : "text-foundry-muted hover:text-foundry-ink hover:bg-white/[0.04]"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {item.label}
                    {isActive && (
                      <span className="absolute bottom-[-13px] left-2 right-2 h-[2px] bg-foundry-amber" />
                    )}
                  </>
                )}
              </NavLink>
            ))}
            {user?.role === "admin" && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `ml-1 inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition ${
                    isActive ? "bg-amber-500/20 text-amber-300" : "text-amber-300/80 hover:bg-amber-500/10"
                  }`
                }
              >
                <Shield className="h-3.5 w-3.5" /> Admin
              </NavLink>
            )}
          </nav>

          <div className="hidden md:flex items-center gap-2 shrink-0">
            {user ? (
              <>
                <Link
                  to="/profile"
                  className="inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[13px] text-foundry-ink transition hover:border-foundry-amber/50"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded bg-foundry-elevated font-mono text-[10px] font-semibold text-foundry-amber">
                    {user.displayName.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="font-medium max-w-[120px] truncate">{user.displayName}</span>
                </Link>
                <button
                  onClick={handleLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="rounded-md border border-white/10 p-1.5 text-foundry-muted transition hover:border-foundry-signal/60 hover:text-foundry-signal"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <Link
                to="/auth"
                className="rounded-md bg-foundry-amber px-3.5 py-1.5 text-[13px] font-semibold text-foundry-bg transition hover:brightness-110"
              >
                Sign In
              </Link>
            )}
          </div>

          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-md border border-white/10 p-1.5 text-foundry-ink md:hidden"
            aria-label="Toggle navigation"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-white/10 bg-foundry-surface px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              {[
                { to: "/", label: "Discover", icon: Flame, end: true },
                { to: "/explore", label: "Library", icon: LayoutGrid },
                { to: "/multiplayer", label: "Multiplayer Arena", icon: Users },
                { to: "/studio", label: "Game Studio", icon: Wrench },
                { to: "/remix", label: "GitHub Remix", icon: GitBranch },
                { to: "/ai-creator", label: "AI Forge", icon: Sparkles },
                { to: "/leaderboards", label: "Leaderboards", icon: Trophy },
                { to: "/developer", label: "Developer Hub", icon: Code2 },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium ${
                        isActive ? "bg-white/[0.08] text-foundry-amber" : "text-foundry-muted"
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" /> {item.label}
                  </NavLink>
                );
              })}
              {user?.role === "admin" && (
                <NavLink
                  to="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-amber-300"
                >
                  <Shield className="h-4 w-4" /> Admin Console
                </NavLink>
              )}
              <div className="mt-2 border-t border-white/10 pt-2">
                {user ? (
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      to="/profile"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 text-sm text-foundry-ink"
                    >
                      <User className="h-4 w-4 text-foundry-amber" /> {user.displayName}
                    </Link>
                    <button
                      onClick={() => {
                        setMobileOpen(false);
                        void handleLogout();
                      }}
                      className="px-3 py-2 text-sm text-foundry-signal"
                    >
                      Sign out
                    </button>
                  </div>
                ) : (
                  <Link
                    to="/auth"
                    onClick={() => setMobileOpen(false)}
                    className="block w-full rounded-md bg-foundry-amber py-2 text-center text-sm font-semibold text-foundry-bg"
                  >
                    Sign In / Register
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <main
        className={`mx-auto w-full flex-1 px-4 sm:px-6 ${
          isPlayTheater ? "max-w-[1360px] py-5" : "max-w-[1360px] py-8"
        }`}
      >
        {children}
      </main>

      {!isPlayTheater && (
        <footer className="border-t border-white/[0.07] bg-foundry-surface/70 py-8 mt-8">
          <div className="mx-auto flex max-w-[1360px] flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 text-xs text-foundry-dim">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-display font-bold tracking-wider text-foundry-ink">PLAYFORGE</span>
              <span>·</span>
              <span>Create. Play. Remix.</span>
              <span>·</span>
              <span>MIT License · Inspired by VladimirMikulic/sms-gaming</span>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <Link to="/explore" className="hover:text-foundry-ink">Library</Link>
              <Link to="/studio" className="hover:text-foundry-ink">Studio</Link>
              <Link to="/developer" className="hover:text-foundry-ink">SDK & SMS Bridge</Link>
              <Link to="/settings" className="hover:text-foundry-ink">Settings</Link>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
