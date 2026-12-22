import { RulesEngine } from "@playforge/game-engine";
import { defineGame } from "@playforge/game-sdk";
import type { Difficulty, GameManifest, StoryPackage } from "@playforge/shared";

export const FORGOTTEN_OBSERVATORY: StoryPackage = {
  templateType: "story",
  title: "StoryVerse: The Forgotten Observatory",
  tagline: "Branching sci-fi mystery where every decision rewrites the signal.",
  description:
    "Deep beneath the polar ridge lies an abandoned deep-space observatory still transmitting coordinates from 2099. Explore interconnected wings, collect artifacts, manage suit integrity, and uncover four distinct endings.",
  startNodeId: "ridge-gate",
  startingHp: 100,
  nodes: [
    {
      id: "ridge-gate",
      title: "Sector 0 — Ice Ridge Entrance",
      location: "North Polar Ridge",
      body: "Wind shears across a rusted titanium blast door. A faint cyan pulse radiates from the keypad terminal, and a narrow service vent hums to the east beneath drifted snow.",
      choices: [
        {
          id: "force-door",
          label: "Force the blast door using the manual winch",
          nextNodeId: "atrium",
          grantsFlag: "loud-entry",
          scoreDelta: 30,
          hpDelta: -10,
        },
        {
          id: "hack-terminal",
          label: "Inspect the pulsing keypad terminal",
          nextNodeId: "keypad",
          grantsItem: "Frequency Card",
          scoreDelta: 50,
          hpDelta: 0,
        },
        {
          id: "crawl-vent",
          label: "Slip through the humming service vent",
          nextNodeId: "sublevel-pipes",
          grantsFlag: "stealth-entry",
          scoreDelta: 45,
          hpDelta: -5,
        },
      ],
    },
    {
      id: "keypad",
      title: "Frozen Terminal Bay",
      location: "Outer Threshold",
      body: "Frost melts off a glass panel as you retrieve an intact Frequency Card stamped 'HELIX-7'. A logged note warns: 'Do not wake the Mirror before synchronizing the Beacon.'",
      choices: [
        {
          id: "enter-atrium",
          label: "Swipe the card and descend into the atrium",
          nextNodeId: "atrium",
          scoreDelta: 40,
          hpDelta: 0,
        },
        {
          id: "scan-beacon",
          label: "Check the side telemetry hatch first",
          nextNodeId: "sublevel-pipes",
          grantsFlag: "read-warning",
          scoreDelta: 60,
          hpDelta: 0,
        },
      ],
    },
    {
      id: "sublevel-pipes",
      title: "Cryo Conduit Gallery",
      location: "Sub-Level 2",
      body: "Coolant lines run like glowing veins beneath grated walkways. A cracked drone sits slumped beside a brass locker containing an Optical Prism.",
      choices: [
        {
          id: "take-prism",
          label: "Recover the Optical Prism from the drone",
          nextNodeId: "archive-hall",
          grantsItem: "Optical Prism",
          grantsFlag: "drone-inspected",
          scoreDelta: 80,
          hpDelta: -5,
        },
        {
          id: "climb-atrium",
          label: "Take the maintenance ladder up to the atrium",
          nextNodeId: "atrium",
          scoreDelta: 25,
          hpDelta: 0,
        },
      ],
    },
    {
      id: "atrium",
      title: "The Shattered Dome Atrium",
      location: "Main Level",
      body: "A towering parabolic dish rests tilted beneath a cracked skylight of auroras. Three paths diverge: the dimly lit Archive Hall, the humming Reactor Core, and the glass Lift to the Zenith Bridge.",
      choices: [
        {
          id: "to-archive",
          label: "Search the Archive Hall for crew logs",
          nextNodeId: "archive-hall",
          scoreDelta: 40,
          hpDelta: 0,
        },
        {
          id: "to-reactor",
          label: "Stabilize the humming Reactor Core",
          nextNodeId: "reactor-core",
          scoreDelta: 50,
          hpDelta: -10,
        },
        {
          id: "to-bridge-early",
          label: "Ride the glass lift straight to the Zenith Bridge",
          nextNodeId: "zenith-bridge",
          scoreDelta: 20,
          hpDelta: -15,
        },
      ],
    },
    {
      id: "archive-hall",
      title: "Holographic Archive Hall",
      location: "West Wing",
      body: "Floating glass cylinders preserve decades of star charts. One terminal flickers with Dr. Vance's final recording: 'The dish isn't listening to stars. It's echoing our own future.'",
      choices: [
        {
          id: "decode-cipher",
          label: "Insert Frequency Card to unlock the sealed cipher log",
          nextNodeId: "cipher-vault",
          requiresItem: "Frequency Card",
          grantsFlag: "cipher-known",
          scoreDelta: 120,
          hpDelta: 0,
        },
        {
          id: "copy-manual",
          label: "Copy the manual reactor reset sequence",
          nextNodeId: "reactor-core",
          grantsFlag: "reset-code",
          scoreDelta: 55,
          hpDelta: 0,
        },
        {
          id: "sprint-bridge",
          label: "Head directly to the Zenith Bridge",
          nextNodeId: "zenith-bridge",
          scoreDelta: 30,
          hpDelta: 0,
        },
      ],
    },
    {
      id: "cipher-vault",
      title: "The Helix Cipher Vault",
      location: "West Wing — Sealed Tier",
      body: "Inside the vault, golden schematics reveal the true calibration key: aligning an Optical Prism on the Zenith Bridge locks out the feedback loop and broadcasts the clean signal home.",
      choices: [
        {
          id: "vault-to-reactor",
          label: "Power the Reactor Core with the clean frequency",
          nextNodeId: "reactor-core",
          grantsFlag: "clean-frequency",
          scoreDelta: 100,
          hpDelta: 0,
        },
        {
          id: "vault-to-bridge",
          label: "Ascend directly to the Zenith Bridge",
          nextNodeId: "zenith-bridge",
          scoreDelta: 80,
          hpDelta: 0,
        },
      ],
    },
    {
      id: "reactor-core",
      title: "Helium-3 Reactor Spine",
      location: "East Wing",
      body: "Magnetic coils pulse violet behind reinforced glass. Heat spikes threaten your suit as the central dial waits for calibration.",
      choices: [
        {
          id: "safe-reset",
          label: "Execute the archive manual reset sequence",
          nextNodeId: "zenith-bridge",
          requiresFlag: "reset-code",
          grantsFlag: "power-stable",
          scoreDelta: 110,
          hpDelta: 0,
        },
        {
          id: "clean-align",
          label: "Route the Helix clean frequency into the core",
          nextNodeId: "zenith-bridge",
          requiresFlag: "clean-frequency",
          grantsFlag: "power-stable",
          scoreDelta: 140,
          hpDelta: 5,
        },
        {
          id: "override-lever",
          label: "Force the red override lever anyway",
          nextNodeId: "reactor-surge",
          scoreDelta: 35,
          hpDelta: -35,
        },
      ],
    },
    {
      id: "reactor-surge",
      title: "Thermal Surge Corridor",
      location: "East Wing",
      body: "Sparks rain from the gantry. Power floods upward to the Zenith Bridge, but your suit integrity warnings blink urgent amber.",
      choices: [
        {
          id: "push-bridge",
          label: "Stagger through the blast hatch to the Zenith Bridge",
          nextNodeId: "zenith-bridge",
          grantsFlag: "power-stable",
          scoreDelta: 50,
          hpDelta: -15,
        },
        {
          id: "abort-ridge",
          label: "Bail out through the emergency ice chute",
          nextNodeId: "ending-escape",
          scoreDelta: 30,
          hpDelta: 0,
        },
      ],
    },
    {
      id: "zenith-bridge",
      title: "Zenith Observatory Bridge",
      location: "Upper Dome",
      body: "The massive mirror hovers directly above you, humming in sync with the aurora. The main console displays an unstable carrier wave waiting for your final command.",
      choices: [
        {
          id: "align-prism",
          label: "Slot the Optical Prism & transmit the Helix signal",
          nextNodeId: "ending-secret",
          requiresItem: "Optical Prism",
          grantsFlag: "prism-aligned",
          scoreDelta: 300,
          hpDelta: 0,
        },
        {
          id: "transmit-clean",
          label: "Broadcast the stabilized rescue coordinates",
          nextNodeId: "ending-victory",
          requiresFlag: "power-stable",
          scoreDelta: 180,
          hpDelta: 0,
        },
        {
          id: "raw-pulse",
          label: "Send an unshielded pulse through the dish",
          nextNodeId: "ending-collapse",
          scoreDelta: 0,
          hpDelta: -40,
        },
        {
          id: "evacuate",
          label: "Shut down the dish and seal the ridge forever",
          nextNodeId: "ending-escape",
          scoreDelta: 70,
          hpDelta: 0,
        },
      ],
    },
    {
      id: "ending-secret",
      title: "Ending — Signal Restored (Secret)",
      location: "Zenith Dome",
      body: "The Optical Prism refracts the aurora into a razor-sharp harmonic beam. Seconds later, a crystal-clear reply arrives across every orbital band: 'Observatory Helix-7, we hear you. Welcome back.' You unlocked the true ending!",
      isEnding: true,
      endingType: "secret",
      choices: [],
    },
    {
      id: "ending-victory",
      title: "Ending — First Contact Logged",
      location: "Evacuation Pad",
      body: "With the reactor stabilized, clean telemetry streams out into orbit. A rescue sled reaches the ridge before dawn, carrying the complete logs of the Forgotten Observatory.",
      isEnding: true,
      endingType: "victory",
      choices: [],
    },
    {
      id: "ending-escape",
      title: "Ending — Silent Ridge",
      location: "Outer Tundra",
      body: "You seal the blast door behind you as the dish powers down. Some echoes are better left buried beneath polar ice — yet you survive to report what you saw.",
      isEnding: true,
      endingType: "neutral",
      choices: [],
    },
    {
      id: "ending-collapse",
      title: "Ending — Harmonic Collapse",
      location: "Shattered Dome",
      body: "The unshielded pulse cracks the central mirror and triggers a deafening feedback storm. Your telemetry blacks out as the observatory falls silent.",
      isEnding: true,
      endingType: "defeat",
      choices: [],
    },
  ],
};

