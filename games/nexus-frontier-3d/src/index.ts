import { RulesEngine } from "@playforge/game-engine";
import { defineGame } from "@playforge/game-sdk";
import type { Difficulty, GameManifest } from "@playforge/shared";

export interface Obstacle3D {
  id: string;
  kind: "tree" | "boulder" | "pillar";
  x: number;
  z: number;
  radius: number;
  scale: number;
}

export interface Collectible3D {
  id: string;
  kind: "crystal" | "wood" | "relic";
  x: number;
  z: number;
  collected: boolean;
}

export interface RelaySite3D {
  id: string;
  label: string;
  x: number;
  z: number;
  built: boolean;
  crystalCost: number;
  woodCost: number;
}

export interface Frontier3DMission {
  id: string;
  title: string;
  description: string;
  goalType: "collect_crystals" | "collect_relic" | "power_relays";
  target: number;
  progress: number;
  status: "available" | "active" | "completed";
}

export interface Frontier3DState {
  seed: string;
  difficulty: Difficulty;
  islandRadius: number;
  player: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    stamina: number;
  };
  inventory: {
    crystal: number;
    wood: number;
    relic: number;
  };
  npc: {
    name: string;
    x: number;
    z: number;
    greeting: string;
  };
  obstacles: Obstacle3D[];
  collectibles: Collectible3D[];
  relays: RelaySite3D[];
  missions: Frontier3DMission[];
  score: number;
  checkpoints: number;
  won: boolean;
  lastFeedback: string;
}

export type Frontier3DAction =
  | { type: "sync_pos"; x: number; y?: number; z: number; yaw?: number }
  | { type: "collect"; itemId: string }
  | { type: "build_relay"; relayId: string }
  | { type: "talk_npc" }
  | { type: "save_checkpoint" };

export interface Frontier3DPublicView {
  runtime: "nexus-frontier-3d";
  seed: string;
  islandRadius: number;
  player: { x: number; y: number; z: number; yaw: number; stamina: number };
  inventory: { crystal: number; wood: number; relic: number };
  npc: { name: string; x: number; z: number; greeting: string };
  obstacles: Obstacle3D[];
  collectibles: Collectible3D[];
  relays: RelaySite3D[];
  missions: Frontier3DMission[];
  score: number;
  checkpoints: number;
  won: boolean;
  lastFeedback: string;
}

const rules = new RulesEngine();

/** Deterministic shared height function used by both collision logic and Three.js terrain mesh. */
export function sampleIslandHeight(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  if (dist > 22) return -1.8;
  const hill = Math.sin(x * 0.16) * Math.cos(z * 0.16) * 0.9 + Math.sin(dist * 0.22) * 0.35;
  const edgeDrop = dist > 18 ? (dist - 18) * 0.45 : 0;
  return Number((hill - edgeDrop).toFixed(3));
}

function clampToIslandAndObstacles(
  x: number,
  z: number,
  islandRadius: number,
  obstacles: Obstacle3D[]
): { x: number; z: number; collided: boolean } {
  let nx = x;
  let nz = z;
  let collided = false;
  const maxR = islandRadius - 1.2;
  const d = Math.hypot(nx, nz);
  if (d > maxR && d > 0) {
    nx = (nx / d) * maxR;
    nz = (nz / d) * maxR;
    collided = true;
  }
  const playerRadius = 0.65;
  for (const ob of obstacles) {
    const dx = nx - ob.x;
    const dz = nz - ob.z;
    const dist = Math.hypot(dx, dz);
    const minDist = ob.radius + playerRadius;
    if (dist < minDist) {
      const safe = dist > 0.001 ? dist : 0.001;
      nx = ob.x + (dx / safe) * minDist;
      nz = ob.z + (dz / safe) * minDist;
      collided = true;
    }
  }
  return { x: Number(nx.toFixed(3)), z: Number(nz.toFixed(3)), collided };
}

