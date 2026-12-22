import { RulesEngine } from "@playforge/game-engine";
import { defineGame } from "@playforge/game-sdk";
import type { Difficulty, GameManifest, GameMode } from "@playforge/shared";

export type QuizCategory = "All" | "Science" | "Computing" | "History" | "Space";

export interface QuizQuestion {
  id: string;
  category: Exclude<QuizCategory, "All">;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  points: number;
}

export interface QuizPublicQuestion {
  id: string;
  category: Exclude<QuizCategory, "All">;
  prompt: string;
  options: [string, string, string, string];
  points: number;
}

export interface QuizRevealEntry {
  playerId: string;
  optionIndex: number;
  correct: boolean;
  pointsEarned: number;
}

export interface QuizLastReveal {
  questionId: string;
  prompt: string;
  correctIndex: number;
  correctOption: string;
  explanation: string;
  results: QuizRevealEntry[];
}

export interface QuizArenaState {
  playerIds: string[];
  mode: GameMode;
  difficulty: Difficulty;
  seed: string;
  category: QuizCategory;
  questionPool: QuizQuestion[];
  questionIndex: number;
  totalQuestions: number;
  currentAnswers: Record<string, number>;
  awaitingNext: boolean;
  readyNext: string[];
  scores: Record<string, number>;
  streaks: Record<string, number>;
  lastReveal?: QuizLastReveal;
  finished: boolean;
  lastFeedback: string;
}

export type QuizArenaAction =
  | { type: "select_category"; category: string }
  | { type: "answer"; optionIndex: number }
  | { type: "next_question" };

export interface QuizArenaPublicView {
  runtime: "quiz-arena";
  category: QuizCategory;
  questionIndex: number;
  totalQuestions: number;
  currentQuestion: QuizPublicQuestion | null;
  myAnswerIndex: number | null;
  answeredPlayerIds: string[];
  scores: Record<string, number>;
  streaks: Record<string, number>;
  lastReveal?: QuizLastReveal;
  finished: boolean;
  won: boolean;
  lastFeedback: string;
}

const rules = new RulesEngine();

export const QUIZ_CATEGORIES: QuizCategory[] = ["All", "Science", "Computing", "History", "Space"];

