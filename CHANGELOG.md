# Changelog

All notable changes to PLAYFORGE are documented in this file.

## [0.1.0] — 2026-12-22

### Added — PLAYFORGE 3.0 (GitHub Game Remix Engine & Repository Integration)
- **Live GitHub Game Discovery & Analysis** (`apps/api/src/services/githubRemix.ts`, `apps/api/src/routes/github.ts`):
  - `GET /api/v1/github/search` — live GitHub repository search with language, license, engine, and sort filters.
  - `GET /api/v1/github/analyze/:owner/:repo` — pinned commit SHA lookup, root file inspection, SPDX license eligibility check, and `package.json` install-script security audit.
  - `GET /api/v1/github/provenance` — returns verified provenance records for remixed games.
- **Flagship Open-Source Remix: `fusion-2048`** (`games/fusion-2048`):
  - Rebuilt strictly in TypeScript onto `@playforge/game-engine` from MIT-licensed `gabrielecirulli/2048` (pinned commit `478b6ec346e3787f589e4af751378d06ded4cbbc`).
  - Adds deterministic seeded RNG, Undo history (15 steps), 3 difficulty modes (`5×5` Easy/1024, `4×4` Medium/2048, Hard 25% 4-spawn), persistent DB save/resume, SMS/WhatsApp commands (`U/D/L/R/UNDO`), and full MIT attribution (`NOTICE.md`, `PROVENANCE.json`, UI panel).
- **GitHub Game Explorer UI** (`/remix` — `apps/web/src/pages/GitHubRemixPage.tsx`) and lazy-loaded `Fusion2048Renderer.tsx`.
- **Mandatory License & Security Policy**: `docs/GAME_IMPORT_LICENSE_POLICY.md`.
- **Repository Governance**: `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, issue & PR templates, upgraded CI workflow with `eval`/secret guard.

### Added — PLAYFORGE 2.0 (AI Game Studio & Creator Ecosystem)
- Declarative Game Blueprint v2.0 & safe deterministic runtime compiler (`packages/shared/src/blueprint.ts`, `packages/game-sdk/src/blueprint.ts`).
- 10-provider Marketplace (`apps/api/src/services/providers.ts`) with honest unconfigured states.
- Full SQLite/MongoDB repository parity for `gdd_documents`, `project_blueprints`, `blueprint_versions`, and `project_assets`.
- Visual Game Studio 2.0 workspace (`StudioPage.tsx`, `StudioSubViews.tsx`), Web Audio 4-bus procedural synth + Canvas Particle VFX (`audioVfx.tsx`), lazy `BlueprintRenderer.tsx`.
- 15 additional specialized workspace skills (**30/30** in `.agents/skills/`).

### Added — Industrial Gaming Foundry Redesign & Wave 2 (All 9 Games)
- Matte graphite + warm amber + brushed teal visual identity with 13 custom painted 16:9 covers and code-split game renderers.
- Wave 2 games: `brain-circuit`, `timeloop`, `code-dungeon`, `pixel-quest`, `kingdom-builder`, `echo-detective`, `escape-protocol`, `infinite-cards`, `quiz-arena`.

### Added — Foundation & Wave 1
- Independent `@playforge/game-engine` and `@playforge/game-sdk`.
- Wave 1 games: `storyverse`, `mystery-grid`, `word-wars`, plus `classic-hangman` heritage plugin honoring MIT `VladimirMikulic/sms-gaming`.
- Dual DB adapters (`node:sqlite` + MongoDB), `scrypt` auth, HttpOnly sessions, Socket.IO multiplayer, Messaging Bridge, SQLite online backup script.
