# Brain Circuit (`@playforge/game-brain-circuit`)

Six-stage cognitive agility puzzle rotating between spatial memory matrices, ordered signal sequences, and deductive logic progressions.

## Exports
- `brainCircuitManifest`: Game manifest (`slug: "brain-circuit"`, `category: "puzzle"`)
- `brainCircuitGame`: `GameDefinition` implementation built with `@playforge/game-sdk`
- Types: `BrainCircuitState`, `BrainCircuitAction`, `BrainCircuitConfig`, `BrainCircuitPublicView`, `BrainCircuitChallengeType`, `BrainCircuitPhase`

## Mechanics & Hidden-Truth Guarantee
- **6 stages** rotating `matrix` (3x3 / 4x4) → `sequence` (nodes `0..5`) → `pattern` (4-option progression).
- **`memorizePattern`** is strictly **omitted** from `getPublicView()` during `phase: "recall"` so clients cannot inspect answers before submitting.
- **Pattern `patternAnswerIndex`** is never exposed in `getPublicView()`.
- Optional timed bonus via `config.timed` or `{ type: "set_mode", timed: boolean }`.
- Streak multipliers and difficulty-scaled lives (`easy: 5`, `medium: 4`, `hard: 3`).

## Actions
- `{ type: "set_mode", timed: boolean }`
- `{ type: "start_recall" }`
- `{ type: "toggle_cell", index: number }`
- `{ type: "submit_matrix" }`
- `{ type: "press_node", node: number }`
- `{ type: "answer_pattern", optionIndex: number }`
- `{ type: "next_level" }`
