---
name: game-engine-development
description: Evolve @playforge/game-engine core subsystems (registry, lifecycle, state history, sessions, rules, scoring, achievements, multiplayer manager, plugins) while staying framework-agnostic.
---

# Game Engine Development Skill (Engine Architect)

## Scope & Real Paths
- `packages/game-engine/src/contracts.ts` — `GameDefinition`, `GamePlugin`, `GameContext`, `EngineTransition`
- `packages/game-engine/src/registry.ts` — `GameRegistry`
- `packages/game-engine/src/events.ts` — typed `EventBus`
- `packages/game-engine/src/session.ts` — `SessionManager` (create, load, export, apply, pause, resume, restart)
- `packages/game-engine/src/managers.ts` — `GameLifecycleManager`, `RulesEngine`, `ScoreManager`
- `packages/game-engine/src/achievements.ts` — `AchievementManager`, `PluginManager`
- `packages/game-engine/src/multiplayer.ts` — `MultiplayerManager`
- `packages/game-engine/src/index.ts` — `PlayforgeEngine` facade

## Architecture Guidelines
- All state transitions must be **pure, deterministic, and serializable to JSON** (`structuredClone` safe) so SQLite/MongoDB persistence and `TimeLoop` undo/history work reliably.
- Use `RulesEngine.createSeededRng(seed)` instead of raw `Math.random()` inside games so runs are reproducible in tests.
- Never allow `getPublicView(state, playerId)` to expose hidden truths or opponent-private state.
- Emit typed `EngineEvent` records through `EventBus` rather than calling external services directly.

## Development Workflow
1. Add or extend subsystem interfaces in `contracts.ts` or dedicated module under `packages/game-engine/src/`.
2. Maintain backwards compatibility with existing Wave 1 games (`storyverse`, `mystery-grid`, `word-wars`) and `classic-hangman`.
3. Rebuild `@playforge/game-engine` before testing dependent packages.

## Coding Standards
- Zero imports from `express`, `react`, `socket.io`, `mongodb`, or `node:sqlite`.
- Validate actor membership and session lifecycle state before executing `reduce()`.
- Keep undo history bounded (currently max 30 snapshots when `undo-history` capability is set).

## Testing Requirements
- Add unit tests in `tests/engine-and-games.test.ts` covering state transitions, invalid actions, serialization roundtrips, and capability flags.
- Run `npm run build -w @playforge/game-engine && npm test`.

## Completion Checklist
- [ ] Zero UI/Express/DB dependencies introduced.
- [ ] Session state remains JSON-serializable (`exportRaw` / `loadSession`).
- [ ] Existing Wave 1 games still compile and pass.
- [ ] Unit tests cover new lifecycle or rule behavior.
