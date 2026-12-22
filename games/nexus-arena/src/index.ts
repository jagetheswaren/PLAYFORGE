import { RulesEngine } from "@playforge/game-engine";
import { defineGame } from "@playforge/game-sdk";
import type { Difficulty, GameManifest } from "@playforge/shared";
import { z } from "zod";

export type NexusMode = "dream-level" | "code-arena" | "watch-party";
export type NexusBiome = "solar-ruins" | "crystal-caverns" | "cyber-foundry" | "frost-spire";
export type NexusTile = "empty" | "wall" | "gem" | "hazard" | "key" | "portal" | "beacon";
export type MoveDir = "N" | "S" | "E" | "W";
export type BotOp =
  | "MOVE_N"
  | "MOVE_S"
  | "MOVE_E"
  | "MOVE_W"
  | "SEEK_GEM"
  | "SEEK_BEACON"
  | "SHIELD"
  | "DASH_E"
  | "DASH_W"
  | "REPEAT_2";

export const NexusLevelJsonSchema = z.object({
  name: z.string().min(2).max(60),
  biome: z.enum(["solar-ruins", "crystal-caverns", "cyber-foundry", "frost-spire"]),
  size: z.number().int().min(5).max(9),
  tiles: z.array(z.array(z.enum(["empty", "wall", "gem", "hazard", "key", "portal", "beacon"]))).min(5).max(9),
});
export type NexusLevelJson = z.infer<typeof NexusLevelJsonSchema>;

export interface NexusPlayerState {
  id: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  hasKey: boolean;
  shield: number;
  gems: number;
  score: number;
  reachedPortal: boolean;
}

export interface BotTraceFrame {
  tick: number;
  playerOp: BotOp;
  playerPos: [number, number];
  playerScore: number;
  rivalPos: [number, number];
  rivalScore: number;
  note: string;
}

export interface NexusState {
  mode: NexusMode;
  difficulty: Difficulty;
  seed: string;
  levelName: string;
  biome: NexusBiome;
  size: number;
  tiles: NexusTile[][];
  players: Record<string, NexusPlayerState>;
  playerOrder: string[];
  turn: number;
  maxTurns: number;
  totalGems: number;
  // CodeArena fields
  botProgram: BotOp[];
  rivalStrategy: "greedy-seeker" | "cautious-guard" | "blitz-runner";
  rivalPos: [number, number];
  rivalScore: number;
  rivalHp: number;
  lastTrace: BotTraceFrame[];
  arenaDuelDone: boolean;
  // WatchParty fields
  partyRound: number;
  maxPartyRounds: number;
  // Common outcome
  won: boolean;
  failed: boolean;
  lastFeedback: string;
}

export type NexusAction =
  | { type: "switch_mode"; mode: NexusMode }
  | { type: "regenerate"; biome?: NexusBiome; prompt?: string }
  | { type: "move"; dir: MoveDir }
  | { type: "edit_tile"; x: number; y: number; tile: NexusTile }
  | { type: "import_level"; level: unknown }
  | { type: "set_program"; program: BotOp[]; rivalStrategy?: "greedy-seeker" | "cautious-guard" | "blitz-runner" }
  | { type: "run_bot_duel" }
  | { type: "next_party_round" };

export interface NexusPublicView {
  runtime: "nexus-arena";
  mode: NexusMode;
  levelName: string;
  biome: NexusBiome;
  seed: string;
  size: number;
  tiles: NexusTile[][];
  players: Record<string, NexusPlayerState>;
  myId: string;
  turn: number;
  maxTurns: number;
  totalGems: number;
  botProgram: BotOp[];
  rivalStrategy: "greedy-seeker" | "cautious-guard" | "blitz-runner";
  rivalPos: [number, number];
  rivalScore: number;
  rivalHp: number;
  lastTrace: BotTraceFrame[];
  arenaDuelDone: boolean;
  partyRound: number;
  maxPartyRounds: number;
  levelExportJson: NexusLevelJson;
  won: boolean;
  failed: boolean;
  lastFeedback: string;
  allowedBotOps: BotOp[];
}

const ALLOWED_BOT_OPS: BotOp[] = [
  "MOVE_N",
  "MOVE_S",
  "MOVE_E",
  "MOVE_W",
  "SEEK_GEM",
  "SEEK_BEACON",
  "SHIELD",
  "DASH_E",
  "DASH_W",
  "REPEAT_2",
];

