import { RulesEngine } from "@playforge/game-engine";
import { defineGame } from "@playforge/game-sdk";
import type { Difficulty, GameManifest } from "@playforge/shared";

export type MoveDir = "U" | "D" | "L" | "R";

export interface Fusion2048State {
  size: number;
  target: number;
  difficulty: Difficulty;
  grid: number[][];
  score: number;
  bestTile: number;
  moves: number;
  rngSeed: string;
  rngStep: number;
  undoStack: Array<{ grid: number[][]; score: number; bestTile: number; moves: number }>;
  won: boolean;
  keepPlaying: boolean;
  failed: boolean;
  lastFeedback: string;
}

export type Fusion2048Action =
  | { type: "move"; dir: MoveDir }
  | { type: "undo" }
  | { type: "continue" };

export interface Fusion2048PublicView {
  runtime: "fusion-2048";
  size: number;
  target: number;
  grid: number[][];
  score: number;
  bestTile: number;
  moves: number;
  canUndo: boolean;
  won: boolean;
  failed: boolean;
  lastFeedback: string;
  attribution: {
    originalRepo: string;
    author: string;
    license: string;
    pinnedSha: string;
  };
}

const rules = new RulesEngine();

function emptyGrid(size: number): number[][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
}

function nextRand(state: Fusion2048State): number {
  const rng = rules.createSeededRng(`${state.rngSeed}:${state.rngStep}`);
  state.rngStep += 1;
  return rng();
}

function spawnTile(state: Fusion2048State): void {
  const empties: Array<[number, number]> = [];
  for (let r = 0; r < state.size; r++) {
    for (let c = 0; c < state.size; c++) {
      if (state.grid[r]?.[c] === 0) empties.push([r, c]);
    }
  }
  if (empties.length === 0) return;
  const idx = Math.floor(nextRand(state) * empties.length);
  const [r, c] = empties[idx]!;
  const chanceFour = state.difficulty === "hard" ? 0.25 : 0.1;
  const val = nextRand(state) < chanceFour ? 4 : 2;
  state.grid[r]![c] = val;
  if (val > state.bestTile) state.bestTile = val;
}

function slideLine(line: number[]): { result: number[]; gain: number; merged: number } {
  const nonZero = line.filter((x) => x > 0);
  const out: number[] = [];
  let gain = 0;
  let merged = 0;
  for (let i = 0; i < nonZero.length; i++) {
    const cur = nonZero[i]!;
    if (i + 1 < nonZero.length && nonZero[i + 1] === cur) {
      const val = cur * 2;
      out.push(val);
      gain += val;
      merged += 1;
      i += 1;
    } else {
      out.push(cur);
    }
  }
  while (out.length < line.length) out.push(0);
  return { result: out, gain, merged };
}

function applySlide(grid: number[][], dir: MoveDir): { next: number[][]; gain: number; moved: boolean; merged: number } {
  const size = grid.length;
  const next = emptyGrid(size);
  let gain = 0;
  let merged = 0;
  let moved = false;

  for (let i = 0; i < size; i++) {
    const line: number[] = [];
    for (let j = 0; j < size; j++) {
      if (dir === "L") line.push(grid[i]![j]!);
      else if (dir === "R") line.push(grid[i]![size - 1 - j]!);
      else if (dir === "U") line.push(grid[j]![i]!);
      else line.push(grid[size - 1 - j]![i]!);
    }
    const slid = slideLine(line);
    gain += slid.gain;
    merged += slid.merged;
    for (let j = 0; j < size; j++) {
      const val = slid.result[j]!;
      let orig = 0;
      if (dir === "L") { next[i]![j] = val; orig = grid[i]![j]!; }
      else if (dir === "R") { next[i]![size - 1 - j] = val; orig = grid[i]![size - 1 - j]!; }
      else if (dir === "U") { next[j]![i] = val; orig = grid[j]![i]!; }
      else { next[size - 1 - j]![i] = val; orig = grid[size - 1 - j]![i]!; }
      if (val !== orig) moved = true;
    }
  }
  return { next, gain, moved, merged };
}

function hasAnyMove(grid: number[][]): boolean {
  const size = grid.length;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const v = grid[r]![c]!;
      if (v === 0) return true;
      if (r + 1 < size && grid[r + 1]![c] === v) return true;
      if (c + 1 < size && grid[r]![c + 1] === v) return true;
    }
  }
  return false;
}

export const fusion2048Manifest: GameManifest = {
  id: "remix-fusion-2048",
  slug: "fusion-2048",
  version: "1.0.0",
  title: "Fusion 2048 (GitHub Remix)",
  tagline: "Rebuilt from MIT gabrielecirulli/2048 with Undo, difficulty grids & SMS commands.",
  description:
    "PLAYFORGE 3.0's flagship open-source remix: rebuilt in strict TypeScript from Gabriele Cirulli's MIT-licensed 2048 (pinned commit 478b6ec) onto the server-authoritative @playforge/game-engine with Undo history, 5×5 Easy / 4×4 Standard / Hard spawn modes, persistent DB saves, and SMS swipe commands.",
  category: "puzzle",
  modes: ["single-player", "messaging"],
  capabilities: ["undo-history", "save-resume", "sms-commands"],
  difficulties: ["easy", "medium", "hard"],
  minPlayers: 1,
  maxPlayers: 1,
  estimatedMinutes: 5,
  accentColor: "#E8A33D",
  secondaryColor: "#4EC4B6",
  artworkKey: "fusion-2048",
  instructions: [
    "Use Arrow keys, WASD, or directional buttons to slide matching tiles together.",
    "Combine identical tiles to double their value toward the target tile (1024 Easy, 2048 Medium/Hard).",
    "Use Undo to rewind your previous move cleanly.",
    "SMS/WhatsApp: reply U, D, L, R, or UNDO.",
  ],
  tags: ["github-remix", "mit-attributed", "2048", "puzzle", "undo"],
  author: "PLAYFORGE Remix (orig. Gabriele Cirulli, MIT)",
  isPlugin: false,
};

