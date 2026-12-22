---
name: asset-library-management
description: Track project asset ownership, licensing, categories, checksums, and deletion permissions across SQLite and MongoDB repositories.
---
# Asset Library Management Skill
- **Paths**: `apps/api/src/db/types.ts`, `sqlite.ts`, `mongo.ts` (`project_assets`), `apps/api/src/routes/creator.ts`.
- **Workflow**: Store metadata (`ownerId`, `category`, `mimeType`, `sizeBytes`, `sha256`, `provider`, `license`), keep SQLite and MongoDB parity, and restrict deletion to owner or admin.
- **Test**: `npx vitest run tests/playforge-2-0.test.ts`.
- **Checklist**: [ ] Dual DB parity [ ] Owner check on delete [ ] License tracked [ ] File cleanup on delete.
