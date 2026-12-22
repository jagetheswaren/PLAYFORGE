import { RulesEngine } from "@playforge/game-engine";
import { defineGame } from "@playforge/game-sdk";
import type { Difficulty, GameManifest } from "@playforge/shared";

interface MysteryAssignment {
  suspect: string;
  room: string;
  tool: string;
}

interface MysteryCase {
  id: string;
  title: string;
  briefing: string;
  difficulty: Difficulty;
  suspects: string[];
  rooms: string[];
  tools: string[];
  clues: string[];
  solution: MysteryAssignment[];
}

const CASES: MysteryCase[] = [
  {
    id: "case-aurora-key",
    title: "Case 01 — The Aurora Vault",
    briefing:
      "A prototype beacon vanished during last night's blackout. Match each suspect to the exact room they entered and the tool they carried.",
    difficulty: "easy",
    suspects: ["Dr. Vale", "Chef Orin", "Pilot Kael"],
    rooms: ["Vault", "Greenhouse", "Observatory"],
    tools: ["Keycard", "Laser", "Magnet"],
    clues: [
      "Dr. Vale did not enter the Vault or the Greenhouse.",
      "The Laser was recovered inside the Vault.",
      "Chef Orin never carried the Keycard or the Laser.",
      "The suspect carrying the Magnet stayed inside the Greenhouse.",
    ],
    solution: [
      { suspect: "Dr. Vale", room: "Observatory", tool: "Keycard" },
      { suspect: "Chef Orin", room: "Greenhouse", tool: "Magnet" },
      { suspect: "Pilot Kael", room: "Vault", tool: "Laser" },
    ],
  },
  {
    id: "case-ghost-rack",
    title: "Case 02 — Ghost in the Server Rack",
    briefing:
      "Someone triggered a phantom firmware push across three sectors. Deduce who visited each wing and which piece of gear matches their logs.",
    difficulty: "medium",
    suspects: ["Sable", "Morrow", "Tenzin"],
    rooms: ["Lab", "Dock", "Server"],
    tools: ["Glove", "Badge", "Cable"],
    clues: [
      "Morrow used the Glove, and was not inside the Dock or the Server.",
      "Neither Sable nor the Badge holder entered the Lab.",
      "The Cable was discovered in the Server, which Tenzin never visited.",
      "Each suspect visited a unique room and carried a unique tool.",
    ],
    solution: [
      { suspect: "Sable", room: "Server", tool: "Cable" },
      { suspect: "Morrow", room: "Lab", tool: "Glove" },
      { suspect: "Tenzin", room: "Dock", tool: "Badge" },
    ],
  },
  {
    id: "case-quad-helix",
    title: "Case 03 — Four-Sector Blackout",
    briefing:
      "Four specialists moved simultaneously through the research ring when the cameras dropped. Cross-reference every clue to reconstruct the complete dossier.",
    difficulty: "hard",
    suspects: ["Nadia", "Victor", "Rina", "Tomas"],
    rooms: ["Core", "Atrium", "Archive", "Hangars"],
    tools: ["Prism", "Wrench", "Lens", "Token"],
    clues: [
      "Victor operated inside the Core and is not linked to the Wrench, Lens, or Token.",
      "Nadia was logged inside the Archive, and never carried the Token or the Wrench.",
      "The Wrench was left in the Hangars, which Tomas did not visit.",
      "The Token was recovered beside the Atrium skylight.",
      "Each specialist matches exactly one room and one tool.",
    ],
    solution: [
      { suspect: "Nadia", room: "Archive", tool: "Lens" },
      { suspect: "Victor", room: "Core", tool: "Prism" },
      { suspect: "Rina", room: "Hangars", tool: "Wrench" },
      { suspect: "Tomas", room: "Atrium", tool: "Token" },
    ],
  },
];

export type CellMark = "unknown" | "no" | "yes";

export interface MysteryGridState {
  caseId: string;
  difficulty: Difficulty;
  marks: Record<string, CellMark>; // key: `${suspect}::${group}::${item}`
  guesses: Record<string, { room: string; tool: string }>;
  hintsUsed: number;
  revealedHints: string[];
  attempts: number;
  maxAttempts: number;
  solved: boolean;
  failed: boolean;
  lastFeedback: string;
}

export type MysteryGridAction =
  | { type: "mark"; suspect: string; group: "room" | "tool"; item: string; value: CellMark }
  | { type: "assign"; suspect: string; room?: string; tool?: string }
  | { type: "hint" }
  | { type: "submit" };

