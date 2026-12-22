---
name: game-publishing-workflow
description: Manage PLAYFORGE 2.0 Blueprint versioning, rollback, validation gates, admin moderation, and live GameRegistry publication.
---
# Game Publishing Workflow Skill
- **Paths**: `apps/api/src/routes/creator.ts` (`/publish`, `/rollback`), `apps/api/src/app.ts` (boot mounting).
- **Workflow**: Block publishing until `validateGameBlueprint()` passes with 0 errors. Route non-admin submissions to `pending_review`, keep immutable `blueprint_versions`, support rollback to prior versions, and mount approved Blueprints directly into `engine.registry`.
- **Test**: `npx vitest run tests/playforge-2-0.test.ts`.
- **Checklist**: [ ] Validation gate enforced [ ] Moderation RBAC active [ ] Rollback works [ ] Mounted on API boot.
