---
name: game-plugin-development
description: Build independent, registerable PLAYFORGE game plugins under packages/game-plugins/* following the GamePlugin contract and preserving SMS/WhatsApp command support.
---

# Game Plugin Development Skill (Plugin Engineer)

## Scope & Real Paths
- Reference plugin: `packages/game-plugins/classic-hangman/`
- Registration host: `apps/api/src/app.ts` (`engine.plugins.registerPlugin(...)`)
- Discovery endpoint: `GET /api/v1/plugins`
- Heritage attribution: `NOTICE.md` (`VladimirMikulic/sms-gaming`)

## Architecture Guidelines
- A plugin must work solely through `@playforge/game-engine`, `@playforge/game-sdk`, and `@playforge/shared` — zero modifications to core engine internals.
- Always set `manifest.isPlugin = true` (done automatically by `PluginManager.registerPlugin`).
- Implement `getAvailableCommands()` and `parseTextCommand()` whenever the game fits text/SMS/WhatsApp play, adding `"sms-commands"` to `manifest.capabilities`.

## Development Workflow
1. Create `packages/game-plugins/<slug>/` with `package.json` (`"0.1.0"` workspace deps), `tsconfig.json`, and `src/index.ts`.
2. Export a `definePlugin({ pluginId, name, version, description, author, games: [...] })` object.
3. Add workspace build entry to root `package.json` `build:packages`.
4. Register the plugin in `createPlayforgeEngine()` inside `apps/api/src/app.ts`.

## Coding Standards
- Reverse-namespace `pluginId` (e.g., `playforge.<slug>`).
- Keep hidden answers out of `getPublicView()` until solved or failed.

## Testing Requirements
- Verify registration via `engine.plugins.listPlugins()` and `engine.registry.get(slug)`.
- Verify both direct action play and SMS text-command play (including Messaging Bridge sandbox).

## Completion Checklist
- [ ] Plugin runs independently with zero core engine edits.
- [ ] Secret state masked before game end.
- [ ] Registered in `apps/api/src/app.ts` and root `build:packages`.
- [ ] Automated test passes via `npm test`.