const BIOMES: NexusBiome[] = ["solar-ruins", "crystal-caverns", "cyber-foundry", "frost-spire"];
const rules = new RulesEngine();

function inferBiomeFromPrompt(prompt: string, fallback: NexusBiome): NexusBiome {
  const lower = prompt.toLowerCase();
  if (lower.includes("ice") || lower.includes("frost") || lower.includes("snow")) return "frost-spire";
  if (lower.includes("crystal") || lower.includes("cave") || lower.includes("gem")) return "crystal-caverns";
  if (lower.includes("cyber") || lower.includes("foundry") || lower.includes("mech") || lower.includes("factory")) return "cyber-foundry";
  if (lower.includes("sun") || lower.includes("desert") || lower.includes("solar") || lower.includes("ruin")) return "solar-ruins";
  return fallback;
}

function generateArena(seed: string, size: number, biome: NexusBiome, difficulty: Difficulty, label?: string) {
  const rng = rules.createSeededRng(`${seed}:${biome}:${size}`);
  const tiles: NexusTile[][] = Array.from({ length: size }, () => Array.from({ length: size }, () => "empty" as NexusTile));

  const wallDensity = difficulty === "hard" ? 0.2 : difficulty === "medium" ? 0.14 : 0.1;
  const hazardDensity = difficulty === "hard" ? 0.14 : difficulty === "medium" ? 0.09 : 0.05;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Keep corners clear for spawns/portal
      if ((x <= 1 && y <= 1) || (x >= size - 2 && y >= size - 2) || (x === 0 && y === size - 1) || (x === size - 1 && y === 0)) {
        continue;
      }
      const r = rng();
      if (r < wallDensity) tiles[y]![x] = "wall";
      else if (r < wallDensity + hazardDensity) tiles[y]![x] = "hazard";
    }
  }

  // Place center beacon
  const mid = Math.floor(size / 2);
  tiles[mid]![mid] = "beacon";

  // Ensure guaranteed navigable cross corridor through middle
  for (let i = 1; i < size - 1; i++) {
    if (tiles[mid]![i] === "wall") tiles[mid]![i] = "empty";
    if (tiles[i]![mid] === "wall") tiles[i]![mid] = "empty";
  }

  // Place key & portal
  const keyX = 0;
  const keyY = size - 1;
  const portalX = size - 1;
  const portalY = size - 1;
  tiles[keyY]![keyX] = "key";
  tiles[portalY]![portalX] = "portal";

  // Scatter energy gems
  let gemTarget = difficulty === "hard" ? 7 : difficulty === "medium" ? 6 : 5;
  let gemsPlaced = 0;
  let guard = 0;
  while (gemsPlaced < gemTarget && guard < 120) {
    guard++;
    const x = Math.floor(rng() * size);
    const y = Math.floor(rng() * size);
    if (tiles[y]![x] === "empty" && !(x === 0 && y === 0) && !(x === size - 1 && y === 0)) {
      tiles[y]![x] = "gem";
      gemsPlaced++;
    }
  }

  const name = label?.trim() ? label.trim().slice(0, 48) : `${biome.replace(/-/g, " ").toUpperCase()} #${Math.floor(rng() * 900 + 100)}`;
  return { tiles, totalGems: gemsPlaced, name };
}

function deltaForDir(dir: MoveDir): [number, number] {
  if (dir === "N") return [0, -1];
  if (dir === "S") return [0, 1];
  if (dir === "E") return [1, 0];
  return [-1, 0];
}

function findNearestTile(tiles: NexusTile[][], fromX: number, fromY: number, target: NexusTile): [number, number] | null {
  let best: [number, number] | null = null;
  let bestDist = Infinity;
  for (let y = 0; y < tiles.length; y++) {
    for (let x = 0; x < tiles[y]!.length; x++) {
      if (tiles[y]![x] === target) {
        const d = Math.abs(x - fromX) + Math.abs(y - fromY);
        if (d < bestDist) {
          bestDist = d;
          best = [x, y];
        }
      }
    }
  }
  return best;
}

