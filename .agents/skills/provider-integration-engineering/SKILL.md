---
name: provider-integration-engineering
description: Build replaceable server-side provider adapters (Gemini, AI Studio, Google Cloud TTS, GCS, Cloudinary, GitHub) with honest connection states in the Marketplace.
---
# Provider Integration Engineering Skill
- **Paths**: `apps/api/src/services/providers.ts`, `apps/api/src/routes/creator.ts` (`/providers`), `apps/web/src/pages/DeveloperHubPage.tsx`.
- **Workflow**: Never hardcode credentials or couple core logic to one vendor. Expose `"connected"`, `"local-active"`, or `"unconfigured"` honestly alongside required env var names.
- **Security**: Keep all provider keys server-side inside `.env`; return HTTP `503` when credentials are absent.
- **Test**: `npx vitest run tests/playforge-2-0.test.ts`.
- **Checklist**: [ ] Zero exposed secrets [ ] Honest status badge [ ] Replaceable adapter pattern.
