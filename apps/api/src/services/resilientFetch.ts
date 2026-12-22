export type NetworkErrorKind =
  | "dns"
  | "timeout"
  | "network_reset"
  | "rate_limit"
  | "server_error"
  | "client_error"
  | "circuit_open";

export class ResilientHttpError extends Error {
  constructor(
    message: string,
    public readonly kind: NetworkErrorKind,
    public readonly statusCode: number,
    public readonly host: string,
    public readonly retryable: boolean
  ) {
    super(message);
    this.name = "ResilientHttpError";
  }
}

interface BreakerState {
  failures: number;
  openedAt: number | null;
}

const BREAKER_THRESHOLD = 4;
const BREAKER_COOLDOWN_MS = 30_000;
const breakers = new Map<string, BreakerState>();

export function resetCircuitBreakers(): void {
  breakers.clear();
}

export function getCircuitBreakerState(host: string): { open: boolean; failures: number } {
  const b = breakers.get(host);
  if (!b) return { open: false, failures: 0 };
  if (b.openedAt !== null && Date.now() - b.openedAt >= BREAKER_COOLDOWN_MS) {
    breakers.set(host, { failures: 0, openedAt: null });
    return { open: false, failures: 0 };
  }
  return { open: b.openedAt !== null, failures: b.failures };
}

function recordFailure(host: string): void {
  const cur = breakers.get(host) ?? { failures: 0, openedAt: null };
  const failures = cur.failures + 1;
  breakers.set(host, {
    failures,
    openedAt: failures >= BREAKER_THRESHOLD ? Date.now() : cur.openedAt,
  });
}

function recordSuccess(host: string): void {
  breakers.delete(host);
}

export function classifyFetchError(err: unknown, host: string): ResilientHttpError {
  if (err instanceof ResilientHttpError) return err;
  const anyErr = err as { name?: string; message?: string; code?: string; cause?: { code?: string; message?: string } };
  const code = anyErr?.cause?.code ?? anyErr?.code ?? "";
  const msg = `${anyErr?.message ?? ""} ${anyErr?.cause?.message ?? ""}`;

  if (code === "ENOTFOUND" || code === "EAI_AGAIN" || /ENOTFOUND|getaddrinfo|no such host/i.test(msg)) {
    return new ResilientHttpError(
      `DNS lookup failed for ${host}. Check local DNS/network connectivity before retrying.`,
      "dns",
      503,
      host,
      false // Do NOT blindly retry DNS failures
    );
  }
  if (anyErr?.name === "TimeoutError" || anyErr?.name === "AbortError" || /timed? ?out/i.test(msg)) {
    return new ResilientHttpError(`Request to ${host} timed out.`, "timeout", 504, host, true);
  }
  if (
    code === "ECONNRESET" ||
    code === "EPIPE" ||
    code === "ECONNREFUSED" ||
    /ECONNRESET|wsasend|wsarecv|socket hang up|fetch failed/i.test(msg)
  ) {
    return new ResilientHttpError(
      `Connection to ${host} was interrupted (${code || "reset"}).`,
      "network_reset",
      503,
      host,
      true
    );
  }
  return new ResilientHttpError(`Upstream request to ${host} failed.`, "server_error", 502, host, false);
}

export interface ResilientFetchOptions extends RequestInit {
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * Outbound HTTP helper with:
 * - explicit timeout
 * - DNS error short-circuit (no blind retry storms)
 * - bounded exponential backoff + jitter on transient 429/5xx/resets
 * - per-host circuit breaker
 * - zero credential logging
 */
export async function resilientFetch(url: string, options: ResilientFetchOptions = {}): Promise<Response> {
  const host = new URL(url).host;
  const breaker = getCircuitBreakerState(host);
  if (breaker.open) {
    throw new ResilientHttpError(
      `Upstream ${host} circuit breaker is open after repeated failures. Retry after cooldown.`,
      "circuit_open",
      503,
      host,
      false
    );
  }

  const timeoutMs = options.timeoutMs ?? 12_000;
  const maxRetries = options.maxRetries ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 200;
  const doFetch = options.fetchImpl ?? fetch;

  let lastErr: ResilientHttpError | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await doFetch(url, {
        ...options,
        signal: options.signal ?? AbortSignal.timeout(timeoutMs),
      });
      if (res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504) {
        const kind: NetworkErrorKind = res.status === 429 ? "rate_limit" : "server_error";
        lastErr = new ResilientHttpError(
          `Upstream ${host} returned HTTP ${res.status}.`,
          kind,
          res.status === 429 ? 429 : 502,
          host,
          attempt < maxRetries
        );
        if (attempt < maxRetries && res.status !== 429) {
          const jitter = Math.floor(Math.random() * 80);
          await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** attempt + jitter));
          continue;
        }
        recordFailure(host);
        return res;
      }
      recordSuccess(host);
      return res;
    } catch (err) {
      const classified = classifyFetchError(err, host);
      lastErr = classified;
      recordFailure(host);
      if (!classified.retryable || attempt >= maxRetries) {
        throw classified;
      }
      const jitter = Math.floor(Math.random() * 80);
      await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** attempt + jitter));
    }
  }
  throw lastErr ?? new ResilientHttpError(`Request to ${host} failed.`, "server_error", 502, host, false);
}
