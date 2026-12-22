import { RulesEngine } from "@playforge/game-engine";
import { defineGame } from "@playforge/game-sdk";
import type { Difficulty, GameManifest, GameMode } from "@playforge/shared";

// Curated rack pools guaranteeing rich, real English words per round.
interface RoundTemplate {
  rack: string[];
  bonusLetter: string;
  validWords: string[];
}

const COMMON_DICTIONARY = new Set([
  // Round 1 rack words + broad everyday vocabulary
  "STAR", "RATE", "TEAR", "TARE", "ARTS", "RATS", "EAST", "SEAT", "EATS", "TEAS",
  "LATE", "TALE", "TEAL", "SALE", "SEAL", "LAST", "SALT", "SLAT", "STAR", "STALE",
  "STEAL", "SLATE", "LEAST", "TALES", "ALERT", "ALTER", "LATER", "EARL", "REAL",
  "REST", "TEST", "SET", "SAT", "RAT", "TAR", "ART", "EAT", "TEA", "SEA", "ERA",
  "ARE", "EAR", "ALE", "LET", "STARES", "ALERTS", "ALTERS", "LASER", "STARE", "ASTER",
  "REACT", "TRACE", "CRATE", "CATER", "CARE", "RACE", "ACRE", "CART", "CAST", "CATS",
  "SCAR", "CARS", "ARCS", "ACTS", "SCARE", "CARES", "RACES", "ACRES", "CRATES", "TRACES",
  "STONE", "TONES", "NOTES", "ONSET", "NOTE", "TONE", "ONES", "NOSE", "SENT", "TENS",
  "NEST", "NETS", "WEST", "STEW", "TOWS", "SNOW", "SOWN", "OWNS", "WENT", "NEWS",
  "TOWN", "DOWN", "TOWER", "WROTE", "STORE", "ROTE", "SORE", "ROSE", "ORES", "Roe",
  "STOP", "POTS", "POST", "SPOT", "TOPS", "OPTS", "PORT", "SORT", "TORN", "ROTS",
  "PLANT", "PLATE", "PLEAT", "PETAL", "TAPE", "PATE", "PEAT", "PALE", "LEAP", "PEAL",
  "PLAN", "PANT", "PANE", "NAPE", "NEAP", "TALL", "PLAY", "LATE", "TALE", "ANTS",
  "LIGHT", "NIGHT", "SIGHT", "FIGHT", "RIGHT", "TIGHT", "MIGHT", "THING", "THINK",
  "RING", "SING", "WING", "KING", "STING", "SLING", "LINE", "LINT", "TINT", "HINT",
  "MINT", "THIN", "SHIN", "SLIM", "LIST", "SILT", "GILT", "HITS", "THIS", "WITH",
  "CORE", "CODE", "MODE", "NODE", "DOSE", "RODE", "DOME", "SOME", "MORE", "MOVE",
  "OVER", "ROVE", "DOVE", "COVE", "LOVE", "LIVE", "FIVE", "DIVE", "GIVE", "TIME",
  "WORD", "WORK", "WORM", "FORM", "NORM", "WARM", "FARM", "HARM", "ARMS", "MARK",
  "PARK", "DARK", "SPARK", "SHARK", "STARK", "STREAM", "MASTER", "SMART", "START",
  "HEART", "EARTH", "HATER", "RATED", "TRADE", "TREAD", "DARE", "READ", "DEAR", "NEAR",
  "FEAR", "GEAR", "BEAR", "YEAR", "HEAR", "CLEAR", "CLEAN", "LEARN", "EARN", "FLARE",
  "FRAME", "FLAME", "BLAME", "GAME", "NAME", "SAME", "FAME", "TAME", "CAME", "LAME",
  "RAIN", "TRAIN", "BRAIN", "GRAIN", "CHAIN", "PAIN", "MAIN", "VAIN", "GAIN", "PLAN",
  "FORGE", "FORCE", "SCORE", "SHORE", "SWORD", "POWER", "TOWER", "LOWER", "SUPER",
  "GUARD", "BOARD", "BROAD", "ROAD", "LOAD", "TOAD", "SOAP", "SOAR", "ROAR", "COAL",
  "GOAL", "FLOAT", "GLOAT", "BOAT", "COAT", "GOAT", "MOAT", "OATS", "BOAST", "COAST",
  "ROAST", "TOAST", "BLAST", "FAST", "PAST", "VAST", "MAST", "CAST", "LAST", "DATA",
  "PLAY", "CLAY", "STAY", "TRAY", "GRAY", "PRAY", "AWAY", "WAVE", "SAVE", "CAVE",
  "PAVE", "RAVE", "HAVE", "GAVE", "BRAVE", "GRAVE", "CRAVE", "FLAME", "GLARE", "STARE",
  "CLOUD", "PROUD", "LOUD", "SOUND", "ROUND", "FOUND", "BOUND", "POUND", "HOUND", "COUNT",
  "MOUNT", "POINT", "JOINT", "MINT", "PRINT", "SPRINT", "FLINT", "BLINK", "DRINK", "LINK",
  "PINK", "SINK", "WINK", "TANK", "BANK", "RANK", "SANK", "SAND", "LAND", "BAND", "HAND",
  "STAND", "GRAND", "BRAND", "BLAND", "GLAND", "SEND", "MEND", "TEND", "BEND", "LEND",
  "GOLD", "BOLD", "COLD", "FOLD", "HOLD", "MOLD", "SOLD", "TOLD", "WORLD", "STORM",
  "SPACE", "PLACE", "GRACE", "TRACE", "BRACE", "PEACE", "LEASE", "CEASE", "TEASE",
  "PULSE", "FALSE", "HOUSE", "MOUSE", "LOUSE", "NOISE", "POISE", "VOICE", "CHOICE",
  "QUICK", "BRICK", "TRICK", "STICK", "CLICK", "CLOCK", "BLOCK", "LOCK", "ROCK", "SOCK",
  "CRAFT", "DRAFT", "SHAFT", "SHIFT", "DRIFT", "GIFT", "LIFT", "SIFT", "SOFT", "LOFT",
  "STEEL", "WHEEL", "FEEL", "HEEL", "KEEL", "PEEL", "REEL", "SEED", "NEED", "FEED",
  "WEED", "DEED", "SPEED", "CREED", "GREED", "BLEED", "SLEEP", "STEEP", "CREEP", "KEEP",
  "DEEP", "WEEP", "PEEP", "SHEEP", "SWEEP", "TREE", "FREE", "FLEE", "THREE", "GREEN",
  "QUEEN", "SCREEN", "SEEN", "BEEN", "TEEN", "KEEN", "OPEN", "OVEN", "EVEN", "SEVEN",
  "RIVER", "SILVER", "LIVER", "GIVER", "DIVER", "COVER", "LOVER", "HOVER", "MOVER", "ROVER",
  "APPLE", "MAPLE", "TABLE", "CABLE", "FABLE", "STABLE", "ABLE", "NOBLE", "GLOBE", "PROBE",
  "STAGE", "PAGE", "CAGE", "RAGE", "SAGE", "WAGE", "EDGE", "WEDGE", "HEDGE", "LEDGE",
  "METAL", "PETAL", "MEDAL", "PEDAL", "IDEAL", "STEAL", "MEAL", "HEAL", "DEAL", "ZEAL",
  "SEAL", "REAL", "VEAL", "PEAL", "FEEL", "HEAL", "TALE", "SALE", "PALE", "MALE", "GALE",
  "BALE", "VALE", "DALE", "HALE", "LINE", "FINE", "MINE", "NINE", "PINE", "VINE", "WINE",
  "DINE", "SPIN", "SKIN", "GRIN", "CHIN", "THIN", "TWIN", "GAIN", "PAIN", "VAIN", "SAID",
  "PAID", "LAID", "RAID", "MAID", "CARD", "HARD", "YARD", "WARD", "BARD", "PART", "CART",
  "DART", "MART", "TART", "SORT", "FORT", "PORT", "SHORT", "SPORT", "COURT", "NORTH",
  "SOUTH", "MOUTH", "YOUTH", "TRUTH", "EARTH", "WORTH", "BIRTH", "MIRTH", "GIRTH", "FORTH",
  "FIRE", "WIRE", "HIRE", "TIRE", "DIRE", "MIRE", "SIRE", "MORE", "CORE", "BORE", "LORE",
  "PORE", "SORE", "TORE", "WORE", "YORE", "FORE", "PURE", "CURE", "LURE", "SURE", "TRUE",
  "BLUE", "CLUE", "GLUE", "FLUE", "SLUE", "BREW", "CREW", "DREW", "GREW", "FLEW", "SLEW",
  "BLEW", "VIEW", "KNEW", "STEW", "STAR", "STIR", "TOUR", "FOUR", "POUR", "SOUR", "HOUR",
  "YOUR", "FLOUR", "CLOUD", "PROUD", "ALIVE", "DRIVE", "OLIVE", "PRICE", "PRIDE", "PRIME",
  "PRIZE", "PRISM", "CRISP", "GRASP", "CLASP", "FLAP", "SLAP", "CLAP", "SNAP", "TRAP",
  "WRAP", "FLAT", "SLAT", "CHAT", "THAT", "WHAT", "BRAT", "SCAN", "PLAN", "SPAN", "CLAN",
  "BEAN", "MEAN", "LEAN", "DEAN", "SEAT", "HEAT", "MEAT", "NEAT", "BEAT", "FEAT", "PEAT",
  "REAP", "HEAP", "LEAP", "CHEA", "NEAR", "SEAR", "WEAR", "PEAR", "TEAR", "GEAR", "DEER",
  "PEER", "BEER", "JEER", "SEER", "VEER", "LEER", "CHEER", "STEER", "SHEER", "SNEER",
  "ARE", "ARC", "ACT", "ACE", "AGE", "AID", "AIR", "ALE", "ALL", "AND", "ANT", "ANY",
  "APE", "ARM", "ART", "ASH", "ASK", "ATE", "BAD", "BAG", "BAN", "BAR", "BAT", "BED",
  "BET", "BIG", "BIT", "BOW", "BOX", "BOY", "BUG", "BUS", "BUT", "BUY", "CAN", "CAP",
  "CAR", "CAT", "COD", "COP", "COT", "COW", "CRY", "CUP", "CUT", "DAM", "DAY", "DEN",
  "DEW", "DID", "DIG", "DIM", "DIP", "DOG", "DOT", "DRY", "DUE", "DUG", "EAR", "EAT",
  "END", "ERA", "EVE", "EYE", "FAN", "FAR", "FAT", "FED", "FEW", "FIG", "FIN", "FIT",
  "FIX", "FLY", "FOG", "FOR", "FOX", "FRY", "FUN", "FUR", "GAP", "GAS", "GET", "GOD",
  "GOT", "GUM", "GUN", "GUT", "GUY", "GYM", "HAD", "HAM", "HAS", "HAT", "HEN", "HER",
  "HID", "HIM", "HIP", "HIS", "HIT", "HOP", "HOT", "HOW", "HUB", "HUG", "HUM", "HUT",
  "ICE", "ICY", "ILL", "INK", "INN", "ION", "ITS", "JAM", "JAR", "JAW", "JET", "JOB",
  "JOG", "JOY", "JUG", "KEY", "KID", "KIN", "KIT", "LAB", "LAD", "LAG", "LAP", "LAW",
  "LAY", "LED", "LEG", "LET", "LID", "LIE", "LIP", "LIT", "LOG", "LOT", "LOW", "MAD",
  "MAN", "MAP", "MAT", "MAX", "MAY", "MEN", "MET", "MIX", "MOB", "MOD", "MOP", "MUD",
  "MUG", "NAP", "NET", "NEW", "NIL", "NOD", "NOR", "NOT", "NOW", "NUT", "OAR", "OAT",
  "ODD", "ODE", "OFF", "OIL", "OLD", "ONE", "OPT", "ORB", "ORE", "OUR", "OUT", "OWE",
  "OWL", "OWN", "PAD", "PAL", "PAN", "PAR", "PAT", "PAW", "PAY", "PEA", "PEG", "PEN",
  "PEP", "PER", "PET", "PIE", "PIG", "PIN", "PIT", "POD", "POP", "POT", "POW", "PRO",
  "PRY", "PUB", "PUN", "PUP", "PUT", "RAG", "RAM", "RAN", "RAP", "RAT", "RAW", "RAY",
  "RED", "REF", "RIB", "RID", "RIG", "RIM", "RIP", "ROB", "ROD", "ROE", "ROT", "ROW",
  "RUB", "RUG", "RUN", "RUT", "SAD", "SAG", "SAP", "SAT", "SAW", "SAY", "SEA", "SEE",
  "SET", "SEW", "SHE", "SHY", "SIN", "SIP", "SIR", "SIS", "SIT", "SIX", "SKI", "SKY",
  "SLY", "SOB", "SOD", "SON", "SOT", "SOW", "SOY", "SPA", "SPY", "STY", "SUB", "SUM",
  "SUN", "SUP", "TAB", "TAD", "TAG", "TAN", "TAP", "TAR", "TAX", "TEA", "TEN", "THE",
  "TIE", "TIN", "TIP", "TOE", "TON", "TOO", "TOP", "TOW", "TOY", "TRY", "TUB", "TUG",
  "TWO", "URN", "USE", "VAN", "VAT", "VET", "VIA", "VOW", "WAD", "WAG", "WAR", "WAS",
  "WAX", "WAY", "WEB", "WED", "WET", "WHO", "WHY", "WIG", "WIN", "WIT", "WOE", "WOK",
  "WON", "WOO", "WOW", "YAK", "YAM", "YAP", "YAW", "YEA", "YES", "YET", "YEW", "YIN",
  "ZIP", "ZIT", "ZOO",
].map((w) => w.toUpperCase()));

