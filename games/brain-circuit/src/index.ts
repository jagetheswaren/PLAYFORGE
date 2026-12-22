import { RulesEngine } from "@playforge/game-engine";
import { defineGame } from "@playforge/game-sdk";
import type { Difficulty, GameManifest } from "@playforge/shared";

export type BrainCircuitChallengeType = "matrix" | "sequence" | "pattern";
export type BrainCircuitPhase = "memorize" | "recall" | "result";

export interface BrainCircuitConfig {
  timed?: boolean;
}

interface PatternQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  tier: "basic" | "advanced";
}

interface LevelBlueprint {
  level: number;
  challengeType: BrainCircuitChallengeType;
  gridSize: number;
  targetCount: number;
  sequenceLength: number;
  patternTier: "basic" | "advanced";
}

const TOTAL_LEVELS = 6;
const SEQUENCE_NODE_COUNT = 6;

const PATTERN_BANK: PatternQuestion[] = [
  {
    prompt: "2, 4, 8, 16, ?",
    options: ["24", "30", "32", "36"],
    correctIndex: 2,
    tier: "basic",
  },
  {
    prompt: "3, 6, 9, 12, ?",
    options: ["14", "15", "16", "18"],
    correctIndex: 1,
    tier: "basic",
  },
  {
    prompt: "▲, ◆, ▲, ◆, ▲, ?",
    options: ["▲", "●", "◆", "■"],
    correctIndex: 2,
    tier: "basic",
  },
  {
    prompt: "5, 10, 20, 40, ?",
    options: ["60", "70", "80", "90"],
    correctIndex: 2,
    tier: "basic",
  },
  {
    prompt: "1, 4, 9, 16, ?",
    options: ["20", "24", "25", "36"],
    correctIndex: 2,
    tier: "advanced",
  },
  {
    prompt: "2, 3, 5, 8, 13, ?",
    options: ["18", "20", "21", "23"],
    correctIndex: 2,
    tier: "advanced",
  },
  {
    prompt: "Z, X, V, T, ?",
    options: ["S", "R", "Q", "P"],
    correctIndex: 1,
    tier: "advanced",
  },
  {
    prompt: "1, 3, 7, 15, ?",
    options: ["27", "29", "31", "33"],
    correctIndex: 2,
    tier: "advanced",
  },
];

export interface BrainCircuitState {
  seed: string;
  difficulty: Difficulty;
  level: number;
  totalLevels: number;
  challengeType: BrainCircuitChallengeType;
  phase: BrainCircuitPhase;
  gridSize: number;
  memorizePattern: number[];
  selectedCells: number[];
  sequenceLength: number;
  recallSequence: number[];
  patternPrompt: string;
  patternOptions: string[];
  patternAnswerIndex: number;
  score: number;
  streak: number;
  lives: number;
  maxLives: number;
  timed: boolean;
  lastFeedback: string;
  levelCleared: boolean;
  failed: boolean;
  completed: boolean;
}

export type BrainCircuitAction =
  | { type: "set_mode"; timed: boolean }
  | { type: "start_recall" }
  | { type: "toggle_cell"; index: number }
  | { type: "submit_matrix" }
  | { type: "press_node"; node: number }
  | { type: "answer_pattern"; optionIndex: number }
  | { type: "next_level" };

export interface BrainCircuitPublicView {
  runtime: "brain-circuit";
  level: number;
  totalLevels: number;
  challengeType: BrainCircuitChallengeType;
  phase: BrainCircuitPhase;
  gridSize: number;
  memorizePattern?: number[];
  selectedCells: number[];
  sequenceLength: number;
  recallSequence: number[];
  patternPrompt?: string;
  patternOptions?: string[];
  score: number;
  streak: number;
  lives: number;
  maxLives: number;
  timed: boolean;
  lastFeedback: string;
  levelCleared: boolean;
  failed: boolean;
  completed: boolean;
}

const rules = new RulesEngine();

function getMaxLives(difficulty: Difficulty): number {
  if (difficulty === "hard") return 3;
  if (difficulty === "medium") return 4;
  return 5;
}

