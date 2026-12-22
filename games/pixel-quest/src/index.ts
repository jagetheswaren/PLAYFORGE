import { RulesEngine } from "@playforge/game-engine";
import { defineGame } from "@playforge/game-sdk";
import type { CommandHint, Difficulty, GameManifest } from "@playforge/shared";

export type PixelQuestTile =
  | "floor"
  | "wall"
  | "water"
  | "hazard"
  | "key"
  | "relic"
  | "potion"
  | "npc"
  | "portal";

export type PixelQuestVisibleTile = PixelQuestTile | "fog";

export type PixelQuestDirection = "N" | "S" | "E" | "W";

interface Coord {
  x: number;
  y: number;
}

interface DifficultyProfile {
  size: number;
  relicsRequired: number;
  maxHp: number;
  hazardDamage: number;
  potions: number;
  hazards: number;
  wallRatio: number;
  waterRatio: number;
}

const DIFFICULTY_PROFILES: Record<Difficulty, DifficultyProfile> = {
  easy: {
    size: 9,
    relicsRequired: 1,
    maxHp: 100,
    hazardDamage: 15,
    potions: 2,
    hazards: 3,
    wallRatio: 0.2,
    waterRatio: 0.06,
  },
  medium: {
    size: 11,
    relicsRequired: 2,
    maxHp: 90,
    hazardDamage: 20,
    potions: 2,
    hazards: 5,
    wallRatio: 0.23,
    waterRatio: 0.08,
  },
  hard: {
    size: 13,
    relicsRequired: 3,
    maxHp: 80,
    hazardDamage: 25,
    potions: 2,
    hazards: 7,
    wallRatio: 0.25,
    waterRatio: 0.09,
  },
};

const DIR_DELTAS: Record<PixelQuestDirection, Coord> = {
  N: { x: 0, y: -1 },
  S: { x: 0, y: 1 },
  E: { x: 1, y: 0 },
  W: { x: -1, y: 0 },
};

const FOG_RADIUS = 2;
const POTION_HEAL = 30;

export interface PixelQuestState {
  seed: string;
  difficulty: Difficulty;
  width: number;
  height: number;
  tiles: PixelQuestTile[][];
  visited: string[];
  player: {
    x: number;
    y: number;
    hp: number;
    maxHp: number;
  };
  hazardDamage: number;
  inventory: string[];
  questLog: string[];
  npcDialogue?: string;
  npcRewarded: boolean;
  relicsCollected: number;
  relicsRequired: number;
  hasKey: boolean;
  portalUnlocked: boolean;
  steps: number;
  score: number;
  won: boolean;
  failed: boolean;
  lastFeedback: string;
}

export type PixelQuestAction =
  | { type: "move"; dir: PixelQuestDirection }
  | { type: "interact" };

export interface PixelQuestPublicView {
  runtime: "pixel-quest";
  width: number;
  height: number;
  tiles: PixelQuestVisibleTile[][];
  player: {
    x: number;
    y: number;
    hp: number;
    maxHp: number;
  };
  inventory: string[];
  questLog: string[];
  npcDialogue?: string;
  relicsCollected: number;
  relicsRequired: number;
  hasKey: boolean;
  portalUnlocked: boolean;
  steps: number;
  score: number;
  won: boolean;
  failed: boolean;
  seed: string;
  lastFeedback: string;
}

const rules = new RulesEngine();

function keyOf(x: number, y: number): string {
  return `${x},${y}`;
}

function isPassable(tile: PixelQuestTile): boolean {
  return tile !== "wall" && tile !== "water";
}

function inBounds(width: number, height: number, x: number, y: number): boolean {
  return x >= 0 && x < width && y >= 0 && y < height;
}

function getTile(tiles: PixelQuestTile[][], x: number, y: number): PixelQuestTile {
  const row = tiles[y];
  if (!row) return "wall";
  return row[x] ?? "wall";
}

function setTile(tiles: PixelQuestTile[][], x: number, y: number, tile: PixelQuestTile): void {
  const row = tiles[y];
  if (row && x >= 0 && x < row.length) {
    row[x] = tile;
  }
}

function manhattan(a: Coord, b: Coord): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function revealAround(
  visited: string[],
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number = FOG_RADIUS
): string[] {
  const seen = new Set(visited);
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (inBounds(width, height, nx, ny)) {
        seen.add(keyOf(nx, ny));
      }
    }
  }
  return Array.from(seen);
}

