# Backup & Recovery Guide

## Local SQLite Backups
PLAYFORGE includes a consistent backup script (`apps/api/scripts/backup.ts`) using SQLite's `VACUUM INTO` statement (safe while the database is online, produces a verified standalone copy).

```bash
npm run backup:db
```

Backups are written to `apps/api/data/backups/playforge-<timestamp>.sqlite` alongside a `.sha256` checksum file.

### Restore Procedure (SQLite)
1. Stop the API process so no active connections hold locks.
2. Verify checksum of the chosen backup file:
   - PowerShell: `Get-FileHash <backup>.sqlite -Algorithm SHA256`
   - Compare against `<backup>.sha256`.
3. Move the current database aside (`playforge.sqlite.bak`).
4. Copy the verified backup into `apps/api/data/playforge.sqlite` (and remove stale `-wal`/`-shm` files).
5. Restart the API and verify `GET /api/v1/health` reports `db.ok: true` and expected record counts.

### Automated Schedule Recommendation
- Daily cron / Task Scheduler running `npm run backup:db`.
- Retain 7 daily + 4 weekly backups in off-host encrypted storage.
- Perform a quarterly test restore to a temporary path (`SQLITE_PATH=./tmp-restore.sqlite`) and run `npm test`.

## Production MongoDB Atlas Backups
- Enable **Continuous Cloud Backup** (point-in-time recovery) in MongoDB Atlas.
- Schedule weekly `mongodump --uri="$MONGODB_URI" --archive=backup.gz --gzip` exports to encrypted object storage.
- Test restoration into an isolated staging cluster before major schema changes.
