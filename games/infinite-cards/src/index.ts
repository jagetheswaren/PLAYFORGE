import { RulesEngine } from "@playforge/game-engine";
import { defineGame } from "@playforge/game-sdk";
import type { Difficulty, GameManifest, GameMode } from "@playforge/shared";

export type CardRarity = "common" | "rare" | "epic";

export interface CardDefinition {
  id: string;
  name: string;
  cost: number;
  damage: number;
  block: number;
  draw: number;
  heal: number;
  energyGain: number;
  rarity: CardRarity;
  comboText: string;
}

export interface CardInstance extends CardDefinition {
  instanceId: string;
}

export interface EnemyIntent {
  type: "attack" | "defend" | "charge";
  value: number;
  label: string;
}

export type CardsPhase = "draft" | "player" | "victory" | "defeat";

export interface InfiniteCardsState {
  playerIds: string[];
  mode: GameMode;
  difficulty: Difficulty;
  rngSeed: string;
  shuffleCount: number;
  nextInstanceSeq: number;
  turn: number;
  cardsPlayedThisTurn: number;
  comboCount: number;
  phase: CardsPhase;
  playerHp: number;
  playerMaxHp: number;
  playerBlock: number;
  playerEnergy: number;
  playerMaxEnergy: number;
  enemyName: string;
  enemyHp: number;
  enemyMaxHp: number;
  enemyBlock: number;
  enemyChargeBonus: number;
  enemyIntent: EnemyIntent;
  selectedDeckIds: string[];
  drawPile: CardInstance[];
  hand: CardInstance[];
  discardPile: CardInstance[];
  score: number;
  won: boolean;
  failed: boolean;
  lastFeedback: string;
}

export type InfiniteCardsAction =
  | { type: "play_card"; cardInstanceId: string }
  | { type: "end_turn" }
  | { type: "toggle_draft_card"; cardId: string }
  | { type: "start_match" };

export interface InfiniteCardsPublicView {
  runtime: "infinite-cards";
  turn: number;
  player: {
    hp: number;
    maxHp: number;
    block: number;
    energy: number;
    maxEnergy: number;
  };
  enemy: {
    name: string;
    hp: number;
    maxHp: number;
    block: number;
    intent: EnemyIntent;
  };
  hand: CardInstance[];
  drawCount: number;
  discardCount: number;
  discardTop?: CardInstance;
  selectedDeckIds: string[];
  collection: CardDefinition[];
  phase: CardsPhase;
  comboCount: number;
  score: number;
  won: boolean;
  failed: boolean;
  lastFeedback: string;
}

const rules = new RulesEngine();
const DECK_SIZE = 10;
const HAND_SIZE = 5;

