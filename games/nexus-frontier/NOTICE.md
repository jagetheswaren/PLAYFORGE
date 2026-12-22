# PLAYFORGE NEXUS FRONTIER — Attribution & Architectural Reference Notice

**Original Game Code**: Copyright (c) 2026 PLAYFORGE Contributors (MIT License).

## Architectural Reference

`NEXUS FRONTIER` adopts architectural patterns (deterministic shared simulation, fixed-step authoritative updates, declarative single-module game rules, and delta input commands) studied from:

- **Net Forge** (`netnetdev/net-forge`)
  - URL: https://github.com/netnetdev/net-forge
  - Pinned Commit SHA: `243b7cd59852a70725d7393c2864e59e657a927c`
  - License: MIT (`Copyright (c) 2026 NetNet Capital Management`)
  - Evaluation Report: [docs/NET_FORGE_TECHNICAL_EVALUATION.md](../../docs/NET_FORGE_TECHNICAL_EVALUATION.md)

**No source files, 3D models, textures, or audio were copied from Net Forge**; all `NEXUS FRONTIER` mechanics, world generation, NPC logic, missions, UI renderer, and artwork are original PLAYFORGE implementations running on `@playforge/game-engine` and Socket.IO.
