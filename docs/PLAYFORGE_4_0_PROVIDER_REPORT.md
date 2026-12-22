# PLAYFORGE 4.0 — Real Provider Verification Report

**Date**: 2026-12-22  
**Verification Endpoints**:
- `GET /api/v1/providers/verify` (`?offline=1` skips outbound calls for fast CI)
- `POST /api/v1/providers/verify/:id`

Implemented in [apps/api/src/services/providerHealth.ts](../apps/api/src/services/providerHealth.ts) and [apps/api/src/routes/providers.ts](../apps/api/src/routes/providers.ts), built on `resilientFetch()` (timeout, DNS non-retry short-circuit, jittered backoff, per-host circuit breaker, zero secret logging).

## 1. Status Matrix (Local Environment Without `.env` Secrets)

| Provider ID | Category | Verified Status | Behavior Without Keys |
|---|---|---|---|
| `sqlite` | Database | **`connected`** | Live `db.ping()` succeeds on `node:sqlite` |
| `3d-generation` | 3D | **`local-active`** | `GLTFLoader` + `AnimationMixer` manual `.glb`/`.gltf` import live in `NEXUS FRONTIER 3D` |
| `local-upload` | Storage | **`local-active`** | Disk-backed asset uploader (PNG/JPG/WebP/SVG/audio, max 5 MB) |
| `webaudio-synth` | Audio | **`local-active`** | 4-bus client procedural SFX & ambient pad synth |
| `github` | Platform | **`connected`** *(live)* | Public GitHub API (`resilientFetch` wrapped; optional `GITHUB_TOKEN`) |
| `gemini` | AI | **`unconfigured`** | Probes `v1beta/models` when `GEMINI_API_KEY` is set; honest HTTP `503` otherwise |
| `image-gen-adapter` | Image | **`unconfigured`** | Requires `IMAGE_PROVIDER_API_KEY` (runtime HTTP synthesis not yet enabled) |
| `google-cloud-tts` | Audio | **`unconfigured`** | Requires `GOOGLE_TTS_API_KEY` + billing activation |
| `twilio` | Messaging | **`unconfigured`** | Probes Twilio Account REST endpoint when `TWILIO_ACCOUNT_SID` + `AUTH_TOKEN` set |
| `gcs-storage` | Storage | **`unconfigured`** | Requires `GCS_BUCKET` + service-account ADC in production |
| `cloudinary` | Storage | **`unconfigured`** | Requires `CLOUDINARY_URL` |

## 2. Production Dependency Audit (`npm audit --omit=dev`, 2026-12-22)

Live `npm audit --omit=dev` succeeded on 2026-12-22 and flagged **5 advisories** (deliberately not auto-forced to avoid breaking major upgrades mid-milestone):
1. **`mongodb` (`<6.7.0 || <7.9.0`)** — 1 critical (`GHSA-qmhq-mh7j-xr7c` SRV validation) + 1 high (`GHSA-c5cf-gf4q-92vj` OIDC `ALLOWED_HOSTS`). Upgrade to patched `mongodb` driver before production Atlas rollout.
2. **`zod` (`<4.6.6`)** — high memory exhaustion advisory (`GHSA-mrhx-c7xc-m3w5`). Fix requires breaking major migration to Zod v4 (schedule dedicated migration pass).
3. **`uuid` (`<11.1.1`)** — moderate buffer check (`GHSA-w5hq-g745-h8pq`), transitive via `gaxios` / `@google/genai`.
