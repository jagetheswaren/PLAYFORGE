import { RulesEngine } from "@playforge/game-engine";
import { defineGame } from "@playforge/game-sdk";
import type { Difficulty, GameManifest } from "@playforge/shared";

export type BuildingId = "farm" | "market" | "quarry" | "tavern" | "houses" | "citadel";

export interface ResourceCost {
  gold: number;
  stone: number;
  food: number;
}

export interface BuildingDefinition {
  id: BuildingId;
  name: string;
  description: string;
  maxLevel: number;
  costs: ResourceCost[]; // index 0 = cost to reach L1, index 1 = L2, index 2 = L3
  effects: string[];
}

export interface KingdomResources {
  food: number;
  gold: number;
  stone: number;
  morale: number;
  population: number;
  populationCap: number;
}

export interface ResourceDelta {
  food?: number;
  gold?: number;
  stone?: number;
  morale?: number;
  population?: number;
}

export interface EventChoice {
  label: string;
  summary: string;
  delta: ResourceDelta;
}

export interface KingdomEvent {
  id: string;
  title: string;
  description: string;
  choices: EventChoice[];
}

export interface BuildingCatalogEntry {
  id: BuildingId;
  name: string;
  description: string;
  level: number;
  maxLevel: number;
  cost: ResourceCost | null;
  nextEffect: string;
  canAfford: boolean;
}

export interface KingdomBuilderState {
  seed: string;
  difficulty: Difficulty;
  turn: number;
  maxTurns: number;
  resources: KingdomResources;
  buildings: Record<BuildingId, number>;
  eventQueue: string[];
  activeEvent: KingdomEvent | null;
  eventLog: string[];
  feastsHeld: number;
  won: boolean;
  failed: boolean;
  lastFeedback: string;
}

export type KingdomBuilderAction =
  | { type: "build"; building: BuildingId }
  | { type: "resolve_event"; choiceIndex: number }
  | { type: "end_turn" }
  | { type: "feast" };

export interface KingdomBuilderPublicView {
  runtime: "kingdom-builder";
  turn: number;
  maxTurns: number;
  resources: KingdomResources;
  buildings: Record<BuildingId, number>;
  buildingCatalog: BuildingCatalogEntry[];
  activeEvent: KingdomEvent | null;
  eventLog: string[];
  score: number;
  won: boolean;
  failed: boolean;
  lastFeedback: string;
}

const BUILDING_IDS: BuildingId[] = ["farm", "market", "quarry", "tavern", "houses", "citadel"];

