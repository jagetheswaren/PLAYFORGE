import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { apiRequest } from "../lib/api";

export interface AuthUserUI {
  id: string;
  email: string;
  username: string;
  role: "player" | "developer" | "admin";
  displayName: string;
}

export interface ProfileUI {
  userId: string;
  displayName: string;
  bio: string;
  accentColor: string;
  reducedMotion: boolean;
  soundEnabled: boolean;
  totalPoints: number;
  gamesPlayed: number;
  gamesWon: number;
}

interface AuthContextValue {
  user: AuthUserUI | null;
  profile: ProfileUI | null;
  loading: boolean;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: { email: string; username: string; password: string; displayName?: string }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUserUI | null>(null);
  const [profile, setProfile] = useState<ProfileUI | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: AuthUserUI | null; profile: ProfileUI | null }>("/api/v1/auth/me");
      setUser(data.user);
      setProfile(data.profile);
    } catch {
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    await apiRequest("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    await refresh();
  }, [refresh]);

  const register = useCallback(async (payload: { email: string; username: string; password: string; displayName?: string }) => {
    await apiRequest("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    await refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    await apiRequest("/api/v1/auth/logout", { method: "POST" });
    setUser(null);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, profile, loading, refresh, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
