import { RulesEngine } from "@playforge/game-engine";
import { defineGame } from "@playforge/game-sdk";
import type { Difficulty, GameManifest } from "@playforge/shared";
import { z } from "zod";

export type FrontierBiome = "emerald-atoll" | "amber-mesa" | "obsidian-ridge" | "glacier-reach";
export type FrontierTerrain = "water" | "grass" | "forest" | "quarry" | "crystal" | "relic_site" | "ruin";
export type FrontierVisibleTile = FrontierTerrain | "fog";
export type StructureType = "outpost" | "solar_relay" | "dock" | "workshop" | "beacon";
export type MoveDir = "N" | "S" | "E" | "W";

export interface ResourceBag {
  wood: number;
  stone: number;
  energy: number;
  relics: number;
}

export interface StructureRecord {
  x: number;
  y: number;
  type: StructureType;
  builtBy: string;
  builtAtTurn: number;
}

export interface FrontierNpc {
  id: string;
  name: string;
  role: "quartermaster" | "cartographer" | "archivist";
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  greeting: string;
  missionId: string;
}

export interface FrontierMission {
  id: string;
  npcId: string;
  title: string;
  description: string;
  goalType: "gather_wood" | "gather_stone" | "gather_energy" | "build_structure" | "collect_relic";
  target: number;
  progress: number;
  status: "available" | "active" | "completed";
  rewardPoints: number;
  rewardEnergy: number;
  source: "deterministic-engine";
}

export interface FrontierEvent {
  id: string;
  name: string;
  description: string;
  turn: number;
  effect: "solar-bloom" | "supply-drift" | "storm-surge" | "relic-pulse";
}

export interface FrontierExplorer {
  id: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  score: number;
  gatheredTotal: number;
  structuresBuilt: number;
  missionsDone: number;
}

export const FrontierIslandJsonSchema = z.object({
  name: z.string().min(2).max(60),
  biome: z.enum(["emerald-atoll", "amber-mesa", "obsidian-ridge", "glacier-reach"]),
  size: z.number().int().min(7).max(13),
  terrain: z
    .array(z.array(z.enum(["water", "grass", "forest", "quarry", "crystal", "relic_site", "ruin"])))
    .min(7)
    .max(13),
});
export type FrontierIslandJson = z.infer<typeof FrontierIslandJsonSchema>;

export interface FrontierState {
  seed: string;
  difficulty: Difficulty;
  islandName: string;
  biome: FrontierBiome;
  size: number;
  terrain: FrontierTerrain[][];
  structures: StructureRecord[];
  resources: ResourceBag;
  explored: string[];
  explorers: Record<string, FrontierExplorer>;
  playerOrder: string[];
  npcs: FrontierNpc[];
  missions: FrontierMission[];
  activeEvent: FrontierEvent | null;
  turn: number;
  maxTurns: number;
  relaysGoal: number;
  missionsGoal: number;
  won: boolean;
  failed: boolean;
  lastFeedback: string;
}

export type FrontierAction =
  | { type: "move"; dir: MoveDir }
  | { type: "gather" }
  | { type: "build"; structure: StructureType }
  | { type: "talk"; npcId?: string }
  | { type: "trigger_event" }
  | { type: "regenerate"; biome?: FrontierBiome; name?: string }
  | { type: "paint_tile"; x: number; y: number; terrain: FrontierTerrain }
  | { type: "import_island"; island: unknown };

export interface FrontierPublicView {
  runtime: "nexus-frontier";
  islandName: string;
  biome: FrontierBiome;
  size: number;
  visibleTerrain: FrontierVisibleTile[][];
  structures: StructureRecord[];
  resources: ResourceBag;
  explorers: Record<string, FrontierExplorer>;
  myId: string;
  npcs: FrontierNpc[];
  missions: FrontierMission[];
  activeEvent: FrontierEvent | null;
  turn: number;
  maxTurns: number;
  relaysBuilt: number;
  relaysGoal: number;
  missionsCompleted: number;
  missionsGoal: number;
  buildCosts: Record<StructureType, { wood: number; stone: number; energy: number; points: number; perk: string }>;
  exploredPct: number;
  won: boolean;
  failed: boolean;
  lastFeedback: string;
  islandExportJson: FrontierIslandJson | null;
  referenceNote: string;
}

