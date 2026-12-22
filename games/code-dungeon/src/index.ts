import { RulesEngine } from "@playforge/game-engine";
import { defineGame } from "@playforge/game-sdk";
import type { Difficulty, GameManifest } from "@playforge/shared";

export type DungeonDir = "N" | "E" | "S" | "W";

export interface DungeonPoint {
  x: number;
  y: number;
}

export interface DungeonPlayer {
  x: number;
  y: number;
  dir: DungeonDir;
  keys: number;
}

export interface TraceEntry {
  step: number;
  line: number;
  cmd: string;
  x: number;
  y: number;
  dir: DungeonDir;
  event: string;
}

interface DungeonLevel {
  title: string;
  brief: string;
  gridSize: number;
  start: { x: number; y: number; dir: DungeonDir };
  exit: DungeonPoint;
  walls: DungeonPoint[];
  gems: DungeonPoint[];
  keys: DungeonPoint[];
  gates: DungeonPoint[];
  baseMaxCommands: number;
  starterProgram: string;
  hint: string;
}

const MAX_REPEAT_COUNT = 12;
const MAX_NESTING_DEPTH = 3;
const MAX_EXECUTION_STEPS = 80;

const LEVELS: DungeonLevel[] = [
  {
    title: "Straight Corridor",
    brief: "Walk down the corridor, COLLECT the gem, and reach the exit portal.",
    gridSize: 5,
    start: { x: 0, y: 2, dir: "E" },
    exit: { x: 4, y: 2 },
    walls: [
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 3, y: 1 },
      { x: 4, y: 1 },
      { x: 0, y: 3 },
      { x: 1, y: 3 },
      { x: 2, y: 3 },
      { x: 3, y: 3 },
      { x: 4, y: 3 },
    ],
    gems: [{ x: 2, y: 2 }],
    keys: [],
    gates: [],
    baseMaxCommands: 8,
    starterProgram: "# Collect the gem and reach the exit!\nMOVE\nMOVE\nCOLLECT\n",
    hint: "Add two more MOVE commands after COLLECT to step onto the exit at (4, 2).",
  },
  {
    title: "Key & Gate Vault",
    brief: "Grab the key, turn LEFT toward the locked gate, OPEN it, collect the gem, and exit.",
    gridSize: 5,
    start: { x: 0, y: 3, dir: "E" },
    exit: { x: 4, y: 1 },
    walls: [
      { x: 0, y: 2 },
      { x: 1, y: 2 },
      { x: 3, y: 2 },
      { x: 4, y: 2 },
      { x: 3, y: 3 },
      { x: 4, y: 3 },
      { x: 2, y: 0 },
    ],
    gems: [{ x: 3, y: 1 }],
    keys: [{ x: 2, y: 3 }],
    gates: [{ x: 2, y: 2 }],
    baseMaxCommands: 14,
    starterProgram: "# Pick up the key, unlock the gate north of (2,3), and reach (4,1)\nMOVE\nMOVE\nCOLLECT\nLEFT\n",
    hint: "After LEFT, use OPEN, MOVE, MOVE, RIGHT, MOVE, COLLECT, MOVE.",
  },
  {
    title: "Loop Gallery",
    brief: "Collect all 5 gems and exit within the command budget using REPEAT loops.",
    gridSize: 6,
    start: { x: 0, y: 4, dir: "E" },
    exit: { x: 4, y: 1 },
    walls: [
      { x: 0, y: 3 },
      { x: 1, y: 3 },
      { x: 2, y: 3 },
      { x: 3, y: 3 },
      { x: 5, y: 4 },
      { x: 5, y: 3 },
      { x: 5, y: 2 },
      { x: 5, y: 1 },
    ],
    gems: [
      { x: 1, y: 4 },
      { x: 2, y: 4 },
      { x: 3, y: 4 },
      { x: 4, y: 3 },
      { x: 4, y: 2 },
    ],
    keys: [],
    gates: [],
    baseMaxCommands: 10,
    starterProgram: "REPEAT 3 {\n  MOVE\n  COLLECT\n}\nMOVE\n",
    hint: "After the first loop and MOVE, turn LEFT, then REPEAT 2 { MOVE / COLLECT }, then MOVE.",
  },
  {
    title: "Conditional Debug",
    brief: "Debug the broken starter script! Handle the locked gate and wall corner safely using IF blocks.",
    gridSize: 6,
    start: { x: 0, y: 4, dir: "E" },
    exit: { x: 4, y: 2 },
    walls: [
      { x: 0, y: 3 },
      { x: 1, y: 3 },
      { x: 2, y: 3 },
      { x: 3, y: 3 },
      { x: 5, y: 4 },
      { x: 5, y: 3 },
      { x: 5, y: 2 },
      { x: 5, y: 1 },
      { x: 3, y: 2 },
      { x: 3, y: 1 },
    ],
    gems: [
      { x: 1, y: 4 },
      { x: 4, y: 4 },
      { x: 4, y: 3 },
    ],
    keys: [{ x: 2, y: 4 }],
    gates: [{ x: 3, y: 4 }],
    baseMaxCommands: 16,
    starterProgram:
      "# Buggy bot script! Fix the locked gate and the wrong wall turn.\nREPEAT 4 {\n  MOVE\n  IF GEM { COLLECT }\n  IF KEY { COLLECT }\n}\nIF WALL { RIGHT }\nMOVE\nCOLLECT\nMOVE\n",
    hint: "Add IF GATE { OPEN } before MOVE inside the loop, and change IF WALL { RIGHT } to IF WALL { LEFT }.",
  },
];

