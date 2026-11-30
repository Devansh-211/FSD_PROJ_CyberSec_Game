// src/engine/eventBus.ts
// Decoupled typed Event Bus for game runtime events

import { GameEvent } from './types';

type EventHandler<T extends GameEvent = GameEvent> = (event: T) => void;

class EventBus {
  private listeners: Map<string, Set<EventHandler<any>>> = new Map();

  /**
   * Subscribe to a specific game event type or '*' for all events
   */
  public on<T extends GameEvent['type']>(
    type: T | '*',
    handler: EventHandler<Extract<GameEvent, { type: T }>>
  ): () => void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    const handlers = this.listeners.get(type)!;
    handlers.add(handler);

    // Return unsubscribe function
    return () => {
      handlers.delete(handler);
      if (handlers.size === 0) {
        this.listeners.delete(type);
      }
    };
  }

  /**
   * Dispatches an event to all registered listeners
   */
  public emit(event: GameEvent): void {
    // Specific listeners
    const specific = this.listeners.get(event.type);
    if (specific) {
      specific.forEach(handler => {
        try {
          handler(event);
        } catch (err) {
          console.error(`Error in event listener for ${event.type}:`, err);
        }
      });
    }

    // Global wildcard listeners
    const wildcard = this.listeners.get('*');
    if (wildcard) {
      wildcard.forEach(handler => {
        try {
          handler(event);
        } catch (err) {
          console.error('Error in wildcard event listener:', err);
        }
      });
    }
  }

  /**
   * Clear all listeners (useful for test resets)
   */
  public clear(): void {
    this.listeners.clear();
  }
}

export const eventBus = new EventBus();
