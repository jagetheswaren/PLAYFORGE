# Security Policy

## Supported Versions

| Version | Supported |
|---|---|
| `0.1.x` (main) | Yes |

## Security Architecture Highlights

- **Server-authoritative game engine**: Clients submit validated actions only; scores and outcomes are never trusted from the client.
- **Hidden-state masking**: Secret words, puzzle solutions, and private card hands are stripped in `getPublicView()`.
- **No arbitrary code execution**: Custom Studio games and AI Blueprints compile strictly from Zod-validated declarative JSON.
- **Password & session security**: Passwords are hashed with `crypto.scryptSync` + per-user random salt; auth tokens are stored hashed in DB and served via HttpOnly cookies.
- **Twilio webhook verification**: Production Twilio callbacks verify `X-Twilio-Signature` HMAC before executing commands.
- **GitHub Remix isolation**: `GitHubRemixService` inspects metadata, SPDX licenses, and `package.json` install hooks over HTTPS without cloning or executing untrusted repositories inside the API process.
- **Secret hygiene**: `.env`, `*.sqlite*`, and runtime data directories are excluded via `.gitignore`.

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.
Instead, open a private GitHub Security Advisory on the repository (`Security → Advisories → Report a vulnerability`) or contact the maintainer privately with:

1. Affected package, endpoint, or game slug
2. Minimal reproduction steps or proof of concept
3. Expected vs. actual behavior and potential impact

We will acknowledge reports within 72 hours and coordinate a fix before public disclosure.
