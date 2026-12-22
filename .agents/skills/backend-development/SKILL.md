---
name: backend-development
description: Build and maintain versioned /api/v1 Express routes, auth/RBAC middleware, Studio moderation workflows, Messaging Bridge adapters, structured logging, and centralized error handling in apps/api.
---

# Backend Development Skill (Backend Engineer)

## Scope & Real Paths
- App & routes: `apps/api/src/app.ts`
- Server bootstrap: `apps/api/src/server.ts`
- Env config: `apps/api/src/config/env.ts`
- Auth & sessions: `apps/api/src/auth/index.ts`
- Messaging bridge: `apps/api/src/services/messaging.ts`
- Structured logging & metrics: `apps/api/src/services/logger.ts`

## Architecture Guidelines
- Version all HTTP routes under `/api/v1/*`.
- Always validate request bodies with Zod schemas imported from `@playforge/shared`.
- Remember `@types/express@5` types `req.params.*` as `string | string[]` — always use the `pstr(req, "key")` helper in `app.ts`.
- Route Studio drafts from non-admin users into `pending_review` moderation before mounting into `engine.registry`.
- Keep the Messaging Bridge provider-agnostic (`MessagingService -> PlayforgeEngine`). Gate the dev sandbox behind `ENABLE_MESSAGING_SANDBOX` / non-production env.

## Development Workflow
1. Add/update request & response Zod schemas in `packages/shared/src/index.ts`.
2. Protect mutating and private routes with `requireAuth` or `requireRole("admin")` and verify resource ownership (`authorId === req.user.id` / `playerIds.includes(req.user.id)`).
3. Update `docs/API.md` when adding or changing endpoints.

## Coding Standards
- Emit structured JSON logs via `logger.info/warn/error`; never log passwords, tokens, or secrets.
- Increment `logger.metrics` counters accurately (`apiErrorsTotal`, `sessionFailuresTotal`, `messagingCommandsTotal`).
- Never send stack traces in production error responses.

## Testing Requirements
- Add Supertest integration tests in `tests/api-and-multiplayer.test.ts` covering happy paths, `400` validation errors, `401` unauthenticated, and `403` unauthorized access.

## Completion Checklist
- [ ] Zod validation and auth/ownership checks applied.
- [ ] `npm run build -w @playforge/api` passes cleanly.
- [ ] Integration tests cover new endpoints.
- [ ] `docs/API.md` updated.
