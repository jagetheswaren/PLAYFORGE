# PLAYFORGE 4.0 — Architecture Overview

**Date**: 2026-12-22  
**Base Commit**: `60fb1d94b72f5366a197b3ed370f9a8b629f88bf` (6/6 prior CI runs green)  
**Workspaces**: `22` (`@playforge/shared`, `@playforge/game-engine`, `@playforge/game-sdk`, `classic-hangman` plugin, `16` playable games, `apps/api`, `apps/web`)

## 1. Layer Separation (2D + 3D Without Bloat)

```text
@playforge/shared          Types, Zod schemas, Blueprint v2.0, achievements
        │
@playforge/game-engine     Pure TS (ZERO React, Three.js, Express, DB imports)
        │                  Registry, lifecycle, sessions, scoring, plugins, rooms
@playforge/game-sdk        defineGame, definePlugin, declarative validators
        │
games/nexus-frontier-3d    Server-authoritative 3D world state, height function,
        │                  obstacles, collectibles, relays, NPC missions & collisions
apps/api                   Express + Socket.IO + node:sqlite / MongoDB
        │                  + ProviderVerificationService (/api/v1/providers/verify)
apps/web                   React 18 + Vite (lazy code-split renderers)
  └── NexusFrontier3DRenderer.tsx  Three.js WebGL + GLTFLoader + AnimationMixer
                                   (ONLY downloaded when launching a 3D game!)
```

## 2. Why Pure `three` Instead of R3F + Rapier?

- **Zero React 18 peer conflicts** (added only `three` + `@types/three`, 8 npm packages total).
- **Lean main bundle** — Three.js lives strictly inside the lazy-loaded `NexusFrontier3DRenderer` chunk, keeping every 2D game and Studio screen fast.
- **Deterministic server-authoritative physics** — shared `sampleIslandHeight(x, z)` and circle-circle obstacle collision clamping run identically on server and client, avoiding heavy WASM physics bundles in core API/web.
- **Future upgrade path** — if a future game needs rigid-body stacks/ragdolls, Rapier can be mounted inside a game-specific lazy chunk without touching `@playforge/game-engine`.
