---
name: visual-asset-pipeline
description: Manage PLAYFORGE 2.0 Asset Studio uploads, MIME/size validation, SVG sanitization, SHA-256 checksums, storage adapters, and scene assignment.
---
# Visual Asset Pipeline Skill
- **Paths**: `apps/api/src/routes/creator.ts` (`/assets`), `apps/api/src/services/providers.ts`, `apps/web/src/components/studio/StudioSubViews.tsx` (`AssetStudioPanel`).
- **Workflow**: Enforce `ALLOWED_MIMES`, 5 MB max size, SVG script scan, SHA-256 hash, owner checks, and serve safely with `X-Content-Type-Options: nosniff`.
- **Security**: Never trust client filenames for disk paths (use UUID + safe ext). Reject SVG `<script>` / `onerror=` / `javascript:`.
- **Test**: `npx vitest run tests/playforge-2-0.test.ts`.
- **Checklist**: [ ] MIME & size validated [ ] Ownership verified [ ] Safe file serving [ ] SHA-256 recorded.
