export { validateGamePackage, STUDIO_TEMPLATES } from "./validation.js";
export {
  validateGameBlueprint,
  createDefaultBlueprint,
  createDefaultGdd,
  compileBlueprintToGame,
  type BlueprintValidationResult,
} from "./blueprint.js";

import type {
  GameDefinition,
  GamePlugin,
} from "@playforge/game-engine";
import { RulesEngine } from "@playforge/game-engine";
import type {
  DeclarativeGamePackage,
  GameManifest,
  HangmanPackage,
  StoryPackage,
  TriviaPackage,
} from "@playforge/shared";

export function defineGame<TState, TAction, TConfig = Record<string, unknown>, TPublicView = unknown>(
  def: GameDefinition<TState, TAction, TConfig, TPublicView>
): GameDefinition<TState, TAction, TConfig, TPublicView> {
  return def;
}

export function definePlugin<TState, TAction, TConfig = Record<string, unknown>, TPublicView = unknown>(
  plugin: GamePlugin<TState, TAction, TConfig, TPublicView>
): GamePlugin<TState, TAction, TConfig, TPublicView> {
  return plugin;
}

const rules = new RulesEngine();

export interface CustomGameMeta {
  slug: string;
  version: string;
  author: string;
  accentColor?: string;
}

export function compileDeclarativeGame(
  pkg: DeclarativeGamePackage,
  meta: CustomGameMeta
): GameDefinition<any, any, any, any> {
  if (pkg.templateType === "story") {
    return compileStoryGame(pkg, meta);
  }
  if (pkg.templateType === "trivia") {
    return compileTriviaGame(pkg, meta);
  }
  return compileHangmanGame(pkg, meta);
}

