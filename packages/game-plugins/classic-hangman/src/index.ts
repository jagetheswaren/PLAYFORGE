import { RulesEngine } from "@playforge/game-engine";
import { defineGame, definePlugin } from "@playforge/game-sdk";
import type { Difficulty, GameManifest } from "@playforge/shared";

interface HangmanWord {
  word: string;
  hint: string;
  category: string;
  difficulty: Difficulty;
}

const WORD_BANK: HangmanWord[] = [
  { word: "ENGINE", hint: "Core runtime powering multiple games", category: "Architecture", difficulty: "easy" },
  { word: "SIGNAL", hint: "Transmitted message across a network", category: "SMS Heritage", difficulty: "easy" },
  { word: "CIPHER", hint: "Method used to disguise readable text", category: "Security", difficulty: "easy" },
  { word: "PLUGIN", hint: "Modular extension added without editing core", category: "SDK", difficulty: "easy" },
  { word: "VECTOR", hint: "Ordered magnitude and direction in 2D/3D space", category: "Graphics", difficulty: "medium" },
  { word: "WEBHOOK", hint: "HTTP callback triggered by an external event", category: "Messaging", difficulty: "medium" },
  { word: "SANDBOX", hint: "Isolated environment for safe testing", category: "Security", difficulty: "medium" },
  { word: "RUNTIME", hint: "Execution layer that interprets game rules", category: "Engine", difficulty: "medium" },
  { word: "PROTOCOL", hint: "Formal set of rules for data exchange", category: "Networking", difficulty: "medium" },
  { word: "TELEMETRY", hint: "Automated metrics and health reporting", category: "Observability", difficulty: "hard" },
  { word: "CONCURRENCY", hint: "Managing multiple tasks overlapping in time", category: "Systems", difficulty: "hard" },
  { word: "CRYPTOGRAPHY", hint: "Mathematical science of secure communication", category: "Security", difficulty: "hard" },
];

export interface HangmanState {
  secretWord: string;
  hint: string;
  category: string;
  guessed: string[];
  wrong: string[];
  maxWrong: number;
  solved: boolean;
  failed: boolean;
  difficulty: Difficulty;
  lastFeedback: string;
}

export type HangmanAction =
  | { type: "guess"; letter: string }
  | { type: "solve"; word: string };

export interface HangmanPublicView {
  runtime: "hangman";
  maskedWord: string;
  letters: string[];
  hint: string;
  category: string;
  guessed: string[];
  wrong: string[];
  wrongCount: number;
  maxWrong: number;
  solved: boolean;
  failed: boolean;
  revealedWord?: string;
  lastFeedback: string;
}

const rules = new RulesEngine();

export const classicHangmanManifest: GameManifest = {
  id: "plugin-classic-hangman",
  slug: "classic-hangman",
  version: "1.0.0",
  title: "Classic Hangman",
  tagline: "SMS-gaming heritage reborn as an engine plugin.",
  description:
    "Inspired by VladimirMikulic/sms-gaming. Guess the hidden word letter-by-letter in the browser or directly through SMS/WhatsApp commands using the exact same PLAYFORGE engine contract.",
  category: "classic",
  modes: ["single-player", "messaging"],
  capabilities: ["save-resume", "sms-commands"],
  difficulties: ["easy", "medium", "hard"],
  minPlayers: 1,
  maxPlayers: 1,
  estimatedMinutes: 3,
  accentColor: "#F59E0B",
  secondaryColor: "#22D3EE",
  artworkKey: "classic-hangman",
  instructions: [
    "Click letters on the keypad (or type them on your keyboard) to uncover the secret word.",
    "Use Solve to attempt the full word at once — wrong guesses cost an attempt.",
    "SMS/WhatsApp commands: send a single letter (e.g. E), GUESS A, or SOLVE ENGINE.",
  ],
  tags: ["classic", "sms", "twilio-heritage", "plugin", "word"],
  author: "PLAYFORGE Core (sms-gaming tribute)",
  isPlugin: true,
};