const BUILDING_DEFS: Record<BuildingId, BuildingDefinition> = {
  farm: {
    id: "farm",
    name: "Sunwheat Farm",
    description: "Produces Food each turn to feed citizens and fund feasts.",
    maxLevel: 3,
    costs: [
      { gold: 20, stone: 10, food: 0 },
      { gold: 35, stone: 20, food: 0 },
      { gold: 55, stone: 35, food: 0 },
    ],
    effects: ["+10 Food/turn", "+20 Food/turn", "+30 Food/turn"],
  },
  market: {
    id: "market",
    name: "Grand Market",
    description: "Generates Gold trade revenue every turn.",
    maxLevel: 3,
    costs: [
      { gold: 25, stone: 15, food: 0 },
      { gold: 45, stone: 25, food: 0 },
      { gold: 70, stone: 40, food: 0 },
    ],
    effects: ["+14 Gold/turn", "+28 Gold/turn", "+42 Gold/turn"],
  },
  quarry: {
    id: "quarry",
    name: "Ironridge Quarry",
    description: "Extracts Stone needed for upgrades and the Citadel.",
    maxLevel: 3,
    costs: [
      { gold: 25, stone: 5, food: 0 },
      { gold: 40, stone: 15, food: 0 },
      { gold: 65, stone: 25, food: 0 },
    ],
    effects: ["+8 Stone/turn", "+16 Stone/turn", "+24 Stone/turn"],
  },
  tavern: {
    id: "tavern",
    name: "Hearthstone Tavern",
    description: "Lifts citizen spirits and counters morale drift.",
    maxLevel: 3,
    costs: [
      { gold: 30, stone: 15, food: 0 },
      { gold: 50, stone: 25, food: 0 },
      { gold: 75, stone: 35, food: 0 },
    ],
    effects: ["+5 Morale/turn", "+10 Morale/turn", "+15 Morale/turn"],
  },
  houses: {
    id: "houses",
    name: "Charter Houses",
    description: "Expands Population cap (+12/lvl) and adds tax Gold.",
    maxLevel: 3,
    costs: [
      { gold: 20, stone: 15, food: 0 },
      { gold: 40, stone: 30, food: 0 },
      { gold: 60, stone: 45, food: 0 },
    ],
    effects: ["Cap 20, +5 Gold/turn", "Cap 32, +10 Gold/turn", "Cap 44, +15 Gold/turn"],
  },
  citadel: {
    id: "citadel",
    name: "Skyward Citadel",
    description: "Landmark monument. Reach Level 3 with Morale > 20 to win!",
    maxLevel: 3,
    costs: [
      { gold: 50, stone: 35, food: 0 },
      { gold: 85, stone: 55, food: 0 },
      { gold: 130, stone: 80, food: 0 },
    ],
    effects: ["+3 Morale/turn", "+6 Morale/turn", "VICTORY (+9 Morale/turn)"],
  },
};

const EVENT_DECK: KingdomEvent[] = [
  {
    id: "bountiful-harvest",
    title: "Bountiful Harvest",
    description: "Warm rains bless the terraces, overflowing the granaries.",
    choices: [
      {
        label: "Store the surplus",
        summary: "+28 Food, +4 Morale",
        delta: { food: 28, morale: 4 },
      },
      {
        label: "Export grain abroad",
        summary: "+25 Gold, +10 Food",
        delta: { gold: 25, food: 10 },
      },
    ],
  },
  {
    id: "merchant-caravan",
    title: "Merchant Caravan",
    description: "Guild wagons arrive bearing quarried blocks and exotic spices.",
    choices: [
      {
        label: "Buy stone shipment",
        summary: "-20 Gold, +24 Stone",
        delta: { gold: -20, stone: 24 },
      },
      {
        label: "Collect transit tariffs",
        summary: "+22 Gold, +3 Morale",
        delta: { gold: 22, morale: 3 },
      },
    ],
  },
  {
    id: "stone-slide",
    title: "Stone Slide",
    description: "A tremor shakes the northern ridge, exposing raw granite near the road.",
    choices: [
      {
        label: "Salvage the rubble",
        summary: "+20 Stone, -6 Morale",
        delta: { stone: 20, morale: -6 },
      },
      {
        label: "Hire crews to clear safely",
        summary: "-15 Gold, +10 Stone, +4 Morale",
        delta: { gold: -15, stone: 10, morale: 4 },
      },
    ],
  },
  {
    id: "bandit-raid",
    title: "Bandit Raid",
    description: "Raiders gather along the eastern ford demanding tribute before dusk.",
    choices: [
      {
        label: "Pay safe-passage tribute",
        summary: "-25 Gold, +2 Morale",
        delta: { gold: -25, morale: 2 },
      },
      {
        label: "Rally the militia",
        summary: "-10 Morale, -2 Pop, +14 Stone",
        delta: { morale: -10, population: -2, stone: 14 },
      },
    ],
  },
  {
    id: "festival-day",
    title: "Festival Day",
    description: "Lanterns line the square as citizens ask to celebrate the founding.",
    choices: [
      {
        label: "Sponsor the grand parade",
        summary: "-18 Food, +16 Morale, +2 Pop",
        delta: { food: -18, morale: 16, population: 2 },
      },
      {
        label: "Keep taxes flowing",
        summary: "+18 Gold, -5 Morale",
        delta: { gold: 18, morale: -5 },
      },
    ],
  },
  {
    id: "winter-frost",
    title: "Winter Frost",
    description: "An unseasonable cold snap sweeps across the valley pastures.",
    choices: [
      {
        label: "Issue emergency rations",
        summary: "-20 Food, +6 Morale",
        delta: { food: -20, morale: 6 },
      },
      {
        label: "Tighten the belt",
        summary: "-8 Food, -8 Morale, +10 Stone",
        delta: { food: -8, morale: -8, stone: 10 },
      },
    ],
  },
];