const BIOMES: FrontierBiome[] = ["emerald-atoll", "amber-mesa", "obsidian-ridge", "glacier-reach"];
const BUILD_COSTS: Record<StructureType, { wood: number; stone: number; energy: number; points: number; perk: string }> = {
  outpost: { wood: 2, stone: 1, energy: 0, points: 90, perk: "+25 HP restore & shelter" },
  solar_relay: { wood: 2, stone: 2, energy: 1, points: 140, perk: "Powers archipelago (win goal) & +1 vision" },
  dock: { wood: 3, stone: 1, energy: 0, points: 110, perk: "+2 supply bonus wood/stone on events" },
  workshop: { wood: 2, stone: 3, energy: 1, points: 150, perk: "Reduces future stone build costs by 1" },
  beacon: { wood: 1, stone: 2, energy: 2, points: 200, perk: "Clears Fog of War across the island" },
};

const rules = new RulesEngine();

function key(x: number, y: number): string {
  return `${x},${y}`;
}

function revealAround(state: FrontierState, cx: number, cy: number, radius: number): void {
  const seen = new Set(state.explored);
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx >= 0 && ny >= 0 && nx < state.size && ny < state.size && Math.abs(dx) + Math.abs(dy) <= radius + 1) {
        seen.add(key(nx, ny));
      }
    }
  }
  state.explored = Array.from(seen);
}

function inferBiome(name?: string, fallback?: FrontierBiome): FrontierBiome {
  if (!name) return fallback ?? "emerald-atoll";
  const lower = name.toLowerCase();
  if (lower.includes("ice") || lower.includes("glacier") || lower.includes("frost")) return "glacier-reach";
  if (lower.includes("mesa") || lower.includes("amber") || lower.includes("sand") || lower.includes("desert")) return "amber-mesa";
  if (lower.includes("obsidian") || lower.includes("volcan") || lower.includes("ridge") || lower.includes("ash")) return "obsidian-ridge";
  if (lower.includes("emerald") || lower.includes("forest") || lower.includes("atoll")) return "emerald-atoll";
  return fallback ?? "emerald-atoll";
}

