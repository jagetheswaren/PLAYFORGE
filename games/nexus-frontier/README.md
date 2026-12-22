# NEXUS FRONTIER (`nexus-frontier`)

Multiplayer procedural island exploration, resource gathering, structure construction, autonomous NPC missions, environmental events, and custom-island JSON sharing built on `@playforge/game-engine`.

## Core Loop
1. **Explore** seeded islands (`emerald-atoll`, `amber-mesa`, `obsidian-ridge`, `glacier-reach`) with shared Fog of War.
2. **Gather** `Wood` (forest), `Stone` (quarry), `Energy` (crystal), and `Relics` (relic_site).
3. **Construct** structures (`outpost`, `solar_relay`, `dock`, `workshop`, `beacon`) to expand vision, heal allies, reduce costs, and power the archipelago.
4. **Interact** with patrolling autonomous NPCs (`Quartermaster Vex`, `Cartographer Sol`, `Relic Archivist Nyx`) to claim dynamic missions.
5. **Share** custom islands using Zod-validated JSON import/export (zero code execution).

## Victory Condition
Construct **2 Solar Relays** (`solar_relay`) **and** complete at least **1 NPC Mission** (or build a `beacon` + collect **2 Relics** in cooperative exploration).

## SMS / WhatsApp Commands
- `N` / `S` / `E` / `W` — Move explorer
- `GATHER` — Harvest current tile resource
- `BUILD OUTPOST | RELAY | DOCK | WORKSHOP | BEACON` — Construct structure
- `TALK` — Speak with nearby NPC & accept/turn-in mission
- `EVENT` — Trigger environmental challenge tick
- `NEW` — Generate a new frontier island
