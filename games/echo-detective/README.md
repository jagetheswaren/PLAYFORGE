# Echo Detective (`@playforge/game-echo-detective`)

Timeline reconstruction and contradiction-analysis mystery game for PLAYFORGE with 3 handcrafted cases (`easy`, `medium`, `hard`) and strict server-side hidden-truth protection.

## Exports
- `echoDetectiveManifest`: Game manifest (`slug: "echo-detective"`, `category: "mystery"`).
- `echoDetectiveGame`: `GameDefinition` implementation (`runtime: "echo-detective"`).
- Types: `DetectiveSuspect`, `WitnessStatement`, `EvidenceCard`, `TimelineEventPublic`, `RevealedCaseSolution`, `EchoDetectiveState`, `EchoDetectiveAction`, `EchoDetectivePublicView`.

## Actions
- `{ type: "flag_contradiction", statementId: string }`
- `{ type: "move_timeline_event", eventId: string, direction: "up" | "down" }`
- `{ type: "set_timeline", order: string[] }`
- `{ type: "accuse", suspectId: string }`
- `{ type: "hint" }` (-35 pts per revealed lead)
- `{ type: "submit_case" }`

## Hidden Truth Protection
`culpritId`, `contradictionStatementId`, `correctTimelineOrder`, and event timestamps are never included in `getPublicView()` until `solved` or `failed` is `true`.
