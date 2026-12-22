# PLAYFORGE — Create. Play. Remix.

[![PLAYFORGE CI](https://github.com/jagetheswaren/PLAYFORGE/actions/workflows/ci.yml/badge.svg)](https://github.com/jagetheswaren/PLAYFORGE/actions/workflows/ci.yml)
![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)
![Node.js >= 22.5 LTS](https://img.shields.io/badge/Node.js-%3E%3D22.5%20LTS-4EC4B6.svg)

A modular gaming ecosystem built around an independent, reusable TypeScript game engine, declarative SDK, **AI Game Studio 2.0**, **GitHub Game Remix Engine 3.0**, real-time Socket.IO multiplayer, and an SMS/WhatsApp Messaging Bridge.

- Inspired by [VladimirMikulic/sms-gaming](https://github.com/VladimirMikulic/sms-gaming) (MIT — see [NOTICE.md](./NOTICE.md)).
- Includes open-source remix **Fusion 2048**, rebuilt from [gabrielecirulli/2048](https://github.com/gabrielecirulli/2048) (MIT — see [games/fusion-2048/NOTICE.md](./games/fusion-2048/NOTICE.md)).

## Monorepo Architecture (22 Workspaces)

```text
apps/
  api/          Express + TypeScript + Socket.IO modular monolith (node:sqlite local / MongoDB prod)
  web/          React + Vite + Tailwind + Framer Motion (Industrial Gaming Foundry UI, /studio, /remix, /admin)
packages/
  shared/       Shared TypeScript types, Zod schemas, Game Blueprint v2.0, achievements
  game-engine/  Framework-agnostic core engine (registry, lifecycle, state, scoring, plugins, rooms)
  game-sdk/     defineGame, definePlugin, declarative package validator, Blueprint compiler & templates
  game-plugins/
    classic-hangman/  sms-gaming heritage plugin playable via Browser & SMS/WhatsApp
games/
  # Wave 1 Proof Games
  storyverse/       Branching interactive sci-fi adventure (The Forgotten Observatory)
  mystery-grid/     Logic & clue deduction puzzle (3x3 / 4x4 cases with hidden truth masking)
  word-wars/        Real-time Socket.IO multiplayer vocabulary duel + solo timed sprint
  # Wave 2 Full Expansion (All 9 Games Live)
  brain-circuit/    Memory matrix, sequence recall & pattern recognition
  timeloop/         Turn-based grid puzzle with loop echoes & mutating rules
  code-dungeon/     Safe deterministic command-VM programming puzzles (zero eval)
  pixel-quest/      Seeded procedural 2D exploration with fog of war & SMS commands
  kingdom-builder/  Turn-based strategy balancing Food, Gold, Stone, Morale & events
  echo-detective/   Witness contradiction detection & timeline reconstruction
  escape-protocol/  Solo & co-op Socket.IO multi-stage escape room
  infinite-cards/   Turn-based deck-building card battler vs AI automaton
  quiz-arena/       Live multiplayer trivia tournament + solo category blitz
  # PLAYFORGE 3.0 GitHub Open-Source Remix & Unified NEXUS
  fusion-2048/      Rebuilt from MIT gabrielecirulli/2048 (pinned SHA 478b6ec) w/ Undo, 5×5 & SMS
  nexus-arena/      Unified DreamLevel + CodeArena (zero eval) + WatchParty Arena (2–8p Socket.IO)
  nexus-frontier/   Multiplayer procedural island exploration, construction & NPC missions (ref: net-forge)
  nexus-frontier-3d/  Real-time Three.js 3D island explorer w/ GLTFLoader, AnimationMixer & collisions
docs/               Audit, architecture, API, DB, license policy, Studio, AI & deployment guides
.agents/skills/     30 specialized workspace engineering & game-creation skills
```

## Key Capabilities

- **16 Playable Games + 1 Heritage Plugin**: Every game runs through the same server-authoritative `@playforge/game-engine` contract with strict Zod validation and hidden-state masking.
- **PLAYFORGE 2.0 Game Studio**: Project Explorer, GDD Editor, Visual Blueprint Designer, Asset Studio, Web Audio 4-bus procedural synth, Canvas Particle VFX emitters, live preview, versioning, and admin moderation.
- **PLAYFORGE 3.0 GitHub Game Remix Engine (`/remix`)**: Live GitHub Search API discovery, pinned-SHA repository inspection, automated SPDX license classification, install-script security screening, and provenance tracking (`PROVENANCE.json` + `NOTICE.md`).
- **Real-Time Multiplayer & Messaging Bridge**: Socket.IO rooms with reconnect tokens plus SMS/WhatsApp command support (Twilio HMAC-verified webhook + explicit dev sandbox).

## Quick Start

> **Node.js Runtime**: Local SQLite uses built-in `node:sqlite` (`DatabaseSync`), available in **Node.js 22.5+ LTS** (also tested on Node 25.5.0). Set `MONGODB_URI` in production for MongoDB Atlas.

```bash
npm install
npm run build:packages
npm run dev
```

- **Web App**: `http://localhost:5173`
- **API & Health**: `http://localhost:4000/api/v1/health`
- **GitHub Remix Explorer**: `http://localhost:5173/remix`

## Commands

```bash
npm run typecheck     # Build packages + strict TypeScript check across API & Web
npm test              # Vitest unit, engine, game, API, Blueprint, Remix & multiplayer tests
npm run build         # Full production build across all 19 workspaces
npm run backup:db     # Create a verified SQLite online backup snapshot
npm run clean         # Remove build artifacts across all workspaces
```

## Honest External Integration Status

| Integration | Default (no `.env` keys) | With Credentials |
|---|---|---|
| Local Persistence | **Connected** (`node:sqlite` file) | Set `MONGODB_URI` for MongoDB Atlas |
| Multiplayer | **Connected** (live Socket.IO server) | Same |
| GitHub Discovery | **Live** (public API rate limit) | Optional `GITHUB_TOKEN` for higher rate limits |
| Gemini AI Creator | **Unconfigured** (HTTP `503`; Studio templates work fully) | Set `GEMINI_API_KEY` |
| Image / TTS / Cloud Storage | **Unconfigured** (honest Marketplace status) | Set provider keys in `.env` |
| Twilio SMS/WhatsApp | **Unconfigured** (dev sandbox uses exact same engine) | Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WEBHOOK_URL` |

## Documentation

- [Repository Audit](./docs/REPOSITORY_AUDIT.md)
- [System Architecture](./docs/ARCHITECTURE.md)
- [API & Socket.IO Reference](./docs/API.md)
- [Database Schema](./docs/DATABASE_SCHEMA.md)
- [Game Import License Policy](./docs/GAME_IMPORT_LICENSE_POLICY.md)
- [PLAYFORGE NEXUS & Audited GitHub Repo List](./docs/NEXUS_AND_AUDITED_REPOS.md)
- [Net Forge Technical Evaluation](./docs/NET_FORGE_TECHNICAL_EVALUATION.md)
- [PLAYFORGE 4.0 Architecture & 3D Pipeline](./docs/PLAYFORGE_4_0_ARCHITECTURE.md)
- [Google AI Studio Guide](./docs/GOOGLE_AI_STUDIO_GUIDE.md)
- [Backup & Recovery](./docs/BACKUP_AND_RECOVERY.md)
- [Deployment Guide](./docs/DEPLOYMENT.md)
- [Contributing](./CONTRIBUTING.md) · [Security](./SECURITY.md) · [Changelog](./CHANGELOG.md)
