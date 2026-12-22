import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Save } from "lucide-react";
import { useToast } from "../components/Toast";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../lib/api";

export function SettingsPage() {
  const { user, profile, refresh } = useAuth();
  const toast = useToast();
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [accentColor, setAccentColor] = useState("#22D3EE");

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setBio(profile.bio);
      setAccentColor(profile.accentColor);
    }
  }, [profile]);

  if (!user) {
    return (
      <div className="mx-auto max-w-lg lab-card rounded-3xl p-8 text-center">
        <h1 className="font-display text-2xl font-bold text-white">Sign in to manage settings</h1>
        <Link to="/auth" className="mt-5 inline-block rounded-xl bg-cyan-400 px-6 py-2.5 text-sm font-semibold text-slate-950">Sign In</Link>
      </div>
    );
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/api/v1/profile", {
        method: "PATCH",
        body: JSON.stringify({ displayName, bio, accentColor }),
      });
      await refresh();
      toast.push("success", "Settings saved!");
    } catch (err: any) {
      toast.push("error", err.message);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-cyan-400">Preferences</div>
        <h1 className="mt-1 font-display text-3xl font-bold text-white">Account Settings</h1>
      </div>

      <form onSubmit={save} className="lab-card rounded-2xl p-6 space-y-4">
        <div>
          <label className="font-mono text-xs uppercase text-slate-400">Display Name</label>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-white/10 bg-lab-bg px-4 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
          />
        </div>
        <div>
          <label className="font-mono text-xs uppercase text-slate-400">Bio</label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={3}
            className="mt-1.5 w-full rounded-xl border border-white/10 bg-lab-bg px-4 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
          />
        </div>
        <div>
          <label className="font-mono text-xs uppercase text-slate-400">Profile Accent</label>
          <div className="mt-2 flex gap-2">
            {["#22D3EE", "#8B5CF6", "#F59E0B", "#10B981", "#F43F5E"].map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => setAccentColor(c)}
                className={`h-8 w-8 rounded-full border-2 ${accentColor === c ? "border-white scale-110" : "border-transparent"}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>
        <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-300">
          <Save className="h-4 w-4" /> Save Changes
        </button>
      </form>
    </div>
  );
}
