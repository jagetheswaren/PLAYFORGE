---
name: node-graph-engineering
description: Build and validate PLAYFORGE 2.0 declarative Logic Node Graphs (events, conditions, actions, SVG edge wiring, DAG cycle checks, bounded execution trace).
---
# Node Graph Engineering Skill
- **Paths**: `packages/shared/src/blueprint.ts` (`LogicGraphSchema`), `packages/game-sdk/src/blueprint.ts`, `apps/web/src/components/studio/StudioSubViews.tsx` (`LogicGraphPanel`).
- **Workflow**: Reject dangling edges and cyclic graphs (DFS cycle detection). Execute deterministically inside `compileBlueprintToGame()` with a 30-step cap and capture `logicTrace` for debugging.
- **Security**: Never generate or execute JavaScript from graph nodes (zero `eval()`).
- **Test**: `npx vitest run tests/playforge-2-0.test.ts`.
- **Checklist**: [ ] Cycle rejected [ ] Dangling edges rejected [ ] Bounded execution [ ] Trace exposed.