// Safe AST types (NO eval, NO new Function, NO dynamic imports)
type SimpleOp = "MOVE" | "LEFT" | "RIGHT" | "COLLECT" | "OPEN";
type ConditionKind = "GEM" | "WALL" | "KEY" | "GATE";

type AstNode =
  | { kind: "op"; op: SimpleOp; line: number }
  | { kind: "repeat"; count: number; body: AstNode[]; line: number }
  | { kind: "if"; cond: ConditionKind; body: AstNode[]; line: number };

interface ParseError {
  ok: false;
  message: string;
  line: number;
}

interface ParseSuccess {
  ok: true;
  ast: AstNode[];
  commandCount: number;
}

interface Token {
  text: string;
  line: number;
}

function tokenizeProgram(program: string): Token[] {
  const tokens: Token[] = [];
  const lines = program.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    let raw = lines[i] ?? "";
    const hashIdx = raw.indexOf("#");
    if (hashIdx !== -1) raw = raw.slice(0, hashIdx);
    const slashIdx = raw.indexOf("//");
    if (slashIdx !== -1) raw = raw.slice(0, slashIdx);
    const parts = raw.match(/\{|\}|[^\s{}]+/g);
    if (!parts) continue;
    for (const part of parts) {
      tokens.push({ text: part, line: lineNum });
    }
  }
  return tokens;
}

function countAstNodes(nodes: AstNode[]): number {
  let count = 0;
  for (const n of nodes) {
    count += 1;
    if (n.kind === "repeat" || n.kind === "if") {
      count += countAstNodes(n.body);
    }
  }
  return count;
}

