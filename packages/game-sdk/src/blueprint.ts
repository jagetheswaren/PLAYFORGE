import { defineGame } from "./index.js";
import type { GameDefinition } from "@playforge/game-engine";
import { GameBlueprintSchema, DEFAULT_GDD_SECTIONS } from "@playforge/shared";
import type {
  GameBlueprint,
  GameDesignDocument,
  GameManifest,
  ValidationIssue,
} from "@playforge/shared";

const UNSAFE_MARKUP = /<\s*script|javascript:|onerror\s*=|onload\s*=/i;

function scanUnsafe(value: unknown, path: string, issues: ValidationIssue[]): void {
  if (typeof value === "string") {
    if (UNSAFE_MARKUP.test(value)) {
      issues.push({ path, message: "Executable script markup is strictly prohibited in Blueprints.", severity: "error" });
    }
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => scanUnsafe(v, `${path}[${i}]`, issues));
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      scanUnsafe(v, path ? `${path}.${k}` : k, issues);
    }
  }
}

export interface BlueprintValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
  stats: {
    scenes: number;
    objects: number;
    nodes: number;
    edges: number;
    endings: number;
    reachableScenes: number;
    assetsReferenced: number;
  };
}

export function validateGameBlueprint(
  raw: unknown,
  knownAssetIds?: Set<string>
): BlueprintValidationResult {
  const issues: ValidationIssue[] = [];
  const parsed = GameBlueprintSchema.safeParse(raw);

  if (!parsed.success) {
    for (const err of parsed.error.issues) {
      issues.push({ path: err.path.join(".") || "blueprint", message: err.message, severity: "error" });
    }
    return {
      valid: false,
      issues,
      stats: { scenes: 0, objects: 0, nodes: 0, edges: 0, endings: 0, reachableScenes: 0, assetsReferenced: 0 },
    };
  }

  const bp = parsed.data;
  scanUnsafe(bp, "", issues);

  const sceneIds = new Set<string>();
  const objectIds = new Set<string>();
  const animIds = new Set(bp.animations.map((a) => a.id));
  const vfxIds = new Set(bp.vfx.map((v) => v.id));
  const audioIds = new Set(bp.audio.map((a) => a.id));
  const assetRefs = new Set<string>();
  let totalObjects = 0;

  for (const scene of bp.scenes) {
    if (sceneIds.has(scene.id)) {
      issues.push({ path: `scenes.${scene.id}`, message: `Duplicate scene ID "${scene.id}".`, severity: "error" });
    }
    sceneIds.add(scene.id);
    if (scene.backgroundAssetId) assetRefs.add(scene.backgroundAssetId);
    if (scene.ambientVfxId && !vfxIds.has(scene.ambientVfxId)) {
      issues.push({ path: `scenes.${scene.id}.ambientVfxId`, message: `Missing VFX preset "${scene.ambientVfxId}".`, severity: "warning" });
    }
    if (scene.musicTrackId && !audioIds.has(scene.musicTrackId)) {
      issues.push({ path: `scenes.${scene.id}.musicTrackId`, message: `Missing audio track "${scene.musicTrackId}".`, severity: "warning" });
    }
    for (const obj of scene.objects) {
      totalObjects += 1;
      if (objectIds.has(obj.id)) {
        issues.push({ path: `scenes.${scene.id}.objects.${obj.id}`, message: `Duplicate object ID "${obj.id}".`, severity: "warning" });
      }
      objectIds.add(obj.id);
      if (obj.assetId) assetRefs.add(obj.assetId);
      if (obj.animationId && !animIds.has(obj.animationId)) {
        issues.push({ path: `objects.${obj.id}.animationId`, message: `Missing animation "${obj.animationId}".`, severity: "warning" });
      }
      if (obj.vfxId && !vfxIds.has(obj.vfxId)) {
        issues.push({ path: `objects.${obj.id}.vfxId`, message: `Missing VFX "${obj.vfxId}".`, severity: "warning" });
      }
      if (obj.audioId && !audioIds.has(obj.audioId)) {
        issues.push({ path: `objects.${obj.id}.audioId`, message: `Missing audio "${obj.audioId}".`, severity: "warning" });
      }
    }
  }

  if (knownAssetIds) {
    for (const aid of assetRefs) {
      if (!knownAssetIds.has(aid)) {
        issues.push({ path: `assets.${aid}`, message: `Referenced asset "${aid}" does not exist in this project.`, severity: "error" });
      }
    }
  }

  if (!sceneIds.has(bp.startSceneId)) {
    issues.push({ path: "startSceneId", message: `Start scene "${bp.startSceneId}" not found.`, severity: "error" });
  }

  // Verify targetSceneId links on objects
  const adj = new Map<string, string[]>();
  for (const scene of bp.scenes) {
    const targets: string[] = [];
    for (const obj of scene.objects) {
      if (obj.targetSceneId) {
        if (!sceneIds.has(obj.targetSceneId)) {
          issues.push({
            path: `scenes.${scene.id}.objects.${obj.id}.targetSceneId`,
            message: `Object points to missing scene "${obj.targetSceneId}".`,
            severity: "error",
          });
        } else {
          targets.push(obj.targetSceneId);
        }
      }
    }
    adj.set(scene.id, targets);
  }

  // Also include logic graph goto_scene targets in reachability
  const nodeMap = new Map<string, typeof bp.logicGraph.nodes[number]>();
  for (const n of bp.logicGraph.nodes) {
    if (nodeMap.has(n.id)) {
      issues.push({ path: `logicGraph.nodes.${n.id}`, message: `Duplicate logic node ID "${n.id}".`, severity: "error" });
    }
    nodeMap.set(n.id, n);
    if (n.type === "action.goto_scene") {
      const target = String(n.params.sceneId ?? "");
      if (target && !sceneIds.has(target)) {
        issues.push({ path: `logicGraph.nodes.${n.id}.params.sceneId`, message: `Logic node targets missing scene "${target}".`, severity: "error" });
      }
    }
  }

  // Edge validity + DFS cycle detection on logic graph
  const logicAdj = new Map<string, string[]>();
  for (const edge of bp.logicGraph.edges) {
    if (!nodeMap.has(edge.from) || !nodeMap.has(edge.to)) {
      issues.push({ path: `logicGraph.edges.${edge.id}`, message: `Edge references missing node (${edge.from} → ${edge.to}).`, severity: "error" });
      continue;
    }
    const list = logicAdj.get(edge.from) ?? [];
    list.push(edge.to);
    logicAdj.set(edge.from, list);
  }

  const color = new Map<string, 0 | 1 | 2>(); // 0 unvisited, 1 visiting, 2 done
  let hasCycle = false;
  const dfs = (id: string) => {
    color.set(id, 1);
    for (const next of logicAdj.get(id) ?? []) {
      const c = color.get(next) ?? 0;
      if (c === 1) hasCycle = true;
      else if (c === 0) dfs(next);
    }
    color.set(id, 2);
  };
  for (const nid of nodeMap.keys()) {
    if ((color.get(nid) ?? 0) === 0) dfs(nid);
  }
  if (hasCycle) {
    issues.push({ path: "logicGraph.edges", message: "Cycle detected in Logic Node Graph — graphs must be acyclic (DAG).", severity: "error" });
  }

  // Scene reachability BFS
  const visited = new Set<string>();
  if (sceneIds.has(bp.startSceneId)) {
    const queue = [bp.startSceneId];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (visited.has(cur)) continue;
      visited.add(cur);
      for (const next of adj.get(cur) ?? []) {
        if (!visited.has(next)) queue.push(next);
      }
    }
  }
  const endings = bp.scenes.filter((s) => s.isEnding).length;
  if (endings === 0) {
    issues.push({ path: "scenes", message: "No ending scene marked yet (add an ending scene before publishing).", severity: "warning" });
  }
  if (visited.size < bp.scenes.length) {
    issues.push({
      path: "scenes",
      message: `${bp.scenes.length - visited.size} scene(s) are unreachable from start scene "${bp.startSceneId}".`,
      severity: "warning",
    });
  }

  return {
    valid: !issues.some((i) => i.severity === "error"),
    issues,
    stats: {
      scenes: bp.scenes.length,
      objects: totalObjects,
      nodes: bp.logicGraph.nodes.length,
      edges: bp.logicGraph.edges.length,
      endings,
      reachableScenes: visited.size,
      assetsReferenced: assetRefs.size,
    },
  };
}

