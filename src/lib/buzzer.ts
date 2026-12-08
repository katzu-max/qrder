/**
 * QRDER Smartphone Digital Buzzer Utilities
 *
 * Implements local, browser-supported sound synthesis and vibration patterns
 * to replace physical restaurant buzzers with the customer's smartphone.
 *
 * Designed with progressive enhancement:
 * - Android: Sound + Vibration (if supported by browser & device)
 * - iOS Safari: Web Audio sound + Visual alert (vibration typically unsupported in web)
 * - Desktop: Web Audio sound + Visual alert
 * - Fallback / Restricted: Persistent high-contrast visual alert
 */

/**
 * Checks if the Vibration API is supported and available in the current browser.
 */
export function isVibrationSupported(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  return "vibrate" in navigator && typeof navigator.vibrate === "function";
}

/**
 * Checks if the Web Audio API is supported in the current browser.
 */
export function isAudioSupported(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return Boolean(
    window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  );
}

/**
 * Singleton or reusable AudioContext reference unlocked by user interaction.
 */
let sharedAudioContext: AudioContext | null = null;

/**
 * Unlocks or initializes the Web Audio API context during an explicit user interaction.
 * Browsers require an explicit user gesture (such as clicking 'Enable Phone Buzzer')
 * to allow audio playback without autoplay blocking.
 */
export function unlockAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;

  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

    if (!AudioContextClass) return null;

    if (!sharedAudioContext || sharedAudioContext.state === "closed") {
      sharedAudioContext = new AudioContextClass();
    }

    if (sharedAudioContext.state === "suspended") {
      void sharedAudioContext.resume();
    }

    return sharedAudioContext;
  } catch {
    return null;
  }
}

/**
 * Dispatches a vibration pattern if supported by the browser and device.
 * Default pattern: 300ms buzz, 150ms pause, 300ms buzz, 150ms pause, 500ms buzz.
 *
 * @param pattern Array of vibration and pause durations in milliseconds.
 * @returns boolean indicating whether vibration was triggered.
 */
export function triggerVibration(pattern: number[] = [300, 150, 300, 150, 500]): boolean {
  if (!isVibrationSupported()) {
    return false;
  }
  try {
    return navigator.vibrate(pattern);
  } catch {
    return false;
  }
}

/**
 * Cancels any active vibration pattern immediately.
 */
export function stopVibration(): void {
  if (isVibrationSupported()) {
    try {
      navigator.vibrate(0);
    } catch {
      // ignore
    }
  }
}

/**
 * Synthesizes a distinctive, pleasant restaurant pager / digital buzzer alert sound
 * using the Web Audio API without needing external sound files or internet access.
 *
 * Tone structure:
 * - Pulse 1 (0.00s - 0.14s): 880 Hz (A5)
 * - Pause   (0.14s - 0.20s)
 * - Pulse 2 (0.20s - 0.34s): 880 Hz (A5)
 * - Pause   (0.34s - 0.40s)
 * - Pulse 3 (0.40s - 0.65s): 1046.5 Hz (C6) crescendo alert
 */
export function playBuzzerSound(customCtx?: AudioContext | null): void {
  if (typeof window === "undefined") return;

  try {
    const ctx = customCtx || unlockAudioContext();
    if (!ctx) return;

    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number, peakGain: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + startOffset);

      // Smooth envelope attack and release to eliminate speaker clicks
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    // Pulse 1: 880 Hz
    playTone(880, 0.0, 0.14, 0.28);

    // Pulse 2: 880 Hz
    playTone(880, 0.2, 0.14, 0.28);

    // Pulse 3: 1046.5 Hz (High buzzer alert)
    playTone(1046.5, 0.4, 0.25, 0.35);
  } catch {
    // Graceful fallback if restricted by browser security policies
  }
}

/**
 * Returns service-specific message and instructions for the ready notification.
 */
export function getBuzzerNotificationDetails(
  serviceMode: string,
  tableNumber?: string | null
): {
  headline: string;
  message: string;
  locationBadge: string;
} {
  const isTableDelivery = serviceMode === "dine_in_table";

  if (isTableDelivery) {
    return {
      headline: "YOUR ORDER IS READY!",
      message: "Your food is ready! Please remain at your table while our staff bring your order.",
      locationBadge: tableNumber ? `Table Delivery (Table ${tableNumber})` : "Table Delivery",
    };
  }

  return {
    headline: "YOUR ORDER IS READY!",
    message: "Your food is ready! Please proceed to the pickup counter.",
    locationBadge: serviceMode === "takeout" ? "Takeaway (Pickup Counter)" : "Self-Pickup (Counter)",
  };
}

/**
 * Storage key helpers for tracking buzzer preferences per order.
 */
export function getBuzzerStorageKeys(orderNumber: string) {
  const sanitized = encodeURIComponent(orderNumber);
  return {
    enabledKey: `qrder_buzzer_enabled_${sanitized}`,
    buzzedKey: `qrder_buzzer_fired_${sanitized}`,
    acknowledgedKey: `qrder_buzzer_ack_${sanitized}`,
  };
}