function getLevelBlueprint(level: number, difficulty: Difficulty): LevelBlueprint {
  const diffOffset = difficulty === "hard" ? 2 : difficulty === "medium" ? 1 : 0;
  switch (level) {
    case 1:
      return {
        level: 1,
        challengeType: "matrix",
        gridSize: 3,
        targetCount: Math.min(5, 3 + diffOffset),
        sequenceLength: 0,
        patternTier: "basic",
      };
    case 2:
      return {
        level: 2,
        challengeType: "sequence",
        gridSize: 0,
        targetCount: 0,
        sequenceLength: 3 + diffOffset,
        patternTier: "basic",
      };
    case 3:
      return {
        level: 3,
        challengeType: "pattern",
        gridSize: 0,
        targetCount: 0,
        sequenceLength: 0,
        patternTier: "basic",
      };
    case 4:
      return {
        level: 4,
        challengeType: "matrix",
        gridSize: 4,
        targetCount: Math.min(8, 5 + diffOffset),
        sequenceLength: 0,
        patternTier: "advanced",
      };
    case 5:
      return {
        level: 5,
        challengeType: "sequence",
        gridSize: 0,
        targetCount: 0,
        sequenceLength: 4 + diffOffset,
        patternTier: "advanced",
      };
    default:
      return {
        level: 6,
        challengeType: "pattern",
        gridSize: 0,
        targetCount: 0,
        sequenceLength: 0,
        patternTier: "advanced",
      };
  }
}

function generateLevelData(
  seed: string,
  level: number,
  difficulty: Difficulty
): Pick<
  BrainCircuitState,
  | "level"
  | "challengeType"
  | "phase"
  | "gridSize"
  | "memorizePattern"
  | "selectedCells"
  | "sequenceLength"
  | "recallSequence"
  | "patternPrompt"
  | "patternOptions"
  | "patternAnswerIndex"
  | "levelCleared"
  | "lastFeedback"
> {
  const bp = getLevelBlueprint(level, difficulty);
  const rng = rules.createSeededRng(`${seed}::level::${level}::${difficulty}`);

  if (bp.challengeType === "matrix") {
    const totalCells = bp.gridSize * bp.gridSize;
    const pool = Array.from({ length: totalCells }, (_, i) => i);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = pool[i]!;
      pool[i] = pool[j]!;
      pool[j] = tmp;
    }
    const memorizePattern = pool.slice(0, bp.targetCount).sort((a, b) => a - b);
    return {
      level: bp.level,
      challengeType: "matrix",
      phase: "memorize",
      gridSize: bp.gridSize,
      memorizePattern,
      selectedCells: [],
      sequenceLength: 0,
      recallSequence: [],
      patternPrompt: "",
      patternOptions: [],
      patternAnswerIndex: -1,
      levelCleared: false,
      lastFeedback: `Stage ${bp.level}/${TOTAL_LEVELS}: Memorize the lit nodes, then start recall.`,
    };
  }

  if (bp.challengeType === "sequence") {
    const seq: number[] = [];
    for (let i = 0; i < bp.sequenceLength; i++) {
      let next = Math.floor(rng() * SEQUENCE_NODE_COUNT);
      if (seq.length > 0 && next === seq[seq.length - 1]) {
        next = (next + 1) % SEQUENCE_NODE_COUNT;
      }
      seq.push(next);
    }
    return {
      level: bp.level,
      challengeType: "sequence",
      phase: "memorize",
      gridSize: 0,
      memorizePattern: seq,
      selectedCells: [],
      sequenceLength: bp.sequenceLength,
      recallSequence: [],
      patternPrompt: "",
      patternOptions: [],
      patternAnswerIndex: -1,
      levelCleared: false,
      lastFeedback: `Stage ${bp.level}/${TOTAL_LEVELS}: Study the ${bp.sequenceLength}-node signal sequence, then start recall.`,
    };
  }

  const candidates = PATTERN_BANK.filter((q) => q.tier === bp.patternTier);
  const picked = candidates[Math.floor(rng() * candidates.length)] ?? PATTERN_BANK[0]!;
  return {
    level: bp.level,
    challengeType: "pattern",
    phase: "recall",
    gridSize: 0,
    memorizePattern: [],
    selectedCells: [],
    sequenceLength: 0,
    recallSequence: [],
    patternPrompt: picked.prompt,
    patternOptions: [...picked.options],
    patternAnswerIndex: picked.correctIndex,
    levelCleared: false,
    lastFeedback: `Stage ${bp.level}/${TOTAL_LEVELS}: Deduce the missing element in the progression.`,
  };
}

