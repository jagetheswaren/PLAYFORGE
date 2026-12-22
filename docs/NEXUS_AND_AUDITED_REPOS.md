# PLAYFORGE NEXUS — Unified Blueprint & Live-Audited GitHub Repo Guide

**Audit Date**: 2026-12-22 (live via `gh api repos/<owner>/<repo>`)

## 1. The Unified Concept: PLAYFORGE NEXUS

Instead of choosing between **DreamLevel**, **CodeArena**, and **WatchParty Arena**, PLAYFORGE mixes all three into one shared game package ([games/nexus-arena](../games/nexus-arena)) running on a single Zod-validated level schema inside `@playforge/game-engine`:

1. **DreamLevel** — Seeded procedural biome generator (`solar-ruins`, `crystal-caverns`, `cyber-foundry`, `frost-spire`), live tile painter, and validated JSON import/export.
2. **CodeArena** — Safe deterministic bot-programming duel (zero `eval()`, zero `new Function()`) pitting your queued opcodes (`MOVE_*`, `SEEK_GEM`, `SEEK_BEACON`, `SHIELD`, `DASH_*`, `REPEAT_2`) against 3 AI rival strategies (`cautious-guard`, `greedy-seeker`, `blitz-runner`) with tick-by-tick replay traces.
3. **WatchParty Arena** — Live Socket.IO multiplayer mini-arena (2–8 players) competing across 3 rounds for Gems and the Center Beacon with persistent standings.

## 2. Live-Audited GitHub Game Repository List (20 Repos)

> **Important License Finding**: Live GitHub API inspection disproved several third-party claims of "MIT" licensing — repos returning `NONE`, `NOASSERTION`, `GPL-3.0`, or `404` are clearly flagged below so you never violate license terms or hackathon reuse rules.

### A. Verified `MIT` Repositories (10 Eligible Candidates)

| Repository | ★ | Lang | Size | Pinned SHA | Pushed | How to Redev Inside PLAYFORGE |
|---|---:|---|---:|---|---|---|
| [gabrielecirulli/2048](https://github.com/gabrielecirulli/2048) | 13,543 | JS | 0.6 MB | `478b6ec` | 2024-10-24 | **DONE** — Rebuilt as `games/fusion-2048` w/ Undo, 5×5 & SMS |
| [phaserjs/phaser](https://github.com/phaserjs/phaser) | 41,120 | JS | 487.6 MB | `f23171b` | 2026-12-10 | Optional 2D WebGL/Canvas adapter (**do not** reuse example art/audio) |
| [digitsensitive/phaser3-typescript](https://github.com/digitsensitive/phaser3-typescript) | 1,030 | TS | 35.6 MB | `05f7c8c` | 2026-05-28 | Reference TS + Phaser 3 scene architecture |
| [MattSurabian/DuckHunt-JS](https://github.com/MattSurabian/DuckHunt-JS) | 642 | JS | 14.6 MB | `5a28db7` | 2026-06-30 | Study level creator JSON & wave timing for DreamLevel |
| [netnetdev/net-forge](https://github.com/netnetdev/net-forge) | 8 | TS | 16.9 MB | `243b7cd` | 2026-10-27 | Top pick for 3D Three.js/Rapier WatchParty Arena templates |
| [mattiaa95/realmforge](https://github.com/mattiaa95/realmforge) | 7 | Rust | 0.4 MB | `74d35fd` | 2026-04-11 | Isometric chunk syncing & multiplayer trading patterns |
| [TorresjDev/TS-Phaser-Game-Jumper](https://github.com/TorresjDev/TS-Phaser-Game-Jumper) | 5 | TS | 8.3 MB | `d2b3db2` | 2026-12-20 | Active TS Phaser platformer — adapt into DreamLevel side-scroller |
| [npmiaman/game-forge](https://github.com/npmiaman/game-forge) | 3 | TS | 1.8 GB | `2b25427` | 2026-10-15 | Inspect headless playtesting patterns (too large to clone whole) |
| [opd-ai/venture](https://github.com/opd-ai/venture) | 3 | Go | 542.4 MB | `3e30823` | 2026-07-31 | Study procedural co-op RPG quest/NPC architecture |
| [r4nd3l/Platformer](https://github.com/r4nd3l/Platformer) | 0 | JS | 0.7 MB | `83779ee` | 2026-06-06 | Compact co-op platformer race candidate for WatchParty |

### B. Curated Discovery Catalogues (4 Repos)

| Catalogue | ★ | SPDX License | Status | Notes |
|---|---:|---|---|---|
| [bobeff/open-source-games](https://github.com/bobeff/open-source-games) | 19,158 | `CC0-1.0` | Active | Public-domain curated master list |
| [radek-sprta/awesome-game-remakes](https://github.com/radek-sprta/awesome-game-remakes) | 1,660 | `CC-BY-SA-4.0` | Active | Credit index if republished |
| [leereilly/games](https://github.com/leereilly/games) | 25,036 | `NONE` | **Archived** | Read-only historical list |
| [OpenSourceVideoGames/list](https://github.com/OpenSourceVideoGames/list) | 69 | `NONE` | Active | Active browser/jam/edu list |

### C. Flagged / Blocked Repositories (6 Repos — Do Not Import Without Legal Clearance)

| Repository | ★ | Actual API License | Finding |
|---|---:|---|---|
| [SihanXU/openworld](https://github.com/SihanXU/openworld) | 142 | `NOASSERTION` | Custom/ambiguous license + 730 MB — manual review required |
| [ellisonleao/clumsy-bird](https://github.com/ellisonleao/clumsy-bird) | 1,638 | `GPL-3.0` | Archived + copyleft GPL-3.0 |
| [abacchi00/elowen](https://github.com/abacchi00/elowen) | 1 | `NONE` | Claimed MIT in external summaries, **no SPDX license on GitHub** |
| [stellar-flame/browser-game](https://github.com/stellar-flame/browser-game) | 1 | `NONE` | Claimed MIT externally, **no SPDX license & no default-branch SHA** |
| [DarTGTtfd/NUVORA](https://github.com/DarTGTtfd/NUVORA) | 5 | `NONE` | Describes itself as open source, **no formal LICENSE on GitHub** |
| `mipearson/dungeondash` | — | — | **404 NOT FOUND** on live GitHub API |

## 3. Recommended Redevelopment Order

1. **`netnetdev/net-forge`** (MIT, 16.9 MB, TS) → Add a 3D physics WatchParty Arena mini-game adapter.
2. **`TorresjDev/TS-Phaser-Game-Jumper`** (MIT, 8.3 MB, TS) → Build a side-scrolling DreamLevel platformer mode with custom JSON stages.
3. **`MattSurabian/DuckHunt-JS`** (MIT, 14.6 MB, JS) → Port wave timing & custom stage builder concepts with 100% original art/audio.
4. **`r4nd3l/Platformer`** (MIT, 0.7 MB, JS) → Compact co-op race level builder for WatchParty Arena.
