import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Sparkles, Wrench } from "lucide-react";
import { useToast } from "../components/Toast";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../lib/api";

export function AiCreatorPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [status, setStatus] = useState<{ configured: boolean; provider: string; model?: string; message: string } | null>(null);
  const [prompt, setPrompt] = useState("");
  const [templateType, setTemplateType] = useState<"story" | "trivia" | "hangman">("story");
  const [result, setResult] = useState<any | null>(null);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    apiRequest("/api/v1/ai/status").then(setStatus).catch(() => {});
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setResult(null);
    try {
      const res = await apiRequest("/api/v1/ai/generate", {
        method: "POST",
        body: JSON.stringify({ prompt, templateType }),
      });
      setResult(res);
      toast.push("success", "Structured package generated and validated!");
    } catch (err: any) {
      toast.push("error", err.message);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-violet-400">Schema-Validated Generation</div>
        <h1 className="mt-1 font-display text-3xl font-bold text-white">AI Game Creator</h1>
        <p className="mt-1 text-sm text-slate-400">
          Describe a game concept in plain English. When Gemini is configured server-side, outputs are strictly validated against PLAYFORGE's declarative JSON schemas before entering Game Studio.
        </p>
      </div>

      {status && (
        <div
          className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${
            status.configured
              ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-100"
              : "border-amber-400/35 bg-amber-500/10 text-amber-100"
          }`}
        >
          {status.configured ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
          ) : (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
          )}
          <div>
            <div className="font-mono text-xs uppercase font-semibold">
              Provider status: {status.provider} {status.model ? `(${status.model})` : ""}
            </div>
            <p className="mt-1 text-xs leading-relaxed opacity-90">{status.message}</p>
            {!status.configured && (
              <Link
                to="/studio"
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300"
              >
                <Wrench className="h-3.5 w-3.5" /> Open Studio Templates Instead
              </Link>
            )}
          </div>
        </div>
      )}

      <form onSubmit={handleGenerate} className="lab-card rounded-2xl p-6 space-y-4">
        <div>
          <label className="font-mono text-xs uppercase text-slate-400">Target Template</label>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(["story", "trivia", "hangman"] as const).map((t) => (
              <button
                type="button"
                key={t}
                onClick={() => setTemplateType(t)}
                className={`rounded-xl border py-2 text-xs font-semibold uppercase ${
                  templateType === t
                    ? "border-violet-400 bg-violet-500/20 text-violet-200"
                    : "border-white/10 bg-white/5 text-slate-400"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="font-mono text-xs uppercase text-slate-400">Game Concept Prompt</label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={4}
            placeholder="e.g. A tense branching story set inside a sunken glass research dome where the player must restore oxygen before sunset."
            className="mt-2 w-full rounded-xl border border-white/10 bg-lab-bg p-3.5 text-sm text-white placeholder:text-slate-600 focus:border-violet-400 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={!user || !status?.configured || prompt.trim().length < 10 || generating}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-40"
        >
          <Sparkles className="h-4 w-4" />
          {!user ? "Sign In Required" : generating ? "Generating…" : status?.configured ? "Generate Validated Draft" : "Requires GEMINI_API_KEY"}
        </button>
      </form>

      {result && (
        <div className="lab-card rounded-2xl p-6 space-y-3">
          <div className="font-mono text-xs uppercase text-emerald-300">Validated Declarative Package</div>
          <pre className="max-h-96 overflow-auto rounded-xl bg-[#070A10] p-4 font-mono text-xs text-cyan-100">
            {JSON.stringify(result.package, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