function generateIsland(seed: string, size: number, biome: FrontierBiome, difficulty: Difficulty, label?: string) {
  const rng = rules.createSeededRng(`${seed}:${biome}:${size}`);
  const terrain: FrontierTerrain[][] = [];
  const center = (size - 1) / 2;

  for (let y = 0; y < size; y++) {
    const row: FrontierTerrain[] = [];
    for (let x = 0; x < size; x++) {
      const dist = Math.hypot(x - center, y - center) / (size / 2);
      const jitter = (rng() - 0.5) * 0.25;
      if (dist + jitter > 0.96 || x === 0 || y === 0 || x === size - 1 || y === size - 1) {
        row.push("water");
      } else {
        const r = rng();
        if (r < 0.22) row.push("forest");
        else if (r < 0.37) row.push("quarry");
        else if (r < 0.48) row.push("crystal");
        else if (r < 0.55) row.push("ruin");
        else if (r < 0.61) row.push("relic_site");
        else row.push("grass");
      }
    }
    terrain.push(row);
  }

  // Guarantee walkable landing zone around center
  const mid = Math.floor(size / 2);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = mid + dx;
      const ny = mid + dy;
      if (terrain[ny]?.[nx] === "water") terrain[ny]![nx] = "grass";
    }
  }
  terrain[mid]![mid] = "grass";
  if (mid - 1 >= 1) terrain[mid]![mid - 1] = "forest";
  if (mid + 1 < size - 1) terrain[mid]![mid + 1] = "quarry";
  if (mid + 1 < size - 1) terrain[mid + 1]![mid] = "crystal";
  if (mid - 1 >= 1) terrain[mid - 1]![mid] = "relic_site";

  const npcs: FrontierNpc[] = [
    {
      id: "npc-vex",
      name: "Quartermaster Vex",
      role: "quartermaster",
      x: mid,
      y: mid,
      homeX: mid,
      homeY: mid,
      greeting: "Need timber and stone to establish a Frontier foothold.",
      missionId: "m-timber",
    },
    {
      id: "npc-sol",
      name: "Cartographer Sol",
      role: "cartographer",
      x: Math.min(size - 2, mid + 2),
      y: mid,
      homeX: Math.min(size - 2, mid + 2),
      homeY: mid,
      greeting: "Bring Solar Relays online to chart this archipelago.",
      missionId: "m-relay",
    },
    {
      id: "npc-nyx",
      name: "Archivist Nyx",
      role: "archivist",
      x: mid,
      y: Math.max(1, mid - 2),
      homeX: mid,
      homeY: Math.max(1, mid - 2),
      greeting: "Ancient data rests at the relic sites — recover one safely.",
      missionId: "m-relic",
    },
  ];
  for (const n of npcs) {
    if (terrain[n.y]?.[n.x] === "water") terrain[n.y]![n.x] = "grass";
  }

  const missions: FrontierMission[] = [
    {
      id: "m-timber",
      npcId: "npc-vex",
      title: "Timber Supply Run",
      description: "Gather 2 Wood from forest tiles to reinforce the outpost.",
      goalType: "gather_wood",
      target: difficulty === "hard" ? 3 : 2,
      progress: 0,
      status: "available",
      rewardPoints: 120,
      rewardEnergy: 1,
      source: "deterministic-engine",
    },
    {
      id: "m-relay",
      npcId: "npc-sol",
      title: "Light the Archipelago",
      description: "Construct a Solar Relay or Beacon to expand the network.",
      goalType: "build_structure",
      target: 1,
      progress: 0,
      status: "available",
      rewardPoints: 160,
      rewardEnergy: 2,
      source: "deterministic-engine",
    },
    {
      id: "m-relic",
      npcId: "npc-nyx",
      title: "Recover Frontier Telemetry",
      description: "Harvest 1 Relic from an ancient relic_site.",
      goalType: "collect_relic",
      target: 1,
      progress: 0,
      status: "available",
      rewardPoints: 180,
      rewardEnergy: 2,
      source: "deterministic-engine",
    },
  ];

  const name = label?.trim() ? label.trim().slice(0, 48) : `${biome.replace(/-/g, " ").toUpperCase()} ISLE ${Math.floor(rng() * 90 + 10)}`;
  return { terrain, npcs, missions, name };
}

function advanceNpcPatrol(state: FrontierState): void {
  const rng = rules.createSeededRng(`${state.seed}:npc:${state.turn}`);
  for (const npc of state.npcs) {
    const dirs: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [0, 0],
    ];
    const [dx, dy] = dirs[Math.floor(rng() * dirs.length)]!;
    const nx = npc.x + dx;
    const ny = npc.y + dy;
    if (
      nx >= 1 &&
      ny >= 1 &&
      nx < state.size - 1 &&
      ny < state.size - 1 &&
      Math.abs(nx - npc.homeX) <= 2 &&
      Math.abs(ny - npc.homeY) <= 2 &&
      state.terrain[ny]![nx] !== "water"
    ) {
      npc.x = nx;
      npc.y = ny;
    }
  }
}

function rollEnvironmentalEvent(state: FrontierState): FrontierEvent {
  const rng = rules.createSeededRng(`${state.seed}:evt:${state.turn}`);
  const pool: Array<Omit<FrontierEvent, "turn" | "id">> = [
    {
      name: "Solar Bloom",
      description: "Sunlight surges across the island — +2 Energy harvested automatically.",
      effect: "solar-bloom",
    },
    {
      name: "Supply Drift",
      description: "Salvage crates wash ashore (+2 Wood, +1 Stone; bonus if Dock built).",
      effect: "supply-drift",
    },
    {
      name: "Storm Surge",
      description: "Frontier squall tests explorers (-10 HP unless sheltered near an Outpost).",
      effect: "storm-surge",
    },
    {
      name: "Relic Pulse",
      description: "Monolith resonance reveals a nearby ring around the island center.",
      effect: "relic-pulse",
    },
  ];
  const pick = pool[Math.floor(rng() * pool.length)]!;
  return { ...pick, id: `evt-${state.turn}`, turn: state.turn };
}