function awardPoints(state: BrainCircuitState, basePoints: number): { score: number; streak: number; gained: number } {
  const nextStreak = state.streak + 1;
  const streakMult = 1 + Math.min(nextStreak, 5) * 0.25;
  const diffMult = rules.difficultyMultiplier(state.difficulty);
  const timedBonus = state.timed ? 1.2 : 1;
  const gained = Math.round(basePoints * streakMult * diffMult * timedBonus);
  return {
    score: state.score + gained,
    streak: nextStreak,
    gained,
  };
}

function arraysEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export const brainCircuitManifest: GameManifest = {
  id: "builtin-brain-circuit",
  slug: "brain-circuit",
  version: "1.0.0",
  title: "Brain Circuit",
  tagline: "Memorize glowing matrices, replay node sequences, crack logic progressions.",
  description:
    "A six-stage cognitive agility gauntlet rotating between spatial memory matrices, ordered signal sequences, and deductive progression puzzles. Target patterns are stripped from client views during recall.",
  category: "puzzle",
  modes: ["single-player"],
  capabilities: ["pattern-memory", "save-resume", "timed-rounds"],
  difficulties: ["easy", "medium", "hard"],
  minPlayers: 1,
  maxPlayers: 1,
  estimatedMinutes: 6,
  accentColor: "#22D3EE",
  secondaryColor: "#8B5CF6",
  artworkKey: "brain-circuit",
  instructions: [
    "Matrix stages: memorize the highlighted cells, click Start Recall, select the matching cells, and submit.",
    "Sequence stages: memorize the node pulse order, click Start Recall, then tap nodes 0–5 in exact order.",
    "Pattern stages: choose the option that correctly completes the sequence.",
    "Toggle Timed Mode for a 1.2x score bonus. Keep streaks alive to stack multipliers across all 6 stages.",
  ],
  tags: ["memory", "logic", "puzzle", "sequence", "brain-training"],
  author: "PLAYFORGE Core",
};

export const brainCircuitGame = defineGame<
  BrainCircuitState,
  BrainCircuitAction,
  BrainCircuitConfig,
  BrainCircuitPublicView