export const CARD_CATALOG: CardDefinition[] = [
  {
    id: "strike",
    name: "Strike",
    cost: 1,
    damage: 6,
    block: 0,
    draw: 0,
    heal: 0,
    energyGain: 0,
    rarity: "common",
    comboText: "Reliable kinetic beam.",
  },
  {
    id: "shield",
    name: "Shield",
    cost: 1,
    damage: 0,
    block: 6,
    draw: 0,
    heal: 0,
    energyGain: 0,
    rarity: "common",
    comboText: "Hardlight barrier absorbs incoming hits.",
  },
  {
    id: "plasma-bolt",
    name: "Plasma Bolt",
    cost: 1,
    damage: 8,
    block: 0,
    draw: 0,
    heal: 0,
    energyGain: 0,
    rarity: "common",
    comboText: "Combo: +3 damage if combo >= 2.",
  },
  {
    id: "overclock",
    name: "Overclock",
    cost: 0,
    damage: 0,
    block: 0,
    draw: 1,
    heal: 0,
    energyGain: 2,
    rarity: "rare",
    comboText: "Chain enabler: +2 Energy & draw 1.",
  },
  {
    id: "cryo-ward",
    name: "Cryo Ward",
    cost: 1,
    damage: 0,
    block: 7,
    draw: 1,
    heal: 0,
    energyGain: 0,
    rarity: "common",
    comboText: "Solid defense that cycles your deck.",
  },
  {
    id: "nano-mend",
    name: "Nano Mend",
    cost: 1,
    damage: 0,
    block: 3,
    draw: 0,
    heal: 7,
    energyGain: 0,
    rarity: "rare",
    comboText: "Restores 7 HP and raises minor cover.",
  },
  {
    id: "data-spike",
    name: "Data Spike",
    cost: 1,
    damage: 5,
    block: 0,
    draw: 1,
    heal: 0,
    energyGain: 0,
    rarity: "common",
    comboText: "Chip damage plus card draw.",
  },
  {
    id: "emp-burst",
    name: "EMP Burst",
    cost: 2,
    damage: 11,
    block: 5,
    draw: 0,
    heal: 0,
    energyGain: 0,
    rarity: "rare",
    comboText: "Breaker: +4 damage if rival has Block.",
  },
  {
    id: "surge-draw",
    name: "Surge Draw",
    cost: 1,
    damage: 0,
    block: 3,
    draw: 2,
    heal: 0,
    energyGain: 0,
    rarity: "common",
    comboText: "Draws 2 cards to fuel big combos.",
  },
  {
    id: "mirror-core",
    name: "Mirror Core",
    cost: 2,
    damage: 6,
    block: 10,
    draw: 0,
    heal: 0,
    energyGain: 0,
    rarity: "epic",
    comboText: "Combo: +2 Block per active combo stack.",
  },
  {
    id: "kinetic-slam",
    name: "Kinetic Slam",
    cost: 2,
    damage: 10,
    block: 0,
    draw: 0,
    heal: 0,
    energyGain: 0,
    rarity: "rare",
    comboText: "Synergy: bonus damage equal to half your Block.",
  },
  {
    id: "nova-reactor",
    name: "Nova Reactor",
    cost: 3,
    damage: 18,
    block: 0,
    draw: 1,
    heal: 0,
    energyGain: 1,
    rarity: "epic",
    comboText: "Finisher: massive burst + refund 1 Energy.",
  },
];

const CARD_BY_ID = new Map<string, CardDefinition>(CARD_CATALOG.map((c) => [c.id, c]));

const STARTER_DECK_IDS: string[] = [
  "strike",
  "shield",
  "plasma-bolt",
  "overclock",
  "cryo-ward",
  "nano-mend",
  "data-spike",
  "emp-burst",
  "surge-draw",
  "kinetic-slam",
];

function difficultyConfig(difficulty: Difficulty) {
  switch (difficulty) {
    case "easy":
      return { playerHp: 46, enemyHp: 58, maxEnergy: 3, baseAtk: 7, baseDef: 7, chargeBonus: 4 };
    case "hard":
      return { playerHp: 38, enemyHp: 118, maxEnergy: 3, baseAtk: 13, baseDef: 12, chargeBonus: 7 };
    default:
      return { playerHp: 42, enemyHp: 86, maxEnergy: 3, baseAtk: 10, baseDef: 10, chargeBonus: 6 };
  }
}