function progressMissions(state: FrontierState, kind: FrontierMission["goalType"], amount = 1): number {
  let bonus = 0;
  for (const m of state.missions) {
    if (m.goalType === kind && m.status !== "completed") {
      m.progress = Math.min(m.target, m.progress + amount);
      if (m.status === "available") m.status = "active";
      if (m.progress >= m.target) {
        m.status = "completed";
        state.resources.energy += m.rewardEnergy;
        bonus += m.rewardPoints;
      }
    }
  }
  return bonus;
}

function initExplorers(playerIds: string[], size: number, difficulty: Difficulty): Record<string, FrontierExplorer> {
  const mid = Math.floor(size / 2);
  const maxHp = difficulty === "hard" ? 80 : 100;
  const map: Record<string, FrontierExplorer> = {};
  playerIds.forEach((id, i) => {
    map[id] = {
      id,
      x: i === 0 ? mid : Math.min(size - 2, mid + (i % 2 === 1 ? 1 : -1)),
      y: mid,
      hp: maxHp,
      maxHp,
      score: 0,
      gatheredTotal: 0,
      structuresBuilt: 0,
      missionsDone: 0,
    };
  });
  return map;
}

function checkVictory(state: FrontierState): void {
  const relays = state.structures.filter((s) => s.type === "solar_relay").length;
  const beacons = state.structures.filter((s) => s.type === "beacon").length;
  const doneMissions = state.missions.filter((m) => m.status === "completed").length;
  if ((relays >= state.relaysGoal && doneMissions >= state.missionsGoal) || (beacons >= 1 && state.resources.relics >= 2)) {
    state.won = true;
    state.lastFeedback = "Frontier Archipelago Powered! All relay objectives achieved.";
  }
}

export const nexusFrontierManifest: GameManifest = {
  id: "playforge-nexus-frontier",
  slug: "nexus-frontier",
  version: "1.0.0",
  title: "NEXUS FRONTIER",
  tagline: "Multiplayer procedural island exploration, construction, AI NPC missions & custom island sharing.",
  description:
    "Original PLAYFORGE 3.1 frontier adventure adopting Net Forge's deterministic shared-simulation & delta-command architecture on @playforge/game-engine. Explore fog-shrouded islands, gather resources, construct outposts & solar relays, complete autonomous NPC missions, weather dynamic events, and share custom validated island JSON with friends over Socket.IO.",
  category: "adventure",
  modes: ["single-player", "multiplayer", "turn-based", "messaging"],
  capabilities: [
    "procedural-world",
    "resource-strategy",
    "multiplayer-sync",
    "cooperative-sync",
    "declarative-content",
    "save-resume",
    "sms-commands",
  ],
  difficulties: ["easy", "medium", "hard"],
  minPlayers: 1,
  maxPlayers: 6,
  estimatedMinutes: 10,
  accentColor: "#4EC4B6",
  secondaryColor: "#E8A33D",
  artworkKey: "nexus-frontier",
  instructions: [
    "Explore the island with WASD / Arrows — unexplored tiles stay hidden by Fog of War until revealed.",
    "Gather Wood (forest), Stone (quarry), Energy (crystal), and Relics (relic_site) with G or the Gather button.",
    "Build Outposts, Solar Relays, Docks, Workshops, or a Beacon to power the island and clear fog.",
    "Talk to patrolling NPCs (Vex, Sol, Nyx) for missions; build 2 Solar Relays & finish 1 mission (or 1 Beacon + 2 Relics) to win!",
    "SMS/WhatsApp: N/S/E/W, GATHER, BUILD RELAY|OUTPOST|DOCK|WORKSHOP|BEACON, TALK, EVENT, NEW.",
  ],
  tags: ["nexus-frontier", "multiplayer", "survival", "builder", "procedural", "npc-missions", "net-forge-ref"],
  author: "PLAYFORGE Team (arch ref: netnetdev/net-forge, MIT)",
  isPlugin: false,
};

