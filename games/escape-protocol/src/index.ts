import { RulesEngine } from "@playforge/game-engine";
import { defineGame } from "@playforge/game-sdk";
import type { Difficulty, GameManifest, GameMode } from "@playforge/shared";

export interface EscapeItem {
  id: string;
  name: string;
  description: string;
  stageIndex: number;
}

export interface EscapeObjectView {
  id: string;
  label: string;
  kind: "container" | "clue" | "slot" | "console";
  description: string;
  inspected: boolean;
  locked: boolean;
  requiresItemId?: string;
}

export interface EscapeLockView {
  id: string;
  label: string;
  stageIndex: number;
  kind: "power" | "keypad" | "valve" | "access" | "override";
  solved: boolean;
  unlocked: boolean;
  placeholder?: string;
}

export interface EscapeClue {
  id: string;
  stageIndex: number;
  label: string;
  text: string;
}

export interface EscapeFeedEntry {
  seq: number;
  actorId: string;
  message: string;
  stageIndex: number;
}

interface EscapeSecrets {
  keypadCode: string;
  valveTarget: [number, number, number];
  overrideWord: string;
}

interface StageDefinition {
  title: string;
  brief: string;
  hint: string;
  objects: Array<{
    id: string;
    label: string;
    kind: "container" | "clue" | "slot" | "console";
    description: string;
    requiresItemId?: string;
  }>;
}

export interface EscapeProtocolState {
  playerIds: string[];
  mode: GameMode;
  difficulty: Difficulty;
  stageIndex: number;
  totalStages: number;
  inspectedObjectIds: string[];
  inventoryIds: string[];
  consumedItemIds: string[];
  discoveredClues: EscapeClue[];
  solvedLockIds: string[];
  valves: [number, number, number];
  eventFeed: EscapeFeedEntry[];
  nextFeedSeq: number;
  hintsUsed: number;
  integrity: number;
  maxIntegrity: number;
  score: number;
  escaped: boolean;
  failed: boolean;
  lastFeedback: string;
  secrets: EscapeSecrets;
}

export type EscapeProtocolAction =
  | { type: "inspect"; targetId: string }
  | { type: "combine"; itemA: string; itemB: string }
  | { type: "use_item"; itemId: string; targetId: string }
  | { type: "toggle_valve"; index: number }
  | { type: "submit_code"; lockId: string; code: string }
  | { type: "hint" };

export interface EscapeProtocolPublicView {
  runtime: "escape-protocol";
  stageIndex: number;
  totalStages: number;
  stageTitle: string;
  stageBrief: string;
  objects: EscapeObjectView[];
  inventory: EscapeItem[];
  discoveredClues: EscapeClue[];
  locks: EscapeLockView[];
  valves: number[];
  eventFeed: EscapeFeedEntry[];
  hintsUsed: number;
  integrity: number;
  maxIntegrity: number;
  score: number;
  escaped: boolean;
  failed: boolean;
  lastFeedback: string;
}

const rules = new RulesEngine();

const ITEM_CATALOG: Record<string, EscapeItem> = {
  battery: {
    id: "battery",
    name: "Battery",
    description: "High-density lithium cell recovered from the airlock locker.",
    stageIndex: 0,
  },
  fuse: {
    id: "fuse",
    name: "Fuse",
    description: "Ceramic surge fuse pried from the junction panel.",
    stageIndex: 0,
  },
  "power-cell": {
    id: "power-cell",
    name: "Power Cell",
    description: "Combined Battery + Fuse assembly ready for the airlock power slot.",
    stageIndex: 0,
  },
  "uv-lens": {
    id: "uv-lens",
    name: "UV Lens",
    description: "Ultraviolet optical filter tuned for security ink.",
    stageIndex: 1,
  },
  keycard: {
    id: "keycard",
    name: "Keycard",
    description: "Supervisor clearance badge with an obscured holographic strip.",
    stageIndex: 1,
  },
  "access-pass": {
    id: "access-pass",
    name: "Access Pass",
    description: "UV Lens paired with the Keycard to reveal hidden override credentials.",
    stageIndex: 2,
  },
};