export function createDefaultBlueprint(title: string): GameBlueprint {
  return {
    schemaVersion: "2.0",
    title,
    tagline: "Explore the vault, recover the relay key, and restore power.",
    description: "An interactive scene-and-logic Blueprint built in PLAYFORGE 2.0 Game Studio.",
    genre: "adventure",
    startSceneId: "scene-entry",
    startingHp: 100,
    visualBible: {
      artStyle: "Matte industrial sci-fi concept art",
      colorPalette: ["#0B0D10", "#E8A33D", "#4EC4B6", "#E05246"],
      environmentStyle: "Subterranean reinforced vault chambers with warm key lights",
      lightingRules: "High-contrast directional rim light separating interactive props",
      cameraRules: "Clean 16:9 orthographic scene framing",
      fontFamily: "Space Grotesk",
      characters: [
        {
          id: "char-engineer",
          name: "Chief Relay Engineer",
          role: "Protagonist",
          appearance: "Dark graphite utility jacket, amber visor strip, brass diagnostic satchel",
        },
      ],
    },
    animations: [
      { id: "anim-float", name: "Gentle Hover", preset: "float", durationMs: 2200, loop: true, easing: "ease-in-out", targetRole: "object" },
      { id: "anim-pulse", name: "Beacon Pulse", preset: "pulse", durationMs: 1400, loop: true, easing: "ease-in-out", targetRole: "environment" },
    ],
    vfx: [
      { id: "vfx-sparks", name: "Console Sparks", kind: "sparks", color: "#E8A33D", intensity: 0.65, speed: 1.2, scale: 1, opacity: 0.85, durationMs: 2000, emissionRate: 22, triggerEvent: "object.interact" },
      { id: "vfx-dust", name: "Vault Dust Motes", kind: "dust", color: "#4EC4B6", intensity: 0.4, speed: 0.6, scale: 1, opacity: 0.45, durationMs: 4000, emissionRate: 14, triggerEvent: "scene.enter" },
    ],
    audio: [
      { id: "sfx-pickup", name: "Artifact Pickup", bus: "sfx", source: "synth", synthPreset: "pickup", volume: 0.7, loop: false, triggerEvent: "item.collect" },
      { id: "sfx-unlock", name: "Bulkhead Unlock", bus: "sfx", source: "synth", synthPreset: "unlock", volume: 0.8, loop: false, triggerEvent: "door.open" },
      { id: "bgm-vault", name: "Vault Ambient Drone", bus: "music", source: "synth", synthPreset: "ambient-pad", volume: 0.3, loop: true, triggerEvent: "scene.enter" },
    ],
    audioMix: { master: 0.8, music: 0.45, sfx: 0.8, voice: 0.9, muted: false },
    scenes: [
      {
        id: "scene-entry",
        title: "Entry Bulkhead",
        description: "Emergency amber lamps illuminate a sealed relay chamber. Grab the Access Key before opening the core door.",
        backgroundColor: "#11161C",
        ambientVfxId: "vfx-dust",
        musicTrackId: "bgm-vault",
        isEnding: false,
        objects: [
          {
            id: "obj-key",
            label: "Access Key",
            kind: "collectible",
            x: 24,
            y: 52,
            w: 18,
            h: 18,
            layer: 2,
            color: "#E8A33D",
            description: "A brass relay card humming faintly beside the diagnostic crate.",
            animationId: "anim-float",
            audioId: "sfx-pickup",
            grantsItem: "Access Key",
            scoreDelta: 100,
          },
          {
            id: "obj-console",
            label: "Telemetry Console",
            kind: "terminal",
            x: 52,
            y: 34,
            w: 22,
            h: 22,
            layer: 1,
            color: "#4EC4B6",
            description: "Logs indicate the Core Vault awaits authorization.",
            vfxId: "vfx-sparks",
            grantsFlag: "console-read",
            scoreDelta: 40,
          },
          {
            id: "obj-door",
            label: "Core Vault Door",
            kind: "door",
            x: 78,
            y: 44,
            w: 18,
            h: 34,
            layer: 2,
            color: "#E05246",
            description: "Heavy reinforced bulkhead leading to the Vault Core.",
            audioId: "sfx-unlock",
            requiresItem: "Access Key",
            targetSceneId: "scene-core",
            scoreDelta: 150,
          },
        ],
      },
      {
        id: "scene-core",
        title: "Vault Core — Signal Restored",
        description: "You cleared the seal and brought the primary relay online. Broadcast verified!",
        backgroundColor: "#101A17",
        ambientVfxId: "vfx-sparks",
        isEnding: true,
        endingType: "victory",
        objects: [],
      },
    ],
    logicGraph: {
      nodes: [
        { id: "n-ev1", type: "event.interact", label: "Interact: Core Door", x: 60, y: 80, params: { objectId: "obj-door" } },
        { id: "n-c1", type: "condition.has_item", label: "Has Access Key?", x: 300, y: 80, params: { item: "Access Key" } },
        { id: "n-a1", type: "action.add_score", label: "+50 Bonus Score", x: 540, y: 40, params: { points: 50 } },
        { id: "n-a2", type: "action.goto_scene", label: "Enter Vault Core", x: 780, y: 40, params: { sceneId: "scene-core" } },
      ],
      edges: [
        { id: "e1", from: "n-ev1", to: "n-c1", branch: "next" },
        { id: "e2", from: "n-c1", to: "n-a1", branch: "true" },
        { id: "e3", from: "n-a1", to: "n-a2", branch: "next" },
      ],
    },
    variables: {},
  };
}