function parseProgram(program: string): ParseSuccess | ParseError {
  if (program.length > 4000) {
    return { ok: false, message: "Program exceeds 4000 character limit.", line: 1 };
  }
  const tokens = tokenizeProgram(program);
  let pos = 0;

  function parseBlock(depth: number, stopAtBrace: boolean): AstNode[] | ParseError {
    if (depth > MAX_NESTING_DEPTH) {
      const tok = tokens[pos];
      return {
        ok: false,
        message: `Maximum nesting depth (${MAX_NESTING_DEPTH}) exceeded.`,
        line: tok?.line ?? 1,
      };
    }
    const nodes: AstNode[] = [];
    while (pos < tokens.length) {
      const tok = tokens[pos]!;
      const upper = tok.text.toUpperCase();

      if (upper === "}") {
        if (!stopAtBrace) {
          return { ok: false, message: "Unexpected closing brace '}'.", line: tok.line };
        }
        pos += 1;
        return nodes;
      }

      if (
        upper === "MOVE" ||
        upper === "LEFT" ||
        upper === "RIGHT" ||
        upper === "COLLECT" ||
        upper === "OPEN"
      ) {
        nodes.push({ kind: "op", op: upper, line: tok.line });
        pos += 1;
        continue;
      }

      if (upper === "REPEAT") {
        pos += 1;
        const countTok = tokens[pos];
        if (!countTok || !/^\d+$/.test(countTok.text)) {
          return {
            ok: false,
            message: "REPEAT requires an integer count (1–12).",
            line: tok.line,
          };
        }
        const count = Number(countTok.text);
        if (count < 1 || count > MAX_REPEAT_COUNT) {
          return {
            ok: false,
            message: `REPEAT count must be between 1 and ${MAX_REPEAT_COUNT}.`,
            line: countTok.line,
          };
        }
        pos += 1;
        const openTok = tokens[pos];
        if (!openTok || openTok.text !== "{") {
          return { ok: false, message: "Expected '{' after REPEAT count.", line: tok.line };
        }
        pos += 1;
        const body = parseBlock(depth + 1, true);
        if (!Array.isArray(body)) return body;
        nodes.push({ kind: "repeat", count, body, line: tok.line });
        continue;
      }

      if (upper === "IF") {
        pos += 1;
        const condTok = tokens[pos];
        const condUpper = condTok?.text.toUpperCase();
        if (
          condUpper !== "GEM" &&
          condUpper !== "WALL" &&
          condUpper !== "KEY" &&
          condUpper !== "GATE"
        ) {
          return {
            ok: false,
            message: "IF requires a condition: GEM, WALL, KEY, or GATE.",
            line: condTok?.line ?? tok.line,
          };
        }
        pos += 1;
        const openTok = tokens[pos];
        if (!openTok || openTok.text !== "{") {
          return { ok: false, message: "Expected '{' after IF condition.", line: tok.line };
        }
        pos += 1;
        const body = parseBlock(depth + 1, true);
        if (!Array.isArray(body)) return body;
        nodes.push({ kind: "if", cond: condUpper, body, line: tok.line });
        continue;
      }

      return { ok: false, message: `Unknown command '${tok.text}'.`, line: tok.line };
    }

    if (stopAtBrace) {
      return { ok: false, message: "Missing closing brace '}'.", line: tokens[tokens.length - 1]?.line ?? 1 };
    }
    return nodes;
  }

  const parsed = parseBlock(0, false);
  if (!Array.isArray(parsed)) return parsed;
  if (parsed.length === 0) {
    return { ok: false, message: "Program is empty. Write at least one command.", line: 1 };
  }
  return { ok: true, ast: parsed, commandCount: countAstNodes(parsed) };
}

function samePoint(a: DungeonPoint, b: DungeonPoint): boolean {
  return a.x === b.x && a.y === b.y;
}

function stepForward(x: number, y: number, dir: DungeonDir): DungeonPoint {
  switch (dir) {
    case "N":
      return { x, y: y - 1 };
    case "E":
      return { x: x + 1, y };
    case "S":
      return { x, y: y + 1 };
    case "W":
      return { x: x - 1, y };
  }
}

function turnLeft(dir: DungeonDir): DungeonDir {
  return dir === "N" ? "W" : dir === "W" ? "S" : dir === "S" ? "E" : "N";
}

function turnRight(dir: DungeonDir): DungeonDir {
  return dir === "N" ? "E" : dir === "E" ? "S" : dir === "S" ? "W" : "N";
}

interface ExecResult {
  player: DungeonPlayer;
  gems: DungeonPoint[];
  keys: DungeonPoint[];
  gates: DungeonPoint[];
  trace: TraceEntry[];
  ok: boolean;
  errorLine?: number;
  feedback: string;
}

