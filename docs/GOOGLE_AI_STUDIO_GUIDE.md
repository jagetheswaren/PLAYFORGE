# Google AI Studio & Provider Integration Guide

PLAYFORGE 2.0 uses a **replaceable adapter pattern** — you never have to leave PLAYFORGE to build, preview, test, and publish Blueprint games, and external AI/audio/storage providers are activated strictly through server-side `.env` variables.

## Official References
- **Gemini API**: https://ai.google.dev/gemini-api/docs
- **Google AI Studio**: https://aistudio.google.com/
- **Google Cloud Text-to-Speech**: https://cloud.google.com/text-to-speech/docs

## Recommended Prototyping Workflow in Google AI Studio
1. Select a Gemini model (default: `gemini-2.5-flash`) with **Structured JSON Output** enabled.
2. Paste your concept alongside the PLAYFORGE `GameDesignDocument` or `GameBlueprint` v2.0 schema from `packages/shared/src/blueprint.ts`.
3. Test prompt variations, compare outputs, and verify every `targetSceneId` exists and `logicGraph` is acyclic (DAG).
4. Set `GEMINI_API_KEY` inside your local `.env` (never commit `.env` or paste keys in chat!) so `POST /api/v1/creator/ai/gdd` and `POST /api/v1/creator/ai/blueprint` run directly inside PLAYFORGE Studio.

## Honest Optional `.env` Variables
| Variable | Purpose | Behavior When Unset |
|---|---|---|
| `GEMINI_API_KEY` | Live GDD & Blueprint generation | Returns HTTP `503 AI_UNCONFIGURED` (zero fake AI) |
| `IMAGE_PROVIDER_API_KEY` | Future raster image generation adapter | Upload real PNG/JPG/WebP/SVG in Asset Studio |
| `GOOGLE_TTS_API_KEY` | Optional voice narration adapter | Use built-in Web Audio Synth & audio uploads |
| `GCS_BUCKET` | Optional Google Cloud Storage | Local disk upload adapter active by default |
| `CLOUDINARY_URL` | Optional Cloudinary media CDN | Local disk upload adapter active by default |

## Live Status
Open **Developer Hub → Provider & Integration Marketplace** (or `GET /api/v1/providers`) to view live status across all 10 adapters.
