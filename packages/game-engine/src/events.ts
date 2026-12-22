import type { EngineEvent } from "@playforge/shared";

export type EngineEventListener = (event: EngineEvent) => void;

export class EventBus {
  private listeners = new Map<string, Set<EngineEventListener>>();
  private wildcardListeners = new Set<EngineEventListener>();

  on(type: EngineEvent["type"], listener: EngineEventListener): () => void {
    const set = this.listeners.get(type) ?? new Set<EngineEventListener>();
    set.add(listener);
    this.listeners.set(type, set);
    return () => {
      set.delete(listener);
    };
  }

  onAny(listener: EngineEventListener): () => void {
    this.wildcardListeners.add(listener);
    return () => {
      this.wildcardListeners.delete(listener);
    };
  }

  emit(event: EngineEvent): void {
    const typed = this.listeners.get(event.type);
    if (typed) {
      for (const listener of typed) {
        listener(event);
      }
    }
    for (const listener of this.wildcardListeners) {
      listener(event);
    }
  }
}
