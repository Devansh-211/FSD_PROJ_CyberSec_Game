// src/engine/audio.ts
// Web Audio API Synthesizer for cyber red-team sound effects & procedural ambient drone

class SoundSynthesizer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private isMuted: boolean = false;
  private sfxVolume: number = 0.5;

  private initContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.sfxVolume, this.ctx.currentTime);
        this.masterGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  public setVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.isMuted) {
      this.masterGain.gain.setValueAtTime(this.sfxVolume, this.ctx.currentTime);
    }
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.sfxVolume, this.ctx.currentTime);
    }
    return this.isMuted;
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  /**
   * Terminal typing keystroke
   */
  public playKeystroke(): void {
    const ctx = this.initContext();
    if (!ctx || !this.masterGain || this.isMuted) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime;

    // Soft click
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800 + Math.random() * 400, t);
    osc.frequency.exponentialRampToValueAtTime(150, t + 0.02);

    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.02);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.02);
  }

  /**
   * Command executed confirm chirp
   */
  public playCommandSubmit(): void {
    const ctx = this.initContext();
    if (!ctx || !this.masterGain || this.isMuted) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime;

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, t);
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.06);

    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.06);
  }

  /**
   * Host compromised cyber sweep
   */
  public playCompromise(): void {
    const ctx = this.initContext();
    if (!ctx || !this.masterGain || this.isMuted) return;

    const t = ctx.currentTime;
    // Sub bass drop
    const bassOsc = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bassOsc.type = 'sawtooth';
    bassOsc.frequency.setValueAtTime(120, t);
    bassOsc.frequency.exponentialRampToValueAtTime(35, t + 0.4);

    bassGain.gain.setValueAtTime(0.2, t);
    bassGain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);

    bassOsc.connect(bassGain);
    bassGain.connect(this.masterGain);

    bassOsc.start(t);
    bassOsc.stop(t + 0.4);

    // Arp glissando
    const leadOsc = ctx.createOscillator();
    const leadGain = ctx.createGain();
    leadOsc.type = 'square';
    leadOsc.frequency.setValueAtTime(320, t + 0.05);
    leadOsc.frequency.exponentialRampToValueAtTime(960, t + 0.35);

    leadGain.gain.setValueAtTime(0.08, t + 0.05);
    leadGain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

    leadOsc.connect(leadGain);
    leadGain.connect(this.masterGain);

    leadOsc.start(t + 0.05);
    leadOsc.stop(t + 0.35);
  }

  /**
   * Objective complete fanfare
   */
  public playObjectiveComplete(): void {
    const ctx = this.initContext();
    if (!ctx || !this.masterGain || this.isMuted) return;

    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    const t = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startTime = t + idx * 0.08;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.12, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.25);

      osc.connect(gain);
      gain.connect(this.masterGain!);

      osc.start(startTime);
      osc.stop(startTime + 0.25);
    });
  }

  /**
   * Detection alert siren
   */
  public playAlert(severity: 'warning' | 'critical' = 'warning'): void {
    const ctx = this.initContext();
    if (!ctx || !this.masterGain || this.isMuted) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = severity === 'critical' ? 'sawtooth' : 'triangle';
    const baseFreq = severity === 'critical' ? 700 : 480;

    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.linearRampToValueAtTime(baseFreq + 250, t + 0.12);
    osc.frequency.linearRampToValueAtTime(baseFreq, t + 0.24);

    gain.gain.setValueAtTime(severity === 'critical' ? 0.22 : 0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.3);
  }

  /**
   * Network probe radar sonar ping
   */
  public playRadarPing(): void {
    const ctx = this.initContext();
    if (!ctx || !this.masterGain || this.isMuted) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1400, t);
    osc.frequency.exponentialRampToValueAtTime(400, t + 0.4);

    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.4);
  }

  /**
   * Hacknet signature PortHack victory chime & bass drop
   */
  public playPortHackChime(): void {
    const ctx = this.initContext();
    if (!ctx || !this.masterGain || this.isMuted) return;

    const t = ctx.currentTime;

    // Fast ascending electronic arpeggio (Hacknet root sequence)
    const arpeggio = [440, 554.37, 659.25, 880, 1108.73, 1318.51, 1760];
    arpeggio.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const st = t + idx * 0.05;

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, st);
      gain.gain.setValueAtTime(0.15, st);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.15);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(st);
      osc.stop(st + 0.15);
    });

    // Heavy root impact sub-bass drop
    const bassTime = t + 0.35;
    const bassOsc = ctx.createOscillator();
    const bassGain = ctx.createGain();

    bassOsc.type = 'sine';
    bassOsc.frequency.setValueAtTime(160, bassTime);
    bassOsc.frequency.exponentialRampToValueAtTime(32, bassTime + 0.6);

    bassGain.gain.setValueAtTime(0.3, bassTime);
    bassGain.gain.exponentialRampToValueAtTime(0.001, bassTime + 0.6);

    bassOsc.connect(bassGain);
    bassGain.connect(this.masterGain);
    bassOsc.start(bassTime);
    bassOsc.stop(bassTime + 0.6);
  }

  /**
   * Hacknet active trace klaxon siren
   */
  public playTraceKlaxon(): void {
    const ctx = this.initContext();
    if (!ctx || !this.masterGain || this.isMuted) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    // Urgent 2-tone police/facility emergency siren
    osc.frequency.setValueAtTime(900, t);
    osc.frequency.linearRampToValueAtTime(1200, t + 0.15);
    osc.frequency.linearRampToValueAtTime(900, t + 0.3);

    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.35);
  }

  /**
   * Mechanical port breaker click/whirr
   */
  public playBreakerTick(): void {
    const ctx = this.initContext();
    if (!ctx || !this.masterGain || this.isMuted) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(600 + Math.random() * 200, t);
    gain.gain.setValueAtTime(0.07, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.03);
  }

  /**
   * File download/upload data stream sound
   */
  public playFileTransfer(): void {
    const ctx = this.initContext();
    if (!ctx || !this.masterGain || this.isMuted) return;

    const t = ctx.currentTime;
    const freqs = [700, 1100, 1400];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const st = t + idx * 0.04;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, st);
      gain.gain.setValueAtTime(0.09, st);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.06);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(st);
      osc.stop(st + 0.06);
    });
  }

  /**
   * Starts ambient dark drone loop
   */
  public startAmbientDrone(): void {
    const ctx = this.initContext();
    if (!ctx || this.droneOsc) return;

    try {
      this.droneOsc = ctx.createOscillator();
      this.droneGain = ctx.createGain();

      this.droneOsc.type = 'sine';
      this.droneOsc.frequency.setValueAtTime(55, ctx.currentTime); // Low A1

      this.droneGain.gain.setValueAtTime(this.isMuted ? 0 : 0.03, ctx.currentTime);

      this.droneOsc.connect(this.droneGain);
      this.droneGain.connect(ctx.destination);

      this.droneOsc.start();
    } catch (e) {
      // Audio autoplay policy catch
    }
  }

  /**
   * Stops ambient drone loop
   */
  public stopAmbientDrone(): void {
    if (this.droneOsc) {
      try {
        this.droneOsc.stop();
        this.droneOsc.disconnect();
      } catch (e) {}
      this.droneOsc = null;
    }
  }
}

export const audioSynth = new SoundSynthesizer();
