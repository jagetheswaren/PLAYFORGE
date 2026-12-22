const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown
  ) {
    super(message);
  }
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text };
  }
  if (!res.ok) {
    throw new ApiError(data?.error ?? `Request failed (${res.status})`, res.status, data?.issues ?? data?.details);
  }
  return data as T;
}

export interface GameManifestUI {
  id: string;
  slug: string;
  version: string;
  title: string;
  tagline: string;
  description: string;
  category: string;
  modes: string[];
  capabilities: string[];
  difficulties: ("easy" | "medium" | "hard")[];
  minPlayers: number;
  maxPlayers: number;
  estimatedMinutes: number;
  accentColor: string;
  secondaryColor: string;
  artworkKey: string;
  instructions: string[];
  tags: string[];
  author: string;
  isPlugin?: boolean;
  isCustom?: boolean;
}

export interface SessionSnapshotUI {
  sessionId: string;
  gameSlug: string;
  gameVersion: string;
  mode: string;
  difficulty: "easy" | "medium" | "hard";
  status: string;
  playerIds: string[];
  activePlayerId?: string;
  revision: number;
  scores: Record<string, number>;
  outcome: {
    status: "ongoing" | "won" | "lost" | "draw" | "completed";
    winnerIds?: string[];
    summary?: string;
    endingId?: string;
  };
  view: any;
  availableCommands: Array<{ command: string; description: string }>;
  createdAt: string;
  updatedAt: string;
}

export function getSocketUrl(): string {
  return API_BASE || window.location.origin;
}
