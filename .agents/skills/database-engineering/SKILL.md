---
name: database-engineering
description: Manage DatabaseRepositories parity across local node:sqlite and production MongoDB adapters, indexes, migrations, and verified backup/recovery scripts in apps/api.
---

# Database Engineering Skill (Database Engineer)

## Scope & Real Paths
- Repository contract: `apps/api/src/db/types.ts` (`DatabaseRepositories`)
- Local SQLite driver: `apps/api/src/db/sqlite.ts` (`node:sqlite` `DatabaseSync`, WAL mode)
- Production MongoDB driver: `apps/api/src/db/mongo.ts` (`mongodb` driver)
- Factory: `apps/api/src/db/index.ts`
- Online backup script: `apps/api/scripts/backup.ts` (`npm run backup:db`)
- Schema docs: `docs/DATABASE_SCHEMA.md`, `docs/BACKUP_AND_RECOVERY.md`

## Architecture Guidelines
- **Strict adapter parity**: every new method or field added to `DatabaseRepositories` MUST be implemented in **both** `SqliteDatabase` and `MongoDatabase`.
- Keep SQLite queries strictly parameterized (`?` placeholders) — never concatenate user input into SQL strings.
- Maintain unique and lookup indexes on both drivers (`email`, `username`, `slug`, `tokenHash`, `(userId, updatedAt)`, `(gameSlug, score)`).
- Note LTS compatibility: `node:sqlite` requires Node >= 22.5 LTS; production deployments using `MONGODB_URI` bypass `node:sqlite` completely.

## Development Workflow
1. Update `DatabaseRepositories` and record interfaces in `apps/api/src/db/types.ts`.
2. Add idempotent `CREATE TABLE IF NOT EXISTS` / column migrations & indexes in `sqlite.ts`.
3. Add matching MongoDB collection operations & indexes in `mongo.ts`.
4. Document changes in `docs/DATABASE_SCHEMA.md`.

## Coding Standards
- Never return `passwordHash` in listing queries (`listUsers`).
- Always verify backup integrity (`PRAGMA integrity_check`) and SHA-256 checksums in `backup.ts`.

## Testing Requirements
- Run `npm test` (exercises `SqliteDatabase(":memory:")`).
- Test `npm run backup:db` whenever touching SQLite schema or backup logic.

## Completion Checklist
- [ ] Both `sqlite.ts` and `mongo.ts` implement identical repository methods.
- [ ] Indexes and constraints defined on both drivers.
- [ ] Parameterized queries only (zero SQL injection paths).
- [ ] `docs/DATABASE_SCHEMA.md` updated.
