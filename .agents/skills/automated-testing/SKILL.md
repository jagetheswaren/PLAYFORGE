---
name: automated-testing
description: Write and maintain Vitest unit tests, Supertest API/DB integration tests, two-client Socket.IO multiplayer tests, and Playwright E2E specs for PLAYFORGE.
---

# Automated Testing Skill (QA Engineer)

## Scope & Real Paths
- Vitest config: `vitest.config.ts`
- Engine, SDK & game tests: `tests/engine-and-games.test.ts`
- API, persistence, Studio, messaging & 2-client Socket.IO tests: `tests/api-and-multiplayer.test.ts`
- CI runner: `.github/workflows/ci.yml`

## Architecture Guidelines
- Never fake database state or mock Socket.IO when testing integration workflows — run against real `SqliteDatabase(":memory:")` and real `http.Server` + `socket.io-client` instances.
- Always disconnect sockets and close HTTP servers/DB handles in `afterAll` / `finally` blocks so Vitest exits cleanly.
- Use deterministic seeds (`seed: "..."`) for repeatable game tests.
- Keep test fixtures strictly inside `tests/` — never ship test fixtures inside production endpoints.

## Development Workflow
1. For new games: add unit tests covering win path, loss/rejection path, invalid input, secret masking, and restart.
2. For new API routes: add Supertest tests covering happy path + `400`/`401`/`403` error cases.
3. For multiplayer changes: test with 2+ independent `socket.io-client` sockets.
4. Run `npm test` and verify 0 failures and fast clean exit.

## Testing Commands
```bash
npm test                                  # Run full Vitest suite
npx vitest run tests/engine-and-games.test.ts
npx vitest run tests/api-and-multiplayer.test.ts
npm run typecheck                         # Strict TS verification
```

## Completion Checklist
- [ ] All tests run deterministically with no leaked sockets/handles.
- [ ] Edge cases and negative security assertions covered.
- [ ] `npm test` passes completely before claiming completion.