>({
  manifest: brainCircuitManifest,
  createInitialState(ctx) {
    const maxLives = getMaxLives(ctx.difficulty);
    const timed = Boolean(ctx.config?.timed);
    const levelData = generateLevelData(ctx.seed, 1, ctx.difficulty);
    return {
      seed: ctx.seed,
      difficulty: ctx.difficulty,
      totalLevels: TOTAL_LEVELS,
      ...levelData,
      score: 0,
      streak: 0,
      lives: maxLives,
      maxLives,
      timed,
      failed: false,
      completed: false,
    };
  },
  validateAction(state, action) {
    if (!action || typeof action !== "object") {
      return { ok: false, reason: "Invalid action." };
    }
    if (state.failed || state.completed) {
      return { ok: false, reason: "Run is already finished. Restart to play again." };
    }

    if (action.type === "set_mode") {
      if (typeof action.timed !== "boolean") {
        return { ok: false, reason: "Timed flag must be a boolean." };
      }
      return { ok: true };
    }

    if (action.type === "next_level") {
      if (!state.levelCleared) {
        return { ok: false, reason: "Clear the current stage before advancing." };
      }
      if (state.level >= state.totalLevels) {
        return { ok: false, reason: "All stages are already completed." };
      }
      return { ok: true };
    }

    if (action.type === "start_recall") {
      if (state.phase !== "memorize") {
        return { ok: false, reason: "Recall can only begin from the memorize phase." };
      }
      return { ok: true };
    }

    if (action.type === "toggle_cell") {
      if (state.challengeType !== "matrix") {
        return { ok: false, reason: "Cell toggling is only valid on matrix stages." };
      }
      if (state.phase !== "recall") {
        return { ok: false, reason: "Click Start Recall before selecting cells." };
      }
      const total = state.gridSize * state.gridSize;
      if (!Number.isInteger(action.index) || action.index < 0 || action.index >= total) {
        return { ok: false, reason: `Cell index must be between 0 and ${total - 1}.` };
      }
      return { ok: true };
    }

    if (action.type === "submit_matrix") {
      if (state.challengeType !== "matrix") {
        return { ok: false, reason: "Matrix submission is only valid on matrix stages." };
      }
      if (state.phase !== "recall") {
        return { ok: false, reason: "Start recall and select cells before submitting." };
      }
      if (state.selectedCells.length === 0) {
        return { ok: false, reason: "Select at least one cell before submitting." };
      }
      return { ok: true };
    }

    if (action.type === "press_node") {
      if (state.challengeType !== "sequence") {
        return { ok: false, reason: "Node input is only valid on sequence stages." };
      }
      if (state.phase !== "recall") {
        return { ok: false, reason: "Click Start Recall before pressing sequence nodes." };
      }
      if (!Number.isInteger(action.node) || action.node < 0 || action.node >= SEQUENCE_NODE_COUNT) {
        return { ok: false, reason: `Node must be between 0 and ${SEQUENCE_NODE_COUNT - 1}.` };
      }
      return { ok: true };
    }

    if (action.type === "answer_pattern") {
      if (state.challengeType !== "pattern") {
        return { ok: false, reason: "Pattern answers are only valid on pattern stages." };
      }
      if (state.phase !== "recall") {
        return { ok: false, reason: "Current stage is already resolved." };
      }
      if (
        !Number.isInteger(action.optionIndex) ||
        action.optionIndex < 0 ||
        action.optionIndex >= state.patternOptions.length
      ) {
        return { ok: false, reason: "Selected option index is out of range." };
      }
      return { ok: true };
    }

    return { ok: false, reason: "Unknown action type." };
  },
  reduce(state, action) {
    if (action.type === "set_mode") {
      return {
        state: {
          ...state,
          timed: action.timed,
          lastFeedback: action.timed ? "Timed mode enabled (+20% score bonus)." : "Relaxed mode enabled.",
        },
      };
    }

    if (action.type === "start_recall") {
      return {
        state: {
          ...state,
          phase: "recall",
          selectedCells: [],
          recallSequence: [],
          lastFeedback:
            state.challengeType === "matrix"
              ? "Pattern hidden! Select the matching cells and submit."
              : `Pattern hidden! Tap ${state.sequenceLength} nodes in exact order.`,
        },
      };
    }

    if (action.type === "toggle_cell") {
      const exists = state.selectedCells.includes(action.index);
      const selectedCells = exists
        ? state.selectedCells.filter((i) => i !== action.index)
        : [...state.selectedCells, action.index].sort((a, b) => a - b);
      return {
        state: {
          ...state,
          selectedCells,
          lastFeedback: exists ? `Cell ${action.index} deselected.` : `Cell ${action.index} selected.`,
        },
      };
    }

    if (action.type === "submit_matrix") {
      const picked = [...state.selectedCells].sort((a, b) => a - b);
      const target = [...state.memorizePattern].sort((a, b) => a - b);
      if (arraysEqual(picked, target)) {
        const { score, streak, gained } = awardPoints(state, 100 + state.level * 20);
        const completed = state.level >= state.totalLevels;
        const msg = completed
          ? `Matrix verified! Circuit complete (+${gained} pts).`
          : `Matrix verified! +${gained} pts (streak x${streak}). Advance to next stage.`;
        return {
          state: {
            ...state,
            score,
            streak,
            phase: "result",
            levelCleared: true,
            completed,
            lastFeedback: msg,
          },
          feedback: msg,
        };
      }

      const lives = state.lives - 1;
      const failed = lives <= 0;
      const msg = failed
        ? "Incorrect matrix! No lives remaining — circuit offline."
        : `Incorrect matrix! ${lives} life/lives left. Re-study the pattern.`;
      return {
        state: {
          ...state,
          lives,
          streak: 0,
          failed,
          phase: failed ? "result" : "memorize",
          selectedCells: [],
          lastFeedback: msg,
        },
        feedback: msg,
      };
    }

    if (action.type === "press_node") {
      const recallSequence = [...state.recallSequence, action.node];
      if (recallSequence.length < state.sequenceLength) {
        return {
          state: {
            ...state,
            recallSequence,
            lastFeedback: `Recorded node ${action.node} (${recallSequence.length}/${state.sequenceLength}).`,
          },
        };
      }

      if (arraysEqual(recallSequence, state.memorizePattern)) {
        const { score, streak, gained } = awardPoints(state, 120 + state.level * 20);
        const completed = state.level >= state.totalLevels;
        const msg = completed
          ? `Sequence locked! Circuit complete (+${gained} pts).`
          : `Sequence locked! +${gained} pts (streak x${streak}). Advance to next stage.`;
        return {
          state: {
            ...state,
            recallSequence,
            score,
            streak,
            phase: "result",
            levelCleared: true,
            completed,
            lastFeedback: msg,
          },
          feedback: msg,
        };
      }

      const lives = state.lives - 1;
      const failed = lives <= 0;
      const msg = failed
        ? "Sequence mismatch! No lives remaining — circuit offline."
        : `Sequence mismatch! ${lives} life/lives left. Re-study the pulse order.`;
      return {
        state: {
          ...state,
          lives,
          streak: 0,
          failed,
          phase: failed ? "result" : "memorize",
          recallSequence: failed ? recallSequence : [],
          lastFeedback: msg,
        },
        feedback: msg,
      };
    }

    if (action.type === "answer_pattern") {
      if (action.optionIndex === state.patternAnswerIndex) {
        const { score, streak, gained } = awardPoints(state, 140 + state.level * 20);
        const completed = state.level >= state.totalLevels;
        const msg = completed
          ? `Logic matched! All 6 Brain Circuit stages cleared (+${gained} pts).`
          : `Logic matched! +${gained} pts (streak x${streak}). Advance to next stage.`;
        return {
          state: {
            ...state,
            score,
            streak,
            phase: "result",
            levelCleared: true,
            completed,
            lastFeedback: msg,
          },
          feedback: msg,
        };
      }

      const lives = state.lives - 1;
      const failed = lives <= 0;
      const msg = failed
        ? "Wrong progression! No lives remaining — circuit offline."
        : `Wrong progression! ${lives} life/lives left. Try again.`;
      return {
        state: {
          ...state,
          lives,
          streak: 0,
          failed,
          phase: failed ? "result" : "recall",
          lastFeedback: msg,
        },
        feedback: msg,
      };
    }

    // next_level
    const nextLevelData = generateLevelData(state.seed, state.level + 1, state.difficulty);
    return {
      state: {
        ...state,
        ...nextLevelData,
      },
      feedback: nextLevelData.lastFeedback,
    };
  },
  getPublicView(state) {
    const canRevealPattern =
      state.challengeType !== "pattern" && (state.phase === "memorize" || state.phase === "result");
    const view: BrainCircuitPublicView = {
      runtime: "brain-circuit",
      level: state.level,
      totalLevels: state.totalLevels,
      challengeType: state.challengeType,
      phase: state.phase,
      gridSize: state.gridSize,
      selectedCells: [...state.selectedCells],
      sequenceLength: state.sequenceLength,
      recallSequence: [...state.recallSequence],
      score: state.score,
      streak: state.streak,
      lives: state.lives,
      maxLives: state.maxLives,
      timed: state.timed,
      lastFeedback: state.lastFeedback,
      levelCleared: state.levelCleared,
      failed: state.failed,
      completed: state.completed,
    };
    if (canRevealPattern) {
      view.memorizePattern = [...state.memorizePattern];
    }
    if (state.challengeType === "pattern") {
      view.patternPrompt = state.patternPrompt;
      view.patternOptions = [...state.patternOptions];
    }
    return view;
  },
  scorePlayer(state) {
    if (!state.completed) return state.score;
    const lifeBonus = state.lives * Math.round(25 * rules.difficultyMultiplier(state.difficulty));
    return state.score + lifeBonus;
  },
  evaluateOutcome(state) {
    if (state.completed) {
      return {
        status: "won",
        summary: `Cleared all ${state.totalLevels} Brain Circuit stages with ${state.lives} life/lives remaining.`,
      };
    }
    if (state.failed) {
      return {
        status: "lost",
        summary: `Ran out of lives on stage ${state.level}/${state.totalLevels}.`,
      };
    }
    return { status: "ongoing" };
  },
});