function deterministicShuffle<T>(items: T[], seed: string): T[] {
  const rng = rules.createSeededRng(seed);
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

function computeEnemyIntent(difficulty: Difficulty, turn: number, chargeBonus: number): EnemyIntent {
  const cfg = difficultyConfig(difficulty);
  const step = ((turn - 1) % 4 + 4) % 4;
  if (step === 0) {
    return {
      type: "attack",
      value: cfg.baseAtk + chargeBonus,
      label: chargeBonus > 0 ? "Overcharged Beam" : "Pulse Lash",
    };
  }
  if (step === 1) {
    return { type: "defend", value: cfg.baseDef, label: "Alloy Barrier" };
  }
  if (step === 2) {
    return { type: "charge", value: cfg.chargeBonus, label: "Core Overcharge" };
  }
  return { type: "attack", value: cfg.baseAtk + chargeBonus, label: "Rail Cannon" };
}

function drawCards(
  drawPile: CardInstance[],
  discardPile: CardInstance[],
  count: number,
  rngSeed: string,
  shuffleCount: number
): {
  drawn: CardInstance[];
  drawPile: CardInstance[];
  discardPile: CardInstance[];
  shuffleCount: number;
} {
  let dp = [...drawPile];
  let dis = [...discardPile];
  let sc = shuffleCount;
  const drawn: CardInstance[] = [];

  for (let i = 0; i < count; i++) {
    if (dp.length === 0) {
      if (dis.length === 0) break;
      sc += 1;
      dp = deterministicShuffle(dis, `${rngSeed}:reshuffle:${sc}`);
      dis = [];
    }
    const card = dp.shift();
    if (card) drawn.push(card);
  }

  return { drawn, drawPile: dp, discardPile: dis, shuffleCount: sc };
}

function buildFreshMatchState(
  state: Pick<InfiniteCardsState, "playerIds" | "mode" | "difficulty" | "rngSeed" | "shuffleCount" | "nextInstanceSeq" | "selectedDeckIds">
): InfiniteCardsState {
  const cfg = difficultyConfig(state.difficulty);
  let seq = state.nextInstanceSeq;
  const deckInstances: CardInstance[] = state.selectedDeckIds
    .map((id) => CARD_BY_ID.get(id))
    .filter((c): c is CardDefinition => Boolean(c))
    .map((def) => ({
      ...def,
      instanceId: `c-${seq++}`,
    }));

  const shuffleCount = state.shuffleCount + 1;
  const shuffled = deterministicShuffle(deckInstances, `${state.rngSeed}:start:${shuffleCount}`);
  const initialDraw = drawCards(shuffled, [], HAND_SIZE, state.rngSeed, shuffleCount);

  return {
    playerIds: [...state.playerIds],
    mode: state.mode,
    difficulty: state.difficulty,
    rngSeed: state.rngSeed,
    shuffleCount: initialDraw.shuffleCount,
    nextInstanceSeq: seq,
    turn: 1,
    cardsPlayedThisTurn: 0,
    comboCount: 0,
    phase: "player",
    playerHp: cfg.playerHp,
    playerMaxHp: cfg.playerHp,
    playerBlock: 0,
    playerEnergy: cfg.maxEnergy,
    playerMaxEnergy: cfg.maxEnergy,
    enemyName: "Aegis-9 Automaton (AI Opponent)",
    enemyHp: cfg.enemyHp,
    enemyMaxHp: cfg.enemyHp,
    enemyBlock: 0,
    enemyChargeBonus: 0,
    enemyIntent: computeEnemyIntent(state.difficulty, 1, 0),
    selectedDeckIds: [...state.selectedDeckIds],
    drawPile: initialDraw.drawPile,
    hand: initialDraw.drawn,
    discardPile: initialDraw.discardPile,
    score: 0,
    won: false,
    failed: false,
    lastFeedback: "Match live! Defeat Aegis-9 Automaton (deterministic AI opponent).",
  };
}

export const infiniteCardsManifest: GameManifest = {
  id: "builtin-infinite-cards",
  slug: "infinite-cards",
  version: "1.0.0",
  title: "Infinite Cards",
  tagline: "Tactical deck-building card battler against the Aegis-9 AI Automaton.",
  description:
    "Draft a 10-card deck from 12 distinct tech cards, chain Energy and draw combos, read Aegis-9 Automaton's telegraphed intents (deterministic in-game AI opponent), and shatter its hull before yours drops to zero.",
  category: "cards",
  modes: ["single-player"],
  capabilities: ["deck-building", "save-resume"],
  difficulties: ["easy", "medium", "hard"],
  minPlayers: 1,
  maxPlayers: 1,
  estimatedMinutes: 6,
  accentColor: "#EC4899",
  secondaryColor: "#8B5CF6",
  artworkKey: "infinite-cards",
  instructions: [
    "Play cards from your hand using Energy (refills each turn). Block resets at the start of your next turn.",
    "Watch Aegis-9 Automaton's next intent (attack, defend, or charge) to decide whether to shield or burst.",
    "Before playing a card on Turn 1 (or after a match), toggle cards in the collection to customize your 10-card deck, then Start Match.",
    "When your draw pile empties, your discard pile reshuffles deterministically.",
  ],
  tags: ["cards", "deck-builder", "single-player", "strategy", "ai-opponent"],
  author: "PLAYFORGE Core",
};

export const infiniteCardsGame = defineGame<
  InfiniteCardsState,
  InfiniteCardsAction,
  Record<string, unknown>,
  InfiniteCardsPublicView
>({
  manifest: infiniteCardsManifest,
  createInitialState(ctx) {
    return buildFreshMatchState({
      playerIds: ctx.playerIds,
      mode: ctx.mode,
      difficulty: ctx.difficulty,
      rngSeed: ctx.seed,
      shuffleCount: 0,
      nextInstanceSeq: 1,
      selectedDeckIds: STARTER_DECK_IDS,
    });
  },
  validateAction(state, action) {
    if (!action || typeof action !== "object") {
      return { ok: false, reason: "Invalid action payload." };
    }

    if (action.type === "start_match") {
      if (state.selectedDeckIds.length !== DECK_SIZE) {
        return {
          ok: false,
          reason: `Select exactly ${DECK_SIZE} cards before starting (currently ${state.selectedDeckIds.length}/${DECK_SIZE}).`,
        };
      }
      return { ok: true };
    }

    if (action.type === "toggle_draft_card") {
      const canDraft =
        state.phase === "draft" ||
        state.won ||
        state.failed ||
        (state.phase === "player" && state.turn === 1 && state.cardsPlayedThisTurn === 0);
      if (!canDraft) {
        return {
          ok: false,
          reason: "Deck editing is only available before playing on Turn 1 or after a match ends.",
        };
      }
      if (!CARD_BY_ID.has(action.cardId)) {
        return { ok: false, reason: `Unknown card "${action.cardId}".` };
      }
      const alreadyInDeck = state.selectedDeckIds.includes(action.cardId);
      if (!alreadyInDeck && state.selectedDeckIds.length >= DECK_SIZE) {
        return {
          ok: false,
          reason: `Deck is full (${DECK_SIZE}/${DECK_SIZE}). Remove a card first to swap in another.`,
        };
      }
      return { ok: true };
    }

    if (state.won) {
      return { ok: false, reason: "Victory already achieved! Call start_match to play again." };
    }
    if (state.failed) {
      return { ok: false, reason: "Defeated! Call start_match to retry with your deck." };
    }
    if (state.phase !== "player") {
      return { ok: false, reason: "Start the match before playing cards." };
    }

    if (action.type === "play_card") {
      const card = state.hand.find((c) => c.instanceId === action.cardInstanceId);
      if (!card) {
        return { ok: false, reason: "That card is not currently in your hand." };
      }
      if (card.cost > state.playerEnergy) {
        return {
          ok: false,
          reason: `Not enough Energy for ${card.name} (costs ${card.cost}, have ${state.playerEnergy}).`,
        };
      }
      return { ok: true };
    }

    if (action.type === "end_turn") {
      return { ok: true };
    }

    return { ok: false, reason: "Unknown action type." };
  },
  reduce(state, action) {
    if (action.type === "toggle_draft_card") {
      const card = CARD_BY_ID.get(action.cardId)!;
      const alreadyIn = state.selectedDeckIds.includes(action.cardId);
      const selectedDeckIds = alreadyIn
        ? state.selectedDeckIds.filter((id) => id !== action.cardId)
        : [...state.selectedDeckIds, action.cardId];
      const msg = alreadyIn
        ? `Removed ${card.name} from deck (${selectedDeckIds.length}/${DECK_SIZE}).`
        : `Added ${card.name} to deck (${selectedDeckIds.length}/${DECK_SIZE}).`;
      return {
        state: {
          ...state,
          phase: state.won || state.failed ? "draft" : state.phase,
          selectedDeckIds,
          lastFeedback: msg,
        },
        feedback: msg,
      };
    }

    if (action.type === "start_match") {
      const next = buildFreshMatchState(state);
      return {
        state: next,
        events: [{ type: "game.restarted" }],
        feedback: "Fresh deck shuffled! Turn 1 begins.",
      };
    }

    if (action.type === "play_card") {
      const idx = state.hand.findIndex((c) => c.instanceId === action.cardInstanceId);
      const card = state.hand[idx]!;
      const remainingHand = state.hand.filter((_, i) => i !== idx);
      const nextCombo = state.comboCount + 1;

      let damage = card.damage;
      let blockGain = card.block;
      const notes: string[] = [];

      if (card.id === "plasma-bolt" && nextCombo >= 2) {
        damage += 3;
        notes.push("combo +3 dmg");
      } else if (card.id === "emp-burst" && state.enemyBlock > 0) {
        damage += 4;
        notes.push("shield breaker +4 dmg");
      } else if (card.id === "mirror-core" && nextCombo >= 1) {
        const bonusBlock = nextCombo * 2;
        blockGain += bonusBlock;
        notes.push(`combo +${bonusBlock} block`);
      } else if (card.id === "kinetic-slam" && state.playerBlock > 0) {
        const bonusDmg = Math.floor(state.playerBlock / 2);
        damage += bonusDmg;
        notes.push(`kinetic +${bonusDmg} dmg`);
      }

      let enemyBlock = state.enemyBlock;
      let enemyHp = state.enemyHp;
      let hpDamageDealt = 0;
      if (damage > 0) {
        const absorbed = Math.min(enemyBlock, damage);
        enemyBlock -= absorbed;
        hpDamageDealt = Math.max(0, damage - absorbed);
        enemyHp = Math.max(0, enemyHp - hpDamageDealt);
      }

      const playerBlock = state.playerBlock + blockGain;
      const playerHp = Math.min(state.playerMaxHp, state.playerHp + card.heal);
      const playerEnergy = state.playerEnergy - card.cost + card.energyGain;

      const baseDiscard = [...state.discardPile, card];
      const drawRes =
        card.draw > 0
          ? drawCards(state.drawPile, baseDiscard, card.draw, state.rngSeed, state.shuffleCount)
          : { drawn: [], drawPile: state.drawPile, discardPile: baseDiscard, shuffleCount: state.shuffleCount };

      const mult = rules.difficultyMultiplier(state.difficulty);
      const cardScore = Math.round((hpDamageDealt * 10 + blockGain * 4 + card.heal * 5) * mult);
      const won = enemyHp <= 0;
      const winBonus = won ? Math.round((250 + playerHp * 6 + Math.max(0, 12 - state.turn) * 20) * mult) : 0;

      const parts: string[] = [`Played ${card.name}`];
      if (damage > 0) parts.push(`${damage} dmg`);
      if (blockGain > 0) parts.push(`+${blockGain} block`);
      if (card.heal > 0) parts.push(`+${card.heal} HP`);
      if (card.energyGain > 0) parts.push(`+${card.energyGain} energy`);
      if (drawRes.drawn.length > 0) parts.push(`drew ${drawRes.drawn.length}`);
      if (notes.length > 0) parts.push(`(${notes.join(", ")})`);
      const feedback = won
        ? `${parts.join(" · ")} — Aegis-9 Automaton defeated! Victory!`
        : `${parts.join(" · ")}.`;

      return {
        state: {
          ...state,
          turn: state.turn,
          cardsPlayedThisTurn: state.cardsPlayedThisTurn + 1,
          comboCount: nextCombo,
          phase: won ? "victory" : "player",
          playerHp,
          playerBlock,
          playerEnergy,
          enemyHp,
          enemyBlock,
          drawPile: drawRes.drawPile,
          hand: [...remainingHand, ...drawRes.drawn],
          discardPile: drawRes.discardPile,
          shuffleCount: drawRes.shuffleCount,
          score: state.score + cardScore + winBonus,
          won,
          lastFeedback: feedback,
        },
        feedback,
      };
    }

    // end_turn: discard remaining hand, execute enemy intent, start next player turn
    const discardedHand = [...state.discardPile, ...state.hand];
    let enemyBlock = 0; // enemy block refreshes before its action
    let enemyChargeBonus = state.enemyChargeBonus;
    let playerBlock = state.playerBlock;
    let playerHp = state.playerHp;
    const intent = state.enemyIntent;
    let enemySummary = "";

    if (intent.type === "attack") {
      const absorbed = Math.min(playerBlock, intent.value);
      playerBlock -= absorbed;
      const unblocked = Math.max(0, intent.value - absorbed);
      playerHp = Math.max(0, playerHp - unblocked);
      enemyChargeBonus = 0;
      enemySummary =
        unblocked > 0
          ? `Aegis-9 used ${intent.label} for ${intent.value} (${absorbed} blocked, ${unblocked} HP lost).`
          : `Aegis-9 used ${intent.label} for ${intent.value} — fully blocked!`;
    } else if (intent.type === "defend") {
      enemyBlock = intent.value;
      enemySummary = `Aegis-9 raised ${intent.label} (+${intent.value} Block).`;
    } else {
      enemyChargeBonus += intent.value;
      enemyBlock = Math.floor(intent.value / 2);
      enemySummary = `Aegis-9 activated ${intent.label} (+${intent.value} next attack power, +${enemyBlock} Block).`;
    }

    const failed = playerHp <= 0;
    if (failed) {
      return {
        state: {
          ...state,
          playerHp: 0,
          playerBlock: 0,
          enemyBlock,
          enemyChargeBonus,
          hand: [],
          discardPile: discardedHand,
          phase: "defeat",
          failed: true,
          lastFeedback: `${enemySummary} Hull breached — defeat!`,
        },
        feedback: "Defeated by Aegis-9 Automaton.",
      };
    }

    const nextTurn = state.turn + 1;
    const nextIntent = computeEnemyIntent(state.difficulty, nextTurn, enemyChargeBonus);
    const drawRes = drawCards(state.drawPile, discardedHand, HAND_SIZE, state.rngSeed, state.shuffleCount);

    return {
      state: {
        ...state,
        turn: nextTurn,
        cardsPlayedThisTurn: 0,
        comboCount: 0,
        playerBlock: 0, // resets at start of player turn
        playerEnergy: state.playerMaxEnergy,
        playerHp,
        enemyBlock,
        enemyChargeBonus,
        enemyIntent: nextIntent,
        drawPile: drawRes.drawPile,
        hand: drawRes.drawn,
        discardPile: drawRes.discardPile,
        shuffleCount: drawRes.shuffleCount,
        lastFeedback: `${enemySummary} Turn ${nextTurn}: drew ${drawRes.drawn.length} cards.`,
      },
      events: [{ type: "turn.changed", payload: { turn: nextTurn } }],
      feedback: enemySummary,
    };
  },
  getPublicView(state) {
    const discardTop = state.discardPile[state.discardPile.length - 1];
    return {
      runtime: "infinite-cards",
      turn: state.turn,
      player: {
        hp: state.playerHp,
        maxHp: state.playerMaxHp,
        block: state.playerBlock,
        energy: state.playerEnergy,
        maxEnergy: state.playerMaxEnergy,
      },
      enemy: {
        name: state.enemyName,
        hp: state.enemyHp,
        maxHp: state.enemyMaxHp,
        block: state.enemyBlock,
        intent: { ...state.enemyIntent },
      },
      hand: state.hand.map((c) => ({ ...c })),
      drawCount: state.drawPile.length,
      discardCount: state.discardPile.length,
      ...(discardTop ? { discardTop: { ...discardTop } } : {}),
      selectedDeckIds: [...state.selectedDeckIds],
      collection: CARD_CATALOG.map((c) => ({ ...c })),
      phase: state.phase,
      comboCount: state.comboCount,
      score: state.score,
      won: state.won,
      failed: state.failed,
      lastFeedback: state.lastFeedback,
    };
  },
  scorePlayer(state) {
    return state.score;
  },
  evaluateOutcome(state) {
    if (state.won) {
      return {
        status: "won",
        winnerIds: [...state.playerIds],
        summary: `Defeated Aegis-9 Automaton on Turn ${state.turn} with ${state.playerHp}/${state.playerMaxHp} HP!`,
        endingId: "aegis-defeated",
      };
    }
    if (state.failed) {
      return {
        status: "lost",
        summary: `Hull breached by Aegis-9 Automaton on Turn ${state.turn}.`,
        endingId: "hull-breached",
      };
    }
    return { status: "ongoing" };
  },
});
