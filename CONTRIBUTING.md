# Contributing to PLAYFORGE

Thank you for contributing to **PLAYFORGE**! Before submitting a pull request, please review [AGENTS.md](./AGENTS.md) and [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).

## Core Engineering Rules

1. **Keep `@playforge/game-engine` pure**: Zero imports from React, Express, Socket.IO, SQLite, or MongoDB.
2. **Use explicit npm workspace versions**: Internal workspace dependencies use `"0.1.0"`, never `workspace:*`.
3. **No arbitrary code execution**: Studio and AI-generated games must stay strictly declarative JSON validated by Zod (`validateGamePackage`). Never introduce `eval()`, `new Function()`, or dynamic JS imports on user/AI input.
4. **Honest integrations**: Never fake AI, TTS, storage, or Twilio responses. Return `"unconfigured"` / HTTP `503` when credentials are absent.
5. **Mask hidden state**: Always strip secret game state (solutions, hidden words, opponent hands) inside `getPublicView(state, playerId)`.
6. **Respect open-source licenses**: Any GitHub remix MUST comply with [docs/GAME_IMPORT_LICENSE_POLICY.md](./docs/GAME_IMPORT_LICENSE_POLICY.md), include `NOTICE.md`, and record its pinned commit SHA in `PROVENANCE.json`.

## Development Setup

```bash
npm install
npm run build:packages
npm run dev
```

Requires **Node.js 22.5+ LTS** (built-in `node:sqlite`). No external database or API keys are required for local development.

## Pull Request Checklist

- [ ] `npm run typecheck` passes cleanly
- [ ] `npm test` passes (add unit/integration tests for new mechanics or endpoints)
- [ ] `npm run build` succeeds across all workspaces
- [ ] No `.env`, SQLite DB files, tokens, or secrets committed
- [ ] Documentation updated if API, schema, or game catalog changed