function stepToward(tiles: NexusTile[][], x: number, y: number, tx: number, ty: number): [number, number] {
  const candidates: Array<[number, number]> = [
    [x + Math.sign(tx - x), y],
    [x, y + Math.sign(ty - y)],
    [x + 1, y],
    [x - 1, y],
    [x, y + 1],
    [x, y - 1],
  ];
  const size = tiles.length;
  for (const [nx, ny] of candidates) {
    if (nx >= 0 && ny >= 0 && nx < size && ny < size && (nx !== x || ny !== y)) {
      const t = tiles[ny]![nx]!;
      if (t !== "wall" && t !== "hazard") return [nx, ny];
    }
  }
  return [x, y];
}

function countGems(tiles: NexusTile[][]): number {
  let n = 0;
  for (const row of tiles) {
    for (const c of row) if (c === "gem") n++;
  }
  return n;
}

function initPlayers(playerIds: string[], size: number, difficulty: Difficulty): Record<string, NexusPlayerState> {
  const maxHp = difficulty === "hard" ? 60 : difficulty === "medium" ? 80 : 100;
  const spawns: Array<[number, number]> = [
    [0, 0],
    [size - 1, 0],
    [0, Math.floor(size / 2)],
    [size - 1, Math.floor(size / 2)],
    [1, 0],
    [size - 2, 0],
    [1, size - 2],
    [size - 2, 1],
  ];
  const map: Record<string, NexusPlayerState> = {};
  playerIds.forEach((id, i) => {
    const [sx, sy] = spawns[i % spawns.length]!;
    map[id] = {
      id,
      x: sx,
      y: sy,
      hp: maxHp,
      maxHp,
      hasKey: false,
      shield: 0,
      gems: 0,
      score: 0,
      reachedPortal: false,
    };
  });
  return map;
}

export const nexusArenaManifest: GameManifest = {
  id: "playforge-nexus-arena",
  slug: "nexus-arena",
  version: "1.0.0",
  title: "PLAYFORGE NEXUS",
  tagline: "DreamLevel + CodeArena + WatchParty Arena unified in one evolving game universe.",
  description:
    "PLAYFORGE 3.0's flagship mashup combining three original systems on one validated level schema: DreamLevel (procedural biome generator & live tile JSON editor), CodeArena (safe deterministic bot-programming battle vs AI rivals — zero eval), and WatchParty Arena (live Socket.IO multiplayer mini-arena for 2–8 players).",
  category: "strategy",
  modes: ["single-player", "multiplayer", "turn-based", "messaging"],
  capabilities: ["procedural-world", "code-sandbox", "multiplayer-sync", "declarative-content", "save-resume", "sms-commands"],
  difficulties: ["easy", "medium", "hard"],
  minPlayers: 1,
  maxPlayers: 8,
  estimatedMinutes: 8,
  accentColor: "#E8A33D",
  secondaryColor: "#4EC4B6",
  artworkKey: "nexus-arena",
  instructions: [
    "DreamLevel: Explore the procedural biome, edit tiles or import/export validated level JSON, grab the Key, and enter the Portal.",
    "CodeArena: Queue up to 12 safe bot opcodes (zero eval!) and race your rival AI bot across the exact same arena grid.",
    "WatchParty Arena: Host a live multiplayer room and race friends to claim Gems and the Center Beacon across 3 rounds.",
    "SMS/WhatsApp: Send N/S/E/W to move, MODE DREAM/CODE/PARTY to switch, RUN for bot duel, or NEW for a fresh island.",
  ],
  tags: ["nexus", "dreamlevel", "codearena", "watchparty", "level-editor", "bot-battle", "multiplayer"],
  author: "PLAYFORGE Core Team",
  isPlugin: false,
};

