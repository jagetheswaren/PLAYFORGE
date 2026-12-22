---
name: game-sdk-development
description: Build and harden @playforge/game-sdk helpers (defineGame, definePlugin, validateGamePackage, Studio templates, and safe declarative runtime compilers) without arbitrary code execution.
---

# Game SDK Development Skill (SDK Engineer)

## Scope & Real Paths
- `packages/game-sdk/src/index.ts` — `defineGame`, `definePlugin`, `compileDeclarativeGame`
- `packages/game-sdk/src/validation.ts` — `validateGamePackage`, `STUDIO_TEMPLATES`
- Shared schemas: `packages/shared/src/index.ts` (`DeclarativeGamePackageSchema`)

## Architecture Guidelines
- All user-submitted (Studio) and AI-generated game packages MUST be **declarative JSON**, strictly validated by Zod + structural graph checks (`validateGamePackage`).
- **Strictly prohibited**: `eval()`, `new Function()`, dynamic `import()` of user content, or unsanitized HTML/script markup.
- Every template added to `STUDIO_TEMPLATES` must compile via `compileDeclarativeGame()` into a fully playable `GameDefinition` runnable in browser **and** (where appropriate) SMS/WhatsApp commands.

## Development Workflow
1. Define the strict Zod schema in `packages/shared/src/index.ts`.
2. Add structural integrity checks in `packages/game-sdk/src/validation.ts` (duplicate IDs, missing refs, unreachable nodes, bounds checks, script pattern scan).
3. Implement deterministic runtime compilation in `packages/game-sdk/src/index.ts`.
4. Add a clean starter template to `STUDIO_TEMPLATES` and verify via tests.

## Coding Standards
- Return structured `ValidationIssue[]` with `path`, `message`, and `severity` (`error` | `warning`).
- Never swallow validation errors silently; block preview/publishing when any `error` exists.

## Testing Requirements
- Test both valid template compilation AND invalid/malicious inputs (`<script>`, orphan links, out-of-range indices) in `tests/engine-and-games.test.ts`.
- Run `npm run build -w @playforge/game-sdk && npm test`.

## Completion Checklist
- [ ] Strict Zod + structural validation implemented.
- [ ] Zero executable code paths from user/AI input.
- [ ] Starter template passes `validateGamePackage()` and runs a full session.
- [ ] Negative security test verifies unsafe markup is rejected.
