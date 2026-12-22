import { useEffect, useState } from "react";
import { CheckCircle2, Code2, MessageSquare, Plug, RefreshCw, Send, Wrench } from "lucide-react";
import { apiRequest } from "../lib/api";

interface ChatLine {
  dir: "in" | "out";
  text: string;
}

export function DeveloperHubPage() {
  const [plugins, setPlugins] = useState<any[]>([]);
  const [providers, setProviders] = useState<any[]>([]);
  const [verifying, setVerifying] = useState(false);
  const [verifyMap, setVerifyMap] = useState<Record<string, any>>({});
  const [msgStatus, setMsgStatus] = useState<any | null>(null);
  const [senderId, setSenderId] = useState("+15550199");
  const [cmd, setCmd] = useState("HELP");
  const [log, setLog] = useState<ChatLine[]>([
    { dir: "out", text: "Messaging Bridge Dev Sandbox ready. Send HELP, GAMES, PLAY classic-hangman, or PLAY storyverse." },
  ]);

  useEffect(() => {
    apiRequest<{ plugins: any[] }>("/api/v1/plugins").then((d) => setPlugins(d.plugins));
    apiRequest<{ providers: any[] }>("/api/v1/providers").then((d) => setProviders(d.providers));
    apiRequest("/api/v1/messaging/status").then(setMsgStatus);
  }, []);

  const runVerifyProviders = async () => {
    setVerifying(true);
    try {
      const res = await apiRequest<{ providers: any[] }>("/api/v1/providers/verify");
      const nextMap: Record<string, any> = {};
      for (const item of res.providers ?? []) nextMap[item.id] = item;
      setVerifyMap(nextMap);
    } catch {
      // keep existing UI state on transient error
    } finally {
      setVerifying(false);
    }
  };

  const sendCommand = async (body: string) => {
    if (!body.trim()) return;
    setLog((prev) => [...prev, { dir: "in", text: body.trim() }]);
    setCmd("");
    try {
      const res = await apiRequest<{ response: { text: string } }>("/api/v1/messaging/sandbox/command", {
        method: "POST",
        body: JSON.stringify({ channel: "sandbox", senderId, body: body.trim() }),
      });
      setLog((prev) => [...prev, { dir: "out", text: res.response.text }]);
    } catch (err: any) {
      setLog((prev) => [...prev, { dir: "out", text: `Error: ${err.message}` }]);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-white/[0.08] pb-5">
        <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-foundry-amber">SDK, Plugins & Marketplace</div>
        <h1 className="mt-1 font-poster text-4xl font-extrabold uppercase tracking-wide text-foundry-ink">Developer Hub</h1>
        <p className="mt-1 text-sm text-foundry-muted">
          Inspect live provider adapters, registered SDK plugins, the engine contract, and test SMS/WhatsApp commands.
        </p>
      </div>

      {/* Provider & Integration Marketplace */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-poster text-2xl font-bold uppercase text-foundry-ink">
            <Plug className="h-5 w-5 text-foundry-teal" /> Provider & Integration Marketplace
          </h2>
          <button
            type="button"
            disabled={verifying}
            onClick={runVerifyProviders}
            className="inline-flex items-center gap-1.5 rounded-lg border border-foundry-teal/40 bg-foundry-teal/10 px-3.5 py-1.5 text-xs font-semibold text-teal-200 hover:bg-foundry-teal/20 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${verifying ? "animate-spin" : ""}`} />
            {verifying ? "Verifying…" : "Verify Connections"}
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {providers.map((p) => {
            const live = verifyMap[p.id];
            const displayStatus = live?.status ?? p.status;
            return (
              <div key={p.id} className="foundry-card rounded-xl p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase text-foundry-dim">{p.category}</span>
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                        displayStatus === "connected"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : displayStatus === "local-active"
                          ? "bg-foundry-teal/20 text-foundry-teal"
                          : displayStatus === "auth_failed" || displayStatus === "network_error"
                          ? "bg-foundry-signal/20 text-rose-200"
                          : "bg-white/[0.07] text-foundry-muted"
                      }`}
                    >
                      {displayStatus}
                    </span>
                  </div>
                  <div className="mt-1.5 font-display text-base font-bold text-foundry-ink">{p.name}</div>
                  <p className="mt-1 text-xs text-foundry-muted leading-relaxed">{p.description}</p>
                </div>
                <div className="border-t border-white/[0.06] pt-2.5 space-y-1">
                  <div className="text-[11px] text-slate-300">{live?.message ?? p.notes}</div>
                  {p.requiredEnvVars?.length > 0 && (
                    <div className="font-mono text-[10px] text-foundry-amber">Env: {p.requiredEnvVars.join(", ")}</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Messaging Bridge Dev Sandbox */}
        <section className="foundry-card rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-poster text-2xl font-bold uppercase text-foundry-ink">
              <MessageSquare className="h-5 w-5 text-foundry-amber" /> Messaging Bridge
            </h2>
            <span className="rounded border border-foundry-amber/40 bg-foundry-amber/10 px-2.5 py-0.5 font-mono text-[10px] text-foundry-amber">
              {msgStatus?.twilioConfigured ? "Twilio Active" : "DEV SANDBOX"}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-foundry-muted">
            Routes directly through <code className="text-foundry-teal">MessagingService → PlayforgeEngine</code>.
          </p>

          <div className="mt-3 flex items-center gap-2 text-xs">
            <label htmlFor="sms-sender" className="font-mono text-foundry-dim">Sender:</label>
            <input
              id="sms-sender"
              value={senderId}
              onChange={(e) => setSenderId(e.target.value)}
              className="rounded-md border border-white/10 bg-foundry-bg px-2.5 py-1 font-mono text-xs text-foundry-ink"
            />
          </div>

          <div className="mt-3 flex-1 max-h-72 min-h-[220px] space-y-2 overflow-y-auto rounded-xl border border-white/10 bg-[#07090C] p-4">
            {log.map((line, idx) => (
              <div
                key={idx}
                className={`whitespace-pre-wrap rounded-lg px-3 py-2 font-mono text-xs ${
                  line.dir === "in"
                    ? "ml-auto max-w-[80%] bg-foundry-amber/20 text-amber-100"
                    : "mr-auto max-w-[92%] bg-white/[0.05] text-slate-200"
                }`}
              >
                {line.text}
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {["HELP", "GAMES", "PLAY classic-hangman", "GUESS E", "PLAY storyverse", "STATUS", "QUIT"].map((q) => (
              <button
                key={q}
                onClick={() => void sendCommand(q)}
                className="rounded border border-white/10 bg-white/[0.04] px-2 py-1 font-mono text-[10px] text-foundry-muted hover:border-foundry-amber hover:text-foundry-ink"
              >
                {q}
              </button>
            ))}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); void sendCommand(cmd); }} className="mt-3 flex gap-2">
            <input
              id="sms-cmd"
              value={cmd}
              onChange={(e) => setCmd(e.target.value)}
              placeholder="Send SMS command…"
              className="flex-1 rounded-lg border border-white/10 bg-foundry-bg px-3.5 py-2 font-mono text-xs text-foundry-ink focus:border-foundry-amber focus:outline-none"
            />
            <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-foundry-amber px-4 py-2 text-xs font-bold text-foundry-bg">
              <Send className="h-3.5 w-3.5" /> Send
            </button>
          </form>
        </section>

        <section className="space-y-4">
          <div className="foundry-card rounded-2xl p-6">
            <h2 className="flex items-center gap-2 font-poster text-2xl font-bold uppercase text-foundry-ink">
              <Wrench className="h-5 w-5 text-foundry-teal" /> Registered Plugins
            </h2>
            <div className="mt-3 space-y-2.5">
              {plugins.map((p) => (
                <div key={p.pluginId} className="rounded-lg border border-white/10 bg-foundry-bg p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foundry-ink">{p.name}</span>
                    <span className="font-mono text-xs text-foundry-teal">v{p.version}</span>
                  </div>
                  <p className="mt-1 text-xs text-foundry-muted">{p.description}</p>
                  <div className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] text-foundry-amber">
                    <CheckCircle2 className="h-3 w-3" /> {p.gameSlugs.join(", ")}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="foundry-card rounded-2xl p-6">
            <h2 className="flex items-center gap-2 font-poster text-2xl font-bold uppercase text-foundry-ink">
              <Code2 className="h-5 w-5 text-foundry-amber" /> Game Blueprint 2.0 Pipeline
            </h2>
            <pre className="mt-3 overflow-x-auto rounded-xl bg-[#07090C] p-4 font-mono text-[11px] leading-relaxed text-teal-100">
{`Idea → GDD & Visual Bible → Game Blueprint (Zod v2.0)
  → Asset Studio (PNG/JPG/WebP/SVG/Audio)
  → Animation & Canvas Particle VFX
  → Web Audio Synth + 4-Bus Mixer
  → Safe Logic Node Graph (DAG, zero eval)
  → Test Report → Version Rollback → Publish`}
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
}
