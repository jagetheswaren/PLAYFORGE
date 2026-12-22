---
name: documentation
description: Maintain accurate, grounded technical documentation across README.md, docs/*, AGENTS.md, and NOTICE.md reflecting actual implemented behavior and MIT attribution.
---

# Documentation Skill (Documentation Engineer)

## Scope & Real Paths
- Entry & guide: `README.md`, `AGENTS.md`, `NOTICE.md`, `LICENSE`
- Technical docs: `docs/REPOSITORY_AUDIT.md`, `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/DATABASE_SCHEMA.md`, `docs/INTEGRATION_MAP.md`, `docs/BACKUP_AND_RECOVERY.md`, `docs/DEPLOYMENT.md`, `docs/AGENT_TEAM.md`

## Documentation Guidelines
- **Accuracy over hype**: never document unimplemented features as live or external integrations (Gemini, Twilio, MongoDB Atlas) as connected unless tested with real credentials.
- Preserve **Vladimir Mikulic (`sms-gaming`) MIT attribution** in `LICENSE` and `NOTICE.md`.
- Keep commands copy-paste runnable on standard shells and note Windows PowerShell / Node LTS differences where relevant.
- Update the matching doc in the same change whenever routes, schema, env vars, or workspace packages change.

## Completion Checklist
- [ ] All referenced file paths, scripts, and endpoints exist in the repo.
- [ ] Integration status accurately reflects default vs configured behavior.
- [ ] MIT attribution intact in `LICENSE` and `NOTICE.md`.
- [ ] Relative markdown links resolve cleanly.
