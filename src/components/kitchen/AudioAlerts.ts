/**
 * Pure Web Audio API chime synthesizer for zero-dependency local audio alerts.
 * Requires user gesture/activation (e.g. "Enable Audio Alerts" toggle) per browser autoplay policies.
 */

class AudioAlertManager {
  private ctx: AudioContext | null = null;
  private isEnabled: boolean = false;

  constructor() {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("qrder_kitchen_audio_enabled");
      this.isEnabled = stored === "true";
    }
  }

  public getAudioEnabled(): boolean {
    return this.isEnabled;
  }

  public setAudioEnabled(enabled: boolean): boolean {
    this.isEnabled = enabled;
    if (typeof window !== "undefined") {
      localStorage.setItem("qrder_kitchen_audio_enabled", enabled ? "true" : "false");
    }

    if (enabled && typeof window !== "undefined") {
      this.initContext();
      // Play a subtle test tone so the user knows audio is active
      this.playChime(660, 0.1);
    }
    return this.isEnabled;
  }

  private initContext(): void {
    if (!this.ctx && typeof window !== "undefined") {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  /**
   * Play a clean two-tone chime for incoming orders
   */
  public playNewOrderChime(): void {
    if (!this.isEnabled) return;
    this.initContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    // First tone (E5: 659.25Hz)
    this.playTone(659.25, now, 0.15);
    // Second tone (A5: 880.00Hz)
    this.playTone(880.00, now + 0.18, 0.25);
  }

  private playTone(freq: number, startTime: number, duration: number): void {
    if (!this.ctx) return;

    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, startTime);

      // Envelope to prevent click sounds
      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.exponentialRampToValueAtTime(0.2, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + duration + 0.05);
    } catch {
      // Ignore audio synthesis errors on unsupported environments
    }
  }

  private playChime(freq: number, duration: number): void {
    this.initContext();
    if (!this.ctx) return;
    this.playTone(freq, this.ctx.currentTime, duration);
  }
}

export const audioAlerts = new AudioAlertManager();
