// src/data/timing.ts
// Simulation clock, configurable time scale, and injectable clock engine (D3)

export type SimTimeSpeed = 1 | 4 | 16;

export interface SimClockConfig {
  simSecondsPerRealSecond: number; // default 10 (1 real second = 10 sim seconds)
  speed: SimTimeSpeed;
  isPaused: boolean;
}

export type SimClockTickListener = (simTimeSeconds: number, deltaSimSeconds: number) => void;

export class SimClock {
  private simTimeSeconds: number = 0;
  private simSecondsPerRealSecond: number = 10;
  private speed: SimTimeSpeed = 1;
  private isPaused: boolean = false;
  private listeners: Set<SimClockTickListener> = new Set();
  private intervalId: any = null;
  private lastRealTimestamp: number | null = null;

  constructor(initialSimSeconds: number = 0, simSecondsPerRealSecond: number = 10) {
    this.simTimeSeconds = initialSimSeconds;
    this.simSecondsPerRealSecond = simSecondsPerRealSecond;
  }

  public getSimTime(): number {
    return this.simTimeSeconds;
  }

  public setSimTime(seconds: number): void {
    const delta = seconds - this.simTimeSeconds;
    this.simTimeSeconds = Math.max(0, seconds);
    this.notifyListeners(delta);
  }

  public getSpeed(): SimTimeSpeed {
    return this.speed;
  }

  public setSpeed(speed: SimTimeSpeed): void {
    this.speed = speed;
  }

  public getScale(): number {
    return this.simSecondsPerRealSecond;
  }

  public setScale(scale: number): void {
    this.simSecondsPerRealSecond = Math.max(1, scale);
  }

  public getIsPaused(): boolean {
    return this.isPaused;
  }

  public pause(): void {
    this.isPaused = true;
    this.lastRealTimestamp = null;
  }

  public resume(): void {
    this.isPaused = false;
    this.lastRealTimestamp = null;
  }

  public togglePause(): boolean {
    if (this.isPaused) {
      this.resume();
    } else {
      this.pause();
    }
    return this.isPaused;
  }

  /**
   * Deterministic step function for tests and manual advancement
   */
  public advanceTime(simSeconds: number): void {
    if (simSeconds <= 0) return;
    this.simTimeSeconds += simSeconds;
    this.notifyListeners(simSeconds);
  }

  public subscribe(listener: SimClockTickListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(delta: number): void {
    for (const listener of this.listeners) {
      try {
        listener(this.simTimeSeconds, delta);
      } catch (err) {
        console.error('[SimClock] Listener error:', err);
      }
    }
  }

  /**
   * Starts real-time ticking loop in browser runtime (if not already running)
   */
  public startRuntime(tickIntervalMs: number = 250): () => void {
    if (typeof window === 'undefined') {
      return () => {};
    }

    if (this.intervalId) {
      clearInterval(this.intervalId);
    }

    this.lastRealTimestamp = Date.now();
    this.intervalId = setInterval(() => {
      const now = Date.now();
      if (!this.lastRealTimestamp) {
        this.lastRealTimestamp = now;
        return;
      }

      const elapsedRealSeconds = (now - this.lastRealTimestamp) / 1000;
      this.lastRealTimestamp = now;

      if (this.isPaused || elapsedRealSeconds <= 0) {
        return;
      }

      // Delta sim seconds = real seconds * scale * speed multiplier
      const deltaSimSeconds = elapsedRealSeconds * this.simSecondsPerRealSecond * this.speed;
      this.advanceTime(deltaSimSeconds);
    }, tickIntervalMs);

    return () => {
      if (this.intervalId) {
        clearInterval(this.intervalId);
        this.intervalId = null;
      }
    };
  }

  public reset(initialSimSeconds: number = 0): void {
    this.simTimeSeconds = initialSimSeconds;
    this.isPaused = false;
    this.speed = 1;
    this.lastRealTimestamp = null;
  }

  // Static proxy methods for global convenience
  public static isPaused(): boolean {
    return defaultSimClock.getIsPaused();
  }

  public static getSpeedMultiplier(): SimTimeSpeed {
    return defaultSimClock.getSpeed();
  }

  public static setSpeedMultiplier(speed: SimTimeSpeed): void {
    defaultSimClock.setSpeed(speed);
  }

  public static pause(): void {
    defaultSimClock.pause();
  }

  public static resume(): void {
    defaultSimClock.resume();
  }

  public static advanceTime(seconds: number): void {
    defaultSimClock.advanceTime(seconds);
  }

  public static getSimTime(): number {
    return defaultSimClock.getSimTime();
  }
}

// Global injectable singleton clock
export const defaultSimClock = new SimClock(0, 10);

export function formatSimDuration(totalSeconds: number): string {
  const rounded = Math.round(totalSeconds);
  const minutes = Math.floor(rounded / 60);
  const seconds = rounded % 60;
  if (minutes === 0) {
    return `${seconds}s`;
  }
  return `${minutes}m ${seconds.toString().padStart(2, '0')}s`;
}

export function formatSimClockTime(simSeconds: number): string {
  const rounded = Math.round(simSeconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}