function compileStoryGame(pkg: StoryPackage, meta: CustomGameMeta): GameDefinition<any, any, any, any> {
  const manifest: GameManifest = {
    id: `custom-${meta.slug}`,
    slug: meta.slug,
    version: meta.version,
    title: pkg.title,
    tagline: pkg.tagline,
    description: pkg.description,
    category: "story",
    modes: ["single-player", "messaging"],
    capabilities: ["story-graph", "save-resume", "sms-commands", "declarative-content"],
    difficulties: ["easy", "medium", "hard"],
    minPlayers: 1,
    maxPlayers: 1,
    estimatedMinutes: Math.max(3, Math.round(pkg.nodes.length * 0.8)),
    accentColor: meta.accentColor ?? "#22D3EE",
    secondaryColor: "#8B5CF6",
    artworkKey: "custom-story",
    instructions: [
      "Read each scene and select a branching decision.",
      "Some choices grant items or flags that unlock hidden paths.",
      "Via SMS/WhatsApp, reply with the choice number (1, 2, 3...).",
    ],
    tags: ["custom", "story", "studio"],
    author: meta.author,
    isCustom: true,
  };

  return defineGame({
    manifest,
    createInitialState(ctx) {
      const hpPenalty = ctx.difficulty === "hard" ? 25 : ctx.difficulty === "medium" ? 10 : 0;
      return {
        nodeId: pkg.startNodeId,
        hp: Math.max(25, pkg.startingHp - hpPenalty),
        maxHp: pkg.startingHp,
        score: 0,
        flags: [] as string[],
        inventory: [] as string[],
        visited: [pkg.startNodeId],
        lastFeedback: "",
      };
    },
    validateAction(state: any, action: any) {
      if (!action || action.type !== "choose" || typeof action.choiceId !== "string") {
        return { ok: false, reason: "Invalid choice action." };
      }
      const node = pkg.nodes.find((n) => n.id === state.nodeId);
      if (!node) return { ok: false, reason: "Current scene missing." };
      const ch = node.choices.find((c) => c.id === action.choiceId);
      if (!ch) return { ok: false, reason: "Choice not available in this scene." };
      if (ch.requiresFlag && !state.flags.includes(ch.requiresFlag)) {
        return { ok: false, reason: `Requires discovery: ${ch.requiresFlag}` };
      }
      if (ch.requiresItem && !state.inventory.includes(ch.requiresItem)) {
        return { ok: false, reason: `Requires item: ${ch.requiresItem}` };
      }
      return { ok: true };
    },
    reduce(state: any, action: any) {
      const node = pkg.nodes.find((n) => n.id === state.nodeId)!;
      const ch = node.choices.find((c) => c.id === action.choiceId)!;
      const flags = [...state.flags];
      const inventory = [...state.inventory];
      if (ch.grantsFlag && !flags.includes(ch.grantsFlag)) flags.push(ch.grantsFlag);
      if (ch.grantsItem && !inventory.includes(ch.grantsItem)) inventory.push(ch.grantsItem);
      const hp = Math.max(0, Math.min(state.maxHp, state.hp + ch.hpDelta));
      const score = Math.max(0, state.score + ch.scoreDelta);
      return {
        state: {
          ...state,
          nodeId: ch.nextNodeId,
          hp,
          score,
          flags,
          inventory,
          visited: state.visited.includes(ch.nextNodeId) ? state.visited : [...state.visited, ch.nextNodeId],
          lastFeedback: ch.grantsItem ? `Acquired ${ch.grantsItem}.` : ch.label,
        },
        feedback: ch.grantsItem ? `Acquired ${ch.grantsItem}!` : undefined,
      };
    },
    getPublicView(state: any) {
      const node = pkg.nodes.find((n) => n.id === state.nodeId) ?? pkg.nodes[0]!;
      return {
        runtime: "story",
        node: {
          id: node.id,
          title: node.title,
          body: node.body,
          location: node.location ?? "Unknown Sector",
          isEnding: Boolean(node.isEnding),
          endingType: node.endingType,
        },
        choices: node.choices.map((c) => ({
          id: c.id,
          label: c.label,
          locked:
            Boolean(c.requiresFlag && !state.flags.includes(c.requiresFlag)) ||
            Boolean(c.requiresItem && !state.inventory.includes(c.requiresItem)),
          requirement: c.requiresItem ?? c.requiresFlag,
        })),
        hp: state.hp,
        maxHp: state.maxHp,
        inventory: state.inventory,
        flags: state.flags,
        visitedCount: state.visited.length,
        totalNodes: pkg.nodes.length,
        lastFeedback: state.lastFeedback,
      };
    },
    getAvailableCommands(state: any) {
      const node = pkg.nodes.find((n) => n.id === state.nodeId);
      if (!node || node.isEnding) return [{ command: "RESTART", description: "Start over" }];
      return node.choices.map((c, idx) => ({
        command: String(idx + 1),
        description: c.label,
      }));
    },
    parseTextCommand(input: string, state: any) {
      const num = Number.parseInt(input.trim(), 10);
      const node = pkg.nodes.find((n) => n.id === state.nodeId);
      if (!node || Number.isNaN(num) || num < 1 || num > node.choices.length) return null;
      return { type: "choose", choiceId: node.choices[num - 1]!.id };
    },
    scorePlayer: (state: any) => state.score,
    evaluateOutcome(state: any) {
      if (state.hp <= 0) return { status: "lost", summary: "Health depleted." };
      const node = pkg.nodes.find((n) => n.id === state.nodeId);
      if (node?.isEnding) {
        if (node.endingType === "defeat") return { status: "lost", endingId: "defeat", summary: node.title };
        if (node.endingType === "secret") return { status: "won", endingId: "secret", summary: node.title };
        return { status: "won", endingId: node.endingType ?? "victory", summary: node.title };
      }
      return { status: "ongoing" };
    },
  });
}

