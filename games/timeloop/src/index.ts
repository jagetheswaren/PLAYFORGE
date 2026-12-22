import { RulesEngine } from "@playforge/game-engine";
import { defineGame } from "@playforge/game-sdk";
import type { Difficulty, GameManifest } from "@playforge/shared";

export type TimeLoopDir = "N" | "S" | "E" | "W";
export type TimeLoopRule = "NORMAL" | "ECHO_ACTIVE" | "INVERTED_CONTROLS" | "PHASE_WALK";

export interface GridPoint {
  x: number;
  y: number;
}

export interface TimeLoopSwitch {
  id: string;
  x: number;
  y: number;
}

export interface TimeLoopGate {
  id: string;
  x: number;
  y: number;
  switchId: string;
}

export interface TimeLoopBeacon {
  id: string;
  x: number;
  y: number;
}

export interface TimeLoopEcho {
  loopNumber: number;
  path: GridPoint[];
}

interface TimeLoopLevel {
  title: string;
  gridSize: number;
  start: GridPoint;
  exit: GridPoint;
  walls: GridPoint[];
  switches: TimeLoopSwitch[];
  gates: TimeLoopGate[];
  beacons: TimeLoopBeacon[];
  baseStepsPerLoop: number;
}

interface LoopSnapshot {
  player: GridPoint;
  stepsLeft: number;
  currentPath: GridPoint[];
  collectedBeacons: string[];
  lastFeedback: string;
}

const LEVELS: TimeLoopLevel[] = [
  {
    title: "Echo Gate",
    gridSize: 5,
    start: { x: 0, y: 4 },
    exit: { x: 4, y: 0 },
    walls: [
      { x: 2, y: 0 },
      { x: 2, y: 1 },
      { x: 2, y: 3 },
      { x: 2, y: 4 },
    ],
    switches: [{ id: "s1", x: 0, y: 2 }],
    gates: [{ id: "g1", x: 2, y: 2, switchId: "s1" }],
    beacons: [{ id: "b1", x: 3, y: 2 }],
    baseStepsPerLoop: 12,
  },
  {
    title: "Split Relay",
    gridSize: 5,
    start: { x: 0, y: 4 },
    exit: { x: 4, y: 0 },
    walls: [
      { x: 2, y: 0 },
      { x: 2, y: 1 },
      { x: 2, y: 3 },
      { x: 2, y: 4 },
      { x: 3, y: 1 },
    ],
    switches: [
      { id: "s1", x: 0, y: 2 },
      { id: "s2", x: 4, y: 3 },
    ],
    gates: [
      { id: "g1", x: 2, y: 2, switchId: "s1" },
      { id: "g2", x: 4, y: 1, switchId: "s2" },
    ],
    beacons: [{ id: "b1", x: 3, y: 3 }],
    baseStepsPerLoop: 12,
  },
  {
    title: "Phase Paradox",
    gridSize: 5,
    start: { x: 0, y: 4 },
    exit: { x: 4, y: 0 },
    walls: [
      { x: 1, y: 1 },
      { x: 1, y: 2 },
      { x: 1, y: 3 },
      { x: 1, y: 4 },
      { x: 3, y: 0 },
      { x: 3, y: 1 },
      { x: 3, y: 3 },
      { x: 3, y: 4 },
    ],
    switches: [
      { id: "s1", x: 0, y: 0 },
      { id: "s2", x: 2, y: 2 },
    ],
    gates: [
      { id: "g1", x: 1, y: 0, switchId: "s1" },
      { id: "g2", x: 3, y: 2, switchId: "s2" },
    ],
    beacons: [
      { id: "b1", x: 2, y: 1 },
      { id: "b2", x: 4, y: 2 },
    ],
    baseStepsPerLoop: 14,
  },
];

export interface TimeLoopState {
  difficulty: Difficulty;
  levelIndex: number;
  totalLevels: number;
  player: GridPoint;
  currentPath: GridPoint[];
  echoes: TimeLoopEcho[];
  collectedBeacons: string[];
  loopNumber: number;
  maxLoops: number;
  stepsLeft: number;
  stepsPerLoop: number;
  history: LoopSnapshot[];
  totalLoopsUsed: number;
  levelCleared: boolean;
  failed: boolean;
  won: boolean;
  lastFeedback: string;
}