export interface MysteryGridPublicView {
  runtime: "mystery-grid";
  caseId: string;
  title: string;
  briefing: string;
  suspects: string[];
  rooms: string[];
  tools: string[];
  clues: string[];
  marks: Record<string, CellMark>;
  guesses: Record<string, { room: string; tool: string }>;
  hintsUsed: number;
  revealedHints: string[];
  attempts: number;
  maxAttempts: number;
  solved: boolean;
  failed: boolean;
  revealedSolution?: MysteryAssignment[];
  lastFeedback: string;
}

const rules = new RulesEngine();

function getCase(id: string): MysteryCase {
  return CASES.find((c) => c.id === id) ?? CASES[0]!;
}

export const mysteryGridManifest: GameManifest = {
  id: "builtin-mystery-grid",
  slug: "mystery-grid",
  version: "1.0.0",
  title: "Mystery Grid",
  tagline: "Cross-reference clues, mark the matrix, crack the case.",
  description:
    "A deterministic logic-deduction detective engine. Solutions are strictly hidden server-side via getPublicView() until solved. Use elimination marks, request hints at a score cost, and submit your final dossier.",
  category: "mystery",
  modes: ["single-player"],
  capabilities: ["evidence-grid", "save-resume", "undo-history"],
  difficulties: ["easy", "medium", "hard"],
  minPlayers: 1,
  maxPlayers: 1,
  estimatedMinutes: 5,
  accentColor: "#8B5CF6",
  secondaryColor: "#22D3EE",
  artworkKey: "mystery-grid",
  instructions: [
    "Read all clues in the Evidence Feed carefully.",
    "Click cells in the Deduction Matrix to toggle Eliminate (✕), Confirm (✓), or Clear.",
    "Select each suspect's final Room and Tool in the Dossier Panel and press Submit Dossier.",
    "Hints reveal one guaranteed fact at a 40-point deduction.",
  ],
  tags: ["mystery", "logic", "deduction", "puzzle", "detective"],
  author: "PLAYFORGE Core",
};

export const mysteryGridGame = defineGame<
  MysteryGridState,
  MysteryGridAction,
  Record<string, unknown>,
  MysteryGridPublicView
