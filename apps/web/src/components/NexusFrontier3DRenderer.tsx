import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Compass,
  Hand,
  Save,
  Upload,
} from "lucide-react";
import type { SessionSnapshotUI } from "../lib/api";

interface RendererProps {
  session: SessionSnapshotUI;
  myPlayerId: string;
  submitting: boolean;
  onAction: (action: unknown) => void;
  onRestart?: () => void;
}

function sampleHeight(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  if (dist > 22) return -1.8;
  const hill = Math.sin(x * 0.16) * Math.cos(z * 0.16) * 0.9 + Math.sin(dist * 0.22) * 0.35;
  const edgeDrop = dist > 18 ? (dist - 18) * 0.45 : 0;
  return hill - edgeDrop;
}

function buildExplorerRig(): {
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
} {
  const root = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: 0xe8a33d, roughness: 0.35, metalness: 0.55 });
  const teal = new THREE.MeshStandardMaterial({ color: 0x4ec4b6, roughness: 0.25, metalness: 0.2, emissive: 0x0f4f48, emissiveIntensity: 0.45 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.65, metalness: 0.35 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.95, 0.48), dark);
  body.position.y = 1.15;
  body.castShadow = true;
  root.add(body);

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.26), brass);
  pack.position.set(0, 1.2, -0.32);
  pack.castShadow = true;
  root.add(pack);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.5, 0.5), brass);
  head.position.y = 1.92;
  head.castShadow = true;
  root.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.12), teal);
  visor.position.set(0, 1.94, 0.24);
  root.add(visor);

  const legGeo = new THREE.BoxGeometry(0.24, 0.68, 0.26);
  const leftLeg = new THREE.Mesh(legGeo, dark);
  leftLeg.position.set(-0.2, 0.36, 0);
  leftLeg.castShadow = true;
  root.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, dark);
  rightLeg.position.set(0.2, 0.36, 0);
  rightLeg.castShadow = true;
  root.add(rightLeg);

  const armGeo = new THREE.BoxGeometry(0.2, 0.62, 0.2);
  const leftArm = new THREE.Mesh(armGeo, brass);
  leftArm.position.set(-0.5, 1.15, 0);
  leftArm.castShadow = true;
  root.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, brass);
  rightArm.position.set(0.5, 1.15, 0);
  rightArm.castShadow = true;
  root.add(rightArm);

  return { root, leftLeg, rightLeg, leftArm, rightArm };
}

