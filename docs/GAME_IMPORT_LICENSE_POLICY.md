# Game Import License, Attribution & Security Policy

PLAYFORGE 3.0 requires every imported or remixed open-source repository to pass a **legal provenance** and **security review** before entering the platform.

## 1. Eligible Licenses
| License | Status | Obligation |
|---|---|---|
| `MIT` | **Eligible** | Retain copyright notice & MIT license text in `NOTICE.md` |
| `Apache-2.0` | **Eligible** | Retain license, copyright, and state modifications clearly |
| `BSD-2-Clause` / `BSD-3-Clause` | **Eligible** | Retain copyright & disclaimer; no unapproved endorsement |
| `ISC` | **Eligible** | Retain copyright & permission notice |
| `MPL-2.0` | **Eligible with review** | Share modifications to MPL-covered files under MPL-2.0 |
| `GPL-*` / `AGPL-*` | **License review required** | Copyleft obligations must be satisfied before public distribution |
| `NOASSERTION` / None | **Blocked** | Never import without verified written permission from the author |

## 2. Mandatory Provenance Record
Every remixed game must ship a `PROVENANCE.json` and `NOTICE.md` recording:
- Original repository URL & owner
- Pinned commit SHA (never floating unverified HEAD)
- SPDX license ID & copyright notice
- Import date & chosen strategy (`preserve` / `adapt` / `rebuild` / `wrap`)
- Modifications & enhancements added by PLAYFORGE
- Asset sources and third-party dependency review notes

## 3. Security Policy for Untrusted Code
1. **Never execute untrusted repository scripts inside the main PLAYFORGE API process.**
2. Inspect `package.json` `preinstall`/`postinstall` scripts, network calls, filesystem writes, external binaries, and exposed secrets before running any code.
3. Prefer **Strategy C — Rebuild** into the declarative/server-authoritative `@playforge/game-engine` contract when migrating compact browser games (eliminates legacy DOM/global/XSS risk).
4. Never push changes back to someone else's upstream repository without explicit authorization.
