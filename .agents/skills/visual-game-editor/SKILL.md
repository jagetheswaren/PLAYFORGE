---
name: visual-game-editor
description: Build and maintain the PLAYFORGE 2.0 Game Studio DCC workspace (Project Explorer, drag-and-drop Scene Canvas, Right Inspector, Undo/Redo, Test Console).
---
# Visual Game Editor Skill
- **Paths**: `apps/web/src/pages/StudioPage.tsx`, `apps/web/src/components/studio/StudioSubViews.tsx`.
- **Workflow**: Use pointer events for responsive `%` object placement, maintain bounded Undo/Redo stacks, commit structural changes cleanly, and wire every toolbar control to a real backend action.
- **Standards**: Dense, readable Industrial Foundry layout; zero fake controls or dead buttons.
- **Test**: `npm run build -w @playforge/web`.
- **Checklist**: [ ] Drag-and-drop persists coordinates [ ] Undo/redo works [ ] Inspector updates Blueprint [ ] Console shows real errors.
