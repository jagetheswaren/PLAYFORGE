# Escape Protocol

Cooperative 3-stage sci-fi escape room built for solo play or 2–4 players synchronized over Socket.IO.

## Stages
1. **Containment Airlock** — Find the `Battery` and `Fuse`, combine them into a `Power Cell`, slot the power cell, and unlock the airlock keypad using the discovered clue.
2. **Biolab Junction** — Read the pressure gauge calibration, toggle the 3 linked valves to the target pattern, and recover the `UV Lens` and `Keycard`.
3. **Core Override** — Combine the `UV Lens` and `Keycard` into an `Access Pass`, scan it at the UV Console, and submit the final override codeword assembled from all three stage fragments.

## Hidden Truth Masking
Lock solutions (`keypadCode`, `valveTarget`, `overrideWord`) are stored exclusively in server state and stripped from `getPublicView()`. Clue text is added to `discoveredClues` only after players inspect or unlock the corresponding object.

## Actions
- `{ type: "inspect", targetId: string }`
- `{ type: "combine", itemA: string, itemB: string }`
- `{ type: "use_item", itemId: string, targetId: string }`
- `{ type: "toggle_valve", index: number }`
- `{ type: "submit_code", lockId: string, code: string }`
- `{ type: "hint" }`
