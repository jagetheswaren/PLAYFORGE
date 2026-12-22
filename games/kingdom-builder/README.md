# Kingdom Builder (`@playforge/game-kingdom-builder`)

Turn-based resource-management strategy game for PLAYFORGE featuring 6 upgradeable buildings, feasts, deterministic seeded kingdom events, and dual victory paths.

## Exports
- `kingdomBuilderManifest`: Game manifest (`slug: "kingdom-builder"`, `category: "strategy"`).
- `kingdomBuilderGame`: `GameDefinition` implementation (`runtime: "kingdom-builder"`).
- Types: `BuildingId`, `ResourceCost`, `BuildingDefinition`, `KingdomResources`, `ResourceDelta`, `EventChoice`, `KingdomEvent`, `BuildingCatalogEntry`, `KingdomBuilderState`, `KingdomBuilderAction`, `KingdomBuilderPublicView`.

## Actions
- `{ type: "build", building: "farm" | "market" | "quarry" | "tavern" | "houses" | "citadel" }`
- `{ type: "resolve_event", choiceIndex: number }`
- `{ type: "end_turn" }`
- `{ type: "feast" }`

## Win / Loss Conditions
- **Win**: Reach Citadel Level 3 with Morale > 20, or survive Turn 16 with Population >= 35 and Morale >= 40.
- **Loss**: Morale <= 0, Population <= 0, or finishing Turn 16 without meeting a victory condition.
