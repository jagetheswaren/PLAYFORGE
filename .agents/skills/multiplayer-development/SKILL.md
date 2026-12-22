---
name: multiplayer-development
description: Build and test real-time Socket.IO multiplayer rooms, authoritative game synchronization, invite codes, presence, reconnect tokens, and persisted match history.
---

# Multiplayer Development Skill (Multiplayer Engineer)

## Scope & Real Paths
- Engine room state: `packages/game-engine/src/multiplayer.ts` (`MultiplayerManager`)
- Socket.IO server: `apps/api/src/realtime/socket.ts`
- REST lobby routes: `apps/api/src/app.ts` (`/api/v1/multiplayer/*`)
- Frontend UI: `apps/web/src/pages/MultiplayerPage.tsx`
- Integration test: `tests/api-and-multiplayer.test.ts`

## Architecture Guidelines
- **Zero simulated multiplayer**: never invent fake bots pretending to be human players. Require real authenticated participants (`room.players.length >= 2` for competitive duels).
- **Server-authoritative state**: clients emit intents (`game:action`), and only `@playforge/game-engine` validates moves, updates scores, and emits `game:state`.
- Authenticate Socket.IO handshakes via the HttpOnly session cookie or `handshake.auth.token`.
- Keep reconnect tokens scoped per player (`sanitizeRoom` strips other players' `reconnectToken`).

## Development Workflow
1. Ensure the target game manifest includes `"multiplayer"` in `modes` and handles multiple `playerIds` cleanly.
2. Broadcast personalized `getPublicView(state, socket.data.user.id)` snapshots per socket (never broadcast raw internal state).
3. Persist completed standings and achievements in `db.addMatchHistory`, `db.addLeaderboardEntry`, and `db.incrementProfileStats`.

## Coding Standards
- Handle `disconnect` gracefully by marking `connected: false` (do not immediately delete active match players).
- Increment `logger.metrics.multiplayerDisconnectsTotal` and `multiplayerConnectionsActive` accurately.

## Testing Requirements
- Verify every multiplayer flow with **at least two independent `socket.io-client` instances** against a real HTTP + Socket.IO server in Vitest.

## Completion Checklist
- [ ] Handshake authenticated and reconnect token scoped per user.
- [ ] Personalized public views emitted per socket.
- [ ] Completed match persisted to DB and visible in `/api/v1/multiplayer/matches`.
- [ ] Two-client automated test passes.
