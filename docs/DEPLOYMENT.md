# Deployment Guide

## Recommended Runtime
- Use a supported **Node.js LTS release** (`>=22.5.0`, recommended **Node 22 LTS** or **Node 24 LTS**). Note: `node:sqlite` requires Node 22.5+; production with `MONGODB_URI` avoids any experimental `node:sqlite` dependency.

## Frontend (`apps/web`) — Vercel
- Root directory: repository root (or `apps/web` with workspace build)
- Build command: `npm run build`
- Output directory: `apps/web/dist`
- Env vars:
  - `VITE_API_URL=https://your-api.onrender.com`
- `apps/web/vercel.json` handles SPA routing rewrites.

## Backend (`apps/api`) — Render / Docker
- Build command: `npm run build`
- Start command: `node apps/api/dist/server.js`
- Required env vars:
  - `NODE_ENV=production`
  - `PORT=4000`
  - `CORS_ORIGIN=https://your-web-domain.vercel.app`
  - `SESSION_SECRET=<32+ random bytes>`
  - `MONGODB_URI=<MongoDB Atlas SRV URI>`
- Optional env vars:
  - `GEMINI_API_KEY` (enables live AI Game Creator)
  - `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WEBHOOK_URL` (enables live SMS/WhatsApp webhook verification)
  - `ENABLE_MESSAGING_SANDBOX=false` (recommended in production)

## Pre-Release Verification Checklist
1. `npm run typecheck` passes cleanly.
2. `npm test` passes (engine, games, API, messaging, 2-client Socket.IO multiplayer).
3. `npm run build` produces clean `dist/` artifacts.
4. `GET /api/v1/health` returns `status: "ok"` with expected `db.driver` and integration statuses.
5. Verify a fresh backup/restore cycle before traffic cutover.
