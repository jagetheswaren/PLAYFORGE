import type {
  CommandHint,
  Difficulty,
  EngineEvent,
  GameManifest,
  GameMode,
  GameOutcome,
} from "@playforge/shared";

export interface GameContext<TConfig = Record<string, unknown>> {
  sessionId: string;
  playerIds: string[];
  difficulty: Difficulty;
  mode: GameMode;
  seed: string;
  config: TConfig;
}

export interface ValidationResult {
  ok: boolean;
  reason?: string;
}

export interface EngineTransition<TState> {
  state: TState;
  events?: Array<{ type: EngineEvent["type"]; payload?: Record<string, unknown> }>;
  feedback?: string;
}

export interface GameDefinition<
  TState = unknown,
  TAction = unknown,
  TConfig = Record<string, unknown>,
  TPublicView = unknown
> {
  manifest: GameManifest;
  createInitialState(ctx: GameContext<TConfig>): TState;
  validateAction(state: TState, action: TAction, actorId: string): ValidationResult;
  reduce(state: TState, action: TAction, actorId: string): EngineTransition<TState>;
  getPublicView(state: TState, playerId: string): TPublicView;
  getAvailableCommands?(state: TState, playerId: string): CommandHint[];
  parseTextCommand?(input: string, state: TState, playerId: string): TAction | null;
  scorePlayer(state: TState, playerId: string): number;
  evaluateOutcome(state: TState): GameOutcome;
  getActivePlayerId?(state: TState): string | undefined;
}

export interface GamePlugin<
  TState = unknown,
  TAction = unknown,
  TConfig = Record<string, unknown>,
  TPublicView = unknown
> {
  pluginId: string;
  name: string;
  version: string;
  description: string;
  author: string;
  games: GameDefinition<TState, TAction, TConfig, TPublicView>[];
}