/** Lazy-loaded Three.js 3D Explorer & GLTFLoader/AnimationMixer reference game */
export function NexusFrontier3DRenderer({ session, submitting, onAction, onRestart }: RendererProps) {
  const v = session.view;
  const mountRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const stateRef = useRef(v);
  stateRef.current = v;

  const customModelGroupRef = useRef<THREE.Group | null>(null);
  const customMixerRef = useRef<THREE.AnimationMixer | null>(null);
  const rigRootRef = useRef<THREE.Group | null>(null);

  const playerPosRef = useRef({
    x: v.player?.x ?? 0,
    y: v.player?.y ?? 0,
    z: v.player?.z ?? 2.2,
    vy: 0,
    yaw: v.player?.yaw ?? Math.PI,
    camYaw: 0,
    grounded: true,
  });

  const [promptLabel, setPromptLabel] = useState<string | null>(null);
  const [glbStatus, setGlbStatus] = useState<string>("Procedural Rig Active");
  const [webglError, setWebglError] = useState<string | null>(null);
  const [touchDir, setTouchDir] = useState<{ x: number; z: number }>({ x: 0, z: 0 });
  const touchDirRef = useRef(touchDir);
  touchDirRef.current = touchDir;

  const collectibleMeshesRef = useRef<Map<string, THREE.Object3D>>(new Map());
  const relayGlowsRef = useRef<Map<string, THREE.Mesh>>(new Map());

  const triggerInteract = () => {
    const p = playerPosRef.current;
    const cur = stateRef.current;
    // Priority: collectibles -> relays -> NPC
    const nearItem = (cur.collectibles ?? []).find(
      (c: any) => !c.collected && Math.hypot(p.x - c.x, p.z - c.z) <= 3.6
    );
    if (nearItem) {
      onAction({ type: "sync_pos", x: p.x, z: p.z, yaw: p.yaw });
      onAction({ type: "collect", itemId: nearItem.id });
      return;
    }
    const nearRelay = (cur.relays ?? []).find(
      (r: any) => !r.built && Math.hypot(p.x - r.x, p.z - r.z) <= 4.4
    );
    if (nearRelay) {
      onAction({ type: "sync_pos", x: p.x, z: p.z, yaw: p.yaw });
      onAction({ type: "build_relay", relayId: nearRelay.id });
      return;
    }
    if (Math.hypot(p.x - (cur.npc?.x ?? 0), p.z - (cur.npc?.z ?? 0)) <= 4.2) {
      onAction({ type: "talk_npc" });
    }
  };

  // Sync collectible visibility & relay glow when server state updates
  useEffect(() => {
    for (const c of v.collectibles ?? []) {
      const m = collectibleMeshesRef.current.get(c.id);
      if (m) m.visible = !c.collected;
    }
    for (const r of v.relays ?? []) {
      const glow = relayGlowsRef.current.get(r.id);
      if (glow) {
        const mat = glow.material as THREE.MeshStandardMaterial;
        mat.color.setHex(r.built ? 0x4ec4b6 : 0x475569);
        mat.emissive.setHex(r.built ? 0x4ec4b6 : 0x000000);
        mat.emissiveIntensity = r.built ? 1.4 : 0;
      }
    }
  }, [v.collectibles, v.relays]);

  // Handle manual GLB/GLTF character import
  const handleGlbUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/\.(glb|gltf)$/i.test(file.name)) {
      setGlbStatus("Select a valid .glb or .gltf file");
      return;
    }
    const url = URL.createObjectURL(file);
    const loader = new GLTFLoader();
    setGlbStatus(`Loading ${file.name}…`);
    loader.load(
      url,
      (gltf) => {
        URL.revokeObjectURL(url);
        if (!customModelGroupRef.current || !rigRootRef.current) return;
        customModelGroupRef.current.clear();
        const model = gltf.scene;
        // Auto-normalize imported model height to ~2.1 units
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        box.getSize(size);
        const scale = 2.1 / Math.max(0.1, size.y);
        model.scale.setScalar(scale);
        model.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        customModelGroupRef.current.add(model);
        rigRootRef.current.visible = false;
        customModelGroupRef.current.visible = true;
        if (gltf.animations.length > 0) {
          const mixer = new THREE.AnimationMixer(model);
          mixer.clipAction(gltf.animations[0]!).play();
          customMixerRef.current = mixer;
          setGlbStatus(`${file.name} (${gltf.animations.length} clip${gltf.animations.length > 1 ? "s" : ""})`);
        } else {
          customMixerRef.current = null;
          setGlbStatus(`${file.name} (static mesh)`);
        }
      },
      undefined,
      () => {
        URL.revokeObjectURL(url);
        setGlbStatus("GLB load failed — check model format.");
      }
    );
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "default" });
    } catch {
      setWebglError("WebGL is unavailable in this browser/device.");
      return;
    }

    const width = container.clientWidth || 720;
    const height = Math.max(400, container.clientHeight || 460);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0f16);
    scene.fog = new THREE.FogExp2(0x0f1622, 0.017);

    const camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 140);

    // Golden-hour Foundry lighting
    scene.add(new THREE.HemisphereLight(0x88c9c2, 0x1e1912, 0.9));
    const sun = new THREE.DirectionalLight(0xffcb7d, 2.0);
    sun.position.set(18, 28, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -26;
    sun.shadow.camera.right = 26;
    sun.shadow.camera.top = 26;
    sun.shadow.camera.bottom = -26;
    scene.add(sun);

    // Stylized sculpted island terrain
    const terrainGeo = new THREE.PlaneGeometry(46, 46, 40, 40);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors: number[] = [];
    const cGrass = new THREE.Color(0x284333);
    const cHigh = new THREE.Color(0x3a5a40);
    const cShore = new THREE.Color(0x5a4c36);
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const vy = sampleHeight(vx, vz);
      posAttr.setY(i, vy);
      const d = Math.hypot(vx, vz);
      const c = d > 17.5 ? cShore : vy > 0.35 ? cHigh : cGrass;
      colors.push(c.r, c.g, c.b);
    }
    terrainGeo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();
    const terrain = new THREE.Mesh(
      terrainGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.05 })
    );
    terrain.receiveShadow = true;
    scene.add(terrain);

    // Animated water plane
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(62, 48),
      new THREE.MeshStandardMaterial({ color: 0x0e2a38, roughness: 0.25, metalness: 0.45, transparent: true, opacity: 0.88 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = -1.25;
    scene.add(water);

    // Obstacles
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x1b6b4c, roughness: 0.8 });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.92 });
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x8b6e41, roughness: 0.65, metalness: 0.25 });
    for (const ob of stateRef.current.obstacles ?? []) {
      const y = sampleHeight(ob.x, ob.z);
      if (ob.kind === "tree") {
        const g = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.9, 7), trunkMat);
        trunk.position.y = 0.95;
        trunk.castShadow = true;
        g.add(trunk);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(1.35, 3.0, 7), leafMat);
        cone.position.y = 2.6;
        cone.castShadow = true;
        g.add(cone);
        g.scale.setScalar(ob.scale);
        g.position.set(ob.x, y, ob.z);
        scene.add(g);
      } else if (ob.kind === "boulder") {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(ob.radius * 0.95, 0), rockMat);
        rock.position.set(ob.x, y + 0.55, ob.z);
        rock.castShadow = true;
        scene.add(rock);
      } else {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.2 * ob.scale, 0.95), pillarMat);
        pillar.position.set(ob.x, y + 1.4 * ob.scale, ob.z);
        pillar.castShadow = true;
        scene.add(pillar);
      }
    }

    // Collectibles
    collectibleMeshesRef.current.clear();
    for (const c of stateRef.current.collectibles ?? []) {
      const y = sampleHeight(c.x, c.z);
      let mesh: THREE.Object3D;
      if (c.kind === "crystal") {
        mesh = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.55, 0),
          new THREE.MeshStandardMaterial({ color: 0x4ec4b6, emissive: 0x1e8f83, emissiveIntensity: 0.75, roughness: 0.2 })
        );
      } else if (c.kind === "relic") {
        mesh = new THREE.Mesh(
          new THREE.TorusKnotGeometry(0.38, 0.14, 40, 8),
          new THREE.MeshStandardMaterial({ color: 0xe8a33d, emissive: 0xb77416, emissiveIntensity: 0.65, metalness: 0.75, roughness: 0.2 })
        );
      } else {
        mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.3, 1.0, 6),
          new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 })
        );
        mesh.rotation.z = Math.PI / 2;
      }
      mesh.position.set(c.x, y + 0.9, c.z);
      mesh.castShadow = true;
      mesh.visible = !c.collected;
      scene.add(mesh);
      collectibleMeshesRef.current.set(c.id, mesh);
    }

    // Relay Towers
    relayGlowsRef.current.clear();
    for (const r of stateRef.current.relays ?? []) {
      const y = sampleHeight(r.x, r.z);
      const grp = new THREE.Group();
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(2.1, 2.3, 0.4, 12),
        new THREE.MeshStandardMaterial({ color: 0x262f3d, roughness: 0.6, metalness: 0.4 })
      );
      pad.receiveShadow = true;
      grp.add(pad);
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.38, 4.4, 8),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.35 })
      );
      mast.position.y = 2.2;
      mast.castShadow = true;
      grp.add(mast);
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.62, 16, 16),
        new THREE.MeshStandardMaterial({
          color: r.built ? 0x4ec4b6 : 0x475569,
          emissive: r.built ? 0x4ec4b6 : 0x000000,
          emissiveIntensity: r.built ? 1.4 : 0,
        })
      );
      orb.position.y = 4.7;
      grp.add(orb);
      grp.position.set(r.x, y + 0.15, r.z);
      scene.add(grp);
      relayGlowsRef.current.set(r.id, orb);
    }

    // NPC Archivist Nyx
    const npcRig = buildExplorerRig();
    npcRig.root.position.set(stateRef.current.npc.x, sampleHeight(stateRef.current.npc.x, stateRef.current.npc.z), stateRef.current.npc.z);
    npcRig.root.scale.setScalar(1.05);
    const beaconRing = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.15, 24),
      new THREE.MeshBasicMaterial({ color: 0xe8a33d, side: THREE.DoubleSide })
    );
    beaconRing.rotation.x = -Math.PI / 2;
    beaconRing.position.y = 0.08;
    npcRig.root.add(beaconRing);
    scene.add(npcRig.root);

    // Player Group (procedural rig + slot for manual GLB/GLTF import)
    const playerContainer = new THREE.Group();
    const rig = buildExplorerRig();
    rigRootRef.current = rig.root;
    playerContainer.add(rig.root);

    const customSlot = new THREE.Group();
    customSlot.visible = false;
    customModelGroupRef.current = customSlot;
    playerContainer.add(customSlot);
    scene.add(playerContainer);

    // Keyboard & mouse drag orbit listeners
    let dragging = false;
    let lastMouseX = 0;
    const onPointerDown = (ev: PointerEvent) => {
      dragging = true;
      lastMouseX = ev.clientX;
    };
    const onPointerMove = (ev: PointerEvent) => {
      if (!dragging) return;
      playerPosRef.current.camYaw -= (ev.clientX - lastMouseX) * 0.008;
      lastMouseX = ev.clientX;
    };
    const onPointerUp = () => {
      dragging = false;
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(ev.key)) ev.preventDefault();
      keysRef.current[ev.key.toLowerCase()] = true;
      if (ev.key.toLowerCase() === "e") triggerInteract();
    };
    const onKeyUp = (ev: KeyboardEvent) => {
      keysRef.current[ev.key.toLowerCase()] = false;
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    const onResize = () => {
      const w = container.clientWidth || 720;
      const h = Math.max(400, container.clientHeight || 460);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    const clock = new THREE.Clock();
    let raf = 0;
    let walkPhase = 0;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      const k = keysRef.current;
      const p = playerPosRef.current;

      if (k["q"]) p.camYaw += dt * 1.9;
      if (k["e"] === false && k["r"]) p.camYaw -= dt * 1.9;

      let ix = touchDirRef.current.x;
      let iz = touchDirRef.current.z;
      if (k["w"] || k["arrowup"]) iz -= 1;
      if (k["s"] || k["arrowdown"]) iz += 1;
      if (k["a"] || k["arrowleft"]) ix -= 1;
      if (k["d"] || k["arrowright"]) ix += 1;

      const moving = Math.hypot(ix, iz) > 0.05;
      const speed = k["shift"] ? 11.5 : 7.0;
      if (moving) {
        const mag = Math.hypot(ix, iz);
        const nx = ix / mag;
        const nz = iz / mag;
        const sin = Math.sin(p.camYaw);
        const cos = Math.cos(p.camYaw);
        const mx = nx * cos + nz * sin;
        const mz = -nx * sin + nz * cos;
        let nextX = p.x + mx * speed * dt;
        let nextZ = p.z + mz * speed * dt;

        // Island & obstacle circle collision
        const maxR = (stateRef.current.islandRadius ?? 21) - 1.2;
        const rd = Math.hypot(nextX, nextZ);
        if (rd > maxR) {
          nextX = (nextX / rd) * maxR;
          nextZ = (nextZ / rd) * maxR;
        }
        for (const ob of stateRef.current.obstacles ?? []) {
          const dx = nextX - ob.x;
          const dz = nextZ - ob.z;
          const dist = Math.hypot(dx, dz);
          const minDist = ob.radius + 0.65;
          if (dist < minDist) {
            const safe = Math.max(0.001, dist);
            nextX = ob.x + (dx / safe) * minDist;
            nextZ = ob.z + (dz / safe) * minDist;
          }
        }
        p.x = nextX;
        p.z = nextZ;
        p.yaw = Math.atan2(mx, mz);
        walkPhase += dt * (k["shift"] ? 15 : 10);
      }

      // Gravity & jump
      const groundY = sampleHeight(p.x, p.z);
      if (k[" "] && p.grounded) {
        p.vy = 7.6;
        p.grounded = false;
      }
      p.vy -= 19.5 * dt;
      p.y += p.vy * dt;
      if (p.y <= groundY) {
        p.y = groundY;
        p.vy = 0;
        p.grounded = true;
      }

      playerContainer.position.set(p.x, p.y, p.z);
      playerContainer.rotation.y = p.yaw;

      // Procedural limb animation
      const swing = moving ? Math.sin(walkPhase) * 0.65 : Math.sin(elapsed * 2) * 0.05;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      rig.leftArm.rotation.x = -swing * 0.85;
      rig.rightArm.rotation.x = swing * 0.85;
      if (customMixerRef.current) customMixerRef.current.update(dt);

      // Gentle float for collectibles & water shimmer
      water.position.y = -1.25 + Math.sin(elapsed * 0.8) * 0.1;
      collectibleMeshesRef.current.forEach((mesh) => {
        if (!mesh.visible) return;
        mesh.rotation.y += dt * 1.4;
      });
      npcRig.root.rotation.y = Math.atan2(p.x - stateRef.current.npc.x, p.z - stateRef.current.npc.z);

      // Smooth third-person follow camera
      const camDist = 9.5;
      const desiredCam = new THREE.Vector3(
        p.x + Math.sin(p.camYaw) * camDist,
        p.y + 5.2,
        p.z + Math.cos(p.camYaw) * camDist
      );
      camera.position.lerp(desiredCam, 0.12);
      camera.lookAt(p.x, p.y + 1.5, p.z);

      // Context interaction prompt
      const cur = stateRef.current;
      const nearItem = (cur.collectibles ?? []).find((c: any) => !c.collected && Math.hypot(p.x - c.x, p.z - c.z) <= 3.6);
      const nearRelay = (cur.relays ?? []).find((r: any) => !r.built && Math.hypot(p.x - r.x, p.z - r.z) <= 4.4);
      if (nearItem) setPromptLabel(`Press E: Collect ${nearItem.kind}`);
      else if (nearRelay) setPromptLabel(`Press E: Power ${nearRelay.label} (${nearRelay.crystalCost}C / ${nearRelay.woodCost}W)`);
      else if (Math.hypot(p.x - cur.npc.x, p.z - cur.npc.z) <= 4.2) setPromptLabel(`Press E: Talk to ${cur.npc.name}`);
      else setPromptLabel(null);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
    };
  }, []);

  return (
    <div className="space-y-4">
      <div className="foundry-card rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <span className="rounded bg-foundry-teal/15 border border-foundry-teal/35 px-2.5 py-1 text-teal-200">
            Crystals {v.inventory?.crystal ?? 0}
          </span>
          <span className="rounded bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-1 text-emerald-200">
            Wood {v.inventory?.wood ?? 0}
          </span>
          <span className="rounded bg-foundry-amber/15 border border-foundry-amber/35 px-2.5 py-1 text-amber-200">
            Relics {v.inventory?.relic ?? 0}
          </span>
          <span className="font-bold text-foundry-ink ml-1">{v.score ?? 0} pts</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            id="frontier-3d-glb-upload"
            name="frontier-3d-glb-upload"
            type="file"
            accept=".glb,.gltf"
            onChange={handleGlbUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-foundry-teal/40 bg-foundry-teal/10 px-3 py-1.5 text-xs font-semibold text-teal-200 hover:bg-foundry-teal/20"
          >
            <Upload className="h-3.5 w-3.5" /> Import .GLB Character
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              const p = playerPosRef.current;
              onAction({ type: "sync_pos", x: p.x, z: p.z, yaw: p.yaw });
              onAction({ type: "save_checkpoint" });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-foundry-ink hover:border-foundry-amber"
          >
            <Save className="h-3.5 w-3.5 text-foundry-amber" /> Save Checkpoint
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0B0F16]">
          {webglError ? (
            <div className="p-12 text-center text-sm text-foundry-signal">{webglError}</div>
          ) : (
            <div ref={mountRef} className="h-[460px] w-full cursor-grab active:cursor-grabbing" />
          )}

          <div className="pointer-events-none absolute left-3 top-3 rounded bg-black/65 px-2.5 py-1 font-mono text-[10px] text-foundry-muted border border-white/10">
            Three.js WebGL · {glbStatus}
          </div>

          {promptLabel && !v.won && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
              <button
                type="button"
                onClick={triggerInteract}
                className="inline-flex items-center gap-2 rounded-full bg-foundry-amber px-4 py-2 text-xs font-bold text-foundry-bg shadow-lg"
              >
                <Hand className="h-3.5 w-3.5" /> {promptLabel}
              </button>
            </div>
          )}

          {v.won && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm">
              <div className="foundry-card rounded-2xl p-6 text-center max-w-sm">
                <div className="font-poster text-3xl font-bold uppercase text-foundry-amber">
                  Frontier 3D Complete!
                </div>
                <p className="mt-2 text-sm text-slate-200">{v.lastFeedback}</p>
                {onRestart && (
                  <button
                    type="button"
                    onClick={onRestart}
                    className="mt-4 rounded-lg bg-foundry-amber px-5 py-2 text-sm font-bold text-foundry-bg"
                  >
                    New 3D Expedition
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Touch Controls for Mobile */}
          <div className="flex items-center justify-between border-t border-white/[0.08] bg-[#0D1117] px-4 py-2.5 md:hidden">
            <div className="grid grid-cols-3 gap-1">
              <div />
              <button
                aria-label="Walk forward"
                onPointerDown={() => setTouchDir({ x: 0, z: -1 })}
                onPointerUp={() => setTouchDir({ x: 0, z: 0 })}
                className="flex h-9 w-9 items-center justify-center rounded bg-foundry-elevated"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <div />
              <button
                aria-label="Walk left"
                onPointerDown={() => setTouchDir({ x: -1, z: 0 })}
                onPointerUp={() => setTouchDir({ x: 0, z: 0 })}
                className="flex h-9 w-9 items-center justify-center rounded bg-foundry-elevated"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                aria-label="Walk backward"
                onPointerDown={() => setTouchDir({ x: 0, z: 1 })}
                onPointerUp={() => setTouchDir({ x: 0, z: 0 })}
                className="flex h-9 w-9 items-center justify-center rounded bg-foundry-elevated"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                aria-label="Walk right"
                onPointerDown={() => setTouchDir({ x: 1, z: 0 })}
                onPointerUp={() => setTouchDir({ x: 0, z: 0 })}
                className="flex h-9 w-9 items-center justify-center rounded bg-foundry-elevated"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={triggerInteract}
              className="rounded-lg bg-foundry-amber px-4 py-2.5 text-xs font-bold text-foundry-bg"
            >
              Interact (E)
            </button>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="foundry-card rounded-xl p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-foundry-teal">
              <Compass className="h-3.5 w-3.5" /> 3D Missions
            </div>
            {(v.missions ?? []).map((m: any) => (
              <div key={m.id} className="rounded-lg border border-white/[0.07] bg-foundry-bg p-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foundry-ink">{m.title}</span>
                  {m.status === "completed" ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <span className="font-mono text-[10px] text-foundry-amber">
                      {m.progress}/{m.target}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[11px] text-foundry-dim">{m.description}</p>
              </div>
            ))}
          </div>

          <div className="foundry-card rounded-xl p-4 text-xs text-foundry-muted space-y-1.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-foundry-amber">Controls</div>
            <p><strong className="text-foundry-ink">WASD / Arrows</strong> — Move</p>
            <p><strong className="text-foundry-ink">Shift</strong> — Sprint · <strong className="text-foundry-ink">Space</strong> — Jump</p>
            <p><strong className="text-foundry-ink">Drag / Q</strong> — Orbit Camera</p>
            <p><strong className="text-foundry-ink">E</strong> — Collect / Build Relay / Talk</p>
          </div>

          <div className="foundry-card rounded-xl p-3.5 font-mono text-[11px] text-foundry-teal">
            {v.lastFeedback}
          </div>
        </aside>
      </div>
    </div>
  );
}
