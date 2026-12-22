---
name: game-design-document
description: Author, structure, approve, lock, and version PLAYFORGE 2.0 Game Design Documents (GDD) and Visual Bibles with Gemini structured-output guardrails.
---
# Game Design Document Skill
- **Paths**: `packages/shared/src/blueprint.ts`, `packages/game-sdk/src/blueprint.ts` (`createDefaultGdd`), `apps/api/src/routes/creator.ts` (`/gdd`), `apps/web/src/components/studio/StudioSubViews.tsx` (`GddEditorPanel`).
- **Workflow**: Maintain structured sections (`concept`, `mechanics`, `world`, `balancing`, `art-audio`, `qa`), enforce locked-section protection (`409` unless `confirmOverwriteLocked: true`), and validate AI-generated GDDs strictly with `GameDesignDocumentSchema`.
- **Security**: Never overwrite locked/approved sections silently. Never fake Gemini output when `GEMINI_API_KEY` is absent.
- **Test**: `npm test` (asserts GDD lock guard & honest `503 AI_UNCONFIGURED`).
- **Checklist**: [ ] Schema valid [ ] Locked sections protected [ ] Visual Bible synced with Blueprint [ ] Tests pass.
