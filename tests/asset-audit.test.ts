import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createPlayforgeEngine } from "../apps/api/src/app.js";

const PUBLIC_DIR = path.resolve(process.cwd(), "apps/web/public");
const COVERS_DIR = path.resolve(PUBLIC_DIR, "covers");
const MAX_COVER_BYTES = 1_200_000;

describe("PLAYFORGE Automated Asset & Visual Integrity Audit", () => {
  it("verifies every cover in public/covers is a valid JPEG, under 1.2 MB, and SHA-256 unique", () => {
    const files = readdirSync(COVERS_DIR).filter((f) => f.endsWith(".jpg"));
    expect(files.length).toBeGreaterThanOrEqual(15);

    const seenHashes = new Map<string, string>();
    for (const file of files) {
      const fullPath = path.join(COVERS_DIR, file);
      const size = statSync(fullPath).size;
      expect(size, `${file} must be non-empty`).toBeGreaterThan(10_000);
      expect(size, `${file} exceeds 1.2 MB budget (${size} B)`).toBeLessThanOrEqual(MAX_COVER_BYTES);

      const buf = readFileSync(fullPath);
      // JPEG magic bytes: FF D8 FF
      expect(buf[0], `${file} invalid JPEG header byte 0`).toBe(0xff);
      expect(buf[1], `${file} invalid JPEG header byte 1`).toBe(0xd8);
      expect(buf[2], `${file} invalid JPEG header byte 2`).toBe(0xff);

      const hash = createHash("sha256").update(buf).digest("hex");
      expect(seenHashes.has(hash), `Duplicate cover detected: ${file} === ${seenHashes.get(hash)}`).toBe(false);
      seenHashes.set(hash, file);
    }
  });

  it("verifies PWA icon.svg and manifest.webmanifest reference valid files", () => {
    const manifestPath = path.join(PUBLIC_DIR, "manifest.webmanifest");
    expect(existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    for (const icon of manifest.icons ?? []) {
      const target = path.join(PUBLIC_DIR, String(icon.src).replace(/^\//, ""));
      expect(existsSync(target), `Missing manifest icon: ${icon.src}`).toBe(true);
    }
    const svg = readFileSync(path.join(PUBLIC_DIR, "icon.svg"), "utf8");
    expect(svg).toContain("<svg");
    expect(svg).toContain("#E8A33D");
  });

  it("verifies COVER_SET in GameArtwork.tsx has zero broken /covers/* references and matches registered games", () => {
    const artworkSrc = readFileSync(path.resolve(process.cwd(), "apps/web/src/components/GameArtwork.tsx"), "utf8");
    const match = artworkSrc.match(/const COVER_SET = new Set\(\[([\s\S]*?)\]\);/);
    expect(match).not.toBeNull();
    const coverKeys = [...(match?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1]!);
    expect(coverKeys.length).toBe(16);

    for (const key of coverKeys) {
      expect(existsSync(path.join(COVERS_DIR, `${key}.jpg`)), `COVER_SET key missing file: ${key}.jpg`).toBe(true);
    }

    const engine = createPlayforgeEngine();
    const registered = engine.registry.listManifests();
    expect(registered.length).toBe(16);

    const missingCovers = registered
      .map((g) => g.artworkKey)
      .filter((k) => !existsSync(path.join(COVERS_DIR, `${k}.jpg`)));

    expect(missingCovers).toEqual([]);
  });
});
