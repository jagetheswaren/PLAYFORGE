---
name: game-performance-optimization
description: Keep PLAYFORGE 2.0 web bundles lean via React.lazy code splitting, optimized cover artwork, bounded canvas particles, and indexed DB queries.
---
# Game Performance Optimization Skill
- **Paths**: `apps/web/src/components/GameRenderers.tsx`, `apps/web/src/lib/audioVfx.ts`, `apps/api/src/db/sqlite.ts`.
- **Workflow**: Lazy-load Wave 2 renderers and `BlueprintRenderer`; cap particle counts (`6..60`); verify Vite entry chunk stays under `500 kB`.
- **Test**: `npm run build -w @playforge/web`.
- **Checklist**: [ ] Entry chunk < 500 kB [ ] Zero Vite chunk warnings [ ] RAF cleanup verified.