export interface StoryVerseState {
  nodeId: string;
  hp: number;
  maxHp: number;
  score: number;
  flags: string[];
  inventory: string[];
  visited: string[];
  difficulty: Difficulty;
  historyLog: Array<{ nodeTitle: string; choiceLabel: string }>;
  lastFeedback: string;
}

export interface StoryVerseAction {
  type: "choose";
  choiceId: string;
}

export interface StoryVersePublicView {
  runtime: "story";
  node: {
    id: string;
    title: string;
    body: string;
    location: string;
    isEnding: boolean;
    endingType?: "victory" | "secret" | "neutral" | "defeat";
  };
  choices: Array<{
    id: string;
    label: string;
    locked: boolean;
    requirement?: string;
    hpDelta: number;
    scoreDelta: number;
  }>;
  hp: number;
  maxHp: number;
  inventory: string[];
  flags: string[];
  visitedCount: number;
  totalNodes: number;
  historyLog: Array<{ nodeTitle: string; choiceLabel: string }>;
  lastFeedback: string;
}

const rules = new RulesEngine();

export const storyverseManifest: GameManifest = {
  id: "builtin-storyverse",
  slug: "storyverse",
  version: "1.0.0",
  title: "StoryVerse",
  tagline: "Branching sci-fi adventures where every choice reshapes the ending.",
  description:
    "Explore The Forgotten Observatory — a branching narrative powered by PLAYFORGE's story-graph runtime. Collect artifacts, discover flags, protect suit integrity, and unlock 4 distinct endings (including a secret path). Full save/resume and SMS choice support included.",
  category: "story",
  modes: ["single-player", "messaging"],
  capabilities: ["story-graph", "save-resume", "sms-commands", "undo-history"],
  difficulties: ["easy", "medium", "hard"],
  minPlayers: 1,
  maxPlayers: 1,
  estimatedMinutes: 6,
  accentColor: "#22D3EE",
  secondaryColor: "#8B5CF6",
  artworkKey: "storyverse",
  instructions: [
    "Read each scene carefully and pick one of the available branching actions.",
    "Artifacts and discovery flags unlock locked choices later in the observatory.",
    "Hard difficulty reduces starting suit integrity and increases point multipliers.",
    "Your progress saves automatically — pause or leave anytime and resume from Profile.",
    "SMS/WhatsApp: reply with the choice number (1, 2, 3...) to advance.",
  ],
  tags: ["story", "branching", "sci-fi", "save-resume", "sms"],
  author: "PLAYFORGE Core",
};

