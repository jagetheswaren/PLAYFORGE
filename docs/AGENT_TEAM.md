# PLAYFORGE — Development Skill Matrix & Specialist Agent Team

This document maps the 14 specialist agent roles and **30 reusable workspace skills** directly onto the **PLAYFORGE** monorepo (`c:\Users\jaget\Desktop\G-project`).

## 1.5 PLAYFORGE 2.0 Creator Ecosystem Skills (15 Added)
`game-design-document`, `ai-game-blueprint`, `visual-asset-pipeline`, `character-art-direction`, `animation-engineering`, `visual-effects-engineering`, `game-audio-engineering`, `visual-game-editor`, `node-graph-engineering`, `game-preview-testing`, `game-publishing-workflow`, `provider-integration-engineering`, `asset-library-management`, `game-performance-optimization`, `game-accessibility` (all under `.agents/skills/*/SKILL.md`).

## 1. Core Engineering Priorities

| Skill | Workspace Skill | Primary Monorepo Paths | Priority |
|---|---|---|---|
| System Architecture | `.agents/skills/system-architecture/` | `package.json`, `tsconfig.base.json`, `docs/ARCHITECTURE.md` | Critical |
| Game Engine Engineering | `.agents/skills/game-engine-development/` | `packages/game-engine/src/` | Critical |
| Game SDK Engineering | `.agents/skills/game-sdk-development/` | `packages/game-sdk/src/` | Critical |
| Plugin Engineering | `.agents/skills/game-plugin-development/` | `packages/game-plugins/*` | High |
| Game Mechanics Design | `.agents/skills/game-mechanics-design/` | `games/*` | High |
| Full-Stack / Frontend | `.agents/skills/frontend-development/` | `apps/web/src/` | Critical |
| Backend / APIs | `.agents/skills/backend-development/` | `apps/api/src/` | Critical |
| Database Engineering | `.agents/skills/database-engineering/` | `apps/api/src/db/`, `apps/api/scripts/backup.ts` | High |
| Multiplayer Engineering | `.agents/skills/multiplayer-development/` | `apps/api/src/realtime/socket.ts`, `packages/game-engine/src/multiplayer.ts` | High |
| AI Engineering | `.agents/skills/ai-game-generation/` | `apps/api/src/services/aiCreator.ts`, `apps/web/src/pages/AiCreatorPage.tsx` | High |
| Security Auditing | `.agents/skills/security-auditing/` | `apps/api/src/auth/`, `packages/game-sdk/src/validation.ts`, `apps/api/src/services/messaging.ts` | Critical |
| Automated Testing | `.agents/skills/automated-testing/` | `tests/`, `vitest.config.ts` | High |
| Performance Optimization | `.agents/skills/performance-optimization/` | `apps/web/vite.config.ts`, `apps/api/src/db/` | Medium |
| Deployment Automation | `.agents/skills/deployment-automation/` | `.github/workflows/ci.yml`, `apps/api/Dockerfile`, `apps/web/vercel.json` | Medium |
| Documentation | `.agents/skills/documentation/` | `docs/`, `README.md`, `NOTICE.md` | Medium |

## 2. Specialist Agent Team (14 Roles)