export const QUESTION_BANK: QuizQuestion[] = [
  // Science (8)
  {
    id: "sci-1",
    category: "Science",
    prompt: "Which chemical symbol represents Gold on the periodic table?",
    options: ["Ag", "Au", "Gd", "Go"],
    correctIndex: 1,
    explanation: "Au comes from the Latin word 'aurum', meaning shining dawn.",
    points: 100,
  },
  {
    id: "sci-2",
    category: "Science",
    prompt: "What is the powerhouse organelle responsible for producing most cellular ATP?",
    options: ["Ribosome", "Golgi apparatus", "Mitochondrion", "Lysosome"],
    correctIndex: 2,
    explanation: "Mitochondria generate adenosine triphosphate (ATP) via cellular respiration.",
    points: 100,
  },
  {
    id: "sci-3",
    category: "Science",
    prompt: "At standard atmospheric pressure, at what temperature are Celsius and Fahrenheit equal?",
    options: ["0°", "-32°", "-40°", "100°"],
    correctIndex: 2,
    explanation: "Using F = (9/5)C + 32, both scales intersect at exactly -40°.",
    points: 120,
  },
  {
    id: "sci-4",
    category: "Science",
    prompt: "Which particle carries a negative electric charge inside an atom?",
    options: ["Proton", "Neutron", "Electron", "Positron"],
    correctIndex: 2,
    explanation: "Electrons carry a charge of -1 elementary charge and orbit the nucleus.",
    points: 100,
  },
  {
    id: "sci-5",
    category: "Science",
    prompt: "What gas makes up roughly 78% of Earth's dry atmosphere?",
    options: ["Oxygen", "Nitrogen", "Argon", "Carbon dioxide"],
    correctIndex: 1,
    explanation: "Nitrogen (N2) accounts for about 78.1%, while oxygen is about 20.9%.",
    points: 100,
  },
  {
    id: "sci-6",
    category: "Science",
    prompt: "Which law states that every action has an equal and opposite reaction?",
    options: ["Newton's First Law", "Newton's Second Law", "Newton's Third Law", "Hooke's Law"],
    correctIndex: 2,
    explanation: "Newton's Third Law describes paired forces acting on interacting bodies.",
    points: 100,
  },
  {
    id: "sci-7",
    category: "Science",
    prompt: "What is the hardest naturally occurring mineral on the Mohs scale?",
    options: ["Corundum", "Quartz", "Topaz", "Diamond"],
    correctIndex: 3,
    explanation: "Diamond defines the top value (10) on the Mohs mineral hardness scale.",
    points: 100,
  },
  {
    id: "sci-8",
    category: "Science",
    prompt: "Which blood type is considered the universal red-blood-cell donor?",
    options: ["AB positive", "O negative", "O positive", "A negative"],
    correctIndex: 1,
    explanation: "O negative red blood cells lack A, B, and Rh surface antigens.",
    points: 120,
  },

  // Computing (8)
  {
    id: "cmp-1",
    category: "Computing",
    prompt: "What is the worst-case time complexity of binary search on a sorted array of n elements?",
    options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
    correctIndex: 1,
    explanation: "Each comparison halves the remaining search interval, giving O(log n).",
    points: 100,
  },
  {
    id: "cmp-2",
    category: "Computing",
    prompt: "Which data structure operates strictly on a Last-In, First-Out (LIFO) basis?",
    options: ["Queue", "Stack", "Heap", "Hash map"],
    correctIndex: 1,
    explanation: "A stack pushes and pops items from the same top end (LIFO).",
    points: 100,
  },
  {
    id: "cmp-3",
    category: "Computing",
    prompt: "Which HTTP status code indicates 'Not Found'?",
    options: ["401", "403", "404", "500"],
    correctIndex: 2,
    explanation: "HTTP 404 means the server cannot locate the requested resource.",
    points: 100,
  },
  {
    id: "cmp-4",
    category: "Computing",
    prompt: "Who published the first algorithm intended to be carried out by a computing machine (the Analytical Engine)?",
    options: ["Grace Hopper", "Ada Lovelace", "Alan Turing", "Margaret Hamilton"],
    correctIndex: 1,
    explanation: "Ada Lovelace wrote the Bernoulli-number algorithm for Babbage's Analytical Engine in 1843.",
    points: 120,
  },
  {
    id: "cmp-5",
    category: "Computing",
    prompt: "Which transport protocol is connection-oriented and guarantees ordered, reliable delivery?",
    options: ["UDP", "ICMP", "TCP", "ARP"],
    correctIndex: 2,
    explanation: "TCP uses handshakes, sequence numbers, and acknowledgments for reliability.",
    points: 100,
  },
  {
    id: "cmp-6",
    category: "Computing",
    prompt: "How many bits are in a single standard byte?",
    options: ["4", "8", "16", "32"],
    correctIndex: 1,
    explanation: "One byte consists of 8 binary bits, representing 256 distinct values.",
    points: 100,
  },
  {
    id: "cmp-7",
    category: "Computing",
    prompt: "Which sorting algorithm divides an array in half, sorts recursively, and merges in O(n log n) guaranteed?",
    options: ["Bubble sort", "Insertion sort", "Merge sort", "Selection sort"],
    correctIndex: 2,
    explanation: "Merge sort guarantees O(n log n) time in best, average, and worst cases.",
    points: 120,
  },
  {
    id: "cmp-8",
    category: "Computing",
    prompt: "What does the 'D' stand for in the ACID properties of relational databases?",
    options: ["Distributed", "Durability", "Determinism", "Deduplication"],
    correctIndex: 1,
    explanation: "ACID stands for Atomicity, Consistency, Isolation, and Durability.",
    points: 120,
  },

  // History (8)
  {
    id: "his-1",
    category: "History",
    prompt: "In which year did the Berlin Wall fall?",
    options: ["1985", "1989", "1991", "1994"],
    correctIndex: 1,
    explanation: "The Berlin Wall opened on November 9, 1989, symbolizing the end of the Cold War division.",
    points: 100,
  },
  {
    id: "his-2",
    category: "History",
    prompt: "Which ancient civilization constructed the stone citadel of Machu Picchu?",
    options: ["Aztec", "Maya", "Inca", "Olmec"],
    correctIndex: 2,
    explanation: "Machu Picchu was built in the 15th century by the Inca Empire in modern-day Peru.",
    points: 100,
  },
  {
    id: "his-3",
    category: "History",
    prompt: "Who invented the movable-type printing press in Europe around 1440?",
    options: ["Johannes Gutenberg", "Leonardo da Vinci", "Galileo Galilei", "Francis Bacon"],
    correctIndex: 0,
    explanation: "Gutenberg introduced mechanical movable-type printing in Mainz, Germany.",
    points: 100,
  },
  {
    id: "his-4",
    category: "History",
    prompt: "The Magna Carta was sealed in 1215 by which English monarch?",
    options: ["King Richard I", "King John", "King Henry VIII", "King Edward I"],
    correctIndex: 1,
    explanation: "King John sealed the Magna Carta at Runnymede in June 1215.",
    points: 120,
  },
  {
    id: "his-5",
    category: "History",
    prompt: "Which Egyptian stone slab allowed scholars to decipher hieroglyphics?",
    options: ["Palermo Stone", "Behistun Inscription", "Rosetta Stone", "Emerald Tablet"],
    correctIndex: 2,
    explanation: "The Rosetta Stone displays the same decree in Greek, Demotic, and hieroglyphics.",
    points: 100,
  },
  {
    id: "his-6",
    category: "History",
    prompt: "What trade network connected East Asia with the Mediterranean world starting in the Han Dynasty?",
    options: ["Amber Road", "Silk Road", "Royal Road", "Spice Strait"],
    correctIndex: 1,
    explanation: "The Silk Road facilitated exchange of silk, spices, technology, and ideas across Eurasia.",
    points: 100,
  },
  {
    id: "his-7",
    category: "History",
    prompt: "Which city served as the capital of the Byzantine Empire?",
    options: ["Alexandria", "Rome", "Constantinople", "Athens"],
    correctIndex: 2,
    explanation: "Founded by Emperor Constantine in 330 CE, Constantinople is modern-day Istanbul.",
    points: 100,
  },
  {
    id: "his-8",
    category: "History",
    prompt: "Who became the first woman to win a Nobel Prize, earning it in Physics in 1903?",
    options: ["Rosalind Franklin", "Marie Curie", "Lise Meitner", "Dorothy Hodgkin"],
    correctIndex: 1,
    explanation: "Marie Curie won in Physics (1903) and later in Chemistry (1911).",
    points: 120,
  },

  // Space (8)
  {
    id: "spc-1",
    category: "Space",
    prompt: "Which planet in our Solar System rotates on its side with an axial tilt of about 98 degrees?",
    options: ["Venus", "Saturn", "Uranus", "Neptune"],
    correctIndex: 2,
    explanation: "Uranus has an extreme ~98° axial tilt, causing poles to face the Sun for decades.",
    points: 100,
  },
  {
    id: "spc-2",
    category: "Space",
    prompt: "What is the largest moon orbiting Saturn?",
    options: ["Europa", "Ganymede", "Titan", "Enceladus"],
    correctIndex: 2,
    explanation: "Titan is Saturn's largest moon and the only moon with a dense nitrogen atmosphere.",
    points: 100,
  },
  {
    id: "spc-3",
    category: "Space",
    prompt: "Which Apollo mission achieved the first crewed lunar landing in July 1969?",
    options: ["Apollo 8", "Apollo 10", "Apollo 11", "Apollo 13"],
    correctIndex: 2,
    explanation: "Apollo 11 landed Neil Armstrong and Buzz Aldrin in the Sea of Tranquility.",
    points: 100,
  },
  {
    id: "spc-4",
    category: "Space",
    prompt: "What is the name of the tallest volcano known in the Solar System, located on Mars?",
    options: ["Maxwell Montes", "Olympus Mons", "Mauna Kea", "Mons Huygens"],
    correctIndex: 1,
    explanation: "Olympus Mons towers roughly 21.9 km above the Martian datum.",
    points: 100,
  },
  {
    id: "spc-5",
    category: "Space",
    prompt: "Which nearby star system is closest to Earth after the Sun?",
    options: ["Sirius", "Betelgeuse", "Alpha Centauri", "Vega"],
    correctIndex: 2,
    explanation: "Proxima Centauri, part of the Alpha Centauri system, lies ~4.24 light-years away.",
    points: 100,
  },
  {
    id: "spc-6",
    category: "Space",
    prompt: "Which space telescope launched in December 2021 specializes in infrared astronomy?",
    options: ["Hubble", "Kepler", "James Webb", "Spitzer"],
    correctIndex: 2,
    explanation: "The James Webb Space Telescope (JWST) observes deep-space targets in infrared light.",
    points: 100,
  },
  {
    id: "spc-7",
    category: "Space",
    prompt: "What boundary around a black hole marks the point beyond which light cannot escape?",
    options: ["Photosphere", "Event horizon", "Roche limit", "Oort cloud"],
    correctIndex: 1,
    explanation: "Inside the event horizon, the escape velocity exceeds the speed of light.",
    points: 120,
  },
  {
    id: "spc-8",
    category: "Space",
    prompt: "Roughly how long does sunlight take to travel from the Sun to Earth?",
    options: ["8 seconds", "8 minutes 20 seconds", "42 minutes", "2 hours"],
    correctIndex: 1,
    explanation: "Light travels 1 astronomical unit (~149.6 million km) in about 500 seconds.",
    points: 100,
  },
];