export type TimeLoopAction =
  | { type: "move"; dir: TimeLoopDir }
  | { type: "undo" }
  | { type: "trigger_loop" }
  | { type: "next_level" }
  | { type: "reset_level" };

export interface TimeLoopPublicView {
  runtime: "timeloop";
  levelIndex: number;
  totalLevels: number;
  levelTitle: string;
  gridSize: number;
  walls: GridPoint[];
  switches: TimeLoopSwitch[];
  gates: TimeLoopGate[];
  beacons: TimeLoopBeacon[];
  collectedBeacons: string[];
  start: GridPoint;
  exit: GridPoint;
  player: GridPoint;
  echoes: TimeLoopEcho[];
  loopNumber: number;
  maxLoops: number;
  stepsLeft: number;
  stepsPerLoop: number;
  activeRule: TimeLoopRule;
  ruleDescription: string;
  canUndo: boolean;
  levelCleared: boolean;
  failed: boolean;
  won: boolean;
  lastFeedback: string;
  moveHistoryCount: number;
}

const rules = new RulesEngine();

function getLevel(index: number): TimeLoopLevel {
  return LEVELS[index] ?? LEVELS[0]!;
}

function getActiveRule(loopNumber: number): TimeLoopRule {
  if (loopNumber <= 1) return "NORMAL";
  if (loopNumber === 2) return "ECHO_ACTIVE";
  if (loopNumber === 3) return "INVERTED_CONTROLS";
  return "PHASE_WALK";
}

function getRuleDescription(rule: TimeLoopRule): string {
  switch (rule) {
    case "NORMAL":
      return "Standard NESW movement. End the loop on a switch to spawn a holding echo.";
    case "ECHO_ACTIVE":
      return "Your previous loop replays as a temporal echo that holds switches it stands on.";
    case "INVERTED_CONTROLS":
      return "Temporal inversion! North↔South and East↔West are swapped while echoes stay active.";
    case "PHASE_WALK":
      return "Phase walk active! Step through locked laser gates freely (echoes still hold switches).";
  }
}

function getDifficultyParams(difficulty: Difficulty): {
  startLevel: number;
  maxLoops: number;
  stepDelta: number;
} {
  if (difficulty === "hard") return { startLevel: 1, maxLoops: 4, stepDelta: -1 };
  if (difficulty === "medium") return { startLevel: 0, maxLoops: 4, stepDelta: 0 };
  return { startLevel: 0, maxLoops: 5, stepDelta: 2 };
}

function getEchoPosition(echo: TimeLoopEcho, stepIndex: number): GridPoint | null {
  if (echo.path.length === 0) return null;
  const idx = Math.min(stepIndex, echo.path.length - 1);
  return echo.path[idx] ?? null;
}

function isSwitchActive(
  level: TimeLoopLevel,
  switchId: string,
  player: GridPoint,
  echoes: TimeLoopEcho[],
  stepIndex: number
): boolean {
  const sw = level.switches.find((s) => s.id === switchId);
  if (!sw) return false;
  if (player.x === sw.x && player.y === sw.y) return true;
  for (const echo of echoes) {
    const pos = getEchoPosition(echo, stepIndex);
    if (pos && pos.x === sw.x && pos.y === sw.y) return true;
  }
  return false;
}

function isSamePoint(a: GridPoint, b: GridPoint): boolean {
  return a.x === b.x && a.y === b.y;
}

function applyDirection(pos: GridPoint, dir: TimeLoopDir, rule: TimeLoopRule): GridPoint {
  let effective: TimeLoopDir = dir;
  if (rule === "INVERTED_CONTROLS") {
    effective = dir === "N" ? "S" : dir === "S" ? "N" : dir === "E" ? "W" : "E";
  }
  switch (effective) {
    case "N":
      return { x: pos.x, y: pos.y - 1 };
    case "S":
      return { x: pos.x, y: pos.y + 1 };
    case "E":
      return { x: pos.x + 1, y: pos.y };
    case "W":
      return { x: pos.x - 1, y: pos.y };
  }
}