const FEAST_FOOD_COST = 20;
const MAX_TURNS = 16;

const rules = new RulesEngine();

function getStartingResources(difficulty: Difficulty): KingdomResources {
  if (difficulty === "hard") {
    return { food: 40, gold: 50, stone: 28, morale: 50, population: 10, populationCap: 20 };
  }
  if (difficulty === "medium") {
    return { food: 50, gold: 65, stone: 35, morale: 60, population: 10, populationCap: 20 };
  }
  return { food: 60, gold: 80, stone: 45, morale: 70, population: 12, populationCap: 20 };
}

function getNextCost(building: BuildingId, currentLevel: number): ResourceCost | null {
  const def = BUILDING_DEFS[building];
  if (currentLevel >= def.maxLevel) return null;
  return def.costs[currentLevel] ?? null;
}

function canAfford(resources: KingdomResources, cost: ResourceCost | null): boolean {
  if (!cost) return false;
  return resources.gold >= cost.gold && resources.stone >= cost.stone && resources.food >= cost.food;
}

function clampResources(res: KingdomResources): KingdomResources {
  return {
    food: Math.max(0, Math.round(res.food)),
    gold: Math.max(0, Math.round(res.gold)),
    stone: Math.max(0, Math.round(res.stone)),
    morale: Math.max(0, Math.min(100, Math.round(res.morale))),
    population: Math.max(0, Math.min(res.populationCap, Math.round(res.population))),
    populationCap: Math.max(10, Math.round(res.populationCap)),
  };
}

function applyDelta(res: KingdomResources, delta: ResourceDelta): KingdomResources {
  return clampResources({
    ...res,
    food: res.food + (delta.food ?? 0),
    gold: res.gold + (delta.gold ?? 0),
    stone: res.stone + (delta.stone ?? 0),
    morale: res.morale + (delta.morale ?? 0),
    population: res.population + (delta.population ?? 0),
  });
}

function shuffleEventIds(seed: string): string[] {
  const rng = rules.createSeededRng(`kingdom-builder::${seed}`);
  const ids = EVENT_DECK.map((e) => e.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = ids[i]!;
    ids[i] = ids[j]!;
    ids[j] = tmp;
  }
  // Repeat deck once so 16-turn campaigns always have varied events
  return [...ids, ...ids];
}

function findEvent(id: string): KingdomEvent {
  return EVENT_DECK.find((e) => e.id === id) ?? EVENT_DECK[0]!;
}

function computeScore(state: KingdomBuilderState): number {
  const mult = rules.difficultyMultiplier(state.difficulty);
  const totalLevels = BUILDING_IDS.reduce((sum, id) => sum + state.buildings[id], 0);
  const base =
    state.buildings.citadel * 140 +
    totalLevels * 25 +
    state.resources.population * 8 +
    state.resources.morale * 3 +
    Math.floor((state.resources.gold + state.resources.stone + state.resources.food) / 4) +
    (state.won ? 250 + Math.max(0, state.maxTurns - state.turn) * 15 : 0);
  return Math.max(0, Math.round(base * mult));
}