function executeAst(level: DungeonLevel, ast: AstNode[]): ExecResult {
  const player: DungeonPlayer = {
    x: level.start.x,
    y: level.start.y,
    dir: level.start.dir,
    keys: 0,
  };
  let gems = level.gems.map((g) => ({ ...g }));
  let keys = level.keys.map((k) => ({ ...k }));
  let gates = level.gates.map((g) => ({ ...g }));
  const trace: TraceEntry[] = [];
  let steps = 0;
  let halted = false;
  let ok = true;
  let errorLine: number | undefined;
  let feedback = "Execution finished.";

  const pushTrace = (line: number, cmd: string, event: string) => {
    steps += 1;
    trace.push({
      step: steps,
      line,
      cmd,
      x: player.x,
      y: player.y,
      dir: player.dir,
      event,
    });
  };

  const isWallAt = (p: DungeonPoint): boolean => {
    if (p.x < 0 || p.x >= level.gridSize || p.y < 0 || p.y >= level.gridSize) return true;
    return level.walls.some((w) => samePoint(w, p));
  };

  const isGateAt = (p: DungeonPoint): boolean => gates.some((g) => samePoint(g, p));

  const runNodes = (nodes: AstNode[]) => {
    for (const node of nodes) {
      if (halted) return;
      if (steps >= MAX_EXECUTION_STEPS) {
        halted = true;
        ok = false;
        errorLine = node.line;
        feedback = `Step limit reached (${MAX_EXECUTION_STEPS}). Simplify your loops.`;
        return;
      }

      if (node.kind === "repeat") {
        for (let i = 0; i < node.count; i++) {
          if (halted) return;
          runNodes(node.body);
        }
        continue;
      }

      if (node.kind === "if") {
        const ahead = stepForward(player.x, player.y, player.dir);
        let condMet = false;
        if (node.cond === "GEM") condMet = gems.some((g) => samePoint(g, player));
        if (node.cond === "KEY") condMet = keys.some((k) => samePoint(k, player));
        if (node.cond === "WALL") condMet = isWallAt(ahead);
        if (node.cond === "GATE") condMet = isGateAt(ahead);
        pushTrace(node.line, `IF ${node.cond}`, condMet ? "branch_taken" : "branch_skipped");
        if (condMet) runNodes(node.body);
        continue;
      }

      // Simple opcode
      if (node.op === "LEFT") {
        player.dir = turnLeft(player.dir);
        pushTrace(node.line, "LEFT", "turned_left");
        continue;
      }
      if (node.op === "RIGHT") {
        player.dir = turnRight(player.dir);
        pushTrace(node.line, "RIGHT", "turned_right");
        continue;
      }
      if (node.op === "COLLECT") {
        const gemIdx = gems.findIndex((g) => samePoint(g, player));
        if (gemIdx !== -1) {
          gems = gems.filter((_, idx) => idx !== gemIdx);
          pushTrace(node.line, "COLLECT", "collected_gem");
          continue;
        }
        const keyIdx = keys.findIndex((k) => samePoint(k, player));
        if (keyIdx !== -1) {
          keys = keys.filter((_, idx) => idx !== keyIdx);
          player.keys += 1;
          pushTrace(node.line, "COLLECT", "collected_key");
          continue;
        }
        pushTrace(node.line, "COLLECT", "nothing_to_collect");
        continue;
      }
      if (node.op === "OPEN") {
        const ahead = stepForward(player.x, player.y, player.dir);
        const gateIdx = gates.findIndex((g) => samePoint(g, ahead));
        if (gateIdx === -1) {
          pushTrace(node.line, "OPEN", "no_gate_ahead");
          halted = true;
          ok = false;
          errorLine = node.line;
          feedback = `Line ${node.line}: No locked gate directly ahead to open.`;
          return;
        }
        if (player.keys <= 0) {
          pushTrace(node.line, "OPEN", "missing_key");
          halted = true;
          ok = false;
          errorLine = node.line;
          feedback = `Line ${node.line}: You need a key before opening this gate.`;
          return;
        }
        gates = gates.filter((_, idx) => idx !== gateIdx);
        player.keys -= 1;
        pushTrace(node.line, "OPEN", "opened_gate");
        continue;
      }
      if (node.op === "MOVE") {
        const ahead = stepForward(player.x, player.y, player.dir);
        if (isWallAt(ahead)) {
          pushTrace(node.line, "MOVE", "blocked_wall");
          halted = true;
          ok = false;
          errorLine = node.line;
          feedback = `Line ${node.line}: Crashed into a wall at (${ahead.x}, ${ahead.y}).`;
          return;
        }
        if (isGateAt(ahead)) {
          pushTrace(node.line, "MOVE", "blocked_gate");
          halted = true;
          ok = false;
          errorLine = node.line;
          feedback = `Line ${node.line}: Blocked by locked gate at (${ahead.x}, ${ahead.y}).`;
          return;
        }
        player.x = ahead.x;
        player.y = ahead.y;
        pushTrace(node.line, "MOVE", "moved");
      }
    }
  };

  runNodes(ast);

  return { player, gems, keys, gates, trace, ok, errorLine, feedback };
}