const ROUND_TEMPLATES: RoundTemplate[] = [
  { rack: ["S", "T", "A", "R", "E", "L", "C", "N", "O"], bonusLetter: "S", validWords: [] },
  { rack: ["P", "L", "A", "N", "E", "T", "S", "R", "I"], bonusLetter: "P", validWords: [] },
  { rack: ["C", "R", "A", "T", "E", "S", "D", "O", "M"], bonusLetter: "C", validWords: [] },
  { rack: ["G", "R", "A", "N", "D", "S", "T", "O", "L"], bonusLetter: "G", validWords: [] },
  { rack: ["F", "L", "A", "M", "E", "S", "R", "T", "P"], bonusLetter: "F", validWords: [] },
  { rack: ["W", "O", "R", "L", "D", "S", "T", "A", "E"], bonusLetter: "W", validWords: [] },
];

export interface WordSubmission {
  playerId: string;
  word: string;
  points: number;
  usedBonus: boolean;
  round: number;
}

export interface WordWarsState {
  playerIds: string[];
  mode: GameMode;
  difficulty: Difficulty;
  round: number;
  totalRounds: number;
  rack: string[];
  bonusLetter: string;
  submissions: WordSubmission[];
  scores: Record<string, number>;
  streaks: Record<string, number>;
  readyNext: string[];
  roundPool: RoundTemplate[];
  finished: boolean;
  lastFeedback: string;
}

