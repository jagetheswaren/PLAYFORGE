export interface ObservabilityMetrics {
  startedAt: string;
  requestsTotal: number;
  apiErrorsTotal: number;
  sessionFailuresTotal: number;
  multiplayerDisconnectsTotal: number;
  multiplayerConnectionsActive: number;
  aiRequestsTotal: number;
  messagingCommandsTotal: number;
}

class StructuredLogger {
  readonly metrics: ObservabilityMetrics = {
    startedAt: new Date().toISOString(),
    requestsTotal: 0,
    apiErrorsTotal: 0,
    sessionFailuresTotal: 0,
    multiplayerDisconnectsTotal: 0,
    multiplayerConnectionsActive: 0,
    aiRequestsTotal: 0,
    messagingCommandsTotal: 0,
  };

  log(level: "info" | "warn" | "error", msg: string, meta?: Record<string, unknown>): void {
    if (process.env.NODE_ENV === "test" && level === "info") return;
    const entry = {
      ts: new Date().toISOString(),
      level,
      service: "playforge-api",
      msg,
      ...meta,
    };
    const line = JSON.stringify(entry);
    if (level === "error") console.error(line);
    else if (level === "warn") console.warn(line);
    else console.log(line);
  }

  info(msg: string, meta?: Record<string, unknown>): void {
    this.log("info", msg, meta);
  }

  warn(msg: string, meta?: Record<string, unknown>): void {
    this.log("warn", msg, meta);
  }

  error(msg: string, meta?: Record<string, unknown>): void {
    this.log("error", msg, meta);
  }
}

export const logger = new StructuredLogger();
