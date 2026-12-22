# PLAYFORGE System Architecture

PLAYFORGE is organized as a **modular monolith** backed by an **independent, framework-agnostic game engine**.

## Workspace Layers

1. **`packages/shared`**: Zero-runtime-dependency TypeScript types, Zod validation schemas, achievement definitions, and API/WebSocket/Messaging contracts.
2. **`packages/game-engine`**: Pure TypeScript game runtime with zero Express, React, Socket.IO, or database imports.
   - `GameRegistry`: Registers built-in games, plugins, and validated Studio-published packages.
   - `EventBus`: Typed event dispatch (`session.created`, `action.applied`, `action.rejected`, `score.updated`, `game.completed`, `achievement.unlocked`, `player.joined`, `player.reconnected`).
   - `GameLifecycleManager`: State machine (`waiting -> active -> paused -> completed | abandoned`).
   - `GameStateManager`: Immutable state transitions, revision tracking, and undo history stack.
   - `SessionManager`: Create, act, pause, resume, restart, export/import snapshots for DB persistence.
   - `RulesEngine`: Deterministic seeded PRNG, difficulty scaling, turn validation helpers.
   - `ScoreManager`: Per-player score ledgers & rankings.
   - `AchievementManager`: Evaluates platform achievements from engine events and lifetime stats.
   - `MultiplayerManager`: Rooms, invite codes, ready states, turn order, disconnect/reconnect tokens.
   - `PluginManager`: Validated plugin registration and metadata discovery.
   - `GameContentManager`: Validates and mounts declarative Studio/AI content packs.
   - `PlayforgeEngine`: Unified facade exposing all subsystems.
3. **`packages/game-sdk`**: Developer SDK (`defineGame`, `definePlugin`, `validateGamePackage`), safe declarative runtime executors (`story`, `puzzle-grid`, `trivia`, `hangman`), and starter Studio templates.
4. **`packages/game-plugins/classic-hangman`**: Heritage plugin honoring `sms-gaming`, supporting both web UI and SMS/WhatsApp commands.
5. **`games/`** (Wave 1):
   - `storyverse`: Branching narrative adventure with flags, inventory, multiple endings, save/resume, and SMS choices.
   - `mystery-grid`: Deduction puzzle grid with hidden-truth masking in `getPublicView()`.
   - `word-wars`: Real-time multiplayer vocabulary duel (Socket.IO) + solo timed sprint.
6. **`apps/api`**: Express + TypeScript + Socket.IO backend using a Repository Pattern over `node:sqlite` (local dev default) and `mongodb` (production via `MONGODB_URI`).
7. **`apps/web`**: Responsive, PWA-ready React + TypeScript + Vite + Tailwind + Framer Motion **Futuristic Gaming Laboratory** frontend including a role-protected `/admin` route.

## Security Boundaries
- Core game state and scores are **always** computed server-side by `@playforge/game-engine`.
- Secret data (e.g., Mystery Grid solution, Hangman secret word) is stripped by `getPublicView(state, playerId)` before leaving the server.
- Studio/AI-generated games are strictly declarative JSON validated by Zod — never `eval()`, `new Function()`, or dynamic JS imports.
- Admin moderation routes require `role === "admin"`.