function questionCountFor(difficulty: Difficulty): number {
  if (difficulty === "easy") return 5;
  if (difficulty === "hard") return 8;
  return 6;
}

function normalizeCategory(input: string): QuizCategory | null {
  const match = QUIZ_CATEGORIES.find((c) => c.toLowerCase() === input.trim().toLowerCase());
  return match ?? null;
}

function buildQuestionPool(category: QuizCategory, difficulty: Difficulty, seed: string): QuizQuestion[] {
  const filtered =
    category === "All" ? QUESTION_BANK : QUESTION_BANK.filter((q) => q.category === category);
  const rng = rules.createSeededRng(`${seed}:${category}`);
  const arr = [...filtered];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  const desired = questionCountFor(difficulty);
  return arr.slice(0, Math.min(desired, arr.length));
}

export const quizArenaManifest: GameManifest = {
  id: "builtin-quiz-arena",
  slug: "quiz-arena",
  version: "1.0.0",
  title: "Quiz Arena",
  tagline: "Live multiplayer trivia tournaments and solo category blitz.",
  description:
    "Battle friends in real-time Socket.IO tournament rooms or run a solo blitz across Science, Computing, History, and Space. Server-authoritative answers keep the correct option strictly hidden until everyone locks in.",
  category: "trivia",
  modes: ["multiplayer", "single-player", "real-time"],
  capabilities: ["tournament-rounds", "multiplayer-sync", "timed-rounds", "sms-commands"],
  difficulties: ["easy", "medium", "hard"],
  minPlayers: 1,
  maxPlayers: 8,
  estimatedMinutes: 5,
  accentColor: "#38BDF8",
  secondaryColor: "#8B5CF6",
  artworkKey: "quiz-arena",
  instructions: [
    "Choose a category (`All`, `Science`, `Computing`, `History`, or `Space`) before answering Question 1.",
    "Pick option 1–4 to lock in your answer. Correct answers stay hidden until the round closes.",
    "Chain consecutive correct answers to earn streak bonuses multiplied by difficulty.",
    "Press Next (or reply NEXT via SMS) to advance to the next question once the reveal displays.",
  ],
  tags: ["trivia", "quiz", "multiplayer", "tournament", "sms"],
  author: "PLAYFORGE Core",
};

