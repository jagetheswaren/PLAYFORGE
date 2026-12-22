---
name: security-auditing
description: Audit PLAYFORGE authentication, RBAC, declarative game package validation, hidden-state masking, Twilio webhook HMAC verification, CORS, rate limits, and secret hygiene.
---

# Security Auditing Skill (Security Engineer)

## Scope & Real Paths
- Auth & session cookies: `apps/api/src/auth/index.ts`
- Declarative package validator: `packages/game-sdk/src/validation.ts`
- Express hardening: `apps/api/src/app.ts` (`helmet`, `cors`, `express-rate-limit`)
- Twilio HMAC verification: `apps/api/src/services/messaging.ts` (`verifyTwilioSignature`)
- Socket.IO auth & room sanitizer: `apps/api/src/realtime/socket.ts`

## Security Checklist & Invariants
1. **Zero Arbitrary Code Execution**: Confirm zero `eval()`, `new Function()`, or dynamic `import()` over user/AI input anywhere in the repo.
2. **Passwords & Tokens**: `crypto.scryptSync` with per-user random salt + `crypto.timingSafeEqual`; opaque session tokens stored HMAC-SHA256 hashed in DB; `HttpOnly` cookie flag always set.
3. **RBAC & Ownership**: Verify `/admin/*` enforces `requireRole("admin")`, session routes verify `playerIds.includes(req.user.id)`, and studio routes verify `authorId === req.user.id`.
4. **Secret Masking**: Verify `getPublicView()` strips `secretWord`, `solution`, and other players' `reconnectToken` before returning responses.
5. **External Webhooks**: Verify Twilio `X-Twilio-Signature` HMAC-SHA1 check with timing-safe comparison fails closed (`403` on bad sig, `503` when unconfigured).
6. **Env & Repo Hygiene**: Confirm `.env` and `*.sqlite` are in `.gitignore` and zero API keys appear in `apps/web` or committed files.

## Testing Requirements
- Verify negative security tests pass in `tests/api-and-multiplayer.test.ts` (403 non-admin, bad Twilio sig, `<script>` rejected by validator).

## Completion Checklist
- [ ] No hardcoded secrets, backdoor logins, or exposed server keys.
- [ ] No arbitrary JS execution paths.
- [ ] Ownership, RBAC, and hidden-state masking verified.
- [ ] `.gitignore` protects `.env` and local DB files.