export function createDefaultGdd(title: string, genre = "adventure"): GameDesignDocument {
  return {
    title,
    genre,
    targetPlatform: "Web (Desktop, Tablet, Mobile) + Optional SMS",
    overview: `Interactive ${genre} experience authored in PLAYFORGE 2.0 Game Studio.`,
    coreLoop: "Explore scene → inspect objects & clues → collect items → trigger logic graph → reach ending.",
    visualBible: createDefaultBlueprint(title).visualBible,
    sections: DEFAULT_GDD_SECTIONS.map((s) => ({ ...s })),
    updatedAt: new Date().toISOString(),
  };
}

export interface CompiledBlueprintMeta {
  slug: string;
  version: string;
  author: string;
  accentColor?: string;
}

/**
 * Safely compiles a validated PLAYFORGE 2.0 Game Blueprint into a real playable
 * GameDefinition runnable inside @playforge/game-engine. Strictly declarative —
 * zero eval(), zero new Function(), capped node-graph traversal (30 steps).
 */
export function compileBlueprintToGame(
  bp: GameBlueprint,
  meta: CompiledBlueprintMeta
): GameDefinition<any, any, any, any> {
  const manifest: GameManifest = {
    id: `bp-${meta.slug}`,
    slug: meta.slug,
    version: meta.version,
    title: bp.title,
    tagline: bp.tagline,
    description: bp.description,
    category: "adventure",
    modes: ["single-player"],
    capabilities: ["declarative-content", "save-resume", "story-graph"],
    difficulties: ["easy", "medium", "hard"],
    minPlayers: 1,
    maxPlayers: 1,
    estimatedMinutes: Math.max(2, bp.scenes.length * 2),
    accentColor: meta.accentColor ?? bp.visualBible.colorPalette[1] ?? "#E8A33D",
    secondaryColor: bp.visualBible.colorPalette[2] ?? "#4EC4B6",
    artworkKey: "custom-story",
    instructions: [
      "Click interactive objects directly inside each scene to inspect, collect items, or travel.",
      "Some doors and terminals require items or flags discovered earlier.",
      "Logic Node Graph rules evaluate deterministically on the server.",
    ],
    tags: ["blueprint", "studio-2.0", bp.genre],
    author: meta.author,
    isCustom: true,
  };

  const executeLogicGraph = (state: any, eventType: string, objectId?: string) => {
    const startNodes = bp.logicGraph.nodes.filter((n) => {
      if (n.type !== eventType) return false;
      if (objectId && n.params.objectId && String(n.params.objectId) !== objectId) return false;
      return true;
    });

    const nodeMap = new Map(bp.logicGraph.nodes.map((n) => [n.id, n]));
    const queue: string[] = startNodes.map((n) => n.id);
    const trace: string[] = [];
    let steps = 0;

    while (queue.length > 0 && steps < 30) {
      steps += 1;
      const nid = queue.shift()!;
      const node = nodeMap.get(nid);
      if (!node) continue;
      trace.push(node.label);

      let branchToFollow: "next" | "true" | "false" = "next";
      if (node.type === "condition.has_item") {
        branchToFollow = state.inventory.includes(String(node.params.item ?? "")) ? "true" : "false";
      } else if (node.type === "condition.has_flag") {
        branchToFollow = state.flags.includes(String(node.params.flag ?? "")) ? "true" : "false";
      } else if (node.type === "action.grant_item") {
        const item = String(node.params.item ?? "");
        if (item && !state.inventory.includes(item)) state.inventory.push(item);
      } else if (node.type === "action.grant_flag") {
        const flag = String(node.params.flag ?? "");
        if (flag && !state.flags.includes(flag)) state.flags.push(flag);
      } else if (node.type === "action.add_score") {
        state.score = Math.max(0, state.score + Number(node.params.points ?? 0));
      } else if (node.type === "action.goto_scene") {
        const sid = String(node.params.sceneId ?? "");
        if (bp.scenes.some((s) => s.id === sid)) state.sceneId = sid;
      } else if (node.type === "action.win") {
        state.wonOverride = true;
      } else if (node.type === "action.trigger_vfx") {
        state.lastVfxId = String(node.params.vfxId ?? "");
      } else if (node.type === "action.play_audio") {
        state.lastAudioId = String(node.params.audioId ?? "");
      }

      for (const edge of bp.logicGraph.edges) {
        if (edge.from === nid && edge.branch === branchToFollow) {
          queue.push(edge.to);
        }
      }
    }
    state.logicTrace = trace;
  };

  return defineGame({
    manifest,
    createInitialState() {
      return {
        sceneId: bp.startSceneId,
        hp: bp.startingHp,
        maxHp: bp.startingHp,
        score: 0,
        inventory: [] as string[],
        flags: [] as string[],
        interacted: [] as string[],
        wonOverride: false,
        lastVfxId: undefined as string | undefined,
        lastAudioId: undefined as string | undefined,
        logicTrace: [] as string[],
        lastFeedback: `Entered ${bp.scenes.find((s) => s.id === bp.startSceneId)?.title ?? "Scene"}.`,
      };
    },
    validateAction(state: any, action: any) {
      const scene = bp.scenes.find((s) => s.id === state.sceneId);
      if (!scene) return { ok: false, reason: "Current scene missing." };
      if (scene.isEnding || state.wonOverride) return { ok: false, reason: "Ending already reached." };
      if (!action || action.type !== "interact" || typeof action.objectId !== "string") {
        return { ok: false, reason: "Invalid blueprint action." };
      }
      const obj = scene.objects.find((o) => o.id === action.objectId);
      if (!obj) return { ok: false, reason: "Object not found in this scene." };
      if (obj.requiresItem && !state.inventory.includes(obj.requiresItem)) {
        return { ok: false, reason: `Requires item: ${obj.requiresItem}` };
      }
      return { ok: true };
    },
    reduce(state: any, action: any) {
      const next = structuredClone(state);
      const scene = bp.scenes.find((s) => s.id === state.sceneId)!;
      const obj = scene.objects.find((o) => o.id === action.objectId)!;
      const feedback: string[] = [];

      if (obj.grantsItem && !next.inventory.includes(obj.grantsItem)) {
        next.inventory.push(obj.grantsItem);
        feedback.push(`Collected ${obj.grantsItem}`);
      }
      if (obj.grantsFlag && !next.flags.includes(obj.grantsFlag)) {
        next.flags.push(obj.grantsFlag);
        feedback.push(`Unlocked flag: ${obj.grantsFlag}`);
      }
      if (!next.interacted.includes(obj.id)) {
        next.score = Math.max(0, next.score + obj.scoreDelta);
        next.interacted.push(obj.id);
      }
      if (obj.vfxId) next.lastVfxId = obj.vfxId;
      if (obj.audioId) next.lastAudioId = obj.audioId;
      if (obj.targetSceneId && bp.scenes.some((s) => s.id === obj.targetSceneId)) {
        next.sceneId = obj.targetSceneId;
        feedback.push(`Moved to ${bp.scenes.find((s) => s.id === obj.targetSceneId)?.title ?? obj.targetSceneId}`);
      }

      executeLogicGraph(next, "event.interact", obj.id);
      next.lastFeedback = feedback.join(" · ") || obj.description || `Interacted with ${obj.label}.`;
      return { state: next, feedback: next.lastFeedback };
    },
    getPublicView(state: any) {
      const scene = bp.scenes.find((s) => s.id === state.sceneId) ?? bp.scenes[0]!;
      return {
        runtime: "blueprint",
        blueprintTitle: bp.title,
        visualBible: bp.visualBible,
        scene,
        animations: bp.animations,
        vfx: bp.vfx,
        audio: bp.audio,
        audioMix: bp.audioMix,
        inventory: state.inventory,
        flags: state.flags,
        interacted: state.interacted,
        hp: state.hp,
        maxHp: state.maxHp,
        lastVfxId: state.lastVfxId,
        lastAudioId: state.lastAudioId,
        logicTrace: state.logicTrace,
        lastFeedback: state.lastFeedback,
      };
    },
    scorePlayer: (state: any) => state.score,
    evaluateOutcome(state: any) {
      if (state.wonOverride) return { status: "won", summary: "Blueprint objective complete!" };
      const scene = bp.scenes.find((s) => s.id === state.sceneId);
      if (scene?.isEnding) {
        if (scene.endingType === "defeat") return { status: "lost", endingId: "defeat", summary: scene.title };
        if (scene.endingType === "secret") return { status: "won", endingId: "secret", summary: scene.title };
        return { status: "won", endingId: scene.endingType ?? "victory", summary: scene.title };
      }
      return { status: "ongoing" };
    },
  });
}