const COMBINE_RECIPES: Array<{ a: string; b: string; result: string; score: number; message: string }> = [
  {
    a: "battery",
    b: "fuse",
    result: "power-cell",
    score: 120,
    message: "combined Battery + Fuse into a Power Cell!",
  },
  {
    a: "uv-lens",
    b: "keycard",
    result: "access-pass",
    score: 140,
    message: "combined UV Lens + Keycard into an Access Pass!",
  },
];

const STAGES: StageDefinition[] = [
  {
    title: "Containment Airlock",
    brief: "Restore power to the airlock keypad by assembling a Power Cell, then enter the 4-digit PIN.",
    hint: "Inspect the Utility Locker and Junction Panel, combine Battery + Fuse into a Power Cell, slot it into the Power Conduit, then read the Sticky Note for the 4-digit PIN.",
    objects: [
      {
        id: "terminal",
        label: "Airlock Terminal",
        kind: "clue",
        description: "Boot diagnostic screen flickering over the airlock bulkhead.",
      },
      {
        id: "locker",
        label: "Utility Locker",
        kind: "container",
        description: "Half-open maintenance locker humming softly.",
      },
      {
        id: "panel",
        label: "Junction Panel",
        kind: "container",
        description: "Exposed conduit housing with a loose brass clip.",
      },
      {
        id: "sticky-note",
        label: "Sticky Note",
        kind: "clue",
        description: "Yellow note tucked behind the airlock intercom frame.",
      },
      {
        id: "power-slot",
        label: "Power Conduit",
        kind: "slot",
        description: "Empty bay feeding the keypad lock circuit.",
        requiresItemId: "power-cell",
      },
    ],
  },
  {
    title: "Biolab Junction",
    brief: "Read the pressure gauge clue, align the 3 linked pressure valves, and retrieve the UV Lens and Keycard.",
    hint: "Inspect the Pressure Gauge first to see the required OPEN/SEALED sequence, toggle the 3 valves to match, then inspect both the Optics Rack and Badge Tray.",
    objects: [
      {
        id: "gauge",
        label: "Pressure Gauge",
        kind: "clue",
        description: "Brass manifold dial showing emergency equalization instructions.",
      },
      {
        id: "optics-rack",
        label: "Optics Rack",
        kind: "container",
        description: "Sealed UV drawer interlocked with the junction pressure valves.",
      },
      {
        id: "badge-tray",
        label: "Badge Tray",
        kind: "container",
        description: "Magnetic tray holding staff credentials behind the pressure seal.",
      },
    ],
  },
  {
    title: "Core Override",
    brief: "Combine the UV Lens and Keycard into an Access Pass, scan it at the UV Console, and enter the final override codeword.",
    hint: "Combine UV Lens + Keycard into an Access Pass, use it on the UV Console Reader to reveal Fragment C, then combine Fragments A + B + C to unlock the Core Override.",
    objects: [
      {
        id: "archive-screen",
        label: "Archive Screen",
        kind: "clue",
        description: "Read-only briefing display overlooking the core bulkhead.",
      },
      {
        id: "uv-reader",
        label: "UV Console Reader",
        kind: "console",
        description: "Optical badge scanner governing the final Core Override terminal.",
        requiresItemId: "access-pass",
      },
    ],
  },
];

function appendFeed(
  state: EscapeProtocolState,
  actorId: string,
  message: string
): Pick<EscapeProtocolState, "eventFeed" | "nextFeedSeq"> {
  const entry: EscapeFeedEntry = {
    seq: state.nextFeedSeq,
    actorId,
    message,
    stageIndex: state.stageIndex,
  };
  return {
    eventFeed: [...state.eventFeed.slice(-24), entry],
    nextFeedSeq: state.nextFeedSeq + 1,
  };
}

function addClue(clues: EscapeClue[], clue: EscapeClue): EscapeClue[] {
  if (clues.some((c) => c.id === clue.id)) return clues;
  return [...clues, clue];
}

