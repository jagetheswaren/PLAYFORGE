---
name: game-audio-engineering
description: Maintain the Web Audio API procedural SFX/pad synthesizer, 4-bus mixer (Master/Music/SFX/Voice), uploaded audio playback, and honest Google Cloud TTS adapter.
---
# Game Audio Engineering Skill
- **Paths**: `apps/web/src/lib/audioVfx.ts` (`audioEngine`), `apps/api/src/services/providers.ts`, `apps/web/src/components/studio/StudioSubViews.tsx` (`AudioStudioPanel`).
- **Workflow**: Compute effective gain as `master * bus * trackVolume`, support mute toggle & stop-pad controls, and trigger synth cues from Blueprint object interactions.
- **Security**: Never pretend Google Cloud TTS generates music/SFX or works without `GOOGLE_TTS_API_KEY`.
- **Test**: `npm run build -w @playforge/web && npm test`.
- **Checklist**: [ ] 4-bus mixer functional [ ] Mute respected [ ] Synth preview works offline [ ] TTS honestly gated.