function generateWorld3D(seed: string, difficulty: Difficulty) {
  const rng = rules.createSeededRng(`${seed}:f3d`);
  const islandRadius = 21;
  const obstacles: Obstacle3D[] = [];
  const collectibles: Collectible3D[] = [];

  // Place NPC Archivist Nyx near center plateau
  const npc = {
    name: "Archivist Nyx",
    x: 3.2,
    z: -2.4,
    greeting: "Gather Crystals & Timber, then power both Solar Relays on the ridge!",
  };

  const relays: RelaySite3D[] = [
    { id: "relay-alpha", label: "Alpha Relay", x: -10, z: -8, built: false, crystalCost: 2, woodCost: 1 },
    { id: "relay-beta", label: "Beta Relay", x: 11, z: 7, built: false, crystalCost: 2, woodCost: 2 },
  ];

  // Clear zones around spawn, NPC, and relay pads
  const isClear = (x: number, z: number, minGap: number) => {
    if (Math.hypot(x, z) < 3.6) return false;
    if (Math.hypot(x - npc.x, z - npc.z) < 2.6) return false;
    if (relays.some((r) => Math.hypot(x - r.x, z - r.z) < 3.4)) return false;
    return !obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < minGap);
  };

  // Environmental obstacles (trees, boulders, ancient pillars)
  const obCount = difficulty === "hard" ? 18 : 14;
  let guard = 0;
  while (obstacles.length < obCount && guard < 200) {
    guard++;
    const angle = rng() * Math.PI * 2;
    const rad = 4.5 + rng() * 13.5;
    const x = Number((Math.cos(angle) * rad).toFixed(2));
    const z = Number((Math.sin(angle) * rad).toFixed(2));
    if (!isClear(x, z, 2.8)) continue;
    const pick = rng();
    const kind = pick < 0.5 ? "tree" : pick < 0.8 ? "boulder" : "pillar";
    obstacles.push({
      id: `ob-${obstacles.length + 1}`,
      kind,
      x,
      z,
      radius: kind === "boulder" ? 1.15 : kind === "pillar" ? 0.85 : 0.75,
      scale: Number((0.85 + rng() * 0.45).toFixed(2)),
    });
  }

  // Collectibles: guaranteed 6 crystals, 5 wood piles, 2 relics
  const specs: Array<{ kind: Collectible3D["kind"]; count: number }> = [
    { kind: "crystal", count: 6 },
    { kind: "wood", count: 5 },
    { kind: "relic", count: 2 },
  ];
  for (const sp of specs) {
    let placed = 0;
    let tries = 0;
    while (placed < sp.count && tries < 180) {
      tries++;
      const angle = rng() * Math.PI * 2;
      const rad = 3.8 + rng() * 13.8;
      const x = Number((Math.cos(angle) * rad).toFixed(2));
      const z = Number((Math.sin(angle) * rad).toFixed(2));
      if (!isClear(x, z, 1.9)) continue;
      if (collectibles.some((c) => Math.hypot(x - c.x, z - c.z) < 2.2)) continue;
      collectibles.push({ id: `${sp.kind}-${placed + 1}`, kind: sp.kind, x, z, collected: false });
      placed++;
    }
  }

  const missions: Frontier3DMission[] = [
    {
      id: "m3d-crystals",
      title: "Crystal Harvest",
      description: "Collect 4 glowing teal Crystals scattered across the island.",
      goalType: "collect_crystals",
      target: 4,
      progress: 0,
      status: "available",
    },
    {
      id: "m3d-relic",
      title: "Signal Relic",
      description: "Recover 1 ancient golden Relic for Archivist Nyx.",
      goalType: "collect_relic",
      target: 1,
      progress: 0,
      status: "available",
    },
    {
      id: "m3d-relays",
      title: "Power the Archipelago",
      description: "Activate both Alpha & Beta 3D Solar Relays.",
      goalType: "power_relays",
      target: 2,
      progress: 0,
      status: "available",
    },
  ];

  return { islandRadius, npc, obstacles, collectibles, relays, missions };
}