function bfsReachable(tiles: PixelQuestTile[][], start: Coord, allowHazards: boolean): Set<string> {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const visited = new Set<string>();
  const queue: Coord[] = [start];
  visited.add(keyOf(start.x, start.y));

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const delta of Object.values(DIR_DELTAS)) {
      const nx = cur.x + delta.x;
      const ny = cur.y + delta.y;
      if (!inBounds(width, height, nx, ny)) continue;
      const k = keyOf(nx, ny);
      if (visited.has(k)) continue;
      const t = getTile(tiles, nx, ny);
      if (!isPassable(t)) continue;
      if (!allowHazards && t === "hazard") continue;
      visited.add(k);
      queue.push({ x: nx, y: ny });
    }
  }

  return visited;
}

function carvePath(
  tiles: PixelQuestTile[][],
  from: Coord,
  to: Coord,
  rng: () => number,
  protectedKeys: Set<string>
): void {
  let x = from.x;
  let y = from.y;
  while (x !== to.x || y !== to.y) {
    const k = keyOf(x, y);
    if (!protectedKeys.has(k)) {
      setTile(tiles, x, y, "floor");
    }
    const moveX = x !== to.x && (y === to.y || rng() < 0.5);
    if (moveX) {
      x += x < to.x ? 1 : -1;
    } else if (y !== to.y) {
      y += y < to.y ? 1 : -1;
    }
  }
  const endKey = keyOf(to.x, to.y);
  if (!protectedKeys.has(endKey)) {
    setTile(tiles, to.x, to.y, "floor");
  }
}

function generateWorld(
  seed: string,
  profile: DifficultyProfile
): { tiles: PixelQuestTile[][]; start: Coord } {
  const rng = rules.createSeededRng(`pixel-quest::${seed}::${profile.size}`);
  const size = profile.size;

  const tiles: PixelQuestTile[][] = [];
  for (let y = 0; y < size; y++) {
    const row: PixelQuestTile[] = [];
    for (let x = 0; x < size; x++) {
      const isBorder = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      if (isBorder) {
        row.push("wall");
      } else {
        const roll = rng();
        if (roll < profile.wallRatio) {
          row.push("wall");
        } else if (roll < profile.wallRatio + profile.waterRatio) {
          row.push("water");
        } else {
          row.push("floor");
        }
      }
    }
    tiles.push(row);
  }

  const start: Coord = { x: 1, y: 1 };
  const portal: Coord = { x: size - 2, y: size - 2 };

  const interiorCandidates: Coord[] = [];
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      if ((x === start.x && y === start.y) || (x === portal.x && y === portal.y)) {
        continue;
      }
      interiorCandidates.push({ x, y });
    }
  }

  // Fisher-Yates shuffle using seeded RNG
  for (let i = interiorCandidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = interiorCandidates[i]!;
    interiorCandidates[i] = interiorCandidates[j]!;
    interiorCandidates[j] = tmp;
  }

  const used = new Set<string>([keyOf(start.x, start.y), keyOf(portal.x, portal.y)]);

  const pickFarCoord = (minDistFromStart: number, fallbackIdx: number): Coord => {
    for (const c of interiorCandidates) {
      const k = keyOf(c.x, c.y);
      if (used.has(k)) continue;
      if (manhattan(c, start) >= minDistFromStart) {
        used.add(k);
        return c;
      }
    }
    for (const c of interiorCandidates) {
      const k = keyOf(c.x, c.y);
      if (!used.has(k)) {
        used.add(k);
        return c;
      }
    }
    return interiorCandidates[fallbackIdx % interiorCandidates.length]!;
  };

  // Place NPC close enough to be discovered early
  let npc: Coord | undefined;
  for (const c of interiorCandidates) {
    const k = keyOf(c.x, c.y);
    if (used.has(k)) continue;
    const d = manhattan(c, start);
    if (d >= 2 && d <= 4) {
      used.add(k);
      npc = c;
      break;
    }
  }
  if (!npc) {
    npc = pickFarCoord(2, 0);
  }

  const keyCoord = pickFarCoord(Math.max(3, Math.floor(size / 2)), 1);
  const relics: Coord[] = [];
  for (let i = 0; i < profile.relicsRequired; i++) {
    relics.push(pickFarCoord(Math.max(3, Math.floor(size / 2) - 1), i + 2));
  }

  const protectedKeys = new Set<string>([
    keyOf(start.x, start.y),
    keyOf(npc.x, npc.y),
    keyOf(keyCoord.x, keyCoord.y),
    keyOf(portal.x, portal.y),
    ...relics.map((r) => keyOf(r.x, r.y)),
  ]);

  // Carve guaranteed connected corridors: start -> npc -> key -> relics -> portal
  const waypoints: Coord[] = [start, npc, keyCoord, ...relics, portal];
  for (let i = 0; i < waypoints.length - 1; i++) {
    carvePath(tiles, waypoints[i]!, waypoints[i + 1]!, rng, protectedKeys);
  }

  // Place landmarks
  setTile(tiles, start.x, start.y, "floor");
  setTile(tiles, npc.x, npc.y, "npc");
  setTile(tiles, keyCoord.x, keyCoord.y, "key");
  for (const r of relics) {
    setTile(tiles, r.x, r.y, "relic");
  }
  setTile(tiles, portal.x, portal.y, "portal");

  // Gather safe plain floor tiles for potions and hazards
  const reachableBeforeExtras = bfsReachable(tiles, start, true);
  const floorCandidates = interiorCandidates.filter((c) => {
    const k = keyOf(c.x, c.y);
    return !protectedKeys.has(k) && getTile(tiles, c.x, c.y) === "floor" && reachableBeforeExtras.has(k);
  });

  // Place potions
  let placedPotions = 0;
  let idx = 0;
  while (placedPotions < profile.potions && idx < floorCandidates.length) {
    const c = floorCandidates[idx++]!;
    setTile(tiles, c.x, c.y, "potion");
    placedPotions++;
  }

  // Place hazards only if they keep all critical landmarks reachable hazard-free
  let placedHazards = 0;
  const criticalCoords: Coord[] = [npc, keyCoord, ...relics, portal];
  while (placedHazards < profile.hazards && idx < floorCandidates.length) {
    const c = floorCandidates[idx++]!;
    setTile(tiles, c.x, c.y, "hazard");
    const safeReach = bfsReachable(tiles, start, false);
    const allSafe = criticalCoords.every((target) => safeReach.has(keyOf(target.x, target.y)));
    if (allSafe) {
      placedHazards++;
    } else {
      setTile(tiles, c.x, c.y, "floor");
    }
  }

  // Final BFS safety guarantee across passable tiles
  const finalReach = bfsReachable(tiles, start, true);
  for (const target of criticalCoords) {
    if (!finalReach.has(keyOf(target.x, target.y))) {
      carvePath(tiles, start, target, rng, protectedKeys);
    }
  }

  return { tiles, start };
}

