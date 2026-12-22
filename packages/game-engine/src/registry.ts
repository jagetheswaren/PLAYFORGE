import type {
  GameCapability,
  GameCategory,
  GameManifest,
  GameMode,
} from "@playforge/shared";
import type { GameDefinition } from "./contracts.js";

export interface RegistryFilter {
  q?: string;
  category?: GameCategory;
  mode?: GameMode;
  capability?: GameCapability;
  includeCustom?: boolean;
}

export class GameRegistry {
  private games = new Map<string, GameDefinition<any, any, any, any>>();

  register<TState, TAction, TConfig, TPublicView>(
    definition: GameDefinition<TState, TAction, TConfig, TPublicView>
  ): void {
    const { manifest } = definition;
    if (!manifest.slug || !manifest.version) {
      throw new Error("Game manifest must include slug and version.");
    }
    this.games.set(manifest.slug, definition);
  }

  unregister(slug: string): boolean {
    return this.games.delete(slug);
  }

  has(slug: string): boolean {
    return this.games.has(slug);
  }

  get(slug: string): GameDefinition<any, any, any, any> | undefined {
    return this.games.get(slug);
  }

  listManifests(filter: RegistryFilter = {}): GameManifest[] {
    const query = filter.q?.trim().toLowerCase();
    const results: GameManifest[] = [];
    for (const def of this.games.values()) {
      const m = def.manifest;
      if (filter.includeCustom === false && m.isCustom) continue;
      if (filter.category && m.category !== filter.category) continue;
      if (filter.mode && !m.modes.includes(filter.mode)) continue;
      if (filter.capability && !m.capabilities.includes(filter.capability)) continue;
      if (query) {
        const hay = `${m.title} ${m.tagline} ${m.description} ${m.tags.join(" ")} ${m.category}`.toLowerCase();
        if (!hay.includes(query)) continue;
      }
      results.push(m);
    }
    return results.sort((a, b) => Number(Boolean(a.isCustom)) - Number(Boolean(b.isCustom)) || a.title.localeCompare(b.title));
  }

  count(): number {
    return this.games.size;
  }
}