function getLevel(index: number): DungeonLevel {
  return LEVELS[index] ?? LEVELS[0]!;
}

function getMaxCommands(level: DungeonLevel, difficulty: Difficulty): number {
  const delta = difficulty === "easy" ? 4 : difficulty === "hard" ? -1 : 0;
  return Math.max(6, level.baseMaxCommands + delta);
}

function getMaxRuns(difficulty: Difficulty): number {
  if (difficulty === "hard") return 7;
  if (difficulty === "medium") return 10;
  return 15;
}

export interface CodeDungeonState {
  difficulty: Difficulty;
  levelIndex: number;
  totalLevels: number;
  player: DungeonPlayer;
  gems: DungeonPoint[];
  keys: DungeonPoint[];
  gates: DungeonPoint[];
  program: string;
  executionTrace: TraceEntry[];
  lastRunOk: boolean;
  errorLine?: number;
  commandCount: number;
  maxCommands: number;
  hintShown: boolean;
  runsUsed: number;
  maxRuns: number;
  totalCommandsUsed: number;
  levelCleared: boolean;
  won: boolean;
  failed: boolean;
  lastFeedback: string;
}

export type CodeDungeonAction =
  | { type: "set_program"; program: string }
  | { type: "run_program"; program?: string }
  | { type: "next_level" }
  | { type: "hint" };

export interface CodeDungeonPublicView {
  runtime: "code-dungeon";
  levelIndex: number;
  totalLevels: number;
  levelTitle: string;
  brief: string;
  gridSize: number;
  walls: DungeonPoint[];
  gems: DungeonPoint[];
  keys: DungeonPoint[];
  gates: DungeonPoint[];
  exit: DungeonPoint;
  start: { x: number; y: number; dir: DungeonDir };
  player: DungeonPlayer;
  program: string;
  executionTrace: TraceEntry[];
  lastRunOk: boolean;
  errorLine?: number;
  maxCommands: number;
  commandCount: number;
  hintText?: string;
  levelCleared: boolean;
  won: boolean;
  failed: boolean;
  lastFeedback: string;
}

const rules = new RulesEngine();

function initLevelState(
  levelIndex: number,
  difficulty: Difficulty,
  totalCommandsUsed: number
): CodeDungeonState {
  const level = getLevel(levelIndex);
  const parsed = parseProgram(level.starterProgram);
  return {
    difficulty,
    levelIndex,
    totalLevels: LEVELS.length,
    player: { x: level.start.x, y: level.start.y, dir: level.start.dir, keys: 0 },
    gems: level.gems.map((g) => ({ ...g })),
    keys: level.keys.map((k) => ({ ...k })),
    gates: level.gates.map((g) => ({ ...g })),
    program: level.starterProgram,
    executionTrace: [],
    lastRunOk: true,
    commandCount: parsed.ok ? parsed.commandCount : 0,
    maxCommands: getMaxCommands(level, difficulty),
    hintShown: false,
    runsUsed: 0,
    maxRuns: getMaxRuns(difficulty),
    totalCommandsUsed,
    levelCleared: false,
    won: false,
    failed: false,
    lastFeedback: `Level ${levelIndex + 1}/${LEVELS.length} — ${level.title}. ${level.brief}`,
  };
}

