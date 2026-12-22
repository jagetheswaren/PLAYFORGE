# Database Schema

Both `node:sqlite` (`apps/api/src/db/sqlite.ts`) and MongoDB (`apps/api/src/db/mongo.ts`) implement identical `DatabaseRepositories` interfaces.

| Table / Collection | Purpose | Key Indexes |
|---|---|---|
| `users` | Accounts, `scrypt` password hashes, roles (`player`/`developer`/`admin`) | UNIQUE `email`, UNIQUE `username` |
| `profiles` | Display name, bio, avatar accent, preferences, aggregate stats | PRIMARY/UNIQUE `user_id` |
| `auth_sessions` | Opaque hashed session tokens for HttpOnly cookies + expiry | UNIQUE `token_hash`, `user_id`, `expires_at` |
| `games` | Built-in + Studio-published custom game catalog & moderation status | UNIQUE `slug`, `status`, `author_id` |
| `game_versions` | Immutable snapshots of declarative Studio game packages | `(game_id, version)` |
| `game_sessions` | Active, paused, and completed engine session snapshots | `user_id`, `game_slug`, `status`, `updated_at` |
| `leaderboards` | Verified high scores recorded on game completion | `(game_slug, score DESC)`, `user_id` |
| `player_achievements` | Unlocked achievement IDs per user | UNIQUE `(user_id, achievement_id)` |
| `multiplayer_rooms` | Active/ended Socket.IO rooms & invite codes | UNIQUE `code`, `status` |
| `multiplayer_matches` | Persisted match history & final standings | `game_slug`, `created_at` |
| `game_reviews` | Ratings (1–5) & text reviews | UNIQUE `(game_slug, user_id)` |
| `ai_generations` | Audit trail of AI-generated drafts & validation results | `user_id`, `created_at` |
| `messaging_sessions` | Phone/channel mapping to active engine `session_id` | UNIQUE `(channel, sender_id)` |

All authoritative scores, achievements, and moderation statuses are written strictly by the server.