function buildCatalog(state: KingdomBuilderState): BuildingCatalogEntry[] {
  return BUILDING_IDS.map((id) => {
    const def = BUILDING_DEFS[id];
    const level = state.buildings[id];
    const cost = getNextCost(id, level);
    const nextEffect =
      level >= def.maxLevel
        ? "Max level reached"
        : def.effects[level] ?? "Upgrade complete";
    return {
      id,
      name: def.name,
      description: def.description,
      level,
      maxLevel: def.maxLevel,
      cost: cost ? { ...cost } : null,
      nextEffect,
      canAfford: canAfford(state.resources, cost),
    };
  });
}

export const kingdomBuilderManifest: GameManifest = {
  id: "builtin-kingdom-builder",
  slug: "kingdom-builder",
  version: "1.0.0",
  title: "Kingdom Builder",
  tagline: "Balance Food, Gold, Stone, and Morale to raise the Skyward Citadel.",
  description:
    "A turn-based resource-management strategy game. Construct and upgrade six distinct buildings, host feasts to keep morale high, survive a deterministic seeded events deck, and complete the Level 3 Citadel or thrive through Turn 16.",
  category: "strategy",
  modes: ["single-player"],
  capabilities: ["resource-strategy", "save-resume"],
  difficulties: ["easy", "medium", "hard"],
  minPlayers: 1,
  maxPlayers: 1,
  estimatedMinutes: 8,
  accentColor: "#F59E0B",
  secondaryColor: "#10B981",
  artworkKey: "kingdom-builder",
  instructions: [
    "Construct or upgrade Farm, Market, Quarry, Tavern, Houses, and the Skyward Citadel (up to Level 3).",
    "Host a Feast (20 Food) anytime to boost Morale (+12) and attract a new citizen.",
    "Resolve active kingdom events before ending each turn.",
    "Win by upgrading the Citadel to Level 3 with Morale > 20, or survive 16 turns with Population >= 35 and Morale >= 40.",
  ],
  tags: ["strategy", "city-builder", "resources", "turn-based", "events"],
  author: "PLAYFORGE Core",
};

export const kingdomBuilderGame = defineGame<
  KingdomBuilderState,
  KingdomBuilderAction,
  Record<string, unknown>,
  KingdomBuilderPublicView