export const codeDungeonManifest: GameManifest = {
  id: "builtin-code-dungeon",
  slug: "code-dungeon",
  version: "1.0.0",
  title: "Code Dungeon",
  tagline: "Program your bot through 4 dungeons with a safe, deterministic command VM.",
  description:
    "Write concise command scripts using MOVE, LEFT, RIGHT, COLLECT, OPEN, bounded REPEAT loops, and IF sensors to clear four escalating dungeon puzzles. Executed strictly inside a sandboxed AST interpreter with zero arbitrary code execution.",
  category: "coding",
  modes: ["single-player"],
  capabilities: ["code-sandbox", "save-resume"],
  difficulties: ["easy", "medium", "hard"],
  minPlayers: 1,
  maxPlayers: 1,
  estimatedMinutes: 8,
  accentColor: "#10B981",
  secondaryColor: "#22D3EE",
  artworkKey: "code-dungeon",
  instructions: [
    "Commands: MOVE, LEFT, RIGHT, COLLECT, OPEN.",
    "Control flow: REPEAT N { ... } (1–12, max nesting 3) and IF GEM|KEY|WALL|GATE { ... }.",
    "Click Run Program to trace your bot step-by-step. Collect all gems and stop on the exit tile.",
    "Hard execution cap: 80 steps per run. Use loops to stay within the command budget.",
  ],
  tags: ["coding", "puzzle", "vm", "loops", "debugging"],
  author: "PLAYFORGE Core",
};

export const codeDungeonGame = defineGame<
  CodeDungeonState,
  CodeDungeonAction,
  Record<string, unknown>,
  CodeDungeonPublicView