function findTileCoords(tiles: PixelQuestTile[][], target: PixelQuestTile): Coord[] {
  const results: Coord[] = [];
  for (let y = 0; y < tiles.length; y++) {
    const row = tiles[y]!;
    for (let x = 0; x < row.length; x++) {
      if (row[x] === target) {
        results.push({ x, y });
      }
    }
  }
  return results;
}

function describeDirection(from: Coord, to: Coord): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const parts: string[] = [];
  if (dy < 0) parts.push("north");
  if (dy > 0) parts.push("south");
  if (dx > 0) parts.push("east");
  if (dx < 0) parts.push("west");
  return parts.length > 0 ? parts.join("-") : "right here";
}

function buildNpcTip(state: PixelQuestState): string {
  if (!state.hasKey) {
    const keyPos = findTileCoords(state.tiles, "key")[0];
    if (keyPos) {
      return `Elder Byte: "The Portal Key glimmers to the ${describeDirection(state.player, keyPos)} (${manhattan(state.player, keyPos)} paces). Watch for ember traps!"`;
    }
  }
  if (state.relicsCollected < state.relicsRequired) {
    const relics = findTileCoords(state.tiles, "relic");
    relics.sort((a, b) => manhattan(state.player, a) - manhattan(state.player, b));
    const nearest = relics[0];
    if (nearest) {
      return `Elder Byte: "A sealed Relic hums to the ${describeDirection(state.player, nearest)} (${manhattan(state.player, nearest)} paces). Gather ${state.relicsRequired - state.relicsCollected} more."`;
    }
  }
  const portalPos = findTileCoords(state.tiles, "portal")[0];
  if (portalPos) {
    return `Elder Byte: "You hold everything! Head ${describeDirection(state.player, portalPos)} to the unlocked Portal (${manhattan(state.player, portalPos)} paces)!"`;
  }
  return `Elder Byte: "Stay sharp out there, Explorer."`;
}

