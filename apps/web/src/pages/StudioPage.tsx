import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  FileText,
  FlaskConical,
  GitBranch,
  History,
  Image,
  Layers,
  Play,
  Plus,
  Redo2,
  Save,
  Send,
  Sparkles,
  Undo2,
  Volume2,
  Wrench,
} from "lucide-react";
import {
  AnimationVfxPanel,
  AssetStudioPanel,
  AudioStudioPanel,
  GddEditorPanel,
  LogicGraphPanel,
} from "../components/studio/StudioSubViews";
import { useToast } from "../components/Toast";
import { useAuth } from "../context/AuthContext";
import { ParticleCanvas } from "../lib/audioVfx";
import { apiRequest } from "../lib/api";

type StudioTab = "canvas" | "gdd" | "assets" | "vfx" | "audio" | "logic" | "versions";

export function StudioPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [projects, setProjects] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [project, setProject] = useState<any | null>(null);
  const [blueprint, setBlueprint] = useState<any | null>(null);
  const [gdd, setGdd] = useState<any | null>(null);
  const [assets, setAssets] = useState<any[]>([]);
  const [versions, setVersions] = useState<any[]>([]);
  const [validation, setValidation] = useState<any | null>(null);
  const [testReport, setTestReport] = useState<any | null>(null);

  const [tab, setTab] = useState<StudioTab>("canvas");
  const [sceneId, setSceneId] = useState<string>("");
  const [selectedObjId, setSelectedObjId] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<any[]>([]);
  const [redoStack, setRedoStack] = useState<any[]>([]);

  const [newTitle, setNewTitle] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newGenre, setNewGenre] = useState("adventure");

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef<string | null>(null);

  const loadProjects = async () => {
    if (!user) return;
    const d = await apiRequest<{ projects: any[] }>("/api/v1/creator/projects");
    setProjects(d.projects);
  };

  useEffect(() => {
    void loadProjects();
  }, [user]);

  const openProject = async (id: string) => {
    const res = await apiRequest(`/api/v1/creator/projects/${id}/blueprint`);
    setSelectedId(id);
    setProject(res.project);
    setBlueprint(res.project.content);
    setGdd(res.gdd?.content ?? null);
    setAssets(res.assets ?? []);
    setVersions(res.versions ?? []);
    setValidation(res.validation);
    setSceneId(res.project.content.startSceneId);
    setSelectedObjId(res.project.content.scenes[0]?.objects?.[0]?.id ?? null);
    setUndoStack([]);
    setRedoStack([]);
    setTestReport(null);
  };

  const commitBlueprint = (next: any) => {
    if (blueprint) {
      setUndoStack((u) => [...u.slice(-24), blueprint]);
      setRedoStack([]);
    }
    setBlueprint(next);
  };

  const undo = () => {
    if (!undoStack.length || !blueprint) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, blueprint]);
    setBlueprint(prev);
  };

  const redo = () => {
    if (!redoStack.length || !blueprint) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, blueprint]);
    setBlueprint(next);
  };

  const createProject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest("/api/v1/creator/projects", {
        method: "POST",
        body: JSON.stringify({ title: newTitle.trim(), slug: newSlug.trim().toLowerCase(), genre: newGenre }),
      });
      toast.push("success", `Project "${res.project.title}" created!`);
      setNewTitle("");
      setNewSlug("");
      await loadProjects();
      await openProject(res.project.projectId);
    } catch (err: any) {
      toast.push("error", err.message);
    }
  };

  const saveBlueprint = async () => {
    if (!selectedId || !blueprint) return;
    try {
      const res = await apiRequest(`/api/v1/creator/projects/${selectedId}/blueprint`, {
        method: "PUT",
        body: JSON.stringify({ content: blueprint, note: "Saved in PLAYFORGE 2.0 Studio" }),
      });
      setProject(res.project);
      setValidation(res.validation);
      toast.push(res.validation.valid ? "success" : "info", `Saved v${res.project.version}`);
      const detail = await apiRequest(`/api/v1/creator/projects/${selectedId}/blueprint`);
      setVersions(detail.versions ?? []);
      await loadProjects();
    } catch (err: any) {
      toast.push("error", err.message);
    }
  };

  const saveGdd = async (nextGdd: any, confirmOverwriteLocked: boolean) => {
    setGdd(nextGdd);
    if (!selectedId) return;
    try {
      await apiRequest(`/api/v1/creator/projects/${selectedId}/gdd`, {
        method: "PUT",
        body: JSON.stringify({ content: nextGdd, confirmOverwriteLocked }),
      });
    } catch (err: any) {
      toast.push("error", err.message);
    }
  };

  const runTestReport = async () => {
    if (!selectedId) return;
    try {
      const res = await apiRequest(`/api/v1/creator/projects/${selectedId}/test-report`, { method: "POST" });
      setTestReport(res.report);
      toast.push(res.report.passed ? "success" : "error", res.report.passed ? "All smoke checks passed!" : "Issues detected — see console below.");
    } catch (err: any) {
      toast.push("error", err.message);
    }
  };

  const runPreview = async () => {
    if (!selectedId) return;
    try {
      const res = await apiRequest<{ session: { sessionId: string } }>(`/api/v1/creator/projects/${selectedId}/preview`, { method: "POST" });
      navigate(`/play/session/${res.session.sessionId}`);
    } catch (err: any) {
      toast.push("error", err.message);
    }
  };

  const publishProject = async () => {
    if (!selectedId) return;
    try {
      const res = await apiRequest(`/api/v1/creator/projects/${selectedId}/publish`, { method: "POST" });
      setProject(res.project);
      await loadProjects();
      toast.push("success", res.project.status === "published" ? "Published live to Explore!" : "Submitted for Admin Moderation.");
    } catch (err: any) {
      toast.push("error", err.message);
    }
  };

  const rollbackVersion = async (versionId: string) => {
    if (!selectedId) return;
    try {
      const res = await apiRequest(`/api/v1/creator/projects/${selectedId}/rollback`, {
        method: "POST",
        body: JSON.stringify({ versionId }),
      });
      setProject(res.project);
      setBlueprint(res.project.content);
      toast.push("success", `Rolled back to v${res.project.version}`);
      await openProject(selectedId);
    } catch (err: any) {
      toast.push("error", err.message);
    }
  };

  const activeScene = blueprint?.scenes?.find((s: any) => s.id === sceneId) ?? blueprint?.scenes?.[0];
  const selectedObj = activeScene?.objects?.find((o: any) => o.id === selectedObjId);

  const updateSelectedObj = (patch: any) => {
    if (!activeScene || !selectedObj) return;
    commitBlueprint({
      ...blueprint,
      scenes: blueprint.scenes.map((s: any) =>
        s.id === activeScene.id
          ? { ...s, objects: s.objects.map((o: any) => (o.id === selectedObj.id ? { ...o, ...patch } : o)) }
          : s
      ),
    });
  };

  const addObjectToScene = (kind: string) => {
    if (!activeScene) return;
    const id = `obj-${Date.now().toString(36)}`;
    const obj = {
      id,
      label: `New ${kind}`,
      kind,
      x: 50,
      y: 50,
      w: 18,
      h: 18,
      layer: 2,
      color: kind === "door" ? "#E05246" : kind === "collectible" ? "#E8A33D" : "#4EC4B6",
      description: "",
      scoreDelta: kind === "collectible" ? 50 : 0,
    };
    commitBlueprint({
      ...blueprint,
      scenes: blueprint.scenes.map((s: any) => (s.id === activeScene.id ? { ...s, objects: [...s.objects, obj] } : s)),
    });
    setSelectedObjId(id);
  };

  const addScene = () => {
    const id = `scene-${Date.now().toString(36)}`;
    commitBlueprint({
      ...blueprint,
      scenes: [
        ...blueprint.scenes,
        { id, title: `Scene ${blueprint.scenes.length + 1}`, description: "Describe this scene.", backgroundColor: "#111419", isEnding: false, objects: [] },
      ],
    });
    setSceneId(id);
  };

  const handleCanvasMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || !canvasRef.current || !activeScene) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(8, Math.min(92, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const y = Math.max(10, Math.min(90, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
    setBlueprint((bp: any) => ({
      ...bp,
      scenes: bp.scenes.map((s: any) =>
        s.id === activeScene.id
          ? { ...s, objects: s.objects.map((o: any) => (o.id === draggingRef.current ? { ...o, x, y } : o)) }
          : s
      ),
    }));
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-lg foundry-card rounded-2xl p-10 text-center my-8">
        <Wrench className="mx-auto h-9 w-9 text-foundry-amber" />
        <h1 className="mt-4 font-poster text-4xl font-bold uppercase text-foundry-ink">PLAYFORGE 2.0 Studio</h1>
        <p className="mt-2 text-sm text-foundry-muted">
          Sign in to access the Visual Scene Canvas, GDD & Visual Bible Designer, Asset Studio, Animation/VFX Lab, Web Audio Mixer, Logic Node Graph, and Publishing Pipeline.
        </p>
        <Link to="/auth" className="mt-6 inline-block rounded-lg bg-foundry-amber px-6 py-2.5 text-sm font-bold text-foundry-bg">
          Sign In to Open Studio
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top DCC Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-foundry-surface px-4 py-3">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-foundry-amber">PLAYFORGE 2.0 · Creator Ecosystem</div>
          <h1 className="font-poster text-2xl font-extrabold uppercase tracking-wide text-foundry-ink leading-none mt-0.5">
            {project ? `${project.title} (v${project.version})` : "Game Studio Workspace"}
          </h1>
        </div>

        {project && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button onClick={undo} disabled={!undoStack.length} title="Undo" className="rounded-md border border-white/10 p-2 text-foundry-muted hover:text-foundry-ink disabled:opacity-30"><Undo2 className="h-4 w-4" /></button>
            <button onClick={redo} disabled={!redoStack.length} title="Redo" className="rounded-md border border-white/10 p-2 text-foundry-muted hover:text-foundry-ink disabled:opacity-30"><Redo2 className="h-4 w-4" /></button>
            <button onClick={() => void saveBlueprint()} className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-3 py-1.5 text-xs font-semibold text-foundry-ink hover:bg-white/15"><Save className="h-3.5 w-3.5" /> Save</button>
            <button onClick={() => void runTestReport()} className="inline-flex items-center gap-1.5 rounded-md border border-foundry-teal/40 bg-foundry-teal/15 px-3 py-1.5 text-xs font-semibold text-foundry-teal"><FlaskConical className="h-3.5 w-3.5" /> Test</button>
            <button onClick={() => void runPreview()} className="inline-flex items-center gap-1.5 rounded-md border border-foundry-amber/40 bg-foundry-amber/15 px-3 py-1.5 text-xs font-semibold text-foundry-amber"><Play className="h-3.5 w-3.5" /> Preview</button>
            <button onClick={() => void publishProject()} className="inline-flex items-center gap-1.5 rounded-md bg-foundry-amber px-3.5 py-1.5 text-xs font-bold text-foundry-bg hover:brightness-110"><Send className="h-3.5 w-3.5" /> Publish</button>
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        {/* Left Project Explorer */}
        <aside className="space-y-4">
          <form onSubmit={createProject} className="foundry-card rounded-xl p-4 space-y-2.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-amber inline-flex items-center gap-1"><Plus className="h-3.5 w-3.5" /> New Blueprint Project</div>
            <input required value={newTitle} onChange={(e) => { setNewTitle(e.target.value); if (!newSlug) setNewSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")); }} placeholder="Game title" className="w-full rounded-md border border-white/10 bg-foundry-bg px-3 py-1.5 text-xs text-foundry-ink" />
            <input required value={newSlug} onChange={(e) => setNewSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} placeholder="game-slug" className="w-full rounded-md border border-white/10 bg-foundry-bg px-3 py-1.5 font-mono text-[11px] text-foundry-teal" />
            <select value={newGenre} onChange={(e) => setNewGenre(e.target.value)} className="w-full rounded-md border border-white/10 bg-foundry-bg px-3 py-1.5 text-xs text-foundry-ink">
              {["adventure", "mystery", "puzzle", "story", "sci-fi"].map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
            <button type="submit" className="w-full rounded-md bg-foundry-amber py-2 text-xs font-bold uppercase text-foundry-bg">Create Project</button>
          </form>

          <div className="foundry-card rounded-xl p-4 space-y-2">
            <div className="font-mono text-[10px] uppercase text-foundry-dim">Your Blueprints ({projects.length})</div>
            {projects.length === 0 ? (
              <p className="text-xs text-foundry-dim">Create your first Blueprint above.</p>
            ) : (
              projects.map((p) => (
                <button key={p.projectId} onClick={() => void openProject(p.projectId)} className={`w-full rounded-lg border p-2.5 text-left transition ${selectedId === p.projectId ? "border-foundry-amber bg-foundry-amber/10" : "border-white/[0.07] bg-foundry-bg hover:border-white/20"}`}>
                  <div className="truncate text-xs font-bold text-foundry-ink">{p.title}</div>
                  <div className="mt-0.5 flex justify-between font-mono text-[10px] text-foundry-dim">
                    <span>v{p.version}</span>
                    <span className={p.status === "published" ? "text-emerald-300" : "text-foundry-amber"}>{p.status}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Main DCC Workspace */}
        <section className="space-y-4 min-w-0">
          {!blueprint ? (
            <div className="foundry-card flex min-h-[380px] flex-col items-center justify-center rounded-xl p-12 text-center">
              <Wrench className="h-9 w-9 text-foundry-amber/70 mb-3" />
              <h2 className="font-poster text-3xl font-bold uppercase text-foundry-ink">Describe → Design → Build → Publish</h2>
              <p className="mt-2 max-w-md text-sm text-foundry-muted">
                Create or open a PLAYFORGE 2.0 Blueprint project on the left to unlock the visual scene canvas, GDD editor, Asset uploader, Animation/VFX lab, Web Audio mixer, and Logic Node Graph.
              </p>
            </div>
          ) : (
            <>
              {/* Module Switcher Tabs */}
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
                {[
                  { id: "canvas", label: "Scene Canvas", icon: Layers },
                  { id: "gdd", label: "GDD & Visual Bible", icon: FileText },
                  { id: "assets", label: "Asset Studio", icon: Image },
                  { id: "vfx", label: "Animation & VFX", icon: Sparkles },
                  { id: "audio", label: "Audio Mixer", icon: Volume2 },
                  { id: "logic", label: "Logic Graph", icon: GitBranch },
                  { id: "versions", label: "Versions", icon: History },
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button key={t.id} onClick={() => setTab(t.id as StudioTab)} className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${tab === t.id ? "border-foundry-amber bg-foundry-amber/15 text-foundry-amber" : "border-white/10 bg-foundry-surface text-foundry-muted hover:text-foundry-ink"}`}>
                      <Icon className="h-3.5 w-3.5" /> {t.label}
                    </button>
                  );
                })}
              </div>

              {tab === "canvas" && activeScene && (
                <div className="grid gap-4 xl:grid-cols-[1fr_260px]">
                  <div className="foundry-card rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {blueprint.scenes.map((s: any) => (
                          <button key={s.id} onClick={() => { setSceneId(s.id); setSelectedObjId(null); }} className={`rounded px-2.5 py-1 text-xs font-semibold ${s.id === activeScene.id ? "bg-foundry-amber text-foundry-bg" : "bg-white/[0.06] text-foundry-muted"}`}>
                            {s.title}
                          </button>
                        ))}
                        <button onClick={addScene} className="rounded border border-dashed border-white/25 px-2 py-1 text-xs text-foundry-muted hover:text-foundry-ink">+ Scene</button>
                      </div>
                      <div className="flex gap-1">
                        {["collectible", "door", "terminal", "character"].map((k) => (
                          <button key={k} onClick={() => addObjectToScene(k)} className="rounded bg-white/[0.06] px-2 py-1 font-mono text-[10px] text-foundry-teal hover:bg-foundry-teal/20">+{k}</button>
                        ))}
                      </div>
                    </div>

                    <div
                      ref={canvasRef}
                      onPointerMove={handleCanvasMove}
                      onPointerUp={() => { draggingRef.current = null; }}
                      onPointerLeave={() => { draggingRef.current = null; }}
                      style={{
                        backgroundColor: activeScene.backgroundColor,
                        backgroundImage: activeScene.backgroundAssetId ? `url(/api/v1/assets/${activeScene.backgroundAssetId}/file)` : undefined,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                      }}
                      className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-white/15 select-none"
                    >
                      {activeScene.ambientVfxId && blueprint.vfx[0] && (
                        <ParticleCanvas config={blueprint.vfx[0]} className="absolute inset-0 opacity-60" />
                      )}
                      {activeScene.objects.map((obj: any) => (
                        <div
                          key={obj.id}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            setSelectedObjId(obj.id);
                            draggingRef.current = obj.id;
                          }}
                          style={{
                            left: `${obj.x}%`,
                            top: `${obj.y}%`,
                            width: `${obj.w}%`,
                            height: `${obj.h}%`,
                            transform: "translate(-50%, -50%)",
                            borderColor: selectedObjId === obj.id ? "#E8A33D" : obj.color,
                            backgroundColor: `${obj.color}30`,
                          }}
                          className="absolute flex cursor-grab flex-col items-center justify-center rounded-lg border-2 text-center active:cursor-grabbing"
                        >
                          <span className="font-display text-[11px] font-bold text-white drop-shadow px-1 truncate max-w-full">{obj.label}</span>
                          <span className="font-mono text-[9px] text-slate-300">{obj.x}%, {obj.y}%</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Right Inspector */}
                  <div className="foundry-card rounded-xl p-4 space-y-3 text-xs">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-amber">Inspector</div>
                    {selectedObj ? (
                      <>
                        <input value={selectedObj.label} onChange={(e) => updateSelectedObj({ label: e.target.value })} className="w-full rounded border border-white/10 bg-foundry-bg px-2.5 py-1.5 text-foundry-ink" />
                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-foundry-dim">Grants Item<input value={selectedObj.grantsItem ?? ""} onChange={(e) => updateSelectedObj({ grantsItem: e.target.value || undefined })} className="mt-1 w-full rounded border border-white/10 bg-foundry-bg px-2 py-1 text-foundry-ink" /></label>
                          <label className="text-foundry-dim">Requires<input value={selectedObj.requiresItem ?? ""} onChange={(e) => updateSelectedObj({ requiresItem: e.target.value || undefined })} className="mt-1 w-full rounded border border-white/10 bg-foundry-bg px-2 py-1 text-foundry-ink" /></label>
                        </div>
                        <label className="block text-foundry-dim">Go To Scene
                          <select value={selectedObj.targetSceneId ?? ""} onChange={(e) => updateSelectedObj({ targetSceneId: e.target.value || undefined })} className="mt-1 w-full rounded border border-white/10 bg-foundry-bg px-2 py-1 text-foundry-ink">
                            <option value="">(None)</option>
                            {blueprint.scenes.map((s: any) => <option key={s.id} value={s.id}>{s.title}</option>)}
                          </select>
                        </label>
                        <label className="block text-foundry-dim">Score Delta
                          <input type="number" value={selectedObj.scoreDelta ?? 0} onChange={(e) => updateSelectedObj({ scoreDelta: Number(e.target.value) })} className="mt-1 w-full rounded border border-white/10 bg-foundry-bg px-2 py-1 text-foundry-ink" />
                        </label>
                      </>
                    ) : (
                      <p className="text-foundry-dim">Drag or click an object on the canvas to edit its properties.</p>
                    )}
                  </div>
                </div>
              )}

              {tab === "gdd" && gdd && (
                <GddEditorPanel gdd={gdd} blueprint={blueprint} projectId={selectedId} onSaveGdd={saveGdd} onUpdateBlueprint={commitBlueprint} toast={toast} />
              )}
              {tab === "assets" && (
                <AssetStudioPanel
                  projectId={selectedId}
                  assets={assets}
                  onReloadAssets={() => openProject(selectedId!)}
                  onAssignBackground={(assetId: string) => {
                    commitBlueprint({
                      ...blueprint,
                      scenes: blueprint.scenes.map((s: any) => (s.id === activeScene.id ? { ...s, backgroundAssetId: assetId } : s)),
                    });
                    toast.push("success", "Assigned image as active scene background!");
                  }}
                  toast={toast}
                />
              )}
              {tab === "vfx" && <AnimationVfxPanel blueprint={blueprint} onUpdateBlueprint={commitBlueprint} />}
              {tab === "audio" && <AudioStudioPanel blueprint={blueprint} onUpdateBlueprint={commitBlueprint} toast={toast} />}
              {tab === "logic" && <LogicGraphPanel blueprint={blueprint} onUpdateBlueprint={commitBlueprint} />}
              {tab === "versions" && (
                <div className="foundry-card rounded-xl p-5 space-y-2 text-xs">
                  {versions.map((v) => (
                    <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-foundry-bg px-3 py-2.5">
                      <span className="font-mono font-bold text-foundry-amber">v{v.version}</span>
                      <span className="text-foundry-muted">{v.note}</span>
                      <button onClick={() => void rollbackVersion(v.id)} className="rounded border border-white/15 px-2.5 py-1 text-foundry-teal hover:bg-foundry-teal/10">Rollback</button>
                    </div>
                  ))}
                </div>
              )}

              {/* Bottom Console / Test Report Dock */}
              {(validation || testReport) && (
                <div className="foundry-card rounded-xl p-4 font-mono text-[11px] space-y-1.5">
                  <div className="flex items-center justify-between text-foundry-dim uppercase">
                    <span>Console & Validation</span>
                    {testReport && (
                      <span className={testReport.passed ? "text-emerald-300" : "text-foundry-signal"}>
                        {testReport.passed ? "SMOKE TEST PASSED" : "TEST ISSUES FOUND"}
                      </span>
                    )}
                  </div>
                  {testReport
                    ? testReport.checks.map((c: any, i: number) => (
                        <div key={i} className={c.status === "pass" ? "text-emerald-300" : c.status === "warn" ? "text-foundry-amber" : "text-foundry-signal"}>
                          [{c.status.toUpperCase()}] {c.name}: {c.detail}
                        </div>
                      ))
                    : validation?.valid ? (
                        <div className="inline-flex items-center gap-1.5 text-emerald-300"><CheckCircle2 className="h-3.5 w-3.5" /> Valid Blueprint v2.0 ({validation.stats.scenes} scenes, {validation.stats.objects} objects, {validation.stats.nodes} logic nodes)</div>
                      ) : (
                        validation?.issues?.map((i: any, idx: number) => <div key={idx} className="text-foundry-signal">[{i.severity}] {i.path}: {i.message}</div>)
                      )}
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
