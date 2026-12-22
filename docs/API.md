# API & Real-Time Reference (`/api/v1`)

## Authentication & Sessions
Cookie-based HttpOnly signed session tokens (`pf_session`), plus optional `Authorization: Bearer <token>` for API testing.

- `POST /api/v1/auth/register` — Create account (`email`, `username`, `password`, optional `displayName`)
- `POST /api/v1/auth/login` — Sign in
- `POST /api/v1/auth/logout` — Revoke current session
- `GET /api/v1/auth/me` — Return authenticated user & profile

## Games & Engine Sessions
- `GET /api/v1/games` — List/filter/search games (`?q=&category=&mode=&capability=`)
- `GET /api/v1/games/:slug` — Detailed game manifest, rules, stats, reviews, leaderboard preview
- `POST /api/v1/games/:slug/reviews` — (Auth) Add/update rating & review
- `POST /api/v1/sessions` — (Auth) Create game session (`gameSlug`, `difficulty`, optional `config`)
- `GET /api/v1/sessions` — (Auth) List player's saved/active/completed sessions
- `GET /api/v1/sessions/:id` — (Auth, owner) Get current public view
- `POST /api/v1/sessions/:id/action` — (Auth, owner) Submit action to `@playforge/game-engine`
- `POST /api/v1/sessions/:id/pause` — Pause active session
- `POST /api/v1/sessions/:id/resume` — Resume paused session
- `POST /api/v1/sessions/:id/restart` — Restart session cleanly

## Leaderboards, Profile & Plugins
- `GET /api/v1/leaderboards` — Global & per-game rankings (`?gameSlug=`)
- `GET /api/v1/achievements` — All achievement definitions
- `GET /api/v1/profile` — (Auth) Player stats, achievements, history, created games
- `PATCH /api/v1/profile` — (Auth) Update display name, bio, preferences
- `GET /api/v1/plugins` — List registered SDK plugins & templates

## Multiplayer (`/api/v1/multiplayer` + Socket.IO)
- `GET /api/v1/multiplayer/rooms` — Public waiting rooms
- `POST /api/v1/multiplayer/rooms` — (Auth) Create room
- `GET /api/v1/multiplayer/rooms/:code` — Room info
- `GET /api/v1/multiplayer/matches` — Recent completed matches

Socket.IO events:
- Client -> Server: `room:join`, `room:leave`, `room:ready`, `room:start`, `game:action`, `room:reconnect`
- Server -> Client: `room:state`, `game:state`, `game:event`, `room:error`, `match:completed`

## Game Studio & Moderation
- `GET /api/v1/studio/templates` — Built-in declarative templates
- `GET /api/v1/studio/projects` — (Auth) Own studio games
- `POST /api/v1/studio/projects` — (Auth) Create draft from template
- `PUT /api/v1/studio/projects/:id` — (Auth, owner) Update metadata & declarative package
- `POST /api/v1/studio/projects/:id/validate` — Run strict Zod + structural package validator
- `POST /api/v1/studio/projects/:id/submit` — Submit for moderation (`pending_review`)
- `POST /api/v1/studio/projects/:id/unpublish` — Unpublish own game
- `POST /api/v1/studio/projects/:id/preview` — Start a live sandbox engine session for the draft
- `GET /api/v1/studio/projects/:id/versions` — Version history

## AI Game Creator
- `GET /api/v1/ai/status` — Reports real Gemini configuration status
- `POST /api/v1/ai/generate` — (Auth) Calls Gemini when configured; returns `503 AI_UNCONFIGURED` when absent
- `GET /api/v1/ai/generations` — (Auth) Previous AI drafts

## Messaging Bridge (SMS / WhatsApp)
- `GET /api/v1/messaging/status` — Twilio & sandbox status
- `POST /api/v1/messaging/twilio/webhook` — Verifies `X-Twilio-Signature` and returns TwiML XML
- `POST /api/v1/messaging/sandbox/command` — Dev-only sandbox routing through the exact same `MessagingAdapter`

Commands: `HELP`, `GAMES`, `PLAY <slug>`, `STATUS`, `QUIT`, plus game-specific commands (e.g., `GUESS A`, `1`, `2`).

## Admin Moderation (`role === "admin"`)
- `GET /api/v1/admin/overview` — Platform stats, observability metrics, integration health
- `GET /api/v1/admin/moderation` — Games awaiting review or published
- `POST /api/v1/admin/moderation/:id` — Approve (`publish`) or reject (`reject`) with reason
- `GET /api/v1/admin/users` — User directory & role management

## Health
- `GET /api/v1/health` — Liveness, active DB driver, engine stats, integration status, error/disconnect counters
