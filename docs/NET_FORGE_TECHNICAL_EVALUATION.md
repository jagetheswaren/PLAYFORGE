# Net Forge (`netnetdev/net-forge`) — Technical Evaluation Report

**Audit Date**: 2026-12-22  
**Repository**: https://github.com/netnetdev/net-forge  
**Pinned Commit SHA**: `243b7cd59852a70725d7393c2864e59e657a927c` (`main`, pushed `2026-10-27`)  
**Stars / Forks / Size**: `8★` / `3 forks` / `16.93 MB` (`archived: false`)  
**License**: `MIT` (`Copyright (c) 2026 NetNet Capital Management`) + 28,601-byte `NOTICE`  
**Inspection Method**: Live GitHub API inspection of root tree, `package.json`, `@netforge/engine-sim/package.json`, `@netforge/engine/package.json`, `LICENSE`, `NOTICE`, `llms.txt`, and `SECURITY.md` (zero untrusted upstream code executed locally).

---

## 1. Architecture & Package Map

Net Forge is a **pnpm (`pnpm@10.33.2`) monorepo** with 20 packages designed for AI-assisted multiplayer game authoring:

| Layer | Packages | Purpose |
|---|---|---|
| Core Simulation | `@netforge/engine-sim` (`v0.2.0`) | Shared client/server fixed-tick deterministic sim (`bitecs@0.4.0` ECS + `@dimforge/rapier3d-deterministic-compat@0.21.0`) |
| Client Engine | `@netforge/engine` (`v0.2.0`) | Typed declarative game API, Three.js WebGPU/WebGL2 renderer (`three@0.186.1`), `@colyseus/sdk@0.18.5` netcode, `nipplejs` touch controls |
| Tooling | `create-netforge`, `kit-play`, `kit`, `mcp`, `netforge` | Local room host (`127.0.0.1:4663`), headless playtest runner, MCP server |
| Assets | `asset-library`, `asset-library-files` | Curated CC0 1.0 optimized packs (Quaternius, Kenney) |
| Templates (10) | `template-{survivor,arena,tower,dungeon,idle,platformer,cards,collector,racer,party}` | Complete starter games using declarative `src/game.ts` |
| Agent Skills | `skills/netforge-{add-content,create-game,play-locally,playtest}` | Coding-agent instructions |

## 2. Dependency & Compatibility Matrix vs PLAYFORGE

| Concern | Net Forge | PLAYFORGE | Compatibility |
|---|---|---|---|
| Package manager | `pnpm@10.33.2` + `workspace:*` | `npm` workspaces (`"0.1.0"`) | **Incompatible directly** (breaks `npm ci`) |
| Validation | `zod@4.4.3` | `zod@^3.24.2` | **Breaking major mismatch** |
| Multiplayer | `@colyseus/sdk@0.18.5` | `socket.io@^4.8.1` | **Different transport layer** |
| Physics / ECS | `bitecs@0.4.0` + `rapier3d-deterministic-compat@0.21.0` | Pure TS deterministic reducers | Optional heavy WASM dep |
| Renderer | `three@0.186.1` (WebGPU/WebGL2) | React + Canvas2D + CSS | Great future 3D opt-in, heavy for core bundle |
| Node runtime | `>=22` | `>=22.5` (`node:sqlite`) | Compatible |

## 3. License, Asset Rights & Security Findings

- **Root License**: Clean `MIT` license (`Copyright (c) 2026 NetNet Capital Management`).
- **Asset Attribution (`NOTICE`)**: Upstream runs `scripts/license-gate.mjs` on prepublish and documents bundled CC0 1.0 packs (Quaternius GLBs from Poly Pizza, Kenney asset packs). *Note*: even for CC0 assets, verify any individual asset manifest before redistributing.
- **Security Posture (`SECURITY.md`)**:
  - `kit play` runs a game's JS locally with the user's OS permissions.
  - `netforge_validate_game` / `netforge_run_playtest` use Node's permission model with **network still enabled** — upstream explicitly states *"it is a guard rail, not a VM."*
  - **Rule for PLAYFORGE**: Never invoke `kit-play`, `netforge`, or `@netforge/mcp` inside PLAYFORGE's Express API process.

## 4. Compatibility Classification & Adopted Strategy

- **Classification**: `IMPORTABLE_WITH_ADAPTATION` (high architectural value, incompatible direct workspace/dep drop-in).
- **Selected Strategy**: **Strategy C — Architectural Reference & Native Rebuild**.
- **What we adopt in `NEXUS FRONTIER` (`games/nexus-frontier`)**:
  1. Single declarative world & rules module (`src/index.ts`) implementing deterministic fixed-tick simulation shared across single-player, Socket.IO multiplayer, and SMS/WhatsApp.
  2. Authoritative server state + compact player input commands (`move`, `gather`, `build`, `talk`, `advance_event`, `paint_tile`, `import_island`).
  3. Bounded fog-of-war snapshot projection (`getPublicView()` masks unexplored tiles while exposing shared built structures).
  4. Touch-friendly directional input + deterministic NPC/mission loop ready for headless Vitest playtesting.
- **What we deliberately skip**: `pnpm`/`workspace:*`, `zod@4`, `@colyseus/sdk`, `three@0.186.1`, and `rapier3d` WASM in core API packages, preserving PLAYFORGE's lean npm workspace build and Socket.IO transport.