export const nexusFrontier3dManifest: GameManifest = {
  id: "playforge-nexus-frontier-3d",
  slug: "nexus-frontier-3d",
  version: "1.0.0",
  title: "NEXUS FRONTIER 3D",
  tagline: "Real-time Three.js 3D island explorer with GLB/GLTF import, physics, NPC & Solar Relays.",
  description:
    "PLAYFORGE 4.0's reference 3D game running on a code-split Three.js WebGL engine adapter backed by server-authoritative @playforge/game-engine state. Walk, sprint, and jump across a sunlit floating island, avoid obstacle collisions, gather Crystals/Timber/Relics, speak with Archivist Nyx, power both Solar Relays, and optionally import your own custom .glb/.gltf character model via GLTFLoader + AnimationMixer.",
  category: "adventure",
  modes: ["single-player", "real-time", "messaging"],
  capabilities: ["procedural-world", "save-resume", "sms-commands"],
  difficulties: ["easy", "medium", "hard"],
  minPlayers: 1,
  maxPlayers: 1,
  estimatedMinutes: 8,
  accentColor: "#E8A33D",
  secondaryColor: "#4EC4B6",
  artworkKey: "nexus-frontier-3d",
  instructions: [
    "Move with WASD / Arrow keys (or touch D-pad on mobile). Hold Shift to Sprint, Space to Jump.",
    "Orbit camera with Q / E or mouse drag across the 3D viewport.",
    "Press E near glowing Crystals, Timber piles, Relics, Archivist Nyx, or Relay Pads to interact.",
    "Import any local .glb / .gltf character model via the Studio toolbar (uses Three.js GLTFLoader + AnimationMixer).",
    "Power both Alpha & Beta Solar Relays to complete the expedition!",
  ],
  tags: ["3d", "threejs", "gltf", "animation-mixer", "nexus-frontier", "explorer", "physics"],
  author: "PLAYFORGE 4.0 3D Team",
  isPlugin: false,
};

export const nexusFrontier3dGame = defineGame<
  Frontier3DState,
  Frontier3DAction,
  Record<string, unknown>,
  Frontier3DPublicView