| # | Agent Role | Primary Skill(s) | Key Responsibilities |
|---|---|---|---|
| 01 | **Chief Architect** | `system-architecture` | Enforces package boundaries, monorepo dependency graph, ADRs, and prevents coupling between engine and transports. |
| 02 | **Engine Architect** | `game-engine-development` | Evolves `PlayforgeEngine`, lifecycle, state history, rules, scoring, achievements, and session snapshots. |
| 03 | **SDK Engineer** | `game-sdk-development` | Maintains `defineGame`, `definePlugin`, `validateGamePackage`, Studio templates, and safe declarative runtimes. |
| 04 | **Plugin Engineer** | `game-plugin-development` | Builds independent plugins like `classic-hangman` and verifies SMS/WhatsApp command parity. |
| 05 | **Frontend Engineer** | `frontend-development` | Builds Futuristic Gaming Lab screens, bespoke game renderers, responsive PWA layouts, and Framer Motion transitions. |
| 06 | **Backend Engineer** | `backend-development` | Maintains versioned `/api/v1` Express routes, auth middleware, Studio moderation, Messaging Bridge, and error handling. |
| 07 | **Multiplayer Engineer** | `multiplayer-development` | Owns Socket.IO room lifecycle, server-authoritative turns, reconnect tokens, and 2-client integration tests. |
| 08 | **AI Engineer** | `ai-game-generation` | Maintains `@google/genai` provider abstraction, strict Zod output validation, and honest unconfigured guards. |
| 09 | **Database Engineer** | `database-engineering` | Keeps `SqliteDatabase` (`node:sqlite`) and `MongoDatabase` (`mongodb`) repository parity, indexes, and backups. |
| 10 | **Game Designer** | `game-mechanics-design` | Designs balanced scoring, difficulty curves, unique mechanics, and win/loss rules across Wave 1 & Wave 2 games. |
| 11 | **QA Engineer** | `automated-testing` | Owns Vitest unit/integration suites, 2-client Socket.IO tests, and future Playwright E2E coverage. |
| 12 | **Security Engineer** | `security-auditing` | Audits auth/RBAC, package sanitization, Twilio HMAC validation, hidden-state masking, CORS, and rate limits. |
| 13 | **DevOps Engineer** | `deployment-automation` | Maintains GitHub Actions CI, Dockerfiles, Vercel/Render config, and backup/recovery automation. |
| 14 | **Documentation Engineer** | `documentation` | Keeps `ARCHITECTURE.md`, `API.md`, `DATABASE_SCHEMA.md`, `INTEGRATION_MAP.md`, and `NOTICE.md` accurate. |

## 3. Wave 2 Advanced Game Skill Mapping (All 9 Implemented & Verified)

| Wave 2 Game | Specialized Engineering Skill | Engine Capability Reused / Added | Status |
|---|---|---|---|
| **Brain Circuit** | Memory & Pattern Algorithms | `RulesEngine` seeded RNG, timed rounds, recall phase secret stripping | **Implemented & Tested** |
| **TimeLoop** | State History & Rule Mutation | `SessionManager` undo/history stack, deterministic loop echoes | **Implemented & Tested** |
| **Code Dungeon** | Sandboxed Interpreters | Safe recursive-descent VM (`80`-step cap, zero `eval()`) | **Implemented & Tested** |
| **Pixel Quest** | Procedural World Generation | Seeded BFS-verified tile world, fog-of-war in `getPublicView()`, SMS hooks | **Implemented & Tested** |
| **Kingdom Builder** | Turn-Based Strategy Systems | Resource ledger, seeded hidden event deck, win/loss thresholds | **Implemented & Tested** |
| **Echo Detective** | Timeline & Evidence Systems | Witness contradiction detection, chronological timeline ordering | **Implemented & Tested** |
| **Escape Protocol** | Escape Room Mechanics | Co-op Socket.IO room sync, item combining, hidden lock secrets | **Implemented & Tested** |
| **Infinite Cards** | Deck-Building Algorithms | Seeded shuffle, draw/hand/discard piles, hidden `drawPile` | **Implemented & Tested** |
| **Quiz Arena** | Tournament Systems | Live Socket.IO rounds, 32-question bank, hidden `correctIndex` until reveal | **Implemented & Tested** |

## 4. Safe Multi-Agent Coordination Protocol
1. Never let two agents edit the same package's `src/` or `apps/api/src/app.ts` simultaneously.
2. Assign each Wave 2 game to its own isolated directory under `games/<slug>/` with its own unit tests.
3. Integrate new games into `apps/api/src/app.ts` and `apps/web/src/components/GameRenderers.tsx` only after the game package passes `npm run build` and `npm test`.
4. Always preserve `VladimirMikulic/sms-gaming` MIT attribution in `LICENSE` and `NOTICE.md`.
