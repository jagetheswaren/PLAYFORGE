---
name: visual-effects-engineering
description: Build lightweight browser Canvas particle VFX emitters (sparks, dust, snow, embers, ring, glow) with configurable intensity, speed, scale, opacity, and event triggers.
---
# Visual Effects Engineering Skill
- **Paths**: `apps/web/src/lib/audioVfx.ts` (`ParticleCanvas`), `packages/shared/src/blueprint.ts` (`VfxPresetSchema`).
- **Workflow**: Clamp particle counts (`6..60`), cancel `requestAnimationFrame` cleanly on unmount, and exit early when `prefers-reduced-motion` is enabled.
- **Standards**: GPU/2D-canvas lightweight effects only; keep sliders bound directly to Blueprint VFX presets.
- **Test**: `npm run build -w @playforge/web`.
- **Checklist**: [ ] Particle cap enforced [ ] RAF cleaned up [ ] Reduced motion respected [ ] Trigger wired.
