# Integration Map

| Integration | Module | Status Without `.env` | Required Config | Verification |
|---|---|---|---|---|
| Local SQLite (`node:sqlite`) | `apps/api/src/db/sqlite.ts` | **Active** (disk file) | `SQLITE_PATH` (default `./data/playforge.sqlite`) | Integration tests + `/api/v1/health` |
| MongoDB Atlas | `apps/api/src/db/mongo.ts` | Inactive (SQLite used) | `MONGODB_URI` | Adapter health check & CRUD parity |
| Socket.IO Multiplayer | `apps/api/src/realtime/socket.ts` | **Active** | `CORS_ORIGIN` | Two-client Vitest test |
| Gemini AI Creator | `apps/api/src/services/aiCreator.ts` | **Unconfigured** (HTTP 503; Studio templates work) | `GEMINI_API_KEY`, optional `GEMINI_MODEL` | `/api/v1/ai/status` + Zod schema check |
| Twilio SMS/WhatsApp | `apps/api/src/services/messaging.ts` | **Unconfigured** (dev sandbox enabled) | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WEBHOOK_URL` | HMAC signature verification + command roundtrip |

> External integrations are **never** mocked as connected. `/api/v1/health` and the UI clearly display `"configured"` vs `"unconfigured"` state.
