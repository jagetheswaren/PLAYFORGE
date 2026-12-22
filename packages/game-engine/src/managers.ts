import type { Difficulty, SessionStatus } from "@playforge/shared";

const ALLOWED_TRANSITIONS: Record<SessionStatus, SessionStatus[]> = {
  waiting: ["active", "abandoned"],
  active: ["paused", "completed", "abandoned"],
  paused: ["active", "abandoned"],
  completed: ["active"], // via restart
  abandoned: ["active"],
};

export class GameLifecycleManager {
  canTransition(from: SessionStatus, to: SessionStatus): boolean {
    return ALLOWED_TRANSITIONS[from].includes(to);
  }

  assertTransition(from: SessionStatus, to: SessionStatus): void {
    if (!this.canTransition(from, to)) {
      throw new Error(`Invalid session lifecycle transition: ${from} -> ${to}`);
    }
  }
}

export class RulesEngine {
  createSeededRng(seed: string): () => number {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return () => {
      h += 0x6d2b79f5;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  difficultyMultiplier(difficulty: Difficulty): number {
    switch (difficulty) {
      case "easy":
        return 1;
      case "medium":
        return 1.25;
      case "hard":
        return 1.6;
    }
  }

  nextTurnPlayer(playerIds: string[], currentPlayerId?: string): string | undefined {
    if (playerIds.length === 0) return undefined;
    if (!currentPlayerId) return playerIds[0];
    const idx = playerIds.indexOf(currentPlayerId);
    if (idx === -1) return playerIds[0];
    return playerIds[(idx + 1) % playerIds.length];
  }
}

export class ScoreManager {
  computeScores(
    playerIds: string[],
    scorer: (playerId: string) => number
  ): Record<string, number> {
    const scores: Record<string, number> = {};
    for (const pid of playerIds) {
      scores[pid] = Math.max(0, Math.round(scorer(pid)));
    }
    return scores;
  }

  rankPlayers(scores: Record<string, number>): Array<{ playerId: string; score: number; rank: number }> {
    const sorted = Object.entries(scores)
      .map(([playerId, score]) => ({ playerId, score }))
      .sort((a, b) => b.score - a.score);
    let lastScore: number | null = null;
    let rank = 0;
    return sorted.map((entry, idx) => {
      if (lastScore === null || entry.score < lastScore) {
        rank = idx + 1;
        lastScore = entry.score;
      }
      return { ...entry, rank };
    });
  }
}
