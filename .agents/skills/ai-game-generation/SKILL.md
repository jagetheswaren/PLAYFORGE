---
name: ai-game-generation
description: Develop and maintain PLAYFORGE's server-side Gemini AI Game Creator provider abstraction with strict Zod validation and honest unconfigured behavior.
---

# AI Game Generation Skill (AI Engineer)

## Scope & Real Paths
- Backend service: `apps/api/src/services/aiCreator.ts` (`AiCreatorService`, `@google/genai`)
- API routes: `GET /api/v1/ai/status`, `POST /api/v1/ai/generate`, `GET /api/v1/ai/generations`
- Validation: `packages/game-sdk/src/validation.ts` (`validateGamePackage`)
- Frontend UI: `apps/web/src/pages/AiCreatorPage.tsx`

## Architecture Guidelines
- **Never expose API keys** to `apps/web` — `GEMINI_API_KEY` stays strictly server-side.
- **Never fake AI output**: if `GEMINI_API_KEY` is missing, `GET /api/v1/ai/status` reports `configured: false, provider: "unconfigured"` and `POST /api/v1/ai/generate` returns HTTP `503` with `code: "AI_UNCONFIGURED"`.
- Always pass raw LLM JSON through `validateGamePackage()`. Return HTTP `422` with validation issues if invalid — never auto-publish unvalidated content.
- AI assists content generation only; deterministic game rules stay inside `@playforge/game-engine` and `@playforge/game-sdk`.

## Development Workflow
1. Add structured prompt hints matching the exact Zod schema in `packages/shared`.
2. Request `responseMimeType: "application/json"` from Gemini (`@google/genai`).
3. Parse JSON safely, run `validateGamePackage()`, log generation audit record to `ai_generations`, and return draft for developer review in Game Studio.

## Coding Standards
- Zero `eval()` or code execution of model output.
- Increment `logger.metrics.aiRequestsTotal` on live calls.

## Testing Requirements
- Verify `503 AI_UNCONFIGURED` behavior when key is absent.
- Verify invalid AI JSON / broken node references / script tags are rejected with `422` or `validateGamePackage().valid === false`.

## Completion Checklist
- [ ] Server-side key handling only.
- [ ] Honest unconfigured reporting verified.
- [ ] Strict Zod + structural validation enforced on every response.
- [ ] Draft flows cleanly into Game Studio review before publishing.
