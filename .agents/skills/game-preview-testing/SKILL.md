---
name: game-preview-testing
description: Run real server-side Blueprint smoke checks, validation reports, and live preview sessions in PLAYFORGE 2.0 Game Studio.
---
# Game Preview & Testing Skill
- **Paths**: `apps/api/src/routes/creator.ts` (`/test-report`, `/preview`), `apps/web/src/components/BlueprintRenderer.tsx`.
- **Workflow**: Validate schema, asset refs, logic DAG, run `compileBlueprintToGame()`, execute initial state snapshot check, and report real `pass`/`warn`/`fail` results — never fabricate passing reports.
- **Test**: `npx vitest run tests/playforge-2-0.test.ts`.
- **Checklist**: [ ] Real smoke session executed [ ] Errors & warnings surfaced [ ] Preview launches live `/play/session/:id`.
