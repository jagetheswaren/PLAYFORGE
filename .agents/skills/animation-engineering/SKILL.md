---
name: animation-engineering
description: Build and preview reusable CSS keyframe animation clips and motion presets for PLAYFORGE 2.0 Studio objects and Blueprint games while honoring reduced motion.
---
# Animation Engineering Skill
- **Paths**: `packages/shared/src/blueprint.ts` (`AnimationClipSchema`), `apps/web/src/components/studio/StudioSubViews.tsx`, `apps/web/src/components/BlueprintRenderer.tsx`.
- **Workflow**: Define bounded durations (`100..10000ms`), easing presets, loop flags, and assign via `animationId` on Blueprint objects.
- **Standards**: Always honor `prefers-reduced-motion: reduce` (see `apps/web/src/index.css`). Never represent static images as completed animations.
- **Test**: `npm run build -w @playforge/web`.
- **Checklist**: [ ] Duration/easing validated [ ] Reduced motion respected [ ] Preview plays live in Studio.
