---
name: ai-game-blueprint
description: Design, validate, and compile versioned PLAYFORGE 2.0 Game Blueprints (scenes, objects, assets, audio, VFX, logic DAG) into playable @playforge/game-engine modules.
---
# AI Game Blueprint Skill
- **Paths**: `packages/shared/src/blueprint.ts`, `packages/game-sdk/src/blueprint.ts` (`validateGameBlueprint`, `compileBlueprintToGame`), `apps/api/src/services/providers.ts`.
- **Workflow**: Validate with Zod + scene reachability BFS + logic-graph cycle check (DAG) + asset-ref verification before compilation or publishing.
- **Security**: Zero `eval()`, `new Function()`, or dynamic JS imports. Scan strings for `<script>` / `javascript:`.
- **Test**: `npx vitest run tests/playforge-2-0.test.ts`.
- **Checklist**: [ ] DAG verified [ ] Reachability checked [ ] Compilation smoke test passes [ ] Honest 503 without key.
