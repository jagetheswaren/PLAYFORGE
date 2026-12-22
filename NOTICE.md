# Third-Party Attribution & Heritage Notice

## Reference Repository: `VladimirMikulic/sms-gaming`

- Repository: https://github.com/VladimirMikulic/sms-gaming
- Author: Vladimir Mikulic
- License: MIT

PLAYFORGE draws architectural inspiration from `sms-gaming`'s concept of delivering interactive text-based games (such as Hangman and Trivia) through messaging webhooks backed by session state.

In PLAYFORGE, that heritage is modernized and preserved as:
- A provider-agnostic **Messaging Bridge** (`apps/api/src/services/messaging.ts`) supporting Twilio SMS/WhatsApp webhooks with HMAC signature validation.
- The **Classic Hangman Plugin** (`packages/game-plugins/classic-hangman`), implemented on top of the reusable `@playforge/game-engine` and `@playforge/game-sdk` contracts so it runs identically over web UI and SMS/WhatsApp commands.

No proprietary or unattributed code was copied into this repository.
