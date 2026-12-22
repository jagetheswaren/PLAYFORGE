# PLAYFORGE Agent Guide

Read this before modifying any package in the PLAYFORGE monorepo.

## Core Architecture Rules
1. **Engine Independence**: `packages/game-engine` must have **zero** imports from React, Express, Socket.IO, SQLite, or MongoDB.
2. **npm Workspaces**: Use explicit version strings (`"0.1.0"`) for internal workspace dependencies — never pnpm's `workspace:*` protocol.
3. **No Arbitrary Code Execution**: Studio-created and AI-generated games are strictly declarative JSON validated by Zod (`@playforge/game-sdk` `validateGamePackage`). Never use `eval()`, `new Function()`, or dynamic JS imports on user/AI input.
4. **Honest External Integrations**: Never fake Gemini AI responses, Twilio connections, or simulated multiplayer bots. Surface `"unconfigured"` / HTTP `503` cleanly when credentials are absent.
5. **Hidden Truth Masking**: Always strip secret state (solutions, hidden words, opponent private hands) inside `getPublicView(state, playerId)`.
6. **Verify Before Finishing**: Always run `npm run build` and `npm test` after making changes.

## Detailed Team & Skills Reference
- Specialist agent roles, priorities, and Wave 2 ownership: [docs/AGENT_TEAM.md](./docs/AGENT_TEAM.md)
- Reusable workspace skills: `.agents/skills/*/SKILL.md`
- System architecture: [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
