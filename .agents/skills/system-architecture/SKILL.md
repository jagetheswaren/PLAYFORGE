---
name: system-architecture
description: Maintain PLAYFORGE monorepo architecture, npm workspace boundaries, strict TypeScript configuration, and transport-independent engine layering.
---

# System Architecture Skill (Chief Architect)

## Scope & Real Paths
- Root workspace config: `package.json`, `tsconfig.base.json`, `vitest.config.ts`
- Core layers: `packages/shared` → `packages/game-engine` → `packages/game-sdk` → `games/*` & `packages/game-plugins/*` → `apps/api` → `apps/web`
- Reference docs: `docs/ARCHITECTURE.md`, `docs/INTEGRATION_MAP.md`, `docs/AGENT_TEAM.md`

## Architecture Guidelines
- Maintain **strict unidirectional dependencies**: `shared` imports nothing internal; `game-engine` imports only `shared`; games/plugins import `game-engine`, `game-sdk`, and `shared`; `apps/api` orchestrates engine + DB + transports; `apps/web` consumes HTTP/Socket.IO contracts only.
- Always use explicit npm version strings (`"0.1.0"`) between workspaces — never pnpm `workspace:*`.
- Keep backend as a **modular monolith** rather than prematurely splitting microservices.
- Prefer one shared contract (`GameDefinition`) across Web, Socket.IO, and Messaging Bridge.

## Development Workflow
1. Confirm which layer owns the new responsibility before editing any file.
2. Update `packages/shared` first when introducing cross-layer types or Zod schemas.
3. Wire build order into root `package.json` `build:packages` whenever adding a new package or game.
4. Document meaningful boundary changes in `docs/ARCHITECTURE.md`.

## Coding Standards
- Strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`, ESM `NodeNext` `.js` relative imports in Node packages).
- Zero circular dependencies between workspace packages.
- Keep `packages/game-engine` free of DOM, React, Express, Socket.IO, or DB imports.

## Testing Requirements
- `npm run build` across all workspaces compiles cleanly.
- `npm test` verifies cross-layer integration remains intact.

## Completion Checklist
- [ ] Dependency direction respected (no engine ↔ transport leaks).
- [ ] Root `build:packages` includes any new workspace package.
- [ ] `docs/ARCHITECTURE.md` updated if boundaries changed.
- [ ] `npm run build && npm test` passes.