export const quizArenaGame = defineGame<
  QuizArenaState,
  QuizArenaAction,
  Record<string, unknown>,
  QuizArenaPublicView
>({
  manifest: quizArenaManifest,
  createInitialState(ctx) {
    const pool = buildQuestionPool("All", ctx.difficulty, ctx.seed);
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
      seed: ctx.seed,
      category: "All",
      questionPool: pool,
      questionIndex: 0,
      totalQuestions: pool.length,
      currentAnswers: {},
      awaitingNext: false,
      readyNext: [],
      scores,
      streaks,
      finished: false,
      lastFeedback: `Question 1 of ${pool.length} live! Pick a category before answering, or lock in 1–4.`,
    };
  },
  validateAction(state, action, actorId) {
    if (state.finished) {
      return { ok: false, reason: "Tournament already finished." };
    }
    if (!action || typeof action !== "object") {
      return { ok: false, reason: "Invalid action payload." };
    }

    if (action.type === "select_category") {
      if (state.questionIndex !== 0 || Object.keys(state.currentAnswers).length > 0 || state.awaitingNext) {
        return { ok: false, reason: "Category can only be changed before Question 1 answers are submitted." };
      }
      const cat = normalizeCategory(String(action.category ?? ""));
      if (!cat) {
        return {
          ok: false,
          reason: `Unknown category "${action.category}". Choose from: ${QUIZ_CATEGORIES.join(", ")}.`,
        };
      }
      return { ok: true };
    }

    if (action.type === "answer") {
      if (state.awaitingNext) {
        return { ok: false, reason: "Question closed — advance with next_question to continue." };
      }
      if (actorId in state.currentAnswers) {
        return { ok: false, reason: "You have already locked in an answer for this question." };
      }
      if (!Number.isInteger(action.optionIndex) || action.optionIndex < 0 || action.optionIndex > 3) {
        return { ok: false, reason: "Answer optionIndex must be an integer from 0 to 3." };
      }
      return { ok: true };
    }

    if (action.type === "next_question") {
      if (!state.awaitingNext) {
        return { ok: false, reason: "Wait for all players to answer before advancing." };
      }
      return { ok: true };
    }

    return { ok: false, reason: "Unknown action type." };
  },
  reduce(state, action, actorId) {
    if (action.type === "select_category") {
      const cat = normalizeCategory(action.category)!;
      const pool = buildQuestionPool(cat, state.difficulty, state.seed);
      return {
        state: {
          ...state,
          category: cat,
          questionPool: pool,
          totalQuestions: pool.length,
          lastFeedback: `Category set to ${cat} (${pool.length} questions). Lock in your answer for Question 1!`,
        },
        feedback: `Category set to ${cat}.`,
      };
    }

    if (action.type === "answer") {
      const currentAnswers = {
        ...state.currentAnswers,
        [actorId]: action.optionIndex,
      };
      const allAnswered = state.playerIds.every((pid) => pid in currentAnswers);
      if (!allAnswered) {
        const count = Object.keys(currentAnswers).length;
        return {
          state: {
            ...state,
            currentAnswers,
            lastFeedback: `Answer locked in (${count}/${state.playerIds.length} players answered).`,
          },
          feedback: "Answer locked in! Waiting for other players.",
        };
      }

      const q = state.questionPool[state.questionIndex]!;
      const mult = rules.difficultyMultiplier(state.difficulty);
      const scores = { ...state.scores };
      const streaks = { ...state.streaks };
      const results: QuizRevealEntry[] = [];

      for (const pid of state.playerIds) {
        const chosen = currentAnswers[pid]!;
        const correct = chosen === q.correctIndex;
        if (correct) {
          const nextStreak = (streaks[pid] ?? 0) + 1;
          streaks[pid] = nextStreak;
          const streakBonus = Math.min(80, (nextStreak - 1) * 20);
          const earned = Math.round((q.points + streakBonus) * mult);
          scores[pid] = (scores[pid] ?? 0) + earned;
          results.push({ playerId: pid, optionIndex: chosen, correct: true, pointsEarned: earned });
        } else {
          streaks[pid] = 0;
          results.push({ playerId: pid, optionIndex: chosen, correct: false, pointsEarned: 0 });
        }
      }

      const lastReveal: QuizLastReveal = {
        questionId: q.id,
        prompt: q.prompt,
        correctIndex: q.correctIndex,
        correctOption: q.options[q.correctIndex]!,
        explanation: q.explanation,
        results,
      };

      const actorRes = results.find((r) => r.playerId === actorId);
      const lead = actorRes?.correct
        ? `Correct! +${actorRes.pointsEarned} pts.`
        : `Incorrect — correct answer was "${lastReveal.correctOption}".`;

      return {
        state: {
          ...state,
          currentAnswers,
          awaitingNext: true,
          readyNext: [],
          scores,
          streaks,
          lastReveal,
          lastFeedback: `${lead} ${q.explanation}`,
        },
        events: [{ type: "score.updated", payload: { questionIndex: state.questionIndex } }],
        feedback: lead,
      };
    }

    // next_question
    const readyNext = state.readyNext.includes(actorId)
      ? state.readyNext
      : [...state.readyNext, actorId];

    if (readyNext.length < state.playerIds.length) {
      return {
        state: {
          ...state,
          readyNext,
          lastFeedback: `Waiting to advance (${readyNext.length}/${state.playerIds.length} ready).`,
        },
      };
    }

    if (state.questionIndex + 1 >= state.totalQuestions) {
      return {
        state: {
          ...state,
          readyNext: [],
          awaitingNext: false,
          finished: true,
          lastFeedback: "Tournament complete! Final standings locked.",
        },
        feedback: "Quiz Arena complete!",
      };
    }

    const nextIdx = state.questionIndex + 1;
    return {
      state: {
        ...state,
        questionIndex: nextIdx,
        currentAnswers: {},
        awaitingNext: false,
        readyNext: [],
        lastFeedback: `Question ${nextIdx + 1} of ${state.totalQuestions} live!`,
      },
      events: [{ type: "turn.changed", payload: { questionIndex: nextIdx } }],
      feedback: `Question ${nextIdx + 1} started!`,
    };
  },
  getPublicView(state, playerId) {
    const active = state.finished || state.awaitingNext ? null : state.questionPool[state.questionIndex] ?? null;
    const currentQuestion: QuizPublicQuestion | null = active
      ? {
          id: active.id,
          category: active.category,
          prompt: active.prompt,
          options: [...active.options] as [string, string, string, string],
          points: active.points,
        }
      : null;

    const myScore = state.scores[playerId] ?? 0;
    const maxScore = Math.max(0, ...Object.values(state.scores));
    const won = state.finished && myScore > 0 && myScore === maxScore;

    return {
      runtime: "quiz-arena",
      category: state.category,
      questionIndex: state.questionIndex,
      totalQuestions: state.totalQuestions,
      currentQuestion,
      myAnswerIndex: playerId in state.currentAnswers ? state.currentAnswers[playerId]! : null,
      answeredPlayerIds: Object.keys(state.currentAnswers),
      scores: { ...state.scores },
      streaks: { ...state.streaks },
      ...(state.lastReveal
        ? {
            lastReveal: {
              ...state.lastReveal,
              results: state.lastReveal.results.map((r) => ({ ...r })),
            },
          }
        : {}),
      finished: state.finished,
      won,
      lastFeedback: state.lastFeedback,
    };
  },
  getAvailableCommands(state) {
    if (state.finished) return [];
    if (state.awaitingNext) {
      return [{ command: "NEXT", description: "Advance to the next question" }];
    }
    const base = [
      { command: "1", description: "Choose option 1" },
      { command: "2", description: "Choose option 2" },
      { command: "3", description: "Choose option 3" },
      { command: "4", description: "Choose option 4" },
    ];
    if (state.questionIndex === 0 && Object.keys(state.currentAnswers).length === 0) {
      return [
        ...base,
        { command: "SCIENCE / COMPUTING / HISTORY / SPACE / ALL", description: "Switch category" },
      ];
    }
    return base;
  },
  parseTextCommand(input, state) {
    const trimmed = input.trim().toUpperCase();
    if (trimmed === "NEXT") return { type: "next_question" };
    if (/^[1-4]$/.test(trimmed)) {
      return { type: "answer", optionIndex: Number(trimmed) - 1 };
    }
    if (state.questionIndex === 0 && Object.keys(state.currentAnswers).length === 0) {
      const cat = normalizeCategory(trimmed);
      if (cat) return { type: "select_category", category: cat };
    }
    return null;
  },
  scorePlayer(state, playerId) {
    return state.scores[playerId] ?? 0;
  },
  evaluateOutcome(state) {
    if (!state.finished) return { status: "ongoing" };
    const entries = Object.entries(state.scores).sort((a, b) => b[1] - a[1]);
    if (entries.length === 0) return { status: "completed", summary: "Quiz finished." };
    const topScore = entries[0]![1];
    const winners = entries.filter(([, s]) => s === topScore).map(([id]) => id);
    if (entries.length > 1 && winners.length > 1) {
      return { status: "draw", winnerIds: winners, summary: `Tie at ${topScore} points!` };
    }
    if (topScore === 0) {
      return { status: "lost", summary: "Finished with 0 points — study up and rematch!" };
    }
    return {
      status: "won",
      winnerIds: winners,
      summary: `Champion score: ${topScore} points!`,
    };
  },
});
