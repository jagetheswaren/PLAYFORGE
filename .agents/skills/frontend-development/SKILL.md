---
name: frontend-development
description: Build responsive, accessible, PWA-ready Futuristic Gaming Laboratory UI screens and interactive game renderers in apps/web using React, TypeScript, Vite, Tailwind CSS, and Framer Motion.
---

# Frontend Development Skill (Frontend Engineer)

## Scope & Real Paths
- Config & PWA: `apps/web/vite.config.ts`, `apps/web/tailwind.config.js`, `apps/web/public/manifest.webmanifest`
- Theme: `apps/web/src/index.css` (`#090C12` dark graphite, cyan `#22D3EE`, violet `#8B5CF6`, amber `#F59E0B`)
- Shared UI: `apps/web/src/components/Layout.tsx`, `GameArtwork.tsx`, `GameRenderers.tsx`, `Toast.tsx`
- Auth & API: `apps/web/src/context/AuthContext.tsx`, `apps/web/src/lib/api.ts`
- Pages: `apps/web/src/pages/*` (including role-protected `AdminPage.tsx`)

## Architecture Guidelines
- Maintain the **Futuristic Gaming Laboratory** aesthetic: dark graphite surfaces, subtle blueprint grid backdrop, crisp hairline borders, `Space Grotesk` / `Inter` / `JetBrains Mono` typography, and procedural SVG artwork per game — avoid generic template dashboards.
- Keep **zero business rules or authoritative scoring** on the client; render server `SessionSnapshot` views directly.
- Every button, filter, tab, and form must connect to a real backend endpoint or genuine client state — no dead controls or fake success messages.
- Keep layouts responsive across desktop, tablet, and mobile viewports (use the mobile drawer in `Layout.tsx`).

## Development Workflow
1. Add new bespoke game renderers as focused components in `apps/web/src/components/GameRenderers.tsx` (dispatching on `session.view?.runtime`).
2. Add custom procedural SVG artwork in `GameArtwork.tsx`.
3. Use `apiRequest()` (with `credentials: "include"`) and surface errors/achievement unlocks via `useToast()`.

## Coding Standards
- Strict TypeScript (`tsc --noEmit`). Keep Vite env types in `src/vite-env.d.ts`.
- Provide keyboard accessibility where helpful (e.g., letter typing in Hangman, focus rings, semantic `<button>` / `<label>` tags).

## Testing Requirements
- `npm run build -w @playforge/web` passes both `tsc --noEmit` and `vite build` cleanly.
- Manually check responsive viewports and browser console cleanliness on changed screens.

## Completion Checklist
- [ ] Matches Gaming Laboratory visual tokens and responsive breakpoints.
- [ ] Connected to real API/Socket.IO endpoints (no fake data).
- [ ] Zero TypeScript or Vite build errors.
- [ ] Accessible labels, disabled states, and error feedback in place.