export type WordWarsAction =
  | { type: "submit_word"; word: string }
  | { type: "next_round" };

export interface WordWarsPublicView {
  runtime: "word-wars";
  round: number;
  totalRounds: number;
  rack: string[];
  bonusLetter: string;
  scores: Record<string, number>;
  myWords: WordSubmission[];
  allSubmissionsCount: number;
  opponentFeed: Array<{ playerId: string; word: string; points: number; round: number }>;
  readyNext: string[];
  finished: boolean;
  lastFeedback: string;
}

const rules = new RulesEngine();

function canFormWord(word: string, rack: string[]): boolean {
  const counts = new Map<string, number>();
  for (const ch of rack) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  for (const ch of word) {
    const left = counts.get(ch) ?? 0;
    if (left <= 0) return false;
    counts.set(ch, left - 1);
  }
  return true;
}

export function isValidDictionaryWord(word: string): boolean {
  return COMMON_DICTIONARY.has(word.trim().toUpperCase());
}

export const wordWarsManifest: GameManifest = {
  id: "builtin-word-wars",
  slug: "word-wars",
  version: "1.0.0",
  title: "Word Wars",
  tagline: "Real-time multiplayer vocabulary duels on a shared letter rack.",
  description:
    "Compete head-to-head in live Socket.IO rooms (or practice in solo sprint mode). Form real English words from the shared 9-letter rack, chain bonus letters for multipliers, and advance rounds together.",
  category: "word",
  modes: ["multiplayer", "single-player", "real-time"],
  capabilities: ["multiplayer-sync", "timed-rounds", "sms-commands"],
  difficulties: ["easy", "medium", "hard"],
  minPlayers: 1,
  maxPlayers: 6,
  estimatedMinutes: 4,
  accentColor: "#F59E0B",
  secondaryColor: "#22D3EE",
  artworkKey: "word-wars",
  instructions: [
    "Build valid English words (3+ letters) using only the tiles in the current rack.",
    "Include the highlighted Bonus Letter for +25 extra points.",
    "Each round allows multiple unique words — advance when ready (in multiplayer, all players advance together).",
    "After 3 rounds, the highest verified server score wins the duel!",
  ],
  tags: ["word", "multiplayer", "real-time", "socket.io", "competitive"],
  author: "PLAYFORGE Core",
};