export const fusion2048Game = defineGame<
  Fusion2048State,
  Fusion2048Action,
  Record<string, unknown>,
  Fusion2048PublicView
>({
  manifest: fusion2048Manifest,
  createInitialState(ctx) {
    const size = ctx.difficulty === "easy" ? 5 : 4;
    const target = ctx.difficulty === "easy" ? 1024 : 2048;
    const state: Fusion2048State = {
      size,
      target,
      difficulty: ctx.difficulty,
      grid: emptyGrid(size),
      score: 0,
      bestTile: 0,
      moves: 0,
      rngSeed: ctx.seed,
      rngStep: 0,
      undoStack: [],
      won: false,
      keepPlaying: false,
      failed: false,
      lastFeedback: `Merge tiles to reach ${target}. (${size}×${size} grid)`,
    };
    spawnTile(state);
    spawnTile(state);
    return state;
  },
  validateAction(state, action) {
    if (!action || typeof action !== "object") return { ok: false, reason: "Invalid action." };
    if (action.type === "undo") {
      if (state.undoStack.length === 0) return { ok: false, reason: "No move to undo." };
      return { ok: true };
    }
    if (action.type === "continue") return { ok: true };
    if (action.type === "move") {
      if (state.failed || (state.won && !state.keepPlaying)) {
        return { ok: false, reason: "Game ended. Restart or continue playing." };
      }
      if (!["U", "D", "L", "R"].includes(action.dir)) return { ok: false, reason: "Invalid direction." };
      const sim = applySlide(state.grid, action.dir);
      if (!sim.moved) return { ok: false, reason: "No tiles can slide in that direction." };
      return { ok: true };
    }
    return { ok: false, reason: "Unknown action type." };
  },
  reduce(state, action) {
    if (action.type === "undo") {
      const next = structuredClone(state);
      const snap = next.undoStack.pop()!;
      next.grid = snap.grid;
      next.score = snap.score;
      next.bestTile = snap.bestTile;
      next.moves = snap.moves;
      next.failed = false;
      next.lastFeedback = "Rewound previous move.";
      return { state: next, feedback: "Move undone." };
    }
    if (action.type === "continue") {
      return { state: { ...state, keepPlaying: true, lastFeedback: "Continuing past target tile!" } };
    }

    const next = structuredClone(state);
    next.undoStack.push({
      grid: structuredClone(state.grid),
      score: state.score,
      bestTile: state.bestTile,
      moves: state.moves,
    });
    if (next.undoStack.length > 15) next.undoStack.shift();

    const slid = applySlide(next.grid, action.dir);
    next.grid = slid.next;
    next.score += slid.gain;
    next.moves += 1;
    for (const row of next.grid) {
      for (const v of row) {
        if (v > next.bestTile) next.bestTile = v;
      }
    }
    spawnTile(next);
    if (next.bestTile >= next.target && !next.won) {
      next.won = true;
      next.lastFeedback = `Target ${next.target} reached in ${next.moves} moves!`;
    } else if (!hasAnyMove(next.grid)) {
      next.failed = true;
      next.lastFeedback = `No moves remaining. Best tile: ${next.bestTile}.`;
    } else {
      next.lastFeedback = slid.gain > 0 ? `Merged +${slid.gain} pts!` : "Tiles shifted.";
    }
    return { state: next, feedback: next.lastFeedback };
  },
  getPublicView(state) {
    return {
      runtime: "fusion-2048",
      size: state.size,
      target: state.target,
      grid: state.grid.map((r) => [...r]),
      score: state.score,
      bestTile: state.bestTile,
      moves: state.moves,
      canUndo: state.undoStack.length > 0,
      won: state.won,
      failed: state.failed,
      lastFeedback: state.lastFeedback,
      attribution: {
        originalRepo: "https://github.com/gabrielecirulli/2048",
        author: "Gabriele Cirulli",
        license: "MIT",
        pinnedSha: "478b6ec346e3787f589e4af751378d06ded4cbbc",
      },
    };
  },
  getAvailableCommands: () => [
    { command: "U / D / L / R", description: "Slide tiles Up, Down, Left, or Right" },
    { command: "UNDO", description: "Rewind your last move" },
  ],
  parseTextCommand(input) {
    const t = input.trim().toUpperCase();
    if (t === "UNDO") return { type: "undo" };
    if (t === "U" || t === "UP") return { type: "move", dir: "U" };
    if (t === "D" || t === "DOWN") return { type: "move", dir: "D" };
    if (t === "L" || t === "LEFT") return { type: "move", dir: "L" };
    if (t === "R" || t === "RIGHT") return { type: "move", dir: "R" };
    return null;
  },
  scorePlayer: (state) => state.score,
  evaluateOutcome(state) {
    if (state.won && !state.keepPlaying) return { status: "won", summary: `Reached ${state.target} in ${state.moves} moves!` };
    if (state.failed) return { status: "lost", summary: `Grid locked at best tile ${state.bestTile}.` };
    return { status: "ongoing" };
  },
});
