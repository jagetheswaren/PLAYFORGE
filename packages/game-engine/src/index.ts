export * from "./contracts.js";
export * from "./events.js";
export * from "./registry.js";
export * from "./managers.js";
export * from "./session.js";
export * from "./achievements.js";
export * from "./multiplayer.js";

import { AchievementManager, PluginManager } from "./achievements.js";
import { EventBus } from "./events.js";
import { GameLifecycleManager, RulesEngine, ScoreManager } from "./managers.js";
import { MultiplayerManager } from "./multiplayer.js";
import { GameRegistry } from "./registry.js";
import { SessionManager } from "./session.js";

export class PlayforgeEngine {
  readonly events = new EventBus();
  readonly registry = new GameRegistry();
  readonly lifecycle = new GameLifecycleManager();
  readonly rules = new RulesEngine();
  readonly scoring = new ScoreManager();
  readonly sessions: SessionManager;
  readonly achievements = new AchievementManager();
  readonly plugins: PluginManager;
  readonly multiplayer = new MultiplayerManager();

  constructor() {
    this.sessions = new SessionManager(this.registry, this.events);
    this.plugins = new PluginManager(this.registry);
  }
}