function compileTriviaGame(pkg: TriviaPackage, meta: CustomGameMeta): GameDefinition<any, any, any, any> {
  const manifest: GameManifest = {
    id: `custom-${meta.slug}`,
    slug: meta.slug,
    version: meta.version,
    title: pkg.title,
    tagline: pkg.tagline,
    description: pkg.description,
    category: "trivia",
    modes: ["single-player", "messaging"],
    capabilities: ["save-resume", "sms-commands", "declarative-content"],
    difficulties: ["easy", "medium", "hard"],
    minPlayers: 1,
    maxPlayers: 1,
    estimatedMinutes: Math.max(2, Math.round(pkg.questions.length * 0.6)),
    accentColor: meta.accentColor ?? "#8B5CF6",
    secondaryColor: "#22D3EE",
    artworkKey: "custom-trivia",
    instructions: [
      "Answer each question to earn points and build streaks.",
      "Via SMS/WhatsApp, reply with the option number (1-4).",
    ],
    tags: ["custom", "trivia", "studio"],
    author: meta.author,
    isCustom: true,
  };

  return defineGame({
    manifest,
    createInitialState(ctx) {
      return {
        index: 0,
        score: 0,
        streak: 0,
        correctCount: 0,
        difficulty: ctx.difficulty,
        lastResult: null as null | { correct: boolean; explanation?: string; correctOption: string },
      };
    },
    validateAction(state: any, action: any) {
      if (state.index >= pkg.questions.length) return { ok: false, reason: "Quiz already finished." };
      if (!action || action.type !== "answer" || typeof action.optionIndex !== "number") {
        return { ok: false, reason: "Invalid answer action." };
      }
      const q = pkg.questions[state.index]!;
      if (action.optionIndex < 0 || action.optionIndex >= q.options.length) {
        return { ok: false, reason: "Option index out of bounds." };
      }
      return { ok: true };
    },
    reduce(state: any, action: any) {
      const q = pkg.questions[state.index]!;
      const correct = action.optionIndex === q.correctIndex;
      const mult = rules.difficultyMultiplier(state.difficulty);
      const streak = correct ? state.streak + 1 : 0;
      const gain = correct ? Math.round((q.points + streak * 15) * mult) : 0;
      return {
        state: {
          ...state,
          index: state.index + 1,
          score: state.score + gain,
          streak,
          correctCount: state.correctCount + (correct ? 1 : 0),
          lastResult: {
            correct,
            explanation: q.explanation,
            correctOption: q.options[q.correctIndex] ?? "",
          },
        },
        feedback: correct ? `Correct! +${gain} pts` : `Missed — correct answer: ${q.options[q.correctIndex]}`,
      };
    },
    getPublicView(state: any) {
      const q = pkg.questions[state.index];
      return {
        runtime: "trivia",
        questionIndex: state.index,
        totalQuestions: pkg.questions.length,
        currentQuestion: q
          ? { id: q.id, prompt: q.prompt, options: q.options, points: q.points }
          : null,
        streak: state.streak,
        correctCount: state.correctCount,
        lastResult: state.lastResult,
      };
    },
    getAvailableCommands(state: any) {
      const q = pkg.questions[state.index];
      if (!q) return [{ command: "RESTART", description: "Play again" }];
      return q.options.map((o, idx) => ({ command: String(idx + 1), description: o }));
    },
    parseTextCommand(input: string, state: any) {
      const q = pkg.questions[state.index];
      const num = Number.parseInt(input.trim(), 10);
      if (!q || Number.isNaN(num) || num < 1 || num > q.options.length) return null;
      return { type: "answer", optionIndex: num - 1 };
    },
    scorePlayer: (state: any) => state.score,
    evaluateOutcome(state: any) {
      if (state.index < pkg.questions.length) return { status: "ongoing" };
      const won = state.correctCount >= Math.ceil(pkg.questions.length / 2);
      return {
        status: won ? "won" : "completed",
        summary: `Answered ${state.correctCount}/${pkg.questions.length} correctly.`,
      };
    },
  });
}

