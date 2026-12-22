# NEXUS FRONTIER 3D (`nexus-frontier-3d`)

PLAYFORGE 4.0's reference **3D explorable game**, pairing a pure server-authoritative `@playforge/game-engine` package with a lazy-loaded **Three.js** WebGL renderer (`apps/web/src/components/NexusFrontier3DRenderer.tsx`).

## Key Capabilities
- **Third-Person Character & Camera**: Articulated 3D explorer with procedural idle/walk/run/jump animation, WASD/Arrows movement, Shift Sprint, Space Jump, Q/E or drag orbit camera, and mobile touch D-pad.
- **Physics & Collisions**: Deterministic height sampling (`sampleIslandHeight`) + circle-circle obstacle collision clamping enforced identically on client and server.
- **Real GLB/GLTF Pipeline**: Upload any local `.glb` / `.gltf` file inside the game toolbar to swap the explorer mesh and drive embedded animations via `GLTFLoader` + `AnimationMixer`.
- **Server-Synced Progression**: Collect Crystals, Wood, and Relics, talk to Archivist Nyx, save checkpoints, and power both Solar Relays for victory.
