---
name: character-art-direction
description: Maintain project-level Visual Bibles (art style, palette, lighting, camera rules, character identities, and typography) across scenes and generated assets.
---
# Character Art Direction Skill
- **Paths**: `packages/shared/src/blueprint.ts` (`VisualBibleSchema`, `GOOGLE_FONTS_LIBRARY`), `apps/web/src/components/studio/StudioSubViews.tsx`.
- **Workflow**: Define palette hex codes, environment/lighting/camera rules, Google Font family, and named character appearances before generating or assigning scene assets.
- **Standards**: Zero mismatched character descriptions across scenes; keep hex colors validated via Zod regex.
- **Test**: `npm run build -w @playforge/web && npm test`.
- **Checklist**: [ ] Palette valid hex [ ] Character specs preserved [ ] Font configured [ ] Assets match style.
