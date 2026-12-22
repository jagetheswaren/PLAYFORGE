# PLAYFORGE — Error Root Cause Report (`daily-cloudcode-pa.googleapis.com` & Code Defects)

**Date**: 2026-12-22

## 1. Investigation of `daily-cloudcode-pa.googleapis.com` Errors

### Observed Failures
- `wsasend: An existing connection was forcibly closed by the remote host`
- `wsarecv: An established connection was aborted by the software in your host machine`
- `lookup daily-cloudcode-pa.googleapis.com: no such host`
- `failed to get load code assist response`

### Live Diagnostic Evidence (Safe, No Credentials Exposed)
1. **Codebase Search**: `daily-cloudcode-pa` occurs **`0` times** across `packages/`, `games/`, `apps/api/src/`, and `apps/web/src/`. It is the **host IDE / Antigravity Cloud Code backend**, **not** a PLAYFORGE runtime endpoint.
2. **Simultaneous Local DNS Flapping Confirmed**:
   - At `~05:20Z` (`task-827`), `npm audit` failed with: `getaddrinfo ENOTFOUND registry.npmjs.org`.
   - Earlier (`1aef055` push), `git push` failed once with: `Could not resolve host: github.com`, then succeeded seconds later.
   - During diagnostics, `Resolve-DnsName` returned valid A records for all three hosts:
     - `api.github.com` → `20.207.73.85` (HTTPS HEAD → `404`, reachable)
     - `generativelanguage.googleapis.com` → `172.217.112–119.4`
     - `daily-cloudcode-pa.googleapis.com` → `172.217.112–119.4` (HTTPS HEAD → `404`, reachable)

### Root Cause Classification
- **External / Host Network Issue (NOT a PLAYFORGE code bug)**: Intermittent local DNS resolver drops / Wi-Fi resets / ISP hiccups on Windows causing transient `ENOTFOUND`, `wsasend`, and `wsarecv` drops to Google Cloud Code, GitHub, and npm simultaneously.
- **Recommended Host Actions** (outside repo): Switch to a reliable DNS resolver (e.g., `1.1.1.1` / `8.8.8.8`), check Windows Firewall/VPN/antivirus HTTPS inspection interfering with long-lived HTTP/2 streams, and avoid aggressive retry loops during DNS outages.

### Code Hardening Added Inside PLAYFORGE
Even though PLAYFORGE cannot fix host DNS drops to Google's IDE backend, PLAYFORGE's **own** outbound HTTP client ([apps/api/src/services/resilientFetch.ts](../apps/api/src/services/resilientFetch.ts)) now implements:
- Immediate **non-retry short-circuit** for DNS failures (`ENOTFOUND` / `EAI_AGAIN`).
- Bounded **exponential backoff with jitter** for transient `502`/`503`/`504` and socket resets.
- Explicit request timeouts (`AbortSignal.timeout`).
- Per-host **circuit breaker** (opens after 4 consecutive failures; 30s cooldown).
- Zero credential logging.

## 2. Internal PLAYFORGE Code Errors Found & Fixed

| Issue | Severity | Root Cause | Fix & Status |
|---|---|---|---|
| `/play/:slug` `"Session unavailable."` (prior pass `1aef055`) | HIGH | React StrictMode double-mount discarded `201` response | Fixed via `pendingCreateRef` in `GamePlayerPage.tsx` (verified live) |
| `/remix` `NEXUS FRONTIER` blank provenance fields (prior pass `1aef055`) | MEDIUM | `PROVENANCE.json` schema mismatch (`referenceRepositories` vs `originalRepository`) | Fixed in `GitHubRemixPage.tsx` (verified live) |
| Unguarded `JSON.parse()` on Gemini output | MEDIUM | `providers.ts` threw raw `SyntaxError` (`500`) on non-JSON text | Fixed: wrapped in `try/catch` returning HTTP `502` |
| Non-atomic `PluginManager.registerPlugin()` | MEDIUM | Inserted plugin into map before validating games | Fixed: atomic pre-validation + `registerPluginSafe()` + `unregisterPlugin()` |
| Raw `fetch()` without DNS/breaker handling | MEDIUM | `githubRemix.ts` had no backoff, classification, or circuit breaker | Fixed: migrated to `resilientFetch()` |
| Missing `id`/`name` on NEXUS `<input>`/`<textarea>` | LOW | DevTools accessibility warning in `NexusArenaRenderer.tsx` & `NexusFrontierRenderer.tsx` | Fixed & enforced by regression test |

## 3. Still Unverified Externally
- Live `npm audit --omit=dev` could not reach `registry.npmjs.org` due to the transient `ENOTFOUND` DNS failure recorded above; re-run `npm audit --omit=dev` once network/DNS stabilizes.
- Real Gemini / Image / TTS / Twilio / GCS / Cloudinary API calls remain untested without credentials (honest `unconfigured` / HTTP `503`).
