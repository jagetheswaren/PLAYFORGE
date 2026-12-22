# Pixel Quest (`@playforge/game-pixel-quest`)

Seeded procedural 2D tile-world adventure for PLAYFORGE with server-side fog of war, BFS-verified connectivity, Elder NPC guidance, and SMS command support.

## Exports
- `pixelQuestManifest`: Game manifest (`slug: "pixel-quest"`, `category: "adventure"`).
- `pixelQuestGame`: `GameDefinition` implementation (`runtime: "pixel-quest"`).
- Types: `PixelQuestTile`, `PixelQuestVisibleTile`, `PixelQuestDirection`, `PixelQuestState`, `PixelQuestAction`, `PixelQuestPublicView`.

## Difficulty Scaling
| Difficulty | Grid | Relics Required | Max HP | Hazard Damage |
| --- | --- | --- | --- | --- |
| `easy` | 9x9 | 1 | 100 | 15 |
| `medium` | 11x11 | 2 | 90 | 20 |
| `hard` | 13x13 | 3 | 80 | 25 |

## Actions & SMS Commands
- `{ type: "move", dir: "N" | "S" | "E" | "W" }` (SMS: `N`, `S`, `E`, `W`)
- `{ type: "interact" }` (SMS: `INTERACT`)
- SMS: `STATUS`
