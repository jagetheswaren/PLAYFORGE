---
name: performance-optimization
description: Optimize PLAYFORGE frontend bundle size, rendering responsiveness, API latency, SQLite/MongoDB query indexing, and Socket.IO broadcast efficiency.
---

# Performance Optimization Skill (Performance Engineer)

## Scope & Real Paths
- Web build & bundle: `apps/web/vite.config.ts`, `apps/web/dist/`
- DB indexes: `apps/api/src/db/sqlite.ts`, `apps/api/src/db/mongo.ts`
- Realtime broadcasts: `apps/api/src/realtime/socket.ts`
- Health telemetry: `GET /api/v1/health` (`metrics`)

## Optimization Guidelines
- **Frontend**: Lazy-load heavy Wave 2 game renderers and secondary routes (`React.lazy` + `Suspense`) once `apps/web` bundle grows beyond ~500 kB minified; prefer GPU-composited transforms for 3D card tilt and Framer Motion.
- **Database**: Verify every leaderboard, session-history, and moderation query hits an index (avoid unbounded `SELECT *` scans — always apply `LIMIT`).
- **Engine & State**: Keep `SessionManager` undo history capped (max 30 snapshots) and serialize only active session updates.
- **Multiplayer**: Broadcast compact `SessionSnapshot` public views rather than full match history on every move.

## Measurement Workflow
1. Check Vite chunk output from `npm run build -w @playforge/web`.
2. Inspect API request `durationMs` from structured JSON logs (`http_request`).
3. Measure before/after — never optimize blindly.

## Completion Checklist
- [ ] Bottleneck measured before and after optimization.
- [ ] Database queries bounded with `LIMIT` and indexed.
- [ ] No regressions in `npm test` or `npm run build`.
