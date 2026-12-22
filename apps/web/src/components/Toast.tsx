import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Award, CheckCircle2, Info, XCircle } from "lucide-react";

interface ToastItem {
  id: number;
  kind: "success" | "error" | "info" | "achievement";
  text: string;
}

const ToastContext = createContext<{ push: (kind: ToastItem["kind"], text: string) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const push = useCallback((kind: ToastItem["kind"], text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setItems((prev) => [...prev, { id, kind, text }]);
    setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm">
        {items.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-2xl backdrop-blur-xl ${
              t.kind === "achievement"
                ? "border-amber-400/50 bg-amber-950/90 text-amber-100"
                : t.kind === "error"
                ? "border-rose-500/40 bg-rose-950/90 text-rose-100"
                : t.kind === "success"
                ? "border-emerald-400/40 bg-emerald-950/90 text-emerald-100"
                : "border-cyan-400/40 bg-slate-900/95 text-slate-100"
            }`}
          >
            {t.kind === "achievement" && <Award className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />}
            {t.kind === "success" && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />}
            {t.kind === "error" && <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />}
            {t.kind === "info" && <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
