# TimeLoop (`@playforge/game-timeloop`)

Turn-based 5x5 temporal puzzle with 3 handcrafted solvable chambers, recorded echo replay, undo history, and deterministic rule mutation between loops.

## Exports
- `timeloopManifest`: Game manifest (`slug: "timeloop"`, `category: "puzzle"`)
- `timeloopGame`: `GameDefinition` implementation built with `@playforge/game-sdk`
- Types: `TimeLoopState`, `TimeLoopAction`, `TimeLoopPublicView`, `TimeLoopDir`, `TimeLoopRule`, `GridPoint`, `TimeLoopSwitch`, `TimeLoopGate`, `TimeLoopBeacon`, `TimeLoopEcho`

## Rule Mutations
- Loop 1: `NORMAL` — Standard `N/S/E/W` movement.
- Loop 2: `ECHO_ACTIVE` — Previous loop replays and holds switches it stands on.
- Loop 3: `INVERTED_CONTROLS` — `N↔S` and `E↔W` are inverted while echoes stay active.
- Loop 4+: `PHASE_WALK` — Walk through locked laser gates freely (echoes still hold switches).

## Actions
- `{ type: "move", dir: "N" | "S" | "E" | "W" }`
- `{ type: "undo" }`
- `{ type: "trigger_loop" }`
- `{ type: "next_level" }`
- `{ type: "reset_level" }`