>({
  manifest: kingdomBuilderManifest,
  createInitialState(ctx) {
    return {
      seed: ctx.seed,
      difficulty: ctx.difficulty,
      turn: 1,
      maxTurns: MAX_TURNS,
      resources: getStartingResources(ctx.difficulty),
      buildings: {
        farm: 1,
        market: 1,
        quarry: 1,
        tavern: 0,
        houses: 1,
        citadel: 0,
      },
      eventQueue: shuffleEventIds(ctx.seed),
      activeEvent: null,
      eventLog: ["Turn 1: Your charter begins. Grow your economy and raise the Citadel to Level 3."],
      feastsHeld: 0,
      won: false,
      failed: false,
      lastFeedback: "Charter signed. Build upgrades or end Turn 1 to collect production.",
    };
  },
  validateAction(state, action) {
    if (state.won || state.failed) {
      return { ok: false, reason: "Reign has ended. Restart to begin a new kingdom." };
    }
    if (!action || typeof action !== "object") {
      return { ok: false, reason: "Invalid action." };
    }
    if (action.type === "build") {
      if (!BUILDING_IDS.includes(action.building)) {
        return { ok: false, reason: "Unknown building type." };
      }
      const level = state.buildings[action.building];
      const def = BUILDING_DEFS[action.building];
      if (level >= def.maxLevel) {
        return { ok: false, reason: `${def.name} is already at maximum level (${def.maxLevel}).` };
      }
      const cost = getNextCost(action.building, level)!;
      if (!canAfford(state.resources, cost)) {
        return {
          ok: false,
          reason: `Insufficient resources for ${def.name} Lv.${level + 1} (need ${cost.gold} Gold, ${cost.stone} Stone).`,
        };
      }
      return { ok: true };
    }
    if (action.type === "resolve_event") {
      if (!state.activeEvent) {
        return { ok: false, reason: "No active event to resolve right now." };
      }
      if (
        typeof action.choiceIndex !== "number" ||
        !Number.isInteger(action.choiceIndex) ||
        action.choiceIndex < 0 ||
        action.choiceIndex >= state.activeEvent.choices.length
      ) {
        return { ok: false, reason: "Invalid event choice." };
      }
      return { ok: true };
    }
    if (action.type === "feast") {
      if (state.resources.food < FEAST_FOOD_COST) {
        return { ok: false, reason: `A feast requires ${FEAST_FOOD_COST} Food.` };
      }
      return { ok: true };
    }
    if (action.type === "end_turn") {
      if (state.activeEvent) {
        return { ok: false, reason: `Resolve "${state.activeEvent.title}" before ending Turn ${state.turn}.` };
      }
      return { ok: true };
    }
    return { ok: false, reason: "Unknown action type." };
  },
  reduce(state, action) {
    if (action.type === "build") {
      const def = BUILDING_DEFS[action.building];
      const nextLevel = state.buildings[action.building] + 1;
      const cost = getNextCost(action.building, state.buildings[action.building])!;
      const buildings = { ...state.buildings, [action.building]: nextLevel };
      let populationCap = 8 + buildings.houses * 12;
      let moraleBonus = action.building === "citadel" ? 6 : 2;
      const resources = clampResources({
        ...state.resources,
        gold: state.resources.gold - cost.gold,
        stone: state.resources.stone - cost.stone,
        food: state.resources.food - cost.food,
        morale: state.resources.morale + moraleBonus,
        populationCap,
      });
      const won = buildings.citadel >= 3 && resources.morale > 20;
      const feedback = won
        ? `${def.name} reached Level 3! The realm celebrates your Citadel Victory!`
        : `Upgraded ${def.name} to Level ${nextLevel}!`;
      return {
        state: {
          ...state,
          buildings,
          resources,
          won,
          eventLog: [`Turn ${state.turn}: ${feedback}`, ...state.eventLog].slice(0, 14),
          lastFeedback: feedback,
        },
        feedback,
      };
    }

    if (action.type === "resolve_event") {
      const event = state.activeEvent!;
      const choice = event.choices[action.choiceIndex]!;
      const resources = applyDelta(state.resources, choice.delta);
      const failed = resources.morale <= 0 || resources.population <= 0;
      const feedback = failed
        ? `${event.title} (${choice.label}): ${choice.summary}. The kingdom collapsed!`
        : `${event.title} — ${choice.label} (${choice.summary}).`;
      return {
        state: {
          ...state,
          resources,
          activeEvent: null,
          failed,
          eventLog: [`Turn ${state.turn}: ${feedback}`, ...state.eventLog].slice(0, 14),
          lastFeedback: feedback,
        },
        feedback,
      };
    }

    if (action.type === "feast") {
      const resources = clampResources({
        ...state.resources,
        food: state.resources.food - FEAST_FOOD_COST,
        morale: state.resources.morale + 12,
        population: state.resources.population + 1,
      });
      const feedback = `Grand Feast held! -${FEAST_FOOD_COST} Food, +12 Morale, +1 Pop.`;
      return {
        state: {
          ...state,
          resources,
          feastsHeld: state.feastsHeld + 1,
          eventLog: [`Turn ${state.turn}: ${feedback}`, ...state.eventLog].slice(0, 14),
          lastFeedback: feedback,
        },
        feedback,
      };
    }

    // end_turn
    const b = state.buildings;
    const foodGain = b.farm * 10;
    const goldGain = b.market * 14 + b.houses * 5 + Math.floor(state.resources.population * 0.5);
    const stoneGain = b.quarry * 8;
    const moraleGain = b.tavern * 5 + b.citadel * 3;
    const moraleDrift = state.difficulty === "hard" ? -5 : state.difficulty === "medium" ? -4 : -3;
    const foodUpkeep = Math.ceil(state.resources.population * 0.8 + (state.difficulty === "hard" ? 2 : 0));

    let food = state.resources.food + foodGain - foodUpkeep;
    let morale = state.resources.morale + moraleGain + moraleDrift;
    let population = state.resources.population;
    const populationCap = 8 + b.houses * 12;
    const gold = state.resources.gold + goldGain;
    const stone = state.resources.stone + stoneGain;

    let statusNote = "";
    if (food < 0) {
      food = 0;
      morale -= 12;
      population = Math.max(0, population - 3);
      statusNote = " Famine struck! (-12 Morale, -3 Pop)";
    } else if (morale >= 45 && population < populationCap) {
      const growth = state.difficulty === "easy" ? 3 : 2;
      population = Math.min(populationCap, population + growth);
    }

    const resources = clampResources({ food, gold, stone, morale, population, populationCap });
    const nextTurn = state.turn + 1;

    let won = false;
    let failed = false;
    let feedback = "";

    if (resources.morale <= 0 || resources.population <= 0) {
      failed = true;
      feedback = `Turn ${state.turn} ended in collapse (${resources.morale <= 0 ? "Morale hit 0" : "Population hit 0"}).`;
    } else if (b.citadel >= 3 && resources.morale > 20) {
      won = true;
      feedback = `Victory! The Skyward Citadel stands tall with Morale ${resources.morale}.`;
    } else if (nextTurn > state.maxTurns) {
      if (resources.population >= 35 && resources.morale >= 40) {
        won = true;
        feedback = `Prosperous Reign! Survived ${state.maxTurns} turns with ${resources.population} citizens and ${resources.morale} Morale.`;
      } else {
        failed = true;
        feedback = `Term ended after ${state.maxTurns} turns (needed Citadel Lv.3 or Pop >= 35 & Morale >= 40).`;
      }
    } else {
      feedback = `Turn ${nextTurn}: +${foodGain - foodUpkeep} Food, +${goldGain} Gold, +${stoneGain} Stone.${statusNote}`;
    }

    let activeEvent: KingdomEvent | null = null;
    const eventQueue = [...state.eventQueue];
    if (!won && !failed && nextTurn % 2 === 0 && eventQueue.length > 0) {
      const eventId = eventQueue.shift()!;
      activeEvent = findEvent(eventId);
      feedback = `${feedback} Event: ${activeEvent.title}!`;
    }

    return {
      state: {
        ...state,
        turn: won || failed ? state.turn : nextTurn,
        resources,
        eventQueue,
        activeEvent,
        won,
        failed,
        eventLog: [feedback, ...state.eventLog].slice(0, 14),
        lastFeedback: feedback,
      },
      feedback,
    };
  },
  getPublicView(state) {
    return {
      runtime: "kingdom-builder",
      turn: state.turn,
      maxTurns: state.maxTurns,
      resources: { ...state.resources },
      buildings: { ...state.buildings },
      buildingCatalog: buildCatalog(state),
      activeEvent: state.activeEvent ? structuredClone(state.activeEvent) : null,
      eventLog: [...state.eventLog],
      score: computeScore(state),
      won: state.won,
      failed: state.failed,
      lastFeedback: state.lastFeedback,
    };
  },
  scorePlayer(state) {
    return computeScore(state);
  },
  evaluateOutcome(state) {
    if (state.won) {
      return {
        status: "won",
        summary:
          state.buildings.citadel >= 3
            ? `Built the Level 3 Skyward Citadel on Turn ${state.turn}.`
            : `Completed a prosperous ${state.maxTurns}-turn reign.`,
      };
    }
    if (state.failed) {
      return {
        status: "lost",
        summary: state.lastFeedback,
      };
    }
    return { status: "ongoing" };
  },
});