function buildFreshLevelState(
  levelIndex: number,
  difficulty: Difficulty,
  totalLoopsUsed: number
): TimeLoopState {
  const level = getLevel(levelIndex);
  const { maxLoops, stepDelta } = getDifficultyParams(difficulty);
  const stepsPerLoop = Math.max(10, level.baseStepsPerLoop + stepDelta);
  return {
    difficulty,
    levelIndex,
    totalLevels: LEVELS.length,
    player: { ...level.start },
    currentPath: [{ ...level.start }],
    echoes: [],
    collectedBeacons: [],
    loopNumber: 1,
    maxLoops,
    stepsLeft: stepsPerLoop,
    stepsPerLoop,
    history: [],
    totalLoopsUsed,
    levelCleared: false,
    failed: false,
    won: false,
    lastFeedback: `Level ${levelIndex + 1}/${LEVELS.length} — ${level.title}. Collect all beacons and reach the exit.`,
  };
}

function advanceLoop(state: TimeLoopState, reason: string): TimeLoopState {
  const level = getLevel(state.levelIndex);
  const nextEchoes: TimeLoopEcho[] = [
    ...state.echoes,
    {
      loopNumber: state.loopNumber,
      path: state.currentPath.map((p) => ({ ...p })),
    },
  ];

  if (state.loopNumber >= state.maxLoops) {
    return {
      ...state,
      echoes: nextEchoes,
      history: [],
      failed: true,
      lastFeedback: `${reason} No loops remaining — temporal collapse!`,
    };
  }

  const nextLoop = state.loopNumber + 1;
  const nextRule = getActiveRule(nextLoop);
  return {
    ...state,
    player: { ...level.start },
    currentPath: [{ ...level.start }],
    echoes: nextEchoes,
    loopNumber: nextLoop,
    stepsLeft: state.stepsPerLoop,
    history: [],
    totalLoopsUsed: state.totalLoopsUsed + 1,
    lastFeedback: `${reason} Loop ${nextLoop}/${state.maxLoops} started — rule: ${nextRule}.`,
  };
}

export const timeloopManifest: GameManifest = {
  id: "builtin-timeloop",
  slug: "timeloop",
  version: "1.0.0",
  title: "TimeLoop",
  tagline: "Cooperate with past echoes as the rules of time mutate every loop.",
  description:
    "A turn-based 5x5 temporal puzzle across 3 handcrafted chambers. Record paths to leave behind echoes holding switches, adapt to inverted controls on Loop 3, and harness Phase Walk on Loop 4+.",
  category: "puzzle",
  modes: ["single-player"],
  capabilities: ["rule-mutation", "undo-history", "save-resume"],
  difficulties: ["easy", "medium", "hard"],
  minPlayers: 1,
  maxPlayers: 1,
  estimatedMinutes: 8,
  accentColor: "#8B5CF6",
  secondaryColor: "#F59E0B",
  artworkKey: "timeloop",
  instructions: [
    "Move N, S, E, or W across the 5x5 grid. Collect every beacon and step onto the exit.",
    "Trigger a loop (or run out of steps) to bank your path as a temporal echo that holds the switch it stops on.",
    "Watch the Active Rule badge: Loop 1 NORMAL → Loop 2 ECHO_ACTIVE → Loop 3 INVERTED_CONTROLS → Loop 4+ PHASE_WALK.",
    "Use Undo to step back within the current loop, or Reset Level to start the chamber over.",
  ],
  tags: ["puzzle", "time-loop", "grid", "echo", "rule-mutation"],
  author: "PLAYFORGE Core",
};

export const timeloopGame = defineGame<
  TimeLoopState,
  TimeLoopAction,
  Record<string, unknown>,
  TimeLoopPublicView