function isAdjacentOrOnNpc(tiles: PixelQuestTile[][], player: Coord): boolean {
  if (getTile(tiles, player.x, player.y) === "npc") return true;
  for (const delta of Object.values(DIR_DELTAS)) {
    if (getTile(tiles, player.x + delta.x, player.y + delta.y) === "npc") {
      return true;
    }
  }
  return false;
}

export const pixelQuestManifest: GameManifest = {
  id: "builtin-pixel-quest",
  slug: "pixel-quest",
  version: "1.0.0",
  title: "Pixel Quest",
  tagline: "Explore a fog-shrouded realm, gather relics, unlock the portal.",
  description:
    "A seeded procedural tile-world adventure with fog of war, BFS-verified connected paths, hazards, potions, an Elder NPC, and full SMS command playability. Recover the Portal Key and required Relics to escape.",
  category: "adventure",
  modes: ["single-player"],
  capabilities: ["procedural-world", "save-resume", "sms-commands"],
  difficulties: ["easy", "medium", "hard"],
  minPlayers: 1,
  maxPlayers: 1,
  estimatedMinutes: 6,
  accentColor: "#34D399",
  secondaryColor: "#F59E0B",
  artworkKey: "pixel-quest",
  instructions: [
    "Move North (N), South (S), East (E), or West (W) to clear the fog of war.",
    "Speak with the Elder NPC (step onto or press Interact nearby) for a quest tip and a bonus Star Shard.",
    "Collect the Portal Key and all required Ancient Relics to unlock the Portal Exit.",
    "Avoid glowing Hazard tiles or heal back up with emerald Potions. Walls and water block movement.",
  ],
  tags: ["adventure", "procedural", "fog-of-war", "exploration", "sms"],
  author: "PLAYFORGE Core",
};

export const pixelQuestGame = defineGame<
  PixelQuestState,
  PixelQuestAction,
  Record<string, unknown>,
  PixelQuestPublicView