export const nexusFrontierGame = defineGame<FrontierState, FrontierAction, Record<string, unknown>, FrontierPublicView>({
  manifest: nexusFrontierManifest,
  createInitialState(ctx) {
    const size = ctx.difficulty === "easy" ? 9 : ctx.difficulty === "medium" ? 11 : 13;
    const biome = BIOMES[Math.floor(rules.createSeededRng(ctx.seed)() * BIOMES.length)] ?? "emerald-atoll";
    const gen = generateIsland(ctx.seed, size, biome, ctx.difficulty);
    const state: FrontierState = {
      seed: ctx.seed,
      difficulty: ctx.difficulty,
      islandName: gen.name,
      biome,
      size,
      terrain: gen.terrain,
      structures: [],
      resources: { wood: 2, stone: 1, energy: 1, relics: 0 },
      explored: [],
      explorers: initExplorers(ctx.playerIds, size, ctx.difficulty),
      playerOrder: [...ctx.playerIds],
      npcs: gen.npcs,
      missions: gen.missions,
      activeEvent: null,
      turn: 0,
      maxTurns: ctx.difficulty === "hard" ? 60 : 80,
      relaysGoal: ctx.difficulty === "hard" ? 3 : 2,
      missionsGoal: 1,
      won: false,
      failed: false,
      lastFeedback: `Landed on "${gen.name}". Gather resources, meet NPCs & build ${ctx.difficulty === "hard" ? 3 : 2} Solar Relays!`,
    };
    for (const ex of Object.values(state.explorers)) revealAround(state, ex.x, ex.y, 2);
    return state;
  },
  validateAction(state, action, actorId) {
    if (!action || typeof action !== "object") return { ok: false, reason: "Invalid action." };
    if (action.type === "regenerate") return { ok: true };
    if (action.type === "import_island") {
      const parsed = FrontierIslandJsonSchema.safeParse(action.island);
      if (!parsed.success) return { ok: false, reason: "Invalid custom island JSON." };
      if (parsed.data.terrain.length !== parsed.data.size || parsed.data.terrain.some((r) => r.length !== parsed.data.size)) {
        return { ok: false, reason: "Terrain grid dimensions must match declared size." };
      }
      return { ok: true };
    }
    if (action.type === "paint_tile") {
      if (action.x < 0 || action.y < 0 || action.x >= state.size || action.y >= state.size) {
        return { ok: false, reason: "Coordinates out of bounds." };
      }
      return { ok: true };
    }
    if (state.won || state.failed) return { ok: false, reason: "Expedition ended. Generate a new island or restart." };
    const ex = state.explorers[actorId];
    if (!ex) return { ok: false, reason: "Explorer not registered in session." };
    if (action.type === "move") {
      if (!["N", "S", "E", "W"].includes(action.dir)) return { ok: false, reason: "Invalid direction." };
      return { ok: true };
    }
    if (action.type === "gather" || action.type === "talk" || action.type === "trigger_event") return { ok: true };
    if (action.type === "build") {
      const cost = BUILD_COSTS[action.structure];
      if (!cost) return { ok: false, reason: "Unknown structure type." };
      if (state.terrain[ex.y]![ex.x] === "water") return { ok: false, reason: "Cannot build on open water." };
      if (state.structures.some((s) => s.x === ex.x && s.y === ex.y)) {
        return { ok: false, reason: "A structure already exists on this tile." };
      }
      const hasWorkshop = state.structures.some((s) => s.type === "workshop");
      const stoneCost = Math.max(0, cost.stone - (hasWorkshop ? 1 : 0));
      if (state.resources.wood < cost.wood || state.resources.stone < stoneCost || state.resources.energy < cost.energy) {
        return { ok: false, reason: `Insufficient resources (need ${cost.wood}W / ${stoneCost}S / ${cost.energy}E).` };
      }
      return { ok: true };
    }
    return { ok: false, reason: "Unknown action type." };
  },
  reduce(state, action, actorId) {
    const next = structuredClone(state);
    if (action.type === "regenerate") {
      const biome = action.name
        ? inferBiome(action.name, action.biome ?? next.biome)
        : action.biome ?? BIOMES[(BIOMES.indexOf(next.biome) + 1) % BIOMES.length]!;
      const nextSeed = `${state.seed}:new:${state.turn + 1}:${biome}`;
      const gen = generateIsland(nextSeed, next.size, biome, next.difficulty, action.name);
      next.seed = nextSeed;
      next.biome = biome;
      next.islandName = gen.name;
      next.terrain = gen.terrain;
      next.structures = [];
      next.resources = { wood: 2, stone: 1, energy: 1, relics: 0 };
      next.explored = [];
      next.explorers = initExplorers(next.playerOrder, next.size, next.difficulty);
      next.npcs = gen.npcs;
      next.missions = gen.missions;
      next.activeEvent = null;
      next.turn = 0;
      next.won = false;
      next.failed = false;
      for (const ex of Object.values(next.explorers)) revealAround(next, ex.x, ex.y, 2);
      next.lastFeedback = `Charted new island "${next.islandName}" (${biome}).`;
      return { state: next, feedback: next.lastFeedback };
    }
    if (action.type === "import_island") {
      const parsed = FrontierIslandJsonSchema.parse(action.island);
      next.size = parsed.size;
      next.biome = parsed.biome;
      next.islandName = parsed.name;
      next.terrain = parsed.terrain;
      next.structures = [];
      next.explored = [];
      next.explorers = initExplorers(next.playerOrder, next.size, next.difficulty);
      next.turn = 0;
      next.won = false;
      next.failed = false;
      for (const ex of Object.values(next.explorers)) revealAround(next, ex.x, ex.y, 2);
      next.lastFeedback = `Imported custom island "${parsed.name}" (${parsed.size}×${parsed.size}).`;
      return { state: next, feedback: next.lastFeedback };
    }
    if (action.type === "paint_tile") {
      next.terrain[action.y]![action.x] = action.terrain;
      revealAround(next, action.x, action.y, 0);
      next.lastFeedback = `Painted ${action.terrain} at (${action.x}, ${action.y}).`;
      return { state: next, feedback: next.lastFeedback };
    }

    const ex = next.explorers[actorId]!;
    if (action.type === "move") {
      const deltas: Record<MoveDir, [number, number]> = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
      const [dx, dy] = deltas[action.dir];
      const nx = ex.x + dx;
      const ny = ex.y + dy;
      if (nx < 0 || ny < 0 || nx >= next.size || ny >= next.size) {
        next.lastFeedback = "Reached ocean boundary.";
        return { state: next, feedback: next.lastFeedback };
      }
      if (next.terrain[ny]![nx] === "water") {
        next.lastFeedback = "Deep water ahead — build a path around the shore.";
        return { state: next, feedback: next.lastFeedback };
      }
      ex.x = nx;
      ex.y = ny;
      next.turn += 1;
      revealAround(next, nx, ny, 2);
      advanceNpcPatrol(next);
      const tile = next.terrain[ny]![nx]!;
      next.lastFeedback = `Moved ${action.dir} onto ${tile.replace("_", " ")} (${nx},${ny}).`;
      if (next.turn % 8 === 0) {
        const evt = rollEnvironmentalEvent(next);
        next.activeEvent = evt;
        if (evt.effect === "solar-bloom") next.resources.energy += 2;
        if (evt.effect === "supply-drift") {
          const dockBonus = next.structures.some((s) => s.type === "dock") ? 2 : 0;
          next.resources.wood += 2 + dockBonus;
          next.resources.stone += 1 + dockBonus;
        }
        if (evt.effect === "relic-pulse") revealAround(next, Math.floor(next.size / 2), Math.floor(next.size / 2), 4);
        if (evt.effect === "storm-surge" && !next.structures.some((s) => s.type === "outpost")) {
          ex.hp = Math.max(0, ex.hp - 10);
          if (ex.hp <= 0) next.failed = true;
        }
        next.lastFeedback += ` Event: ${evt.name}!`;
      }
      if (next.turn >= next.maxTurns && !next.won) {
        next.failed = true;
        next.lastFeedback = "Expedition cycle expired before powering the archipelago.";
      }
      return { state: next, feedback: next.lastFeedback };
    }

    if (action.type === "gather") {
      const tile = next.terrain[ex.y]![ex.x]!;
      next.turn += 1;
      let msg = "Nothing to harvest here — stand on forest, quarry, crystal, ruin, or relic_site.";
      if (tile === "forest") {
        next.resources.wood += 2;
        ex.gatheredTotal += 2;
        const mBonus = progressMissions(next, "gather_wood", 2);
        ex.score += 30 + mBonus;
        msg = `Harvested +2 Wood${mBonus ? ` (Mission +${mBonus}!)` : ""}.`;
      } else if (tile === "quarry") {
        next.resources.stone += 2;
        ex.gatheredTotal += 2;
        const mBonus = progressMissions(next, "gather_stone", 2);
        ex.score += 35 + mBonus;
        msg = `Quarried +2 Stone${mBonus ? ` (Mission +${mBonus}!)` : ""}.`;
      } else if (tile === "crystal") {
        next.resources.energy += 2;
        ex.gatheredTotal += 2;
        const mBonus = progressMissions(next, "gather_energy", 2);
        ex.score += 45 + mBonus;
        msg = `Extracted +2 Energy${mBonus ? ` (Mission +${mBonus}!)` : ""}.`;
      } else if (tile === "ruin") {
        next.resources.stone += 1;
        next.resources.energy += 1;
        ex.gatheredTotal += 2;
        ex.score += 50;
        next.terrain[ex.y]![ex.x] = "grass";
        msg = "Salvaged +1 Stone & +1 Energy from ruin!";
      } else if (tile === "relic_site") {
        next.resources.relics += 1;
        ex.gatheredTotal += 1;
        const mBonus = progressMissions(next, "collect_relic", 1);
        ex.score += 120 + mBonus;
        next.terrain[ex.y]![ex.x] = "grass";
        msg = `Recovered Ancient Relic!${mBonus ? ` (Mission +${mBonus}!)` : ""}`;
      }
      checkVictory(next);
      next.lastFeedback = msg;
      return { state: next, feedback: msg };
    }

    if (action.type === "build") {
      const cost = BUILD_COSTS[action.structure];
      const hasWorkshop = next.structures.some((s) => s.type === "workshop");
      const stoneCost = Math.max(0, cost.stone - (hasWorkshop ? 1 : 0));
      next.resources.wood -= cost.wood;
      next.resources.stone -= stoneCost;
      next.resources.energy -= cost.energy;
      next.structures.push({ x: ex.x, y: ex.y, type: action.structure, builtBy: actorId, builtAtTurn: next.turn });
      ex.structuresBuilt += 1;
      const mBonus = progressMissions(next, "build_structure", 1);
      ex.score += cost.points + mBonus;
      if (action.structure === "outpost") ex.hp = Math.min(ex.maxHp, ex.hp + 25);
      if (action.structure === "solar_relay") revealAround(next, ex.x, ex.y, 3);
      if (action.structure === "beacon") {
        for (let y = 0; y < next.size; y++) {
          for (let x = 0; x < next.size; x++) revealAround(next, x, y, 0);
        }
      }
      next.turn += 1;
      next.lastFeedback = `Constructed ${action.structure.replace("_", " ")} (+${cost.points} pts)!`;
      checkVictory(next);
      return { state: next, feedback: next.lastFeedback };
    }

    if (action.type === "talk") {
      const npc =
        next.npcs.find((n) => n.id === action.npcId) ??
        next.npcs.find((n) => Math.abs(n.x - ex.x) + Math.abs(n.y - ex.y) <= 2) ??
        next.npcs[0];
      if (!npc) {
        next.lastFeedback = "No NPCs on this island.";
        return { state: next, feedback: next.lastFeedback };
      }
      const mission = next.missions.find((m) => m.id === npc.missionId);
      if (mission && mission.status === "available") {
        mission.status = "active";
        ex.score += 15;
        next.lastFeedback = `${npc.name}: "${npc.greeting}" — Accepted [${mission.title}].`;
      } else if (mission && mission.status === "completed") {
        next.lastFeedback = `${npc.name}: "Mission [${mission.title}] complete — fine work, explorer!"`;
      } else {
        next.lastFeedback = `${npc.name}: "${npc.greeting}" (${mission?.progress ?? 0}/${mission?.target ?? 1})`;
      }
      return { state: next, feedback: next.lastFeedback };
    }

    if (action.type === "trigger_event") {
      next.turn += 1;
      const evt = rollEnvironmentalEvent(next);
      next.activeEvent = evt;
      if (evt.effect === "solar-bloom") next.resources.energy += 2;
      if (evt.effect === "supply-drift") {
        const dockBonus = next.structures.some((s) => s.type === "dock") ? 2 : 0;
        next.resources.wood += 2 + dockBonus;
        next.resources.stone += 1 + dockBonus;
      }
      if (evt.effect === "relic-pulse") revealAround(next, Math.floor(next.size / 2), Math.floor(next.size / 2), 4);
      if (evt.effect === "storm-surge" && !next.structures.some((s) => s.type === "outpost")) {
        ex.hp = Math.max(0, ex.hp - 10);
        if (ex.hp <= 0) next.failed = true;
      }
      next.lastFeedback = `Event: ${evt.name} — ${evt.description}`;
      return { state: next, feedback: next.lastFeedback };
    }

    return { state: next, feedback: next.lastFeedback };
  },
  getPublicView(state, playerId) {
    const seen = new Set(state.explored);
    const visibleTerrain: FrontierVisibleTile[][] = state.terrain.map((row, y) =>
      row.map((tile, x) => (seen.has(key(x, y)) ? tile : "fog"))
    );
    const relaysBuilt = state.structures.filter((s) => s.type === "solar_relay").length;
    const missionsCompleted = state.missions.filter((m) => m.status === "completed").length;
    const exploredPct = Math.round((seen.size / Math.max(1, state.size * state.size)) * 100);
    // Only expose full islandExportJson once >= 45% explored or won (respects fog-of-war masking!)
    const islandExportJson: FrontierIslandJson | null =
      exploredPct >= 45 || state.won
        ? {
            name: state.islandName,
            biome: state.biome,
            size: state.size,
            terrain: state.terrain.map((r) => [...r]),
          }
        : null;

    return {
      runtime: "nexus-frontier",
      islandName: state.islandName,
      biome: state.biome,
      size: state.size,
      visibleTerrain,
      structures: structuredClone(state.structures),
      resources: { ...state.resources },
      explorers: structuredClone(state.explorers),
      myId: playerId,
      npcs: structuredClone(state.npcs),
      missions: structuredClone(state.missions),
      activeEvent: state.activeEvent ? { ...state.activeEvent } : null,
      turn: state.turn,
      maxTurns: state.maxTurns,
      relaysBuilt,
      relaysGoal: state.relaysGoal,
      missionsCompleted,
      missionsGoal: state.missionsGoal,
      buildCosts: BUILD_COSTS,
      exploredPct,
      won: state.won,
      failed: state.failed,
      lastFeedback: state.lastFeedback,
      islandExportJson,
      referenceNote: "Architectural ref: netnetdev/net-forge (MIT, SHA 243b7cd) — zero copied source or assets.",
    };
  },
  getAvailableCommands: () => [
    { command: "N / S / E / W", description: "Move explorer on the island" },
    { command: "GATHER", description: "Harvest resource on current tile" },
    { command: "BUILD OUTPOST | RELAY | DOCK | WORKSHOP | BEACON", description: "Construct structure" },
    { command: "TALK", description: "Speak to nearest NPC / accept mission" },
    { command: "EVENT", description: "Roll next environmental event" },
    { command: "NEW", description: "Chart a fresh procedural island" },
  ],
  parseTextCommand(input) {
    const t = input.trim().toUpperCase();
    if (["N", "S", "E", "W"].includes(t)) return { type: "move", dir: t as MoveDir };
    if (t === "GATHER" || t === "G") return { type: "gather" };
    if (t === "TALK") return { type: "talk" };
    if (t === "EVENT") return { type: "trigger_event" };
    if (t === "NEW") return { type: "regenerate" };
    if (t.startsWith("BUILD ")) {
      const arg = t.slice(6).trim();
      const map: Record<string, StructureType> = {
        OUTPOST: "outpost",
        RELAY: "solar_relay",
        SOLAR_RELAY: "solar_relay",
        DOCK: "dock",
        WORKSHOP: "workshop",
        BEACON: "beacon",
      };
      const st = map[arg];
      if (st) return { type: "build", structure: st };
    }
    return null;
  },
  scorePlayer(state, playerId) {
    return state.explorers[playerId]?.score ?? 0;
  },
  evaluateOutcome(state) {
    if (state.won) {
      return {
        status: "won",
        winnerIds: state.playerOrder,
        summary: `Archipelago powered! Built ${state.structures.length} structures across "${state.islandName}".`,
      };
    }
    if (state.failed) {
      return { status: "lost", summary: state.lastFeedback };
    }
    return { status: "ongoing" };
  },
});
