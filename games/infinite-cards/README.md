# Infinite Cards

Single-player turn-based deck-building card battler against the deterministic **Aegis-9 Automaton (AI Opponent)**.

## Features
- 12 distinct cards (`Strike`, `Shield`, `Plasma Bolt`, `Overclock`, `Cryo Ward`, `Nano Mend`, `Data Spike`, `EMP Burst`, `Surge Draw`, `Mirror Core`, `Kinetic Slam`, `Nova Reactor`) with damage, block, draw, heal, energy gain, rarity, and combo effects.
- Customize a 10-card deck from the collection before/between matches or jump straight into battle with the balanced starter deck.
- Real draw pile, hand, discard pile, per-turn block reset, energy management, and seeded discard-to-draw reshuffling.
- Telegraphed enemy intents (`attack`, `defend`, `charge`).
- Explicitly labeled as a deterministic in-game AI opponent (never fake multiplayer).

## Hidden State Masking
`drawPile` order is stored strictly inside server state and masked in `getPublicView()` — only `drawCount` is exposed to the player.

## Actions
- `{ type: "play_card", cardInstanceId: string }`
- `{ type: "end_turn" }`
- `{ type: "toggle_draft_card", cardId: string }`
- `{ type: "start_match" }`
