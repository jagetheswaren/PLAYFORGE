# Quiz Arena

Live multiplayer trivia tournament and solo category blitz featuring 32 curated questions across `Science`, `Computing`, `History`, and `Space`.

## Features
- **Live Multiplayer Tournament Rooms**: 2–8 players answer each round simultaneously with server-authoritative scoring, streak bonuses, and synchronized progression.
- **Solo Category Blitz**: Practice across `All` categories or focus on one subject (`Science`, `Computing`, `History`, `Space`).
- **Difficulty Scaling**: `easy` (5 questions), `medium` (6 questions), `hard` (8 questions) with `RulesEngine.difficultyMultiplier`.
- **SMS Commands**: Reply `1`–`4` to answer, `NEXT` to advance, or a category name before Question 1 starts.

## Hidden State Masking
`correctIndex` and `explanation` for the active question are never included in `getPublicView()`. They are revealed inside `lastReveal` only after the round closes (when all players have submitted an answer).

## Actions
- `{ type: "select_category", category: string }`
- `{ type: "answer", optionIndex: number }`
- `{ type: "next_question" }`
