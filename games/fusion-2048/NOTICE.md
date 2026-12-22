# Attribution & License Notice — Fusion 2048

**PLAYFORGE 3.0 GitHub Remix Showcase (`Strategy C — Rebuild`)**

- **Original Reference Project**: `https://github.com/gabrielecirulli/2048`
- **Original Author**: Gabriele Cirulli
- **Pinned Commit SHA**: `478b6ec346e3787f589e4af751378d06ded4cbbc` (2024-10-24)
- **Original License**: MIT License (`Copyright (c) 2014 Gabriele Cirulli`)

## MIT License Text
Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

## PLAYFORGE Enhancements Added in This Rebuild
- Rebuilt in strict TypeScript on the framework-agnostic `@playforge/game-engine` contract (no legacy ES5 globals or IE polyfills).
- Server-authoritative deterministic state using `RulesEngine.createSeededRng(seed)` persisted in SQLite / MongoDB (replaces client `localStorage`).
- Added **Undo Step History** (`undo-history` capability).
- Added **Difficulty Modes**: Easy (`5×5`, target `1024`), Medium (`4×4`, target `2048`), Hard (`4×4`, target `2048`, higher `4`-tile spawn chance).
- Added **SMS/WhatsApp text command support** (`U`, `D`, `L`, `R`, `UNDO`).
- Industrial Gaming Foundry visual tile board & keyboard/touch controls.