function findCombineRecipe(itemA: string, itemB: string) {
  return COMBINE_RECIPES.find(
    (r) => (r.a === itemA && r.b === itemB) || (r.a === itemB && r.b === itemA)
  );
}

function stageLocksView(state: EscapeProtocolState): EscapeLockView[] {
  const powerSolved = state.solvedLockIds.includes("airlock-power");
  const keypadSolved = state.solvedLockIds.includes("keypad");
  const valveSolved = state.solvedLockIds.includes("valve-lock");
  const accessSolved = state.solvedLockIds.includes("access-lock");
  const overrideSolved = state.solvedLockIds.includes("override");

  const locks: EscapeLockView[] = [
    {
      id: "airlock-power",
      label: "Power Conduit",
      stageIndex: 0,
      kind: "power",
      solved: powerSolved,
      unlocked: true,
    },
    {
      id: "keypad",
      label: "Airlock Keypad",
      stageIndex: 0,
      kind: "keypad",
      solved: keypadSolved,
      unlocked: powerSolved,
      placeholder: "4-digit PIN",
    },
    {
      id: "valve-lock",
      label: "Pressure Manifold",
      stageIndex: 1,
      kind: "valve",
      solved: valveSolved,
      unlocked: state.stageIndex >= 1,
    },
    {
      id: "access-lock",
      label: "UV Console Scan",
      stageIndex: 2,
      kind: "access",
      solved: accessSolved,
      unlocked: state.stageIndex >= 2,
    },
    {
      id: "override",
      label: "Core Override Terminal",
      stageIndex: 2,
      kind: "override",
      solved: overrideSolved,
      unlocked: accessSolved,
      placeholder: "Override codeword",
    },
  ];
  return locks.filter((l) => l.stageIndex <= state.stageIndex);
}

function scaleScore(state: EscapeProtocolState, base: number): number {
  return Math.round(base * rules.difficultyMultiplier(state.difficulty));
}

function maxIntegrityFor(difficulty: Difficulty): number {
  if (difficulty === "easy") return 6;
  if (difficulty === "hard") return 3;
  return 4;
}

function hintPenaltyFor(difficulty: Difficulty): number {
  if (difficulty === "easy") return 15;
  if (difficulty === "hard") return 40;
  return 25;
}

export const escapeProtocolManifest: GameManifest = {
  id: "builtin-escape-protocol",
  slug: "escape-protocol",
  version: "1.0.0",
  title: "Escape Protocol",
  tagline: "Cooperative 3-stage sci-fi escape room with shared inventory and locks.",
  description:
    "Play solo or team up with 2–4 players in a real-time Socket.IO room. Inspect terminals, combine salvaged components, equalize pressure valves, and piece together hidden codeword fragments before structural integrity fails.",
  category: "puzzle",
  modes: ["single-player", "multiplayer"],
  capabilities: ["cooperative-sync", "multiplayer-sync", "save-resume"],
  difficulties: ["easy", "medium", "hard"],
  minPlayers: 1,
  maxPlayers: 4,
  estimatedMinutes: 8,
  accentColor: "#F43F5E",
  secondaryColor: "#22D3EE",
  artworkKey: "escape-protocol",
  instructions: [
    "Inspect room objects to uncover clues and recover items into the shared team inventory.",
    "Combine compatible items (e.g., Battery + Fuse -> Power Cell) and use them on powered slots or scanners.",
    "Align the Biolab pressure valves to the gauge clue pattern to unlock the UV Lens and Keycard.",
    "Piece together all three codeword fragments to execute the Core Override before integrity hits 0.",
  ],
  tags: ["escape-room", "puzzle", "cooperative", "multiplayer", "inventory"],
  author: "PLAYFORGE Core",
};

export const escapeProtocolGame = defineGame<
  EscapeProtocolState,
  EscapeProtocolAction,
  Record<string, unknown>,
  EscapeProtocolPublicView
