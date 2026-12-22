import { PLATFORM_ACHIEVEMENTS } from "@playforge/shared";
import type { AchievementDefinition, Difficulty, GameOutcome } from "@playforge/shared";
import type { GamePlugin } from "./contracts.js";
import type { GameRegistry } from "./registry.js";

export interface AchievementContext {
  gameSlug: string;
  difficulty: Difficulty;
  outcome: GameOutcome;
  score: number;
  completedSessionsCount: number;
  existingIds: Set<string>;
}

export class AchievementManager {
  getAllDefinitions(): AchievementDefinition[] {
    return PLATFORM_ACHIEVEMENTS;
  }

  evaluateUnlocks(ctx: AchievementContext): AchievementDefinition[] {
    const unlocked: AchievementDefinition[] = [];
    const check = (id: string, condition: boolean) => {
      if (!condition || ctx.existingIds.has(id)) return;
      const def = PLATFORM_ACHIEVEMENTS.find((a) => a.id === id);
      if (def) {
        unlocked.push(def);
        ctx.existingIds.add(id);
      }
    };

    const won = ctx.outcome.status === "won" || ctx.outcome.endingId === "secret";
    check("first-victory", won);
    check("story-explorer", ctx.gameSlug === "storyverse" && ctx.outcome.status !== "ongoing");
    check(
      "story-true-ending",
      ctx.gameSlug === "storyverse" && ctx.outcome.endingId === "secret"
    );
    check("grid-sleuth", ctx.gameSlug === "mystery-grid" && won);
    check("grid-master", ctx.gameSlug === "mystery-grid" && won && ctx.difficulty === "hard");
    check("word-duelist", ctx.gameSlug === "word-wars" && won);
    check("word-streak", ctx.gameSlug === "word-wars" && ctx.score >= 300);
    check("sms-pioneer", ctx.gameSlug === "classic-hangman");
    check("circuit-savant", ctx.gameSlug === "brain-circuit" && won);
    check("chrononaut", ctx.gameSlug === "timeloop" && won);
    check("dungeon-coder", ctx.gameSlug === "code-dungeon" && won);
    check("pixel-pioneer", ctx.gameSlug === "pixel-quest" && won);
    check("sovereign-builder", ctx.gameSlug === "kingdom-builder" && won);
    check("echo-analyst", ctx.gameSlug === "echo-detective" && won);
    check("protocol-breaker", ctx.gameSlug === "escape-protocol" && won);
    check("deck-tactician", ctx.gameSlug === "infinite-cards" && won);
    check("arena-champion", ctx.gameSlug === "quiz-arena" && won);
    check("lab-veteran", ctx.completedSessionsCount >= 5);

    return unlocked;
  }
}

export class PluginManager {
  private plugins = new Map<string, GamePlugin<any, any, any, any>>();
  private quarantinedErrors: Array<{ pluginId: string; error: string }> = [];

  constructor(private registry: GameRegistry) {}

  registerPlugin(plugin: GamePlugin<any, any, any, any>): void {
    if (!plugin || !plugin.pluginId || !Array.isArray(plugin.games) || plugin.games.length === 0) {
      throw new Error("Plugin must have a pluginId and export at least one game.");
    }
    // Pre-validate every exported game before mutating plugin/game maps (atomic registration).
    for (const game of plugin.games) {
      if (!game?.manifest?.slug || !game?.manifest?.version) {
        throw new Error(`Plugin "${plugin.pluginId}" contains a game without slug or version.`);
      }
      if (typeof game.createInitialState !== "function" || typeof game.reduce !== "function") {
        throw new Error(`Plugin "${plugin.pluginId}" game "${game.manifest.slug}" is missing required handlers.`);
      }
    }
    for (const game of plugin.games) {
      this.registry.register({
        ...game,
        manifest: { ...game.manifest, isPlugin: true },
      });
    }
    this.plugins.set(plugin.pluginId, plugin);
  }

  /** Fault-isolated registration so a broken third-party plugin never crashes platform startup. */
  registerPluginSafe(plugin: GamePlugin<any, any, any, any>): { ok: boolean; error?: string } {
    try {
      this.registerPlugin(plugin);
      return { ok: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.quarantinedErrors.push({ pluginId: plugin?.pluginId ?? "unknown", error: message });
      return { ok: false, error: message };
    }
  }

  hasPlugin(pluginId: string): boolean {
    return this.plugins.has(pluginId);
  }

  unregisterPlugin(pluginId: string): boolean {
    const existing = this.plugins.get(pluginId);
    if (!existing) return false;
    for (const game of existing.games) {
      this.registry.unregister(game.manifest.slug);
    }
    return this.plugins.delete(pluginId);
  }

  getQuarantinedErrors(): Array<{ pluginId: string; error: string }> {
    return [...this.quarantinedErrors];
  }

  listPlugins(): Array<{
    pluginId: string;
    name: string;
    version: string;
    description: string;
    author: string;
    gameSlugs: string[];
  }> {
    return Array.from(this.plugins.values()).map((p) => ({
      pluginId: p.pluginId,
      name: p.name,
      version: p.version,
      description: p.description,
      author: p.author,
      gameSlugs: p.games.map((g) => g.manifest.slug),
    }));
  }
}