>({
  manifest: timeloopManifest,
  createInitialState(ctx) {
    const { startLevel } = getDifficultyParams(ctx.difficulty);
    return buildFreshLevelState(startLevel, ctx.difficulty, 0);
  },
  validateAction(state, action) {
    if (!action || typeof action !== "object") {
      return { ok: false, reason: "Invalid action." };
    }

    if (action.type === "reset_level") {
      if (state.won) {
        return { ok: false, reason: "Game is already won. Restart to play again." };
      }
      return { ok: true };
    }

    if (state.failed || state.won) {
      return { ok: false, reason: "Run is finished. Restart or reset level." };
    }

    if (action.type === "next_level") {
      if (!state.levelCleared) {
        return { ok: false, reason: "Clear the current level before advancing." };
      }
      if (state.levelIndex >= state.totalLevels - 1) {
        return { ok: false, reason: "Already at the final level." };
      }
      return { ok: true };
    }

    if (state.levelCleared) {
      return { ok: false, reason: "Level cleared! Advance to the next level." };
    }

    if (action.type === "undo") {
      if (state.history.length === 0) {
        return { ok: false, reason: "Nothing to undo in the current loop." };
      }
      return { ok: true };
    }

    if (action.type === "trigger_loop") {
      return { ok: true };
    }

    if (action.type === "move") {
      if (!["N", "S", "E", "W"].includes(action.dir)) {
        return { ok: false, reason: "Direction must be N, S, E, or W." };
      }
      if (state.stepsLeft <= 0) {
        return { ok: false, reason: "No steps left in this loop. Trigger the next loop." };
      }
      const level = getLevel(state.levelIndex);
      const rule = getActiveRule(state.loopNumber);
      const target = applyDirection(state.player, action.dir, rule);
      if (target.x < 0 || target.x >= level.gridSize || target.y < 0 || target.y >= level.gridSize) {
        return { ok: false, reason: "Blocked by chamber boundary." };
      }
      if (level.walls.some((w) => isSamePoint(w, target))) {
        return { ok: false, reason: "Blocked by solid wall." };
      }
      const gate = level.gates.find((g) => isSamePoint(g, target));
      if (gate && rule !== "PHASE_WALK") {
        const nextStepIndex = state.currentPath.length;
        const unlocked = isSwitchActive(level, gate.switchId, state.player, state.echoes, nextStepIndex);
        if (!unlocked) {
          return {
            ok: false,
            reason: `Laser gate ${gate.id} is locked! Hold switch ${gate.switchId} with an echo.`,
          };
        }
      }
      return { ok: true };
    }

    return { ok: false, reason: "Unknown action type." };
  },
  reduce(state, action) {
    const level = getLevel(state.levelIndex);

    if (action.type === "reset_level") {
      const reset = buildFreshLevelState(state.levelIndex, state.difficulty, state.totalLoopsUsed);
      return {
        state: {
          ...reset,
          lastFeedback: `Level ${state.levelIndex + 1} reset. Loop 1 ready.`,
        },
        feedback: `Reset ${level.title}.`,
      };
    }

    if (action.type === "next_level") {
      const next = buildFreshLevelState(state.levelIndex + 1, state.difficulty, state.totalLoopsUsed);
      return {
        state: next,
        feedback: next.lastFeedback,
      };
    }

    if (action.type === "undo") {
      const prev = state.history[state.history.length - 1]!;
      return {
        state: {
          ...state,
          player: { ...prev.player },
          stepsLeft: prev.stepsLeft,
          currentPath: prev.currentPath.map((p) => ({ ...p })),
          collectedBeacons: [...prev.collectedBeacons],
          history: state.history.slice(0, -1),
          lastFeedback: "Undid last move in current loop.",
        },
      };
    }

    if (action.type === "trigger_loop") {
      const nextState = advanceLoop(state, `Loop ${state.loopNumber} banked.`);
      return {
        state: nextState,
        feedback: nextState.lastFeedback,
      };
    }

    // move
    const rule = getActiveRule(state.loopNumber);
    const nextPos = applyDirection(state.player, action.dir, rule);
    const snapshot: LoopSnapshot = {
      player: { ...state.player },
      stepsLeft: state.stepsLeft,
      currentPath: state.currentPath.map((p) => ({ ...p })),
      collectedBeacons: [...state.collectedBeacons],
      lastFeedback: state.lastFeedback,
    };

    const collectedBeacons = [...state.collectedBeacons];
    let pickupNote = "";
    for (const b of level.beacons) {
      if (isSamePoint(b, nextPos) && !collectedBeacons.includes(b.id)) {
        collectedBeacons.push(b.id);
        pickupNote = ` Collected beacon ${b.id}!`;
      }
    }

    const stepsLeft = state.stepsLeft - 1;
    const currentPath = [...state.currentPath, nextPos];
    const allBeaconsCollected = collectedBeacons.length >= level.beacons.length;

    if (isSamePoint(nextPos, level.exit) && allBeaconsCollected) {
      const isFinal = state.levelIndex >= state.totalLevels - 1;
      const msg = isFinal
        ? `Paradox stabilized! All TimeLoop chambers cleared in loop ${state.loopNumber}.`
        : `Chamber cleared in loop ${state.loopNumber}! Advance to the next chamber.`;
      return {
        state: {
          ...state,
          player: nextPos,
          currentPath,
          collectedBeacons,
          stepsLeft,
          history: [...state.history, snapshot],
          totalLoopsUsed: state.totalLoopsUsed + 1,
          levelCleared: true,
          won: isFinal,
          lastFeedback: msg,
        },
        feedback: msg,
      };
    }

    if (stepsLeft === 0) {
      const midState: TimeLoopState = {
        ...state,
        player: nextPos,
        currentPath,
        collectedBeacons,
        stepsLeft: 0,
        history: [...state.history, snapshot],
      };
      const looped = advanceLoop(midState, "Out of steps!");
      return {
        state: looped,
        feedback: looped.lastFeedback,
      };
    }

    const exitWarning =
      isSamePoint(nextPos, level.exit) && !allBeaconsCollected
        ? " Collect all beacons before exiting!"
        : "";
    return {
      state: {
        ...state,
        player: nextPos,
        currentPath,
        collectedBeacons,
        stepsLeft,
        history: [...state.history, snapshot],
        lastFeedback: `Moved to (${nextPos.x}, ${nextPos.y}) under ${rule}.${pickupNote}${exitWarning}`,
      },
    };
  },
  getPublicView(state) {
    const level = getLevel(state.levelIndex);
    const activeRule = getActiveRule(state.loopNumber);
    return {
      runtime: "timeloop",
      levelIndex: state.levelIndex,
      totalLevels: state.totalLevels,
      levelTitle: level.title,
      gridSize: level.gridSize,
      walls: level.walls.map((w) => ({ ...w })),
      switches: level.switches.map((s) => ({ ...s })),
      gates: level.gates.map((g) => ({ ...g })),
      beacons: level.beacons.map((b) => ({ ...b })),
      collectedBeacons: [...state.collectedBeacons],
      start: { ...level.start },
      exit: { ...level.exit },
      player: { ...state.player },
      echoes: state.echoes.map((e) => ({
        loopNumber: e.loopNumber,
        path: e.path.map((p) => ({ ...p })),
      })),
      loopNumber: state.loopNumber,
      maxLoops: state.maxLoops,
      stepsLeft: state.stepsLeft,
      stepsPerLoop: state.stepsPerLoop,
      activeRule,
      ruleDescription: getRuleDescription(activeRule),
      canUndo: state.history.length > 0 && !state.levelCleared && !state.failed && !state.won,
      levelCleared: state.levelCleared,
      failed: state.failed,
      won: state.won,
      lastFeedback: state.lastFeedback,
      moveHistoryCount: state.history.length,
    };
  },
  scorePlayer(state) {
    if (!state.won) return state.levelCleared ? 100 : 0;
    const mult = rules.difficultyMultiplier(state.difficulty);
    const efficiencyBonus = Math.max(0, 120 - state.totalLoopsUsed * 15);
    return Math.round((300 + efficiencyBonus) * mult);
  },
  evaluateOutcome(state) {
    if (state.won) {
      return {
        status: "won",
        summary: `Stabilized the TimeLoop timeline in ${state.totalLoopsUsed} total loop(s).`,
      };
    }
    if (state.failed) {
      return {
        status: "lost",
        summary: `Temporal collapse on ${getLevel(state.levelIndex).title}.`,
      };
    }
    return { status: "ongoing" };
  },
});