>({
  manifest: nexusFrontier3dManifest,
  createInitialState(ctx) {
    const world = generateWorld3D(ctx.seed, ctx.difficulty);
    return {
      seed: ctx.seed,
      difficulty: ctx.difficulty,
      islandRadius: world.islandRadius,
      player: { x: 0, y: sampleIslandHeight(0, 0), z: 2.2, yaw: Math.PI, stamina: 100 },
      inventory: { crystal: 0, wood: 0, relic: 0 },
      npc: world.npc,
      obstacles: world.obstacles,
      collectibles: world.collectibles,
      relays: world.relays,
      missions: world.missions,
      score: 0,
      checkpoints: 0,
      won: false,
      lastFeedback: "Welcome to NEXUS FRONTIER 3D! Explore with WASD, Space to Jump, E to Interact.",
    };
  },
  validateAction(state, action) {
    if (!action || typeof action !== "object") return { ok: false, reason: "Invalid action payload." };
    if (action.type === "sync_pos") {
      if (typeof action.x !== "number" || typeof action.z !== "number" || !Number.isFinite(action.x) || !Number.isFinite(action.z)) {
        return { ok: false, reason: "Coordinates must be finite numbers." };
      }
      return { ok: true };
    }
    if (action.type === "collect") {
      const item = state.collectibles.find((c) => c.id === action.itemId);
      if (!item || item.collected) return { ok: false, reason: "Collectible not available." };
      if (Math.hypot(state.player.x - item.x, state.player.z - item.z) > 6.5) {
        return { ok: false, reason: "Move closer to collect this item." };
      }
      return { ok: true };
    }
    if (action.type === "build_relay") {
      const relay = state.relays.find((r) => r.id === action.relayId);
      if (!relay || relay.built) return { ok: false, reason: "Relay unavailable or already powered." };
      if (Math.hypot(state.player.x - relay.x, state.player.z - relay.z) > 7.5) {
        return { ok: false, reason: "Move closer to the Relay Pad." };
      }
      if (state.inventory.crystal < relay.crystalCost || state.inventory.wood < relay.woodCost) {
        return {
          ok: false,
          reason: `Need ${relay.crystalCost} Crystals and ${relay.woodCost} Wood to power ${relay.label}.`,
        };
      }
      return { ok: true };
    }
    if (action.type === "talk_npc" || action.type === "save_checkpoint") return { ok: true };
    return { ok: false, reason: "Unknown action type." };
  },
  reduce(state, action) {
    const next = structuredClone(state);
    if (action.type === "sync_pos") {
      const clamped = clampToIslandAndObstacles(action.x, action.z, next.islandRadius, next.obstacles);
      next.player.x = clamped.x;
      next.player.z = clamped.z;
      next.player.y = sampleIslandHeight(clamped.x, clamped.z);
      if (typeof action.yaw === "number" && Number.isFinite(action.yaw)) next.player.yaw = Number(action.yaw.toFixed(3));
      return { state: next, feedback: clamped.collided ? "Collision adjusted." : "Position saved." };
    }
    if (action.type === "collect") {
      const item = next.collectibles.find((c) => c.id === action.itemId)!;
      item.collected = true;
      next.inventory[item.kind] += 1;
      const pts = item.kind === "relic" ? 180 : item.kind === "crystal" ? 90 : 60;
      next.score += pts;
      for (const m of next.missions) {
        if (m.status === "completed") continue;
        if (m.goalType === "collect_crystals" && item.kind === "crystal") m.progress += 1;
        if (m.goalType === "collect_relic" && item.kind === "relic") m.progress += 1;
        if (m.progress >= m.target) {
          m.status = "completed";
          next.score += 120;
        } else if (m.progress > 0 && m.status === "available") {
          m.status = "active";
        }
      }
      next.lastFeedback = `Collected ${item.kind} (+${pts} pts)!`;
      return { state: next, feedback: next.lastFeedback };
    }
    if (action.type === "build_relay") {
      const relay = next.relays.find((r) => r.id === action.relayId)!;
      next.inventory.crystal -= relay.crystalCost;
      next.inventory.wood -= relay.woodCost;
      relay.built = true;
      next.score += 250;
      const builtCount = next.relays.filter((r) => r.built).length;
      const rm = next.missions.find((m) => m.goalType === "power_relays");
      if (rm) {
        rm.progress = builtCount;
        rm.status = builtCount >= rm.target ? "completed" : "active";
      }
      if (builtCount >= next.relays.length) {
        next.won = true;
        next.score += 400;
        next.lastFeedback = `All 3D Solar Relays Online! Frontier Expedition Complete (${next.score} pts).`;
      } else {
        next.lastFeedback = `${relay.label} activated! (+250 pts) One relay remains.`;
      }
      return { state: next, feedback: next.lastFeedback };
    }
    if (action.type === "talk_npc") {
      for (const m of next.missions) {
        if (m.status === "available") m.status = "active";
      }
      next.score += 20;
      next.lastFeedback = `${next.npc.name}: "${next.npc.greeting}"`;
      return { state: next, feedback: next.lastFeedback };
    }
    if (action.type === "save_checkpoint") {
      next.checkpoints += 1;
      next.lastFeedback = `Checkpoint #${next.checkpoints} saved at (${next.player.x.toFixed(1)}, ${next.player.z.toFixed(1)}).`;
      return { state: next, feedback: next.lastFeedback };
    }
    return { state: next, feedback: next.lastFeedback };
  },
  getPublicView(state) {
    return {
      runtime: "nexus-frontier-3d",
      seed: state.seed,
      islandRadius: state.islandRadius,
      player: { ...state.player },
      inventory: { ...state.inventory },
      npc: { ...state.npc },
      obstacles: state.obstacles.map((o) => ({ ...o })),
      collectibles: state.collectibles.map((c) => ({ ...c })),
      relays: state.relays.map((r) => ({ ...r })),
      missions: state.missions.map((m) => ({ ...m })),
      score: state.score,
      checkpoints: state.checkpoints,
      won: state.won,
      lastFeedback: state.lastFeedback,
    };
  },
  getAvailableCommands: () => [
    { command: "TALK", description: "Check in with Archivist Nyx" },
    { command: "SAVE", description: "Persist a checkpoint in DB" },
  ],
  parseTextCommand(input) {
    const t = input.trim().toUpperCase();
    if (t === "TALK") return { type: "talk_npc" };
    if (t === "SAVE" || t === "CHECKPOINT") return { type: "save_checkpoint" };
    return null;
  },
  scorePlayer: (state) => state.score,
  evaluateOutcome(state) {
    if (state.won) return { status: "won", summary: `Both 3D Solar Relays activated! Final score: ${state.score} pts.` };
    return { status: "ongoing" };
  },
});