>({
  manifest: pixelQuestManifest,
  createInitialState(ctx) {
    const profile = DIFFICULTY_PROFILES[ctx.difficulty] ?? DIFFICULTY_PROFILES.easy;
    const { tiles, start } = generateWorld(ctx.seed, profile);
    const visited = revealAround([], start.x, start.y, profile.size, profile.size, FOG_RADIUS);

    return {
      seed: ctx.seed,
      difficulty: ctx.difficulty,
      width: profile.size,
      height: profile.size,
      tiles,
      visited,
      player: {
        x: start.x,
        y: start.y,
        hp: profile.maxHp,
        maxHp: profile.maxHp,
      },
      hazardDamage: profile.hazardDamage,
      inventory: [],
      questLog: [
        `Find the Portal Key and ${profile.relicsRequired} Ancient Relic${profile.relicsRequired === 1 ? "" : "s"}.`,
        "Escape through the unlocked Portal.",
      ],
      npcRewarded: false,
      relicsCollected: 0,
      relicsRequired: profile.relicsRequired,
      hasKey: false,
      portalUnlocked: false,
      steps: 0,
      score: 0,
      won: false,
      failed: false,
      lastFeedback: "Entered the fog-shrouded realm. Move to explore!",
    };
  },
  validateAction(state, action) {
    if (state.won || state.failed) {
      return { ok: false, reason: "Quest is already over. Restart to generate a new realm." };
    }
    if (!action || typeof action !== "object") {
      return { ok: false, reason: "Invalid action." };
    }
    if (action.type === "move") {
      const delta = DIR_DELTAS[action.dir];
      if (!delta) {
        return { ok: false, reason: "Invalid direction. Use N, S, E, or W." };
      }
      const nx = state.player.x + delta.x;
      const ny = state.player.y + delta.y;
      if (!inBounds(state.width, state.height, nx, ny)) {
        return { ok: false, reason: "Cannot leave the world boundary." };
      }
      const target = getTile(state.tiles, nx, ny);
      if (target === "wall") {
        return { ok: false, reason: "A stone wall blocks the way." };
      }
      if (target === "water") {
        return { ok: false, reason: "Deep water blocks your path." };
      }
      return { ok: true };
    }
    if (action.type === "interact") {
      if (isAdjacentOrOnNpc(state.tiles, state.player)) {
        return { ok: true };
      }
      if (getTile(state.tiles, state.player.x, state.player.y) === "portal" && state.portalUnlocked) {
        return { ok: true };
      }
      return {
        ok: false,
        reason: "Nothing to interact with here. Move next to the Elder NPC or stand on the unlocked Portal.",
      };
    }
    return { ok: false, reason: "Unknown action type." };
  },
  reduce(state, action) {
    if (action.type === "interact") {
      if (isAdjacentOrOnNpc(state.tiles, state.player)) {
        const tip = buildNpcTip(state);
        const inventory = [...state.inventory];
        const questLog = [...state.questLog];
        let score = state.score;
        let npcRewarded = state.npcRewarded;
        let feedback = tip;

        if (!npcRewarded) {
          npcRewarded = true;
          inventory.push("Star Shard");
          score += 50;
          questLog.push("Received a Star Shard and guidance from Elder Byte.");
          feedback = `${tip} (+Star Shard, +50 pts)`;
        }

        return {
          state: {
            ...state,
            inventory,
            questLog,
            npcDialogue: tip,
            npcRewarded,
            score,
            lastFeedback: feedback,
          },
          feedback,
        };
      }

      // Standing on unlocked portal
      const efficiency = Math.max(0, 120 - state.steps * 2);
      const score = state.score + 250 + efficiency;
      return {
        state: {
          ...state,
          score,
          won: true,
          questLog: [...state.questLog, "Activated the Portal and escaped the realm!"],
          lastFeedback: `Portal activated! Realm cleared in ${state.steps} steps (+${250 + efficiency} pts).`,
        },
        feedback: "Portal activated! Victory!",
      };
    }

    // move action
    const delta = DIR_DELTAS[action.dir];
    const nx = state.player.x + delta.x;
    const ny = state.player.y + delta.y;
    const tiles = state.tiles.map((row) => [...row]);
    const target = getTile(tiles, nx, ny);

    let hp = state.player.hp;
    let score = state.score;
    let hasKey = state.hasKey;
    let relicsCollected = state.relicsCollected;
    let npcRewarded = state.npcRewarded;
    let npcDialogue = state.npcDialogue;
    let won = false;
    let failed = false;
    const inventory = [...state.inventory];
    const questLog = [...state.questLog];
    const steps = state.steps + 1;
    let feedback = `Moved ${action.dir}.`;

    const nextBaseState: PixelQuestState = {
      ...state,
      tiles,
      player: { ...state.player, x: nx, y: ny },
    };

    if (target === "hazard") {
      hp = Math.max(0, hp - state.hazardDamage);
      if (hp <= 0) {
        failed = true;
        feedback = `Ember trap hit for ${state.hazardDamage} HP! You fell in the ruins.`;
        questLog.push("Defeated by an ember hazard.");
      } else {
        feedback = `Hazard! Took ${state.hazardDamage} damage (${hp}/${state.player.maxHp} HP left).`;
      }
    } else if (target === "key") {
      hasKey = true;
      inventory.push("Portal Key");
      score += 80;
      setTile(tiles, nx, ny, "floor");
      questLog.push("Collected the Portal Key.");
      feedback = "Found the Portal Key! (+80 pts)";
    } else if (target === "relic") {
      relicsCollected += 1;
      inventory.push(`Ancient Relic #${relicsCollected}`);
      score += 120;
      setTile(tiles, nx, ny, "floor");
      questLog.push(`Recovered Ancient Relic #${relicsCollected} (${relicsCollected}/${state.relicsRequired}).`);
      feedback = `Recovered Ancient Relic #${relicsCollected}! (+120 pts)`;
    } else if (target === "potion") {
      const healed = Math.min(state.player.maxHp - hp, POTION_HEAL);
      hp += healed;
      score += 30;
      setTile(tiles, nx, ny, "floor");
      feedback = healed > 0 ? `Drank Healing Potion (+${healed} HP, +30 pts).` : "Collected Vitality Tonic (+30 pts, HP full).";
    } else if (target === "npc") {
      const tip = buildNpcTip({ ...nextBaseState, hasKey, relicsCollected });
      npcDialogue = tip;
      if (!npcRewarded) {
        npcRewarded = true;
        inventory.push("Star Shard");
        score += 50;
        questLog.push("Received a Star Shard and guidance from Elder Byte.");
        feedback = `${tip} (+Star Shard, +50 pts)`;
      } else {
        feedback = tip;
      }
    } else if (target === "portal") {
      if (hasKey && relicsCollected >= state.relicsRequired) {
        const efficiency = Math.max(0, 120 - steps * 2);
        score += 250 + efficiency;
        won = true;
        questLog.push("Stepped through the unlocked Portal and completed the quest!");
        feedback = `Portal unlocked! Escaped in ${steps} steps (+${250 + efficiency} pts).`;
      } else {
        const missing: string[] = [];
        if (!hasKey) missing.push("Portal Key");
        const relicsLeft = state.relicsRequired - relicsCollected;
        if (relicsLeft > 0) missing.push(`${relicsLeft} more relic${relicsLeft === 1 ? "" : "s"}`);
        feedback = `Portal sealed! Still need: ${missing.join(" and ")}.`;
      }
    }

    const portalUnlocked = hasKey && relicsCollected >= state.relicsRequired;
    if (portalUnlocked && !state.portalUnlocked && !won) {
      questLog.push("The Portal Exit is now unlocked!");
      feedback = `${feedback} The Portal Exit is now unlocked!`;
    }

    const visited = revealAround(state.visited, nx, ny, state.width, state.height, FOG_RADIUS);

    return {
      state: {
        ...state,
        tiles,
        visited,
        player: { ...state.player, x: nx, y: ny, hp },
        inventory,
        questLog,
        npcDialogue,
        npcRewarded,
        relicsCollected,
        hasKey,
        portalUnlocked,
        steps,
        score,
        won,
        failed,
        lastFeedback: feedback,
      },
      feedback,
    };
  },
  getPublicView(state) {
    const visitedSet = new Set(state.visited);
    const revealAll = state.won || state.failed;
    const tiles: PixelQuestVisibleTile[][] = state.tiles.map((row, y) =>
      row.map((tile, x) => (revealAll || visitedSet.has(keyOf(x, y)) ? tile : "fog"))
    );

    return {
      runtime: "pixel-quest",
      width: state.width,
      height: state.height,
      tiles,
      player: { ...state.player },
      inventory: [...state.inventory],
      questLog: [...state.questLog],
      npcDialogue: state.npcDialogue,
      relicsCollected: state.relicsCollected,
      relicsRequired: state.relicsRequired,
      hasKey: state.hasKey,
      portalUnlocked: state.portalUnlocked,
      steps: state.steps,
      score: Math.round(state.score * rules.difficultyMultiplier(state.difficulty)),
      won: state.won,
      failed: state.failed,
      seed: state.seed,
      lastFeedback: state.lastFeedback,
    };
  },
  getAvailableCommands(state): CommandHint[] {
    if (state.won || state.failed) {
      return [{ command: "RESTART", description: "Start a new procedural Pixel Quest" }];
    }
    return [
      { command: "N", description: "Move North" },
      { command: "S", description: "Move South" },
      { command: "E", description: "Move East" },
      { command: "W", description: "Move West" },
      { command: "INTERACT", description: "Talk to adjacent NPC or activate unlocked Portal" },
      { command: "STATUS", description: "Check HP, inventory, and objective progress" },
    ];
  },
  parseTextCommand(input) {
    const cmd = input.trim().toUpperCase();
    if (cmd === "N" || cmd === "NORTH") return { type: "move", dir: "N" };
    if (cmd === "S" || cmd === "SOUTH") return { type: "move", dir: "S" };
    if (cmd === "E" || cmd === "EAST") return { type: "move", dir: "E" };
    if (cmd === "W" || cmd === "WEST") return { type: "move", dir: "W" };
    if (cmd === "INTERACT" || cmd === "TALK") return { type: "interact" };
    return null;
  },
  scorePlayer(state) {
    return Math.round(state.score * rules.difficultyMultiplier(state.difficulty));
  },
  evaluateOutcome(state) {
    if (state.won) {
      return {
        status: "won",
        summary: `Cleared Pixel Quest (${state.seed}) in ${state.steps} steps with ${state.relicsCollected} relic(s).`,
      };
    }
    if (state.failed) {
      return {
        status: "lost",
        summary: `Defeated after ${state.steps} steps before reaching the Portal.`,
      };
    }
    return { status: "ongoing" };
  },
});