>({
  manifest: codeDungeonManifest,
  createInitialState(ctx) {
    return initLevelState(0, ctx.difficulty, 0);
  },
  validateAction(state, action) {
    if (!action || typeof action !== "object") {
      return { ok: false, reason: "Invalid action." };
    }
    if (state.won || state.failed) {
      return { ok: false, reason: "Run is already finished. Restart to play again." };
    }

    if (action.type === "next_level") {
      if (!state.levelCleared) {
        return { ok: false, reason: "Clear the current dungeon before advancing." };
      }
      if (state.levelIndex >= state.totalLevels - 1) {
        return { ok: false, reason: "Already at the final dungeon." };
      }
      return { ok: true };
    }

    if (state.levelCleared) {
      return { ok: false, reason: "Level cleared! Advance to the next dungeon." };
    }

    if (action.type === "set_program") {
      if (typeof action.program !== "string") {
        return { ok: false, reason: "Program must be a string." };
      }
      return { ok: true };
    }

    if (action.type === "run_program") {
      if (action.program !== undefined && typeof action.program !== "string") {
        return { ok: false, reason: "Program must be a string." };
      }
      return { ok: true };
    }

    if (action.type === "hint") {
      return { ok: true };
    }

    return { ok: false, reason: "Unknown action type." };
  },
  reduce(state, action) {
    const level = getLevel(state.levelIndex);

    if (action.type === "next_level") {
      const next = initLevelState(state.levelIndex + 1, state.difficulty, state.totalCommandsUsed);
      return { state: next, feedback: next.lastFeedback };
    }

    if (action.type === "hint") {
      return {
        state: {
          ...state,
          hintShown: true,
          lastFeedback: `Hint: ${level.hint}`,
        },
        feedback: level.hint,
      };
    }

    if (action.type === "set_program") {
      const parsed = parseProgram(action.program);
      return {
        state: {
          ...state,
          program: action.program,
          commandCount: parsed.ok ? parsed.commandCount : state.commandCount,
          errorLine: parsed.ok ? undefined : parsed.line,
          lastFeedback: parsed.ok
            ? `Script updated (${parsed.commandCount}/${state.maxCommands} commands).`
            : `Syntax notice (line ${parsed.line}): ${parsed.message}`,
        },
      };
    }

    // run_program
    const source = action.program !== undefined ? action.program : state.program;
    const runsUsed = state.runsUsed + 1;
    const parsed = parseProgram(source);
    if (!parsed.ok) {
      const failed = runsUsed >= state.maxRuns;
      const msg = `Parse error (line ${parsed.line}): ${parsed.message}`;
      return {
        state: {
          ...state,
          program: source,
          runsUsed,
          executionTrace: [],
          lastRunOk: false,
          errorLine: parsed.line,
          failed,
          lastFeedback: failed ? `${msg} Out of run attempts!` : msg,
        },
        feedback: msg,
      };
    }

    if (parsed.commandCount > state.maxCommands) {
      const failed = runsUsed >= state.maxRuns;
      const msg = `Command budget exceeded: ${parsed.commandCount}/${state.maxCommands}. Use REPEAT loops to compact your code.`;
      return {
        state: {
          ...state,
          program: source,
          commandCount: parsed.commandCount,
          runsUsed,
          executionTrace: [],
          lastRunOk: false,
          errorLine: 1,
          failed,
          lastFeedback: failed ? `${msg} Out of run attempts!` : msg,
        },
        feedback: msg,
      };
    }

    const result = executeAst(level, parsed.ast);
    const onExit = samePoint(result.player, level.exit);
    const allGems = result.gems.length === 0;

    if (result.ok && onExit && allGems) {
      const isFinal = state.levelIndex >= state.totalLevels - 1;
      const msg = isFinal
        ? `All 4 Code Dungeons cleared! Final script ran in ${result.trace.length} step(s).`
        : `Dungeon cleared in ${result.trace.length} step(s) with ${parsed.commandCount}/${state.maxCommands} commands!`;
      return {
        state: {
          ...state,
          program: source,
          commandCount: parsed.commandCount,
          player: result.player,
          gems: result.gems,
          keys: result.keys,
          gates: result.gates,
          executionTrace: result.trace,
          lastRunOk: true,
          errorLine: undefined,
          runsUsed,
          totalCommandsUsed: state.totalCommandsUsed + parsed.commandCount,
          levelCleared: true,
          won: isFinal,
          lastFeedback: msg,
        },
        feedback: msg,
      };
    }

    const failed = runsUsed >= state.maxRuns;
    let feedback = result.feedback;
    if (result.ok) {
      if (!onExit && !allGems) {
        feedback = `Stopped at (${result.player.x}, ${result.player.y}) with ${result.gems.length} gem(s) remaining and exit not reached.`;
      } else if (!allGems) {
        feedback = `Reached exit, but ${result.gems.length} gem(s) remain uncollected!`;
      } else {
        feedback = `All gems collected, but bot stopped at (${result.player.x}, ${result.player.y}) instead of exit (${level.exit.x}, ${level.exit.y}).`;
      }
    }
    if (failed) {
      feedback = `${feedback} Out of run attempts!`;
    }

    return {
      state: {
        ...state,
        program: source,
        commandCount: parsed.commandCount,
        player: result.player,
        gems: result.gems,
        keys: result.keys,
        gates: result.gates,
        executionTrace: result.trace,
        lastRunOk: result.ok && onExit && allGems,
        errorLine: result.errorLine,
        runsUsed,
        failed,
        lastFeedback: feedback,
      },
      feedback,
    };
  },
  getPublicView(state) {
    const level = getLevel(state.levelIndex);
    const view: CodeDungeonPublicView = {
      runtime: "code-dungeon",
      levelIndex: state.levelIndex,
      totalLevels: state.totalLevels,
      levelTitle: level.title,
      brief: level.brief,
      gridSize: level.gridSize,
      walls: level.walls.map((w) => ({ ...w })),
      gems: state.gems.map((g) => ({ ...g })),
      keys: state.keys.map((k) => ({ ...k })),
      gates: state.gates.map((g) => ({ ...g })),
      exit: { ...level.exit },
      start: { ...level.start },
      player: { ...state.player },
      program: state.program,
      executionTrace: state.executionTrace.map((t) => ({ ...t })),
      lastRunOk: state.lastRunOk,
      maxCommands: state.maxCommands,
      commandCount: state.commandCount,
      levelCleared: state.levelCleared,
      won: state.won,
      failed: state.failed,
      lastFeedback: state.lastFeedback,
    };
    if (state.errorLine !== undefined) {
      view.errorLine = state.errorLine;
    }
    if (state.hintShown) {
      view.hintText = level.hint;
    }
    return view;
  },
  scorePlayer(state) {
    if (!state.won) return state.levelCleared ? 120 : 0;
    const mult = rules.difficultyMultiplier(state.difficulty);
    const compactnessBonus = Math.max(0, 150 - state.totalCommandsUsed * 3);
    return Math.round((320 + compactnessBonus) * mult);
  },
  evaluateOutcome(state) {
    if (state.won) {
      return {
        status: "won",
        summary: `Cleared all ${state.totalLevels} Code Dungeons using ${state.totalCommandsUsed} total commands.`,
      };
    }
    if (state.failed) {
      return {
        status: "lost",
        summary: `Out of run attempts on ${getLevel(state.levelIndex).title}.`,
      };
    }
    return { status: "ongoing" };
  },
});