>({
  manifest: mysteryGridManifest,
  createInitialState(ctx) {
    const chosen = CASES.find((c) => c.difficulty === ctx.difficulty) ?? CASES[0]!;
    const guesses: Record<string, { room: string; tool: string }> = {};
    for (const s of chosen.suspects) {
      guesses[s] = { room: "", tool: "" };
    }
    const maxAttempts = ctx.difficulty === "hard" ? 3 : ctx.difficulty === "medium" ? 4 : 5;
    return {
      caseId: chosen.id,
      difficulty: ctx.difficulty,
      marks: {},
      guesses,
      hintsUsed: 0,
      revealedHints: [],
      attempts: 0,
      maxAttempts,
      solved: false,
      failed: false,
      lastFeedback: "Case opened. Mark clues and submit your dossier when ready.",
    };
  },
  validateAction(state, action) {
    if (state.solved || state.failed) {
      return { ok: false, reason: "Case is already closed. Restart to play again." };
    }
    const puzzle = getCase(state.caseId);
    if (!action || typeof action !== "object") {
      return { ok: false, reason: "Invalid action." };
    }
    if (action.type === "mark") {
      if (!puzzle.suspects.includes(action.suspect)) return { ok: false, reason: "Unknown suspect." };
      const list = action.group === "room" ? puzzle.rooms : puzzle.tools;
      if (!list.includes(action.item)) return { ok: false, reason: `Unknown ${action.group}.` };
      if (!["unknown", "no", "yes"].includes(action.value)) return { ok: false, reason: "Invalid mark value." };
      return { ok: true };
    }
    if (action.type === "assign") {
      if (!puzzle.suspects.includes(action.suspect)) return { ok: false, reason: "Unknown suspect." };
      if (action.room !== undefined && action.room !== "" && !puzzle.rooms.includes(action.room)) {
        return { ok: false, reason: "Invalid room selection." };
      }
      if (action.tool !== undefined && action.tool !== "" && !puzzle.tools.includes(action.tool)) {
        return { ok: false, reason: "Invalid tool selection." };
      }
      return { ok: true };
    }
    if (action.type === "hint") {
      if (state.hintsUsed >= puzzle.solution.length) {
        return { ok: false, reason: "All case hints have already been revealed." };
      }
      return { ok: true };
    }
    if (action.type === "submit") {
      for (const s of puzzle.suspects) {
        const g = state.guesses[s];
        if (!g?.room || !g?.tool) {
          return { ok: false, reason: `Assign both a Room and Tool for ${s} before submitting.` };
        }
      }
      return { ok: true };
    }
    return { ok: false, reason: "Unknown action type." };
  },
  reduce(state, action) {
    const puzzle = getCase(state.caseId);
    if (action.type === "mark") {
      const key = `${action.suspect}::${action.group}::${action.item}`;
      const marks = { ...state.marks, [key]: action.value };
      const guesses = { ...state.guesses };
      if (action.value === "yes") {
        const current = guesses[action.suspect] ?? { room: "", tool: "" };
        guesses[action.suspect] =
          action.group === "room"
            ? { ...current, room: action.item }
            : { ...current, tool: action.item };
      }
      return {
        state: {
          ...state,
          marks,
          guesses,
          lastFeedback: `Updated mark: ${action.suspect} → ${action.item} (${action.value}).`,
        },
      };
    }
    if (action.type === "assign") {
      const current = state.guesses[action.suspect] ?? { room: "", tool: "" };
      const next = {
        room: action.room !== undefined ? action.room : current.room,
        tool: action.tool !== undefined ? action.tool : current.tool,
      };
      return {
        state: {
          ...state,
          guesses: { ...state.guesses, [action.suspect]: next },
          lastFeedback: `Dossier updated for ${action.suspect}.`,
        },
      };
    }
    if (action.type === "hint") {
      const fact = puzzle.solution[state.hintsUsed]!;
      const hintText = `Confirmed Intel: ${fact.suspect} was linked to the ${fact.room}.`;
      const marks = {
        ...state.marks,
        [`${fact.suspect}::room::${fact.room}`]: "yes" as CellMark,
      };
      const current = state.guesses[fact.suspect] ?? { room: "", tool: "" };
      return {
        state: {
          ...state,
          marks,
          guesses: { ...state.guesses, [fact.suspect]: { ...current, room: fact.room } },
          hintsUsed: state.hintsUsed + 1,
          revealedHints: [...state.revealedHints, hintText],
          lastFeedback: hintText,
        },
        feedback: hintText,
      };
    }

    // submit
    let exactMatches = 0;
    for (const sol of puzzle.solution) {
      const g = state.guesses[sol.suspect];
      if (g && g.room === sol.room && g.tool === sol.tool) {
        exactMatches += 1;
      }
    }
    const attempts = state.attempts + 1;
    if (exactMatches === puzzle.solution.length) {
      return {
        state: {
          ...state,
          attempts,
          solved: true,
          lastFeedback: `Case Closed! All ${exactMatches}/${puzzle.solution.length} dossiers verified.`,
        },
        feedback: "Case Closed! Every deduction is exact.",
      };
    }
    const failed = attempts >= state.maxAttempts;
    return {
      state: {
        ...state,
        attempts,
        failed,
        lastFeedback: failed
          ? `Investigation terminated. ${exactMatches}/${puzzle.solution.length} suspects were fully matched.`
          : `${exactMatches} of ${puzzle.solution.length} suspects match both Room and Tool. ${state.maxAttempts - attempts} submission(s) left.`,
      },
      feedback: `${exactMatches}/${puzzle.solution.length} fully matched.`,
    };
  },
  getPublicView(state) {
    const puzzle = getCase(state.caseId);
    const reveal = state.solved || state.failed;
    return {
      runtime: "mystery-grid",
      caseId: puzzle.id,
      title: puzzle.title,
      briefing: puzzle.briefing,
      suspects: [...puzzle.suspects],
      rooms: [...puzzle.rooms],
      tools: [...puzzle.tools],
      clues: [...puzzle.clues],
      marks: { ...state.marks },
      guesses: structuredClone(state.guesses),
      hintsUsed: state.hintsUsed,
      revealedHints: [...state.revealedHints],
      attempts: state.attempts,
      maxAttempts: state.maxAttempts,
      solved: state.solved,
      failed: state.failed,
      revealedSolution: reveal ? puzzle.solution.map((s) => ({ ...s })) : undefined,
      lastFeedback: state.lastFeedback,
    };
  },
  scorePlayer(state) {
    if (!state.solved) return 0;
    const mult = rules.difficultyMultiplier(state.difficulty);
    const base = 260;
    const hintPenalty = state.hintsUsed * 40;
    const attemptPenalty = Math.max(0, state.attempts - 1) * 35;
    return Math.max(50, Math.round((base - hintPenalty - attemptPenalty) * mult));
  },
  evaluateOutcome(state) {
    if (state.solved) {
      return { status: "won", summary: `Solved ${getCase(state.caseId).title} in ${state.attempts} submission(s).` };
    }
    if (state.failed) {
      return { status: "lost", summary: `Out of dossier submissions.` };
    }
    return { status: "ongoing" };
  },
});