export const wordWarsGame = defineGame<
  WordWarsState,
  WordWarsAction,
  Record<string, unknown>,
  WordWarsPublicView
>({
  manifest: wordWarsManifest,
  createInitialState(ctx) {
    const rng = rules.createSeededRng(ctx.seed);
    const shuffled = [...ROUND_TEMPLATES].sort(() => rng() - 0.5);
    const totalRounds = ctx.difficulty === "easy" ? 2 : ctx.difficulty === "hard" ? 4 : 3;
    const roundPool = shuffled.slice(0, totalRounds);
    const first = roundPool[0] ?? ROUND_TEMPLATES[0]!;
    const scores: Record<string, number> = {};
    const streaks: Record<string, number> = {};
    for (const pid of ctx.playerIds) {
      scores[pid] = 0;
      streaks[pid] = 0;
    }
    return {
      playerIds: [...ctx.playerIds],
      mode: ctx.mode,
      difficulty: ctx.difficulty,
      round: 1,
      totalRounds: roundPool.length,
      rack: [...first.rack],
      bonusLetter: first.bonusLetter,
      submissions: [],
      scores,
      streaks,
      readyNext: [],
      roundPool,
      finished: false,
      lastFeedback: `Round 1 live! Use "${first.bonusLetter}" for bonus points.`,
    };
  },
  validateAction(state, action, actorId) {
    if (state.finished) {
      return { ok: false, reason: "Match already finished." };
    }
    if (!action || typeof action !== "object") {
      return { ok: false, reason: "Invalid action." };
    }
    if (action.type === "next_round") {
      return { ok: true };
    }
    if (action.type === "submit_word") {
      const word = String(action.word ?? "").trim().toUpperCase();
      if (!/^[A-Z]{3,9}$/.test(word)) {
        return { ok: false, reason: "Words must be 3 to 9 letters (A–Z)." };
      }
      if (!canFormWord(word, state.rack)) {
        return { ok: false, reason: `"${word}" uses letters not available in the current rack.` };
      }
      const alreadyUsed = state.submissions.some(
        (s) => s.playerId === actorId && s.round === state.round && s.word === word
      );
      if (alreadyUsed) {
        return { ok: false, reason: `You already scored "${word}" in this round.` };
      }
      if (!COMMON_DICTIONARY.has(word)) {
        return { ok: false, reason: `"${word}" is not in the PLAYFORGE dictionary.` };
      }
      return { ok: true };
    }
    return { ok: false, reason: "Unknown action type." };
  },
  reduce(state, action, actorId) {
    if (action.type === "next_round") {
      const readyNext = state.readyNext.includes(actorId)
        ? state.readyNext
        : [...state.readyNext, actorId];
      // Advance immediately when solo or when all participants voted ready
      if (readyNext.length >= state.playerIds.length) {
        if (state.round >= state.totalRounds) {
          return {
            state: {
              ...state,
              readyNext: [],
              finished: true,
              lastFeedback: "Final round closed! Calculating winner...",
            },
            feedback: "Match finished!",
          };
        }
        const nextRound = state.round + 1;
        const tpl = state.roundPool[nextRound - 1] ?? ROUND_TEMPLATES[0]!;
        return {
          state: {
            ...state,
            round: nextRound,
            rack: [...tpl.rack],
            bonusLetter: tpl.bonusLetter,
            readyNext: [],
            lastFeedback: `Round ${nextRound} started! Bonus letter: ${tpl.bonusLetter}.`,
          },
          events: [{ type: "turn.changed", payload: { round: nextRound } }],
          feedback: `Round ${nextRound} started!`,
        };
      }
      return {
        state: {
          ...state,
          readyNext,
          lastFeedback: `Waiting for other players (${readyNext.length}/${state.playerIds.length} ready to advance).`,
        },
      };
    }

    const word = action.word.trim().toUpperCase();
    const mult = rules.difficultyMultiplier(state.difficulty);
    const usedBonus = word.includes(state.bonusLetter);
    const streak = (state.streaks[actorId] ?? 0) + 1;
    const basePoints = word.length * word.length * 10;
    const bonusPoints = usedBonus ? 25 : 0;
    const streakPoints = Math.min(50, (streak - 1) * 10);
    const points = Math.round((basePoints + bonusPoints + streakPoints) * mult);

    const submission: WordSubmission = {
      playerId: actorId,
      word,
      points,
      usedBonus,
      round: state.round,
    };

    return {
      state: {
        ...state,
        submissions: [...state.submissions, submission],
        scores: {
          ...state.scores,
          [actorId]: (state.scores[actorId] ?? 0) + points,
        },
        streaks: {
          ...state.streaks,
          [actorId]: streak,
        },
        lastFeedback: `"${word}" accepted! +${points} pts${usedBonus ? " (Bonus!)" : ""}`,
      },
      feedback: `+${points} pts for ${word}!`,
    };
  },
  getPublicView(state, playerId) {
    return {
      runtime: "word-wars",
      round: state.round,
      totalRounds: state.totalRounds,
      rack: [...state.rack],
      bonusLetter: state.bonusLetter,
      scores: { ...state.scores },
      myWords: state.submissions.filter((s) => s.playerId === playerId && s.round === state.round),
      allSubmissionsCount: state.submissions.length,
      opponentFeed: state.submissions
        .slice(-8)
        .map((s) => ({ playerId: s.playerId, word: s.word, points: s.points, round: s.round })),
      readyNext: [...state.readyNext],
      finished: state.finished,
      lastFeedback: state.lastFeedback,
    };
  },
  getAvailableCommands() {
    return [
      { command: "<WORD>", description: "Submit a word from the rack" },
      { command: "NEXT", description: "Vote to advance to the next round" },
    ];
  },
  parseTextCommand(input) {
    const trimmed = input.trim().toUpperCase();
    if (trimmed === "NEXT") return { type: "next_round" };
    if (/^[A-Z]{3,9}$/.test(trimmed)) return { type: "submit_word", word: trimmed };
    return null;
  },
  scorePlayer(state, playerId) {
    return state.scores[playerId] ?? 0;
  },
  evaluateOutcome(state) {
    if (!state.finished) return { status: "ongoing" };
    const entries = Object.entries(state.scores).sort((a, b) => b[1] - a[1]);
    if (entries.length === 0) return { status: "completed", summary: "Match ended." };
    const topScore = entries[0]![1];
    const winners = entries.filter(([, s]) => s === topScore).map(([id]) => id);
    if (entries.length > 1 && winners.length > 1) {
      return { status: "draw", winnerIds: winners, summary: `Tie at ${topScore} points!` };
    }
    if (topScore === 0) {
      return { status: "completed", summary: "Finished with 0 points." };
    }
    return {
      status: "won",
      winnerIds: winners,
      summary: `Top score: ${topScore} points!`,
    };
  },
});