export const storyverseGame = defineGame<
  StoryVerseState,
  StoryVerseAction,
  Record<string, unknown>,
  StoryVersePublicView
>({
  manifest: storyverseManifest,
  createInitialState(ctx) {
    const startHp = ctx.difficulty === "hard" ? 65 : ctx.difficulty === "medium" ? 85 : 100;
    return {
      nodeId: FORGOTTEN_OBSERVATORY.startNodeId,
      hp: startHp,
      maxHp: 100,
      score: 0,
      flags: [],
      inventory: [],
      visited: [FORGOTTEN_OBSERVATORY.startNodeId],
      difficulty: ctx.difficulty,
      historyLog: [],
      lastFeedback: "Mission initialized at Sector 0.",
    };
  },
  validateAction(state, action) {
    if (state.hp <= 0) return { ok: false, reason: "Suit integrity depleted. Restart to try again." };
    const node = FORGOTTEN_OBSERVATORY.nodes.find((n) => n.id === state.nodeId);
    if (!node) return { ok: false, reason: "Current scene not found." };
    if (node.isEnding) return { ok: false, reason: "Story ending already reached." };
    if (!action || action.type !== "choose" || typeof action.choiceId !== "string") {
      return { ok: false, reason: "Invalid choice action." };
    }
    const ch = node.choices.find((c) => c.id === action.choiceId);
    if (!ch) return { ok: false, reason: "Choice not found in this scene." };
    if (ch.requiresItem && !state.inventory.includes(ch.requiresItem)) {
      return { ok: false, reason: `Requires artifact: ${ch.requiresItem}` };
    }
    if (ch.requiresFlag && !state.flags.includes(ch.requiresFlag)) {
      return { ok: false, reason: `Requires discovery: ${ch.requiresFlag}` };
    }
    return { ok: true };
  },
  reduce(state, action) {
    const node = FORGOTTEN_OBSERVATORY.nodes.find((n) => n.id === state.nodeId)!;
    const ch = node.choices.find((c) => c.id === action.choiceId)!;
    const mult = rules.difficultyMultiplier(state.difficulty);
    const flags = [...state.flags];
    const inventory = [...state.inventory];
    const feedbackParts: string[] = [];

    if (ch.grantsFlag && !flags.includes(ch.grantsFlag)) {
      flags.push(ch.grantsFlag);
      feedbackParts.push(`Logged discovery: ${ch.grantsFlag}`);
    }
    if (ch.grantsItem && !inventory.includes(ch.grantsItem)) {
      inventory.push(ch.grantsItem);
      feedbackParts.push(`Acquired ${ch.grantsItem}`);
    }
    const hp = Math.max(0, Math.min(state.maxHp, state.hp + ch.hpDelta));
    const score = Math.max(0, state.score + Math.round(ch.scoreDelta * mult));
    const visited = state.visited.includes(ch.nextNodeId)
      ? state.visited
      : [...state.visited, ch.nextNodeId];

    return {
      state: {
        ...state,
        nodeId: ch.nextNodeId,
        hp,
        score,
        flags,
        inventory,
        visited,
        historyLog: [...state.historyLog, { nodeTitle: node.title, choiceLabel: ch.label }],
        lastFeedback: feedbackParts.join(" · ") || `Moved to next sector.`,
      },
      feedback: feedbackParts.join(" · ") || undefined,
    };
  },
  getPublicView(state) {
    const node = FORGOTTEN_OBSERVATORY.nodes.find((n) => n.id === state.nodeId)!;
    return {
      runtime: "story",
      node: {
        id: node.id,
        title: node.title,
        body: node.body,
        location: node.location ?? "Observatory",
        isEnding: Boolean(node.isEnding),
        endingType: node.endingType,
      },
      choices: node.choices.map((c) => {
        const missingItem = c.requiresItem && !state.inventory.includes(c.requiresItem) ? c.requiresItem : undefined;
        const missingFlag = c.requiresFlag && !state.flags.includes(c.requiresFlag) ? c.requiresFlag : undefined;
        return {
          id: c.id,
          label: c.label,
          locked: Boolean(missingItem || missingFlag),
          requirement: missingItem ?? missingFlag,
          hpDelta: c.hpDelta,
          scoreDelta: c.scoreDelta,
        };
      }),
      hp: state.hp,
      maxHp: state.maxHp,
      inventory: [...state.inventory],
      flags: [...state.flags],
      visitedCount: state.visited.length,
      totalNodes: FORGOTTEN_OBSERVATORY.nodes.length,
      historyLog: [...state.historyLog],
      lastFeedback: state.lastFeedback,
    };
  },
  getAvailableCommands(state) {
    const node = FORGOTTEN_OBSERVATORY.nodes.find((n) => n.id === state.nodeId);
    if (!node || node.isEnding) return [{ command: "RESTART", description: "Replay StoryVerse" }];
    return node.choices.map((c, idx) => ({
      command: String(idx + 1),
      description: c.label,
    }));
  },
  parseTextCommand(input, state) {
    const node = FORGOTTEN_OBSERVATORY.nodes.find((n) => n.id === state.nodeId);
    if (!node) return null;
    const num = Number.parseInt(input.trim(), 10);
    if (Number.isNaN(num) || num < 1 || num > node.choices.length) return null;
    return { type: "choose", choiceId: node.choices[num - 1]!.id };
  },
  scorePlayer(state) {
    return state.score;
  },
  evaluateOutcome(state) {
    if (state.hp <= 0) {
      return { status: "lost", endingId: "hp-depleted", summary: "Suit integrity failed before reaching the dish." };
    }
    const node = FORGOTTEN_OBSERVATORY.nodes.find((n) => n.id === state.nodeId);
    if (node?.isEnding) {
      if (node.endingType === "secret") return { status: "won", endingId: "secret", summary: node.title };
      if (node.endingType === "victory") return { status: "won", endingId: "victory", summary: node.title };
      if (node.endingType === "defeat") return { status: "lost", endingId: "defeat", summary: node.title };
      return { status: "completed", endingId: "neutral", summary: node.title };
    }
    return { status: "ongoing" };
  },
});