export const nexusArenaGame = defineGame<NexusState, NexusAction, Record<string, unknown>, NexusPublicView>({
  manifest: nexusArenaManifest,
  createInitialState(ctx) {
    const size = ctx.difficulty === "easy" ? 7 : ctx.difficulty === "medium" ? 7 : 9;
    const isMulti = ctx.playerIds.length > 1 || ctx.mode === "multiplayer";
    const biome: NexusBiome = BIOMES[Math.floor(rules.createSeededRng(ctx.seed)() * BIOMES.length)] ?? "solar-ruins";
    const arena = generateArena(ctx.seed, size, biome, ctx.difficulty);
    return {
      mode: isMulti ? "watch-party" : "dream-level",
      difficulty: ctx.difficulty,
      seed: ctx.seed,
      levelName: arena.name,
      biome,
      size,
      tiles: arena.tiles,
      players: initPlayers(ctx.playerIds, size, ctx.difficulty),
      playerOrder: [...ctx.playerIds],
      turn: 0,
      maxTurns: ctx.difficulty === "hard" ? 28 : 36,
      totalGems: arena.totalGems,
      botProgram: ["SEEK_GEM", "SEEK_GEM", "SEEK_BEACON", "SHIELD", "SEEK_GEM", "SEEK_BEACON"],
      rivalStrategy: ctx.difficulty === "hard" ? "blitz-runner" : ctx.difficulty === "medium" ? "greedy-seeker" : "cautious-guard",
      rivalPos: [size - 1, 0],
      rivalScore: 0,
      rivalHp: 80,
      lastTrace: [],
      arenaDuelDone: false,
      partyRound: 1,
      maxPartyRounds: 3,
      won: false,
      failed: false,
      lastFeedback: isMulti
        ? "WatchParty Arena live! Race for Gems & the Center Beacon."
        : "DreamLevel ready! Collect gems, grab the Key, unlock the Portal — or switch to CodeArena.",
    };
  },
  validateAction(state, action, actorId) {
    if (!action || typeof action !== "object") return { ok: false, reason: "Invalid action payload." };
    if (action.type === "switch_mode") {
      if (!["dream-level", "code-arena", "watch-party"].includes(action.mode)) return { ok: false, reason: "Unknown NEXUS mode." };
      return { ok: true };
    }
    if (action.type === "regenerate") return { ok: true };
    if (action.type === "import_level") {
      const parsed = NexusLevelJsonSchema.safeParse(action.level);
      if (!parsed.success) return { ok: false, reason: "Invalid level JSON schema." };
      if (parsed.data.tiles.length !== parsed.data.size || parsed.data.tiles.some((r) => r.length !== parsed.data.size)) {
        return { ok: false, reason: "Tile grid dimensions must match declared size." };
      }
      return { ok: true };
    }
    if (action.type === "edit_tile") {
      if (action.x < 0 || action.y < 0 || action.x >= state.size || action.y >= state.size) {
        return { ok: false, reason: "Tile coordinates out of bounds." };
      }
      if (!["empty", "wall", "gem", "hazard", "key", "portal", "beacon"].includes(action.tile)) {
        return { ok: false, reason: "Invalid tile type." };
      }
      return { ok: true };
    }
    if (action.type === "set_program") {
      if (!Array.isArray(action.program) || action.program.length === 0 || action.program.length > 12) {
        return { ok: false, reason: "Bot program must contain 1–12 instructions." };
      }
      if (action.program.some((op) => !ALLOWED_BOT_OPS.includes(op))) {
        return { ok: false, reason: "Unsupported bot opcode detected." };
      }
      return { ok: true };
    }
    if (action.type === "run_bot_duel") {
      if (state.botProgram.length === 0) return { ok: false, reason: "Queue at least 1 bot instruction first." };
      return { ok: true };
    }
    if (action.type === "next_party_round") {
      if (state.partyRound >= state.maxPartyRounds) return { ok: false, reason: "Final WatchParty round reached." };
      return { ok: true };
    }
    if (action.type === "move") {
      if (state.won || state.failed) return { ok: false, reason: "Round complete. Regenerate or restart." };
      if (!["N", "S", "E", "W"].includes(action.dir)) return { ok: false, reason: "Invalid direction." };
      if (!state.players[actorId]) return { ok: false, reason: "Player not in arena." };
      return { ok: true };
    }
    return { ok: false, reason: "Unknown action type." };
  },
  reduce(state, action, actorId) {
    const next = structuredClone(state);
    if (action.type === "switch_mode") {
      next.mode = action.mode;
      next.lastFeedback =
        action.mode === "dream-level"
          ? "DreamLevel mode active: edit tiles, import JSON, grab Key → Portal."
          : action.mode === "code-arena"
          ? "CodeArena active: program your bot queue and launch the AI duel."
          : "WatchParty Arena active: compete live for Gems & Beacons!";
      return { state: next, feedback: next.lastFeedback };
    }
    if (action.type === "regenerate") {
      const biome = action.prompt
        ? inferBiomeFromPrompt(action.prompt, action.biome ?? next.biome)
        : action.biome ?? BIOMES[(BIOMES.indexOf(next.biome) + 1) % BIOMES.length]!;
      const nextSeed = `${state.seed}:r${state.turn + 1}:${biome}`;
      const arena = generateArena(nextSeed, next.size, biome, next.difficulty, action.prompt);
      next.seed = nextSeed;
      next.biome = biome;
      next.levelName = arena.name;
      next.tiles = arena.tiles;
      next.totalGems = arena.totalGems;
      next.players = initPlayers(next.playerOrder, next.size, next.difficulty);
      next.turn = 0;
      next.won = false;
      next.failed = false;
      next.arenaDuelDone = false;
      next.lastTrace = [];
      next.rivalPos = [next.size - 1, 0];
      next.rivalScore = 0;
      next.rivalHp = 80;
      next.lastFeedback = `Generated "${next.levelName}" (${biome}).`;
      return { state: next, feedback: next.lastFeedback };
    }
    if (action.type === "import_level") {
      const parsed = NexusLevelJsonSchema.parse(action.level);
      next.size = parsed.size;
      next.biome = parsed.biome;
      next.levelName = parsed.name;
      next.tiles = parsed.tiles;
      next.totalGems = countGems(parsed.tiles);
      next.players = initPlayers(next.playerOrder, next.size, next.difficulty);
      next.turn = 0;
      next.won = false;
      next.failed = false;
      next.arenaDuelDone = false;
      next.lastTrace = [];
      next.lastFeedback = `Imported validated level JSON: "${parsed.name}".`;
      return { state: next, feedback: next.lastFeedback };
    }
    if (action.type === "edit_tile") {
      next.tiles[action.y]![action.x] = action.tile;
      next.totalGems = countGems(next.tiles);
      next.lastFeedback = `Placed ${action.tile} at (${action.x}, ${action.y}).`;
      return { state: next, feedback: next.lastFeedback };
    }
    if (action.type === "set_program") {
      next.botProgram = [...action.program];
      if (action.rivalStrategy) next.rivalStrategy = action.rivalStrategy;
      next.lastFeedback = `Updated bot queue (${next.botProgram.length} ops).`;
      return { state: next, feedback: next.lastFeedback };
    }
    if (action.type === "next_party_round") {
      next.partyRound += 1;
      const arena = generateArena(`${next.seed}:p${next.partyRound}`, next.size, BIOMES[next.partyRound % BIOMES.length]!, next.difficulty, `Party Round ${next.partyRound}`);
      next.biome = BIOMES[next.partyRound % BIOMES.length]!;
      next.levelName = arena.name;
      next.tiles = arena.tiles;
      next.totalGems = arena.totalGems;
      // Preserve player scores across party rounds!
      const prevScores: Record<string, number> = {};
      for (const [id, p] of Object.entries(next.players)) prevScores[id] = p.score;
      next.players = initPlayers(next.playerOrder, next.size, next.difficulty);
      for (const [id, sc] of Object.entries(prevScores)) next.players[id]!.score = sc;
      next.lastFeedback = `WatchParty Round ${next.partyRound}/${next.maxPartyRounds} started!`;
      return { state: next, feedback: next.lastFeedback };
    }
    if (action.type === "run_bot_duel") {
      const p = next.players[actorId] ?? Object.values(next.players)[0]!;
      const simTiles = structuredClone(next.tiles);
      let [px, py] = [0, 0];
      let [rx, ry] = [next.size - 1, 0];
      let pScore = 0;
      let rScore = 0;
      let pShield = 0;
      let pHp = p.maxHp;
      let rHp = 80;
      const trace: BotTraceFrame[] = [];

      // Flatten REPEAT_2 safely (max 12 ticks)
      const expanded: BotOp[] = [];
      for (let i = 0; i < next.botProgram.length && expanded.length < 12; i++) {
        const op = next.botProgram[i]!;
        if (op === "REPEAT_2" && expanded.length > 0) {
          const prevOp = expanded[expanded.length - 1]!;
          if (prevOp !== "REPEAT_2") expanded.push(prevOp);
        } else {
          expanded.push(op);
        }
      }

      const maxTicks = Math.min(12, Math.max(6, expanded.length));
      for (let tick = 0; tick < maxTicks; tick++) {
        const op = expanded[tick % expanded.length]!;
        let note = `${op}`;

        // Player bot step
        if (op === "SHIELD") {
          pShield = 1;
          note = "Shield armed";
        } else if (op === "SEEK_GEM") {
          const g = findNearestTile(simTiles, px, py, "gem") ?? findNearestTile(simTiles, px, py, "beacon");
          if (g) [px, py] = stepToward(simTiles, px, py, g[0], g[1]);
        } else if (op === "SEEK_BEACON") {
          const b = findNearestTile(simTiles, px, py, "beacon");
          if (b) [px, py] = stepToward(simTiles, px, py, b[0], b[1]);
        } else if (op === "DASH_E" || op === "DASH_W") {
          const dx = op === "DASH_E" ? 1 : -1;
          for (let step = 0; step < 2; step++) {
            const nx = px + dx;
            if (nx >= 0 && nx < next.size && simTiles[py]![nx] !== "wall") px = nx;
          }
        } else {
          const dir = op.replace("MOVE_", "") as MoveDir;
          const [dx, dy] = deltaForDir(dir);
          const nx = px + dx;
          const ny = py + dy;
          if (nx >= 0 && ny >= 0 && nx < next.size && ny < next.size && simTiles[ny]![nx] !== "wall") {
            px = nx;
            py = ny;
          }
        }

        const pTile = simTiles[py]![px]!;
        if (pTile === "gem") {
          pScore += 100;
          simTiles[py]![px] = "empty";
          note += " (+100 gem)";
        } else if (pTile === "beacon") {
          pScore += 60;
          note += " (+60 beacon)";
        } else if (pTile === "hazard") {
          if (pShield > 0) {
            pShield = 0;
            note += " (shield blocked hazard!)";
          } else {
            pHp = Math.max(0, pHp - 20);
            pScore = Math.max(0, pScore - 25);
            note += " (-25 hazard)";
          }
        }

        // Rival AI Bot step
        const rTarget =
          next.rivalStrategy === "blitz-runner"
            ? findNearestTile(simTiles, rx, ry, "beacon")
            : findNearestTile(simTiles, rx, ry, "gem") ?? findNearestTile(simTiles, rx, ry, "beacon");
        if (rTarget) [rx, ry] = stepToward(simTiles, rx, ry, rTarget[0], rTarget[1]);
        const rTile = simTiles[ry]![rx]!;
        if (rTile === "gem") {
          rScore += next.rivalStrategy === "cautious-guard" ? 80 : 95;
          simTiles[ry]![rx] = "empty";
        } else if (rTile === "beacon") {
          rScore += next.rivalStrategy === "blitz-runner" ? 55 : 40;
        }

        trace.push({
          tick: tick + 1,
          playerOp: op,
          playerPos: [px, py],
          playerScore: pScore,
          rivalPos: [rx, ry],
          rivalScore: rScore,
          note,
        });
      }

      p.x = px;
      p.y = py;
      p.hp = pHp;
      p.score += pScore;
      next.rivalPos = [rx, ry];
      next.rivalScore = rScore;
      next.rivalHp = rHp;
      next.lastTrace = trace;
      next.arenaDuelDone = true;
      next.tiles = simTiles;
      if (pScore >= rScore) {
        next.won = true;
        next.lastFeedback = `CodeArena Victory! Your bot scored ${pScore} vs ${next.rivalStrategy} (${rScore}).`;
      } else {
        next.lastFeedback = `Rival ${next.rivalStrategy} edged ahead (${rScore} vs ${pScore}). Tweak opcodes & rerun!`;
      }
      return { state: next, feedback: next.lastFeedback };
    }

    // Standard move action (DreamLevel & WatchParty Arena)
    const p = next.players[actorId]!;
    const [dx, dy] = deltaForDir(action.dir);
    const nx = p.x + dx;
    const ny = p.y + dy;
    if (nx < 0 || ny < 0 || nx >= next.size || ny >= next.size) {
      next.lastFeedback = "Edge of island reached.";
      return { state: next, feedback: next.lastFeedback };
    }
    const tile = next.tiles[ny]![nx]!;
    if (tile === "wall") {
      next.lastFeedback = "Blocked by wall.";
      return { state: next, feedback: next.lastFeedback };
    }
    p.x = nx;
    p.y = ny;
    next.turn += 1;

    if (tile === "gem") {
      p.gems += 1;
      p.score += 100;
      next.tiles[ny]![nx] = "empty";
      next.lastFeedback = `Collected energy gem! (+100 pts)`;
    } else if (tile === "beacon") {
      p.score += 75;
      next.lastFeedback = `Synced with Center Beacon! (+75 pts)`;
    } else if (tile === "key") {
      p.hasKey = true;
      p.score += 120;
      next.tiles[ny]![nx] = "empty";
      next.lastFeedback = `Portal Key acquired! Reach the Portal.`;
    } else if (tile === "hazard") {
      p.hp = Math.max(0, p.hp - 20);
      next.lastFeedback = `Energy hazard! -20 HP (${p.hp}/${p.maxHp}).`;
      if (p.hp <= 0) {
        next.failed = true;
        next.lastFeedback = "Suit integrity depleted! Regenerate or restart.";
      }
    } else if (tile === "portal") {
      if (p.hasKey || next.mode === "watch-party") {
        p.reachedPortal = true;
        p.score += 200;
        if (next.mode === "watch-party" && next.partyRound < next.maxPartyRounds) {
          next.lastFeedback = "Round portal cleared! Host can advance to next WatchParty round.";
        } else {
          next.won = true;
          next.lastFeedback = `Portal unlocked! Escaped "${next.levelName}" with ${p.score} pts.`;
        }
      } else {
        next.lastFeedback = "Portal locked — grab the Key first!";
      }
    } else {
      next.lastFeedback = `Moved ${action.dir} to (${nx}, ${ny}).`;
    }

    if (next.turn >= next.maxTurns && !next.won && next.mode === "dream-level") {
      next.failed = true;
      next.lastFeedback = "Turn limit reached before exiting the portal.";
    }
    return { state: next, feedback: next.lastFeedback };
  },
  getPublicView(state, playerId) {
    return {
      runtime: "nexus-arena",
      mode: state.mode,
      levelName: state.levelName,
      biome: state.biome,
      seed: state.seed,
      size: state.size,
      tiles: state.tiles.map((r) => [...r]),
      players: structuredClone(state.players),
      myId: playerId,
      turn: state.turn,
      maxTurns: state.maxTurns,
      totalGems: countGems(state.tiles),
      botProgram: [...state.botProgram],
      rivalStrategy: state.rivalStrategy,
      rivalPos: [...state.rivalPos] as [number, number],
      rivalScore: state.rivalScore,
      rivalHp: state.rivalHp,
      lastTrace: [...state.lastTrace],
      arenaDuelDone: state.arenaDuelDone,
      partyRound: state.partyRound,
      maxPartyRounds: state.maxPartyRounds,
      levelExportJson: {
        name: state.levelName,
        biome: state.biome,
        size: state.size,
        tiles: state.tiles.map((r) => [...r]),
      },
      won: state.won,
      failed: state.failed,
      lastFeedback: state.lastFeedback,
      allowedBotOps: [...ALLOWED_BOT_OPS],
    };
  },
  getAvailableCommands: () => [
    { command: "N / S / E / W", description: "Move across the NEXUS island" },
    { command: "MODE DREAM | CODE | PARTY", description: "Switch between DreamLevel, CodeArena & WatchParty" },
    { command: "RUN", description: "Execute queued CodeArena bot duel" },
    { command: "NEW", description: "Generate a fresh procedural island" },
  ],
  parseTextCommand(input) {
    const t = input.trim().toUpperCase();
    if (["N", "S", "E", "W"].includes(t)) return { type: "move", dir: t as MoveDir };
    if (t === "RUN") return { type: "run_bot_duel" };
    if (t === "NEW") return { type: "regenerate" };
    if (t === "MODE DREAM") return { type: "switch_mode", mode: "dream-level" };
    if (t === "MODE CODE") return { type: "switch_mode", mode: "code-arena" };
    if (t === "MODE PARTY") return { type: "switch_mode", mode: "watch-party" };
    return null;
  },
  scorePlayer(state, playerId) {
    return state.players[playerId]?.score ?? 0;
  },
  evaluateOutcome(state) {
    if (state.won) {
      const winner = Object.values(state.players).sort((a, b) => b.score - a.score)[0];
      return {
        status: "won",
        winnerIds: winner ? [winner.id] : undefined,
        summary: winner ? `NEXUS cleared! Top score: ${winner.score} pts.` : "NEXUS victory!",
      };
    }
    if (state.failed) return { status: "lost", summary: state.lastFeedback };
    return { status: "ongoing" };
  },
});