export const classicHangmanGame = defineGame<HangmanState, HangmanAction, Record<string, unknown>, HangmanPublicView>({
  manifest: classicHangmanManifest,
  createInitialState(ctx) {
    const pool = WORD_BANK.filter((w) => w.difficulty === ctx.difficulty);
    const activePool = pool.length > 0 ? pool : WORD_BANK;
    const rng = rules.createSeededRng(ctx.seed);
    const selected = activePool[Math.floor(rng() * activePool.length)] ?? activePool[0]!;
    const maxWrong = ctx.difficulty === "easy" ? 8 : ctx.difficulty === "hard" ? 5 : 6;
    return {
      secretWord: selected.word,
      hint: selected.hint,
      category: selected.category,
      guessed: [],
      wrong: [],
      maxWrong,
      solved: false,
      failed: false,
      difficulty: ctx.difficulty,
      lastFeedback: `Category: ${selected.category}. Guess a letter to begin!`,
    };
  },
  validateAction(state, action) {
    if (state.solved || state.failed) {
      return { ok: false, reason: "Game is over. Restart to play a new word." };
    }
    if (!action || typeof action !== "object") {
      return { ok: false, reason: "Malformed action payload." };
    }
    if (action.type === "guess") {
      const ch = String(action.letter ?? "").trim().toUpperCase();
      if (!/^[A-Z]$/.test(ch)) {
        return { ok: false, reason: "Please guess a single letter A–Z." };
      }
      if (state.guessed.includes(ch) || state.wrong.includes(ch)) {
        return { ok: false, reason: `You already guessed "${ch}".` };
      }
      return { ok: true };
    }
    if (action.type === "solve") {
      const attempt = String(action.word ?? "").trim().toUpperCase();
      if (!/^[A-Z]{2,24}$/.test(attempt)) {
        return { ok: false, reason: "Word attempt must contain letters A–Z only." };
      }
      return { ok: true };
    }
    return { ok: false, reason: "Unknown action type." };
  },
  reduce(state, action) {
    if (action.type === "solve") {
      const attempt = action.word.trim().toUpperCase();
      if (attempt === state.secretWord) {
        return {
          state: { ...state, solved: true, lastFeedback: `Exact match! "${state.secretWord}" decoded.` },
          feedback: `Exact match! "${state.secretWord}" decoded.`,
        };
      }
      const wrong = [...state.wrong, attempt];
      const failed = wrong.length >= state.maxWrong;
      return {
        state: {
          ...state,
          wrong,
          failed,
          lastFeedback: failed
            ? `Signal lost! The word was "${state.secretWord}".`
            : `"${attempt}" is incorrect.`,
        },
        feedback: `"${attempt}" is incorrect.`,
      };
    }

    const ch = action.letter.trim().toUpperCase();
    if (state.secretWord.includes(ch)) {
      const guessed = [...state.guessed, ch];
      const solved = state.secretWord.split("").every((c) => guessed.includes(c));
      return {
        state: {
          ...state,
          guessed,
          solved,
          lastFeedback: solved
            ? `Decoded "${state.secretWord}"!`
            : `Hit! "${ch}" appears in the word.`,
        },
        feedback: solved ? `Decoded "${state.secretWord}"!` : `Hit! "${ch}" is in the word.`,
      };
    }

    const wrong = [...state.wrong, ch];
    const failed = wrong.length >= state.maxWrong;
    return {
      state: {
        ...state,
        wrong,
        failed,
        lastFeedback: failed
          ? `Signal lost! The word was "${state.secretWord}".`
          : `Miss! "${ch}" is not in the word.`,
      },
      feedback: failed ? `Signal lost! Word was "${state.secretWord}".` : `Miss! "${ch}" is not present.`,
    };
  },
  getPublicView(state) {
    const reveal = state.solved || state.failed;
    const letters = state.secretWord
      .split("")
      .map((c) => (reveal || state.guessed.includes(c) ? c : "_"));
    return {
      runtime: "hangman",
      maskedWord: letters.join(" "),
      letters,
      hint: state.hint,
      category: state.category,
      guessed: [...state.guessed],
      wrong: [...state.wrong],
      wrongCount: state.wrong.length,
      maxWrong: state.maxWrong,
      solved: state.solved,
      failed: state.failed,
      revealedWord: reveal ? state.secretWord : undefined,
      lastFeedback: state.lastFeedback,
    };
  },
  getAvailableCommands() {
    return [
      { command: "GUESS <letter>", description: "Guess a single letter (or just send the letter)" },
      { command: "SOLVE <word>", description: "Attempt to solve the full word" },
      { command: "STATUS", description: "Check remaining attempts and board" },
    ];
  },
  parseTextCommand(input) {
    const trimmed = input.trim().toUpperCase();
    if (/^[A-Z]$/.test(trimmed)) return { type: "guess", letter: trimmed };
    const guessMatch = trimmed.match(/^GUESS\s+([A-Z])$/);
    if (guessMatch) return { type: "guess", letter: guessMatch[1]! };
    const solveMatch = trimmed.match(/^SOLVE\s+([A-Z]+)$/);
    if (solveMatch) return { type: "solve", word: solveMatch[1]! };
    return null;
  },
  scorePlayer(state) {
    const mult = rules.difficultyMultiplier(state.difficulty);
    if (!state.solved) return Math.round(state.guessed.length * 15);
    const remaining = Math.max(0, state.maxWrong - state.wrong.length);
    return Math.round((120 + state.secretWord.length * 15 + remaining * 35) * mult);
  },
  evaluateOutcome(state) {
    if (state.solved) return { status: "won", summary: `Decoded "${state.secretWord}" with ${state.maxWrong - state.wrong.length} attempts remaining.` };
    if (state.failed) return { status: "lost", summary: `Out of attempts. Word was "${state.secretWord}".` };
    return { status: "ongoing" };
  },
});

export const classicHangmanPlugin = definePlugin({
  pluginId: "playforge.classic-hangman",
  name: "Classic Hangman Plugin",
  version: "1.0.0",
  description: "Honors VladimirMikulic/sms-gaming by running Hangman over both Browser UI and SMS/WhatsApp commands.",
  author: "PLAYFORGE Core",
  games: [classicHangmanGame],
});
