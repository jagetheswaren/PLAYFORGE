# PLAYFORGE NEXUS (`nexus-arena`)

Unified three-pillar game mixing **DreamLevel**, **CodeArena**, and **WatchParty Arena** on a single validated declarative level schema inside `@playforge/game-engine`.

## Modes
- **DreamLevel**: Seeded biome level generation (`solar-ruins`, `crystal-caverns`, `cyber-foundry`, `frost-spire`), interactive tile editing, validated JSON import/export, and portal escape gameplay.
- **CodeArena**: Safe deterministic bot-programming duel (zero arbitrary code execution) pitting your opcode queue against 3 rival AI bots (`greedy-seeker`, `cautious-guard`, `blitz-runner`) with full tick-by-tick replay traces.
- **WatchParty Arena**: Shared real-time Socket.IO multiplayer blitz where 2–8 players race to claim energy gems and center beacons.

## SMS / WhatsApp Commands
- `N` / `S` / `E` / `W` — Move on the active arena grid
- `MODE DREAM` / `MODE CODE` / `MODE PARTY` — Switch arena mode
- `RUN` — Execute queued CodeArena bot program
- `NEW` — Regenerate procedural arena
