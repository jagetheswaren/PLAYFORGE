---
name: game-accessibility
description: Ensure keyboard support, focus-visible rings, semantic labels, form id/name attributes, mobile touch controls, and reduced-motion compliance across PLAYFORGE games and Studio.
---
# Game Accessibility Skill
- **Paths**: `apps/web/src/index.css`, `apps/web/src/components/Layout.tsx`, `apps/web/src/components/GameRenderers*.tsx`.
- **Workflow**: Provide `:focus-visible` outlines, `prefers-reduced-motion` guards for CSS & Canvas VFX, `aria-label` on icon/pad buttons, `id`/`name` on form controls, and zero horizontal overflow at `390px`.
- **Test**: `npm run build -w @playforge/web` + browser viewport audit.
- **Checklist**: [ ] Focus rings visible [ ] Reduced motion respected [ ] Touch targets usable [ ] Mobile overflow-free.