>({
  manifest: escapeProtocolManifest,
  createInitialState(ctx) {
    const maxIntegrity = maxIntegrityFor(ctx.difficulty);
    return {
      playerIds: [...ctx.playerIds],
      mode: ctx.mode,
      difficulty: ctx.difficulty,
      stageIndex: 0,
      totalStages: STAGES.length,
      inspectedObjectIds: [],
      inventoryIds: [],
      consumedItemIds: [],
      discoveredClues: [],
      solvedLockIds: [],
      valves: [0, 1, 0],
      eventFeed: [
        {
          seq: 1,
          actorId: "SYSTEM",
          message: "Containment lockdown active. Stage 1: Containment Airlock online.",
          stageIndex: 0,
        },
      ],
      nextFeedSeq: 2,
      hintsUsed: 0,
      integrity: maxIntegrity,
      maxIntegrity,
      score: 0,
      escaped: false,
      failed: false,
      lastFeedback: "Inspect the Airlock Terminal, Utility Locker, Junction Panel, and Sticky Note.",
      secrets: {
        keypadCode: "2749",
        valveTarget: [1, 0, 1],
        overrideWord: "HELIX",
      },
    };
  },
  validateAction(state, action) {
    if (state.escaped) {
      return { ok: false, reason: "Protocol complete — your team already escaped!" };
    }
    if (state.failed) {
      return { ok: false, reason: "Structural integrity depleted. Restart to try again." };
    }
    if (!action || typeof action !== "object") {
      return { ok: false, reason: "Invalid action payload." };
    }

    const stage = STAGES[state.stageIndex];
    if (!stage) {
      return { ok: false, reason: "Active stage not found." };
    }

    switch (action.type) {
      case "inspect": {
        const target = stage.objects.find((o) => o.id === action.targetId);
        if (!target) {
          return { ok: false, reason: `Object "${action.targetId}" is not reachable in ${stage.title}.` };
        }
        return { ok: true };
      }
      case "combine": {
        if (!action.itemA || !action.itemB || action.itemA === action.itemB) {
          return { ok: false, reason: "Select two distinct items to combine." };
        }
        if (!state.inventoryIds.includes(action.itemA) || !state.inventoryIds.includes(action.itemB)) {
          return { ok: false, reason: "Both items must be in the shared inventory to combine." };
        }
        const recipe = findCombineRecipe(action.itemA, action.itemB);
        if (!recipe) {
          return { ok: false, reason: "Those items do not fit together." };
        }
        if (state.inventoryIds.includes(recipe.result) || state.consumedItemIds.includes(recipe.result)) {
          return { ok: false, reason: "You already crafted that component." };
        }
        return { ok: true };
      }
      case "use_item": {
        if (!state.inventoryIds.includes(action.itemId)) {
          return { ok: false, reason: `Item "${action.itemId}" is not in the shared inventory.` };
        }
        const target = stage.objects.find((o) => o.id === action.targetId);
        if (!target) {
          return { ok: false, reason: `Target "${action.targetId}" is not in ${stage.title}.` };
        }
        if (target.id === "power-slot") {
          if (state.solvedLockIds.includes("airlock-power")) {
            return { ok: false, reason: "Power Conduit is already energized." };
          }
          if (action.itemId !== "power-cell") {
            return { ok: false, reason: "The Power Conduit only accepts an assembled Power Cell." };
          }
          return { ok: true };
        }
        if (target.id === "uv-reader") {
          if (state.solvedLockIds.includes("access-lock")) {
            return { ok: false, reason: "UV Console Reader has already verified the Access Pass." };
          }
          if (action.itemId !== "access-pass") {
            return { ok: false, reason: "The UV Console Reader requires a combined Access Pass." };
          }
          return { ok: true };
        }
        return { ok: false, reason: `Nothing happens when using that item on ${target.label}.` };
      }
      case "toggle_valve": {
        if (state.stageIndex !== 1) {
          return { ok: false, reason: "Pressure valves are located in Stage 2: Biolab Junction." };
        }
        if (state.solvedLockIds.includes("valve-lock")) {
          return { ok: false, reason: "Pressure manifold is already equalized and locked." };
        }
        if (!Number.isInteger(action.index) || action.index < 0 || action.index > 2) {
          return { ok: false, reason: "Valve index must be 0, 1, or 2." };
        }
        return { ok: true };
      }
      case "submit_code": {
        const normalized = String(action.code ?? "").trim().toUpperCase();
        if (!normalized) {
          return { ok: false, reason: "Enter a code before submitting." };
        }
        if (action.lockId === "keypad") {
          if (state.stageIndex !== 0) {
            return { ok: false, reason: "Airlock keypad is already unlocked." };
          }
          if (!state.solvedLockIds.includes("airlock-power")) {
            return { ok: false, reason: "Restore power by slotting the Power Cell before entering the PIN." };
          }
          if (state.solvedLockIds.includes("keypad")) {
            return { ok: false, reason: "Airlock keypad is already open." };
          }
          return { ok: true };
        }
        if (action.lockId === "override") {
          if (state.stageIndex !== 2) {
            return { ok: false, reason: "Core Override is only accessible in Stage 3." };
          }
          if (!state.solvedLockIds.includes("access-lock")) {
            return { ok: false, reason: "Scan the Access Pass at the UV Console Reader first." };
          }
          return { ok: true };
        }
        return { ok: false, reason: `Unknown lock "${action.lockId}".` };
      }
      case "hint": {
        return { ok: true };
      }
      default:
        return { ok: false, reason: "Unknown action type." };
    }
  },
  reduce(state, action, actorId) {
    switch (action.type) {
      case "inspect": {
        const inspectedObjectIds = state.inspectedObjectIds.includes(action.targetId)
          ? state.inspectedObjectIds
          : [...state.inspectedObjectIds, action.targetId];
        let inventoryIds = [...state.inventoryIds];
        let discoveredClues = [...state.discoveredClues];
        let score = state.score;
        let stageIndex = state.stageIndex;
        let feedback = "";

        if (action.targetId === "terminal") {
          discoveredClues = addClue(discoveredClues, {
            id: "clue-terminal",
            stageIndex: 0,
            label: "Terminal Diagnostic",
            text: "Power conduit offline. Combine Battery + Fuse into a Power Cell and slot it to energize the keypad.",
          });
          if (!state.inspectedObjectIds.includes("terminal")) score += scaleScore(state, 40);
          feedback = "inspected Airlock Terminal — power conduit requires a Power Cell.";
        } else if (action.targetId === "locker") {
          if (!inventoryIds.includes("battery") && !state.consumedItemIds.includes("battery")) {
            inventoryIds.push("battery");
            score += scaleScore(state, 60);
            feedback = "recovered a Battery from the Utility Locker.";
          } else {
            feedback = "checked the Utility Locker (already cleared).";
          }
        } else if (action.targetId === "panel") {
          if (!inventoryIds.includes("fuse") && !state.consumedItemIds.includes("fuse")) {
            inventoryIds.push("fuse");
            score += scaleScore(state, 60);
            feedback = "pulled a Fuse from the Junction Panel.";
          } else {
            feedback = "checked the Junction Panel (already cleared).";
          }
        } else if (action.targetId === "sticky-note") {
          discoveredClues = addClue(discoveredClues, {
            id: "clue-sticky-note",
            stageIndex: 0,
            label: "Sticky Note",
            text: `Airlock PIN: ${state.secrets.keypadCode} · Core Fragment A: "HE"`,
          });
          if (!state.inspectedObjectIds.includes("sticky-note")) score += scaleScore(state, 70);
          feedback = `found Sticky Note! Airlock PIN is ${state.secrets.keypadCode} (Fragment A: HE).`;
        } else if (action.targetId === "power-slot") {
          feedback = state.solvedLockIds.includes("airlock-power")
            ? "Power Conduit is humming at full voltage."
            : "Power Conduit is empty — use the assembled Power Cell here.";
        } else if (action.targetId === "gauge") {
          discoveredClues = addClue(discoveredClues, {
            id: "clue-gauge",
            stageIndex: 1,
            label: "Gauge Calibration",
            text: 'Equalize pressure valves to OPEN · SEALED · OPEN (1-0-1) · Core Fragment B: "LI"',
          });
          if (!state.inspectedObjectIds.includes("gauge")) score += scaleScore(state, 70);
          feedback = "read Pressure Gauge: target pattern OPEN · SEALED · OPEN (1-0-1) (Fragment B: LI).";
        } else if (action.targetId === "optics-rack") {
          if (!state.solvedLockIds.includes("valve-lock")) {
            const feed = appendFeed(state, actorId, "tried the Optics Rack, but the pressure seal is locked.");
            return {
              state: {
                ...state,
                inspectedObjectIds,
                ...feed,
                lastFeedback: "Optics Rack is locked — equalize the 3 pressure valves first!",
              },
              feedback: "Pressure seal active! Align the valves first.",
            };
          }
          if (!inventoryIds.includes("uv-lens") && !state.consumedItemIds.includes("uv-lens")) {
            inventoryIds.push("uv-lens");
            score += scaleScore(state, 80);
            feedback = "retrieved the UV Lens from the Optics Rack.";
          } else {
            feedback = "checked the Optics Rack (already cleared).";
          }
        } else if (action.targetId === "badge-tray") {
          if (!state.solvedLockIds.includes("valve-lock")) {
            const feed = appendFeed(state, actorId, "tried the Badge Tray, but the pressure seal is locked.");
            return {
              state: {
                ...state,
                inspectedObjectIds,
                ...feed,
                lastFeedback: "Badge Tray is locked — equalize the 3 pressure valves first!",
              },
              feedback: "Pressure seal active! Align the valves first.",
            };
          }
          if (!inventoryIds.includes("keycard") && !state.consumedItemIds.includes("keycard")) {
            inventoryIds.push("keycard");
            score += scaleScore(state, 80);
            feedback = "retrieved the Keycard from the Badge Tray.";
          } else {
            feedback = "checked the Badge Tray (already cleared).";
          }
        } else if (action.targetId === "archive-screen") {
          discoveredClues = addClue(discoveredClues, {
            id: "clue-archive",
            stageIndex: 2,
            label: "Archive Briefing",
            text: "Combine UV Lens + Keycard into an Access Pass, then scan it at the UV Console Reader.",
          });
          if (!state.inspectedObjectIds.includes("archive-screen")) score += scaleScore(state, 40);
          feedback = "read Archive Screen — combine UV Lens + Keycard for the UV Console.";
        } else if (action.targetId === "uv-reader") {
          feedback = state.solvedLockIds.includes("access-lock")
            ? "UV Console Reader verified your Access Pass. Core Override awaits."
            : "UV Console Reader is waiting for a combined Access Pass.";
        }

        const hasUv = inventoryIds.includes("uv-lens") || state.consumedItemIds.includes("uv-lens");
        const hasCard = inventoryIds.includes("keycard") || state.consumedItemIds.includes("keycard");
        let events: Array<{ type: "turn.changed"; payload?: Record<string, unknown> }> | undefined;
        if (stageIndex === 1 && hasUv && hasCard) {
          stageIndex = 2;
          score += scaleScore(state, 150);
          feedback += " Bulkhead unsealed — advancing to Stage 3: Core Override!";
          events = [{ type: "turn.changed", payload: { stageIndex: 2 } }];
        }

        const feed = appendFeed(state, actorId, feedback);
        return {
          state: {
            ...state,
            stageIndex,
            inspectedObjectIds,
            inventoryIds,
            discoveredClues,
            score,
            ...feed,
            lastFeedback: `${actorId} ${feedback}`,
          },
          events,
          feedback: `${actorId} ${feedback}`,
        };
      }

      case "combine": {
        const recipe = findCombineRecipe(action.itemA, action.itemB)!;
        const consumedItemIds = [...state.consumedItemIds, recipe.a, recipe.b];
        const inventoryIds = state.inventoryIds.filter((id) => id !== recipe.a && id !== recipe.b);
        inventoryIds.push(recipe.result);
        const score = state.score + scaleScore(state, recipe.score);
        const feed = appendFeed(state, actorId, recipe.message);
        return {
          state: {
            ...state,
            inventoryIds,
            consumedItemIds,
            score,
            ...feed,
            lastFeedback: `${actorId} ${recipe.message}`,
          },
          feedback: `${actorId} ${recipe.message}`,
        };
      }

      case "use_item": {
        if (action.targetId === "power-slot" && action.itemId === "power-cell") {
          const solvedLockIds = [...state.solvedLockIds, "airlock-power"];
          const consumedItemIds = [...state.consumedItemIds, "power-cell"];
          const inventoryIds = state.inventoryIds.filter((id) => id !== "power-cell");
          const score = state.score + scaleScore(state, 150);
          const msg = "slotted the Power Cell! Airlock Keypad is now live.";
          const feed = appendFeed(state, actorId, msg);
          return {
            state: {
              ...state,
              solvedLockIds,
              consumedItemIds,
              inventoryIds,
              score,
              ...feed,
              lastFeedback: `${actorId} ${msg}`,
            },
            feedback: `${actorId} ${msg}`,
          };
        }

        // uv-reader + access-pass
        const solvedLockIds = [...state.solvedLockIds, "access-lock"];
        const consumedItemIds = [...state.consumedItemIds, "access-pass"];
        const inventoryIds = state.inventoryIds.filter((id) => id !== "access-pass");
        const discoveredClues = addClue(state.discoveredClues, {
          id: "clue-uv-scan",
          stageIndex: 2,
          label: "UV Override Scan",
          text: 'Core Fragment C: "X" · Assemble Fragments A + B + C and submit at Core Override Terminal.',
        });
        const score = state.score + scaleScore(state, 180);
        const msg = 'scanned the Access Pass! UV scan revealed Core Fragment C: "X".';
        const feed = appendFeed(state, actorId, msg);
        return {
          state: {
            ...state,
            solvedLockIds,
            consumedItemIds,
            inventoryIds,
            discoveredClues,
            score,
            ...feed,
            lastFeedback: `${actorId} ${msg}`,
          },
          feedback: `${actorId} ${msg}`,
        };
      }

      case "toggle_valve": {
        const nextValves: [number, number, number] = [...state.valves];
        nextValves[action.index] = nextValves[action.index] === 1 ? 0 : 1;
        const matched =
          nextValves[0] === state.secrets.valveTarget[0] &&
          nextValves[1] === state.secrets.valveTarget[1] &&
          nextValves[2] === state.secrets.valveTarget[2];

        const solvedLockIds = matched
          ? [...state.solvedLockIds, "valve-lock"]
          : state.solvedLockIds;
        const score = matched ? state.score + scaleScore(state, 180) : state.score;
        const msg = matched
          ? `set Valve ${action.index + 1} to ${nextValves[action.index] === 1 ? "OPEN" : "SEALED"} — pressure equalized! Optics Rack & Badge Tray unlocked.`
          : `toggled Valve ${action.index + 1} to ${nextValves[action.index] === 1 ? "OPEN" : "SEALED"}.`;
        const feed = appendFeed(state, actorId, msg);
        return {
          state: {
            ...state,
            valves: nextValves,
            solvedLockIds,
            score,
            ...feed,
            lastFeedback: `${actorId} ${msg}`,
          },
          feedback: `${actorId} ${msg}`,
        };
      }

      case "submit_code": {
        const normalized = action.code.trim().toUpperCase();
        if (action.lockId === "keypad") {
          if (normalized === state.secrets.keypadCode) {
            const solvedLockIds = [...state.solvedLockIds, "keypad"];
            const score = state.score + scaleScore(state, 200);
            const msg = "cracked the Airlock Keypad! Entering Stage 2: Biolab Junction.";
            const feed = appendFeed(state, actorId, msg);
            return {
              state: {
                ...state,
                stageIndex: 1,
                solvedLockIds,
                score,
                ...feed,
                lastFeedback: `${actorId} ${msg}`,
              },
              events: [{ type: "turn.changed", payload: { stageIndex: 1 } }],
              feedback: `${actorId} ${msg}`,
            };
          }
        } else if (action.lockId === "override") {
          if (normalized === state.secrets.overrideWord) {
            const solvedLockIds = [...state.solvedLockIds, "override"];
            const integrityBonus = state.integrity * 50;
            const score = state.score + scaleScore(state, 350 + integrityBonus);
            const msg = "executed the Core Override! Blast doors open — ESCAPED!";
            const feed = appendFeed(state, actorId, msg);
            return {
              state: {
                ...state,
                solvedLockIds,
                score,
                escaped: true,
                ...feed,
                lastFeedback: `${actorId} ${msg}`,
              },
              feedback: "Protocol Complete — You Escaped!",
            };
          }
        }

        const integrity = Math.max(0, state.integrity - 1);
        const failed = integrity === 0;
        const msg = failed
          ? `submitted wrong code "${normalized}" — integrity hit 0! Lockdown sealed.`
          : `submitted wrong code "${normalized}" — integrity dropped to ${integrity}/${state.maxIntegrity}.`;
        const feed = appendFeed(state, actorId, msg);
        return {
          state: {
            ...state,
            integrity,
            failed,
            ...feed,
            lastFeedback: `${actorId} ${msg}`,
          },
          feedback: failed ? "Containment failure — integrity depleted!" : "Incorrect code — integrity -1.",
        };
      }

      case "hint": {
        const stage = STAGES[state.stageIndex] ?? STAGES[0]!;
        const hintsUsed = state.hintsUsed + 1;
        const score = Math.max(0, state.score - hintPenaltyFor(state.difficulty));
        const feed = appendFeed(state, actorId, `requested a hint for ${stage.title}.`);
        return {
          state: {
            ...state,
            hintsUsed,
            score,
            ...feed,
            lastFeedback: `Hint: ${stage.hint}`,
          },
          feedback: stage.hint,
        };
      }
    }
  },
  getPublicView(state) {
    const stage = STAGES[state.stageIndex] ?? STAGES[0]!;
    const valveSolved = state.solvedLockIds.includes("valve-lock");
    const objects: EscapeObjectView[] = stage.objects.map((obj) => ({
      id: obj.id,
      label: obj.label,
      kind: obj.kind,
      description: obj.description,
      inspected: state.inspectedObjectIds.includes(obj.id),
      locked: (obj.id === "optics-rack" || obj.id === "badge-tray") && !valveSolved,
      ...(obj.requiresItemId ? { requiresItemId: obj.requiresItemId } : {}),
    }));

    const inventory: EscapeItem[] = state.inventoryIds
      .map((id) => ITEM_CATALOG[id])
      .filter((item): item is EscapeItem => Boolean(item));

    return {
      runtime: "escape-protocol",
      stageIndex: state.stageIndex,
      totalStages: state.totalStages,
      stageTitle: stage.title,
      stageBrief: stage.brief,
      objects,
      inventory,
      discoveredClues: state.discoveredClues.map((c) => ({ ...c })),
      locks: stageLocksView(state),
      valves: [...state.valves],
      eventFeed: state.eventFeed.map((e) => ({ ...e })),
      hintsUsed: state.hintsUsed,
      integrity: state.integrity,
      maxIntegrity: state.maxIntegrity,
      score: state.score,
      escaped: state.escaped,
      failed: state.failed,
      lastFeedback: state.lastFeedback,
    };
  },
  scorePlayer(state) {
    return state.score;
  },
  evaluateOutcome(state) {
    if (state.escaped) {
      return {
        status: "won",
        winnerIds: [...state.playerIds],
        summary: `Escaped all 3 stages with ${state.integrity}/${state.maxIntegrity} integrity remaining!`,
        endingId: "protocol-escaped",
      };
    }
    if (state.failed) {
      return {
        status: "lost",
        summary: "Structural integrity reached zero during lockdown.",
        endingId: "protocol-failed",
      };
    }
    return { status: "ongoing" };
  },
});
