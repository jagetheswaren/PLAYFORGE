---
name: deployment-automation
description: Manage PLAYFORGE GitHub Actions CI, Docker container builds, Vercel frontend config, Render backend config, environment validation, and backup/recovery automation.
---

# Deployment Automation Skill (DevOps Engineer)

## Scope & Real Paths
- CI workflow: `.github/workflows/ci.yml`
- Backend Dockerfile: `apps/api/Dockerfile`
- Frontend Vercel config: `apps/web/vercel.json`
- Env template: `.env.example`
- Backup script: `apps/api/scripts/backup.ts`
- Docs: `docs/DEPLOYMENT.md`, `docs/BACKUP_AND_RECOVERY.md`

## Deployment Guidelines
- Target supported **Node.js LTS** (`22` LTS / `24` LTS) in CI and Dockerfiles.
- Production deployments should set `MONGODB_URI` (MongoDB Atlas), strong `SESSION_SECRET` (32+ random bytes), strict `CORS_ORIGIN`, and `ENABLE_MESSAGING_SANDBOX=false`.
- **Never commit `.env`, API keys, or `.sqlite` database files.**
- Keep CI strictly gated: `npm ci` → `npm run typecheck` → `npm test` → `npm run build`.

## Workflow
1. Update `.env.example` whenever adding a new variable to `apps/api/src/config/env.ts`.
2. Keep `apps/api/Dockerfile` COPY paths aligned with any new workspace folder under `packages/` or `games/`.
3. Verify backup/restore procedure (`npm run backup:db`) produces an integrity-checked copy and `.sha256` hash.

## Completion Checklist
- [ ] `.env.example` synced with `config/env.ts`.
- [ ] Dockerfile copies all active workspace packages/games.
- [ ] CI runs typecheck, tests, and full build on push/PR.
- [ ] Health endpoint (`/api/v1/health`) verifies DB driver and integration states.