function compileHangmanGame(pkg: HangmanPackage, meta: CustomGameMeta): GameDefinition<any, any, any, any> {
  const manifest: GameManifest = {
    id: `custom-${meta.slug}`,
    slug: meta.slug,
    version: meta.version,
    title: pkg.title,
    tagline: pkg.tagline,
    description: pkg.description,
    category: "classic",
    modes: ["single-player", "messaging"],
    capabilities: ["save-resume", "sms-commands", "declarative-content"],
    difficulties: ["easy", "medium", "hard"],
    minPlayers: 1,
    maxPlayers: 1,
    estimatedMinutes: 3,
    accentColor: meta.accentColor ?? "#F59E0B",
    secondaryColor: "#22D3EE",
    artworkKey: "classic-hangman",
    instructions: [
      "Guess one letter at a time or attempt the full word.",
      "SMS/WhatsApp: send GUESS A or SOLVE PROTOCOL.",
    ],
    tags: ["custom", "hangman", "sms"],
    author: meta.author,
    isCustom: true,
  };

  return defineGame({
    manifest,
    createInitialState(ctx) {
      const rng = rules.createSeededRng(ctx.seed);
      const entry = pkg.words[Math.floor(rng() * pkg.words.length)] ?? pkg.words[0]!;
      const maxWrong = ctx.difficulty === "easy" ? 8 : ctx.difficulty === "hard" ? 5 : 6;
      return {
        secretWord: entry.word.toUpperCase(),
        hint: entry.hint,
        category: entry.category,
        guessed: [] as string[],
        wrong: [] as string[],
        maxWrong,
        solved: false,
        failed: false,
        difficulty: ctx.difficulty,
        lastFeedback: "",
      };
    },
    validateAction(state: any, action: any) {
      if (state.solved || state.failed) return { ok: false, reason: "Round is already over." };
      if (!action || (action.type !== "guess" && action.type !== "solve")) {
        return { ok: false, reason: "Invalid hangman action." };
      }
      if (action.type === "guess") {
        const ch = String(action.letter ?? "").toUpperCase();
        if (!/^[A-Z]$/.test(ch)) return { ok: false, reason: "Guess must be a single letter A-Z." };
        if (state.guessed.includes(ch) || state.wrong.includes(ch)) {
          return { ok: false, reason: `Letter ${ch} was already guessed.` };
        }
      }
      return { ok: true };
    },
    reduce(state: any, action: any) {
      if (action.type === "solve") {
        const attempt = String(action.word ?? "").trim().toUpperCase();
        if (attempt === state.secretWord) {
          return { state: { ...state, solved: true, lastFeedback: "Exact match!" }, feedback: "Exact match!" };
        }
        const wrong = [...state.wrong, attempt];
        const failed = wrong.length >= state.maxWrong;
        return {
          state: { ...state, wrong, failed, lastFeedback: `${attempt} is not the word.` },
          feedback: `${attempt} is incorrect.`,
        };
      }
      const ch = String(action.letter).toUpperCase();
      if (state.secretWord.includes(ch)) {
        const guessed = [...state.guessed, ch];
        const solved = state.secretWord.split("").every((c: string) => guessed.includes(c));
        return {
          state: { ...state, guessed, solved, lastFeedback: `Hit! "${ch}" is in the word.` },
          feedback: `Hit! "${ch}" is in the word.`,
        };
      }
      const wrong = [...state.wrong, ch];
      const failed = wrong.length >= state.maxWrong;
      return {
        state: { ...state, wrong, failed, lastFeedback: `Miss! "${ch}" is not in the word.` },
        feedback: `Miss! "${ch}" is not in the word.`,
      };
    },
    getPublicView(state: any) {
      const reveal = state.solved || state.failed;
      const masked = state.secretWord
        .split("")
        .map((c: string) => (reveal || state.guessed.includes(c) ? c : "_"));
      return {
        runtime: "hangman",
        maskedWord: masked.join(" "),
        letters: masked,
        hint: state.hint,
        category: state.category,
        guessed: state.guessed,
        wrong: state.wrong,
        wrongCount: state.wrong.length,
        maxWrong: state.maxWrong,
        solved: state.solved,
        failed: state.failed,
        revealedWord: reveal ? state.secretWord : undefined,
        lastFeedback: state.lastFeedback,
      };
    },
    getAvailableCommands: () => [
      { command: "GUESS <letter>", description: "Guess a single letter" },
      { command: "SOLVE <word>", description: "Attempt the full word" },
    ],
    parseTextCommand(input: string) {
      const trimmed = input.trim().toUpperCase();
      if (/^[A-Z]$/.test(trimmed)) return { type: "guess", letter: trimmed };
      const g = trimmed.match(/^GUESS\s+([A-Z])$/);
      if (g) return { type: "guess", letter: g[1] };
      const s = trimmed.match(/^SOLVE\s+([A-Z]+)$/);
      if (s) return { type: "solve", word: s[1] };
      return null;
    },
    scorePlayer(state: any) {
      if (!state.solved) return state.guessed.length * 15;
      const mult = rules.difficultyMultiplier(state.difficulty);
      return Math.round((120 + (state.maxWrong - state.wrong.length) * 35) * mult);
    },
    evaluateOutcome(state: any) {
      if (state.solved) return { status: "won", summary: `Solved ${state.secretWord}!` };
      if (state.failed) return { status: "lost", summary: `Word was ${state.secretWord}.` };
      return { status: "ongoing" };
    },
  });
}
