---
name: game-mechanics-design
description: Design and implement distinct, balanced playable games under games/* (Wave 1 and Wave 2: Brain Circuit, TimeLoop, Code Dungeon, Pixel Quest, Kingdom Builder, Echo Detective, Escape Protocol, Infinite Cards, Quiz Arena).
---

# Game Mechanics Design Skill (Game Designer)

## Scope & Real Paths
- Existing Wave 1 games: `games/storyverse/`, `games/mystery-grid/`, `games/word-wars/`
- Future Wave 2 targets: `games/<slug>/`
- Shared achievements: `packages/shared/src/index.ts` (`PLATFORM_ACHIEVEMENTS`)
- UI renderers: `apps/web/src/components/GameRenderers.tsx`

## Architecture Guidelines
- **Every game must feel genuinely distinct** — never copy-paste the same quiz loop under different titles.
- Every game implements `GameDefinition`: real rules, instructions, `easy`/`medium`/`hard` difficulty scaling, scoring via `RulesEngine.difficultyMultiplier`, win/loss/draw outcome, restart support, and save/resume where applicable.
- For **Code Dungeon**: implement a safe deterministic command interpreter (fixed opcodes/AST loop limit) — **never** `eval()`.
- For **Pixel Quest**: use seeded procedural generation via `RulesEngine.createSeededRng(seed)`.
- For **Infinite Cards**: keep opponent/draw deck private in `getPublicView()`.

## Development Workflow
1. Write a short state/action/outcome contract before coding (`TState`, `TAction`, `TPublicView`).
2. Scaffold `games/<slug>/` (`package.json`, `tsconfig.json`, `src/index.ts`) using `@playforge/game-sdk`'s `defineGame`.
3. Add deterministic unit tests covering win, loss, invalid action rejection, secret masking, and restart.
4. Register in `createPlayforgeEngine()` (`apps/api/src/app.ts`) and root `package.json` `build:packages`.
5. Build a bespoke renderer in `apps/web/src/components/GameRenderers.tsx` + SVG artwork in `GameArtwork.tsx`.

## Coding Standards
- Zero fake outcomes or placeholder buttons.
- Action validation messages must explain clearly why an input was rejected.
- Balance difficulty cleanly (lives, time/attempts, score multiplier, puzzle size).

## Testing Requirements
- Play through at least one complete win path, one loss/rejection path, and verify `getPublicView()` leaks no secrets.

## Completion Checklist
- [ ] Distinct mechanics implemented end-to-end (no stub/mock gameplay).
- [ ] Difficulty scaling, scoring, win/loss, and restart verified.
- [ ] Unit tests added and passing in `npm test`.
- [ ] Registered in API engine and rendered cleanly in `apps/web`.
