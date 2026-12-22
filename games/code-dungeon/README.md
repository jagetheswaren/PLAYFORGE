# Code Dungeon (`@playforge/game-code-dungeon`)

Four-level programming puzzle executed by a 100% safe, deterministic AST interpreter — zero `eval()`, `new Function()`, or dynamic JS imports.

## Exports
- `codeDungeonManifest`: Game manifest (`slug: "code-dungeon"`, `category: "coding"`)
- `codeDungeonGame`: `GameDefinition` implementation built with `@playforge/game-sdk`
- Types: `CodeDungeonState`, `CodeDungeonAction`, `CodeDungeonPublicView`, `DungeonDir`, `DungeonPoint`, `DungeonPlayer`, `TraceEntry`

## Safe VM Language
- Opcodes: `MOVE`, `LEFT`, `RIGHT`, `COLLECT`, `OPEN`
- Bounded loops: `REPEAT N { ... }` (`1 <= N <= 12`, max nesting depth `3`)
- Conditionals: `IF GEM { ... }`, `IF KEY { ... }`, `IF WALL { ... }`, `IF GATE { ... }`
- Comments: `# ...` or `// ...`
- Hard execution cap: `80` steps per run.

## Actions
- `{ type: "set_program", program: string }`
- `{ type: "run_program", program?: string }`
- `{ type: "next_level" }`
- `{ type: "hint" }`
