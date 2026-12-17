import { useCallback, useEffect, useState } from 'react';

const SOUND_PREF_STORAGE_KEY = 'hsi_notification_sound_enabled';

let sharedAudioCtx: AudioContext | null = null;
let audioUnlocked = false;
let cachedBellWavUri: string | null = null;
let lastAutoChimeTimestamp = 0;

const getAudioContextClass = (): typeof AudioContext | undefined => {
  if (typeof window === 'undefined') return undefined;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  );
};

const getOrCreateAudioContext = (): AudioContext | null => {
  if (sharedAudioCtx && sharedAudioCtx.state !== 'closed') {
    return sharedAudioCtx;
  }
  const AudioCtx = getAudioContextClass();
  if (!AudioCtx) return null;
  sharedAudioCtx = new AudioCtx();
  return sharedAudioCtx;
};

/**
 * Generates a crisp 16-bit PCM WAV data URI of the two-strike hotel desk bell (G5 -> C6)
 * so notifications ring reliably even in backgrounded browser tabs or strict WebAudio modes.
 */
const getHotelBellWavDataUri = (): string => {
  if (cachedBellWavUri) return cachedBellWavUri;

  const sampleRate = 22050;
  const durationSec = 0.95;
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // 16-bit
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);

  for (let i = 0; i < numSamples; i += 1) {
    const t = i / sampleRate;
    let sample = 0;

    // First bell strike: G5 (783.99 Hz) + overtone
    if (t < 0.5) {
      const attack = Math.min(1, t / 0.008);
      const decay = Math.exp(-t * 6.2);
      sample +=
        attack *
        decay *
        (0.76 * Math.sin(2 * Math.PI * 783.99 * t) +
          0.24 * Math.sin(2 * Math.PI * 1567.98 * t));
    }

    // Second brighter bell strike: C6 (1046.50 Hz) + overtone
    if (t >= 0.22) {
      const dt = t - 0.22;
      const attack = Math.min(1, dt / 0.008);
      const decay = Math.exp(-dt * 5.0);
      sample +=
        attack *
        decay *
        (0.76 * Math.sin(2 * Math.PI * 1046.5 * dt) +
          0.24 * Math.sin(2 * Math.PI * 2093.0 * dt));
    }

    const clamped = Math.max(-1, Math.min(1, sample * 0.68));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 8192;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const slice = bytes.subarray(offset, offset + chunkSize);
    binary += String.fromCharCode(...slice);
  }

  cachedBellWavUri = `data:audio/wav;base64,${window.btoa(binary)}`;
  return cachedBellWavUri;
};

const playWavFallbackBell = (): void => {
  try {
    if (typeof window === 'undefined') return;
    const audio = new Audio(getHotelBellWavDataUri());
    audio.volume = 0.92;
    void audio.play().catch(() => undefined);
  } catch {
    // Ignore if browser strictly blocks audio prior to any user interaction
  }
};

/**
 * Unlocks the shared Web Audio context on the user's first click, tap, or keypress.
 */
export const unlockNotificationAudio = async (): Promise<boolean> => {
  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if (!audioUnlocked && ctx.state === 'running') {
      const silentBuffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = silentBuffer;
      source.connect(ctx.destination);
      source.start(0);
      audioUnlocked = true;
    }

    return ctx.state === 'running';
  } catch {
    return false;
  }
};

// Automatically attach passive one-time unlock listeners on page load
if (typeof window !== 'undefined') {
  const handleFirstGesture = () => {
    void unlockNotificationAudio().then((ready) => {
      if (ready) {
        window.removeEventListener('pointerdown', handleFirstGesture);
        window.removeEventListener('keydown', handleFirstGesture);
        window.removeEventListener('touchstart', handleFirstGesture);
      }
    });
  };

  window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
  window.addEventListener('keydown', handleFirstGesture, { passive: true });
  window.addEventListener('touchstart', handleFirstGesture, { passive: true });
}

const scheduleBellStrike = (
  ctx: AudioContext,
  baseFreq: number,
  startTime: number,
  duration: number,
  peakGain: number
) => {
  const fundamental = ctx.createOscillator();
  const overtone = ctx.createOscillator();
  const gainNode = ctx.createGain();

  fundamental.type = 'triangle';
  fundamental.frequency.setValueAtTime(baseFreq, startTime);

  overtone.type = 'sine';
  overtone.frequency.setValueAtTime(baseFreq * 2, startTime);

  const overtoneGain = ctx.createGain();
  overtoneGain.gain.setValueAtTime(0.28, startTime);

  gainNode.gain.setValueAtTime(0.0001, startTime);
  gainNode.gain.linearRampToValueAtTime(peakGain, startTime + 0.012);
  gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  fundamental.connect(gainNode);
  overtone.connect(overtoneGain);
  overtoneGain.connect(gainNode);
  gainNode.connect(ctx.destination);

  fundamental.start(startTime);
  overtone.start(startTime);
  fundamental.stop(startTime + duration + 0.02);
  overtone.stop(startTime + duration + 0.02);
};

/**
 * Rings a clear, warm two-strike Hotel Reception Desk Bell ("Ding-Ding!") when a new
 * guest service request arrives, falling back to a 16-bit WAV player for background tabs.
 */
export const playNewRequestChime = (options?: { force?: boolean }): void => {
  const nowMs = Date.now();
  if (!options?.force && nowMs - lastAutoChimeTimestamp < 400) {
    return;
  }
  lastAutoChimeTimestamp = nowMs;

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([220, 100, 220]);
    }
  } catch {
    // Ignore vibration errors on unsupported browsers
  }

  // Use HTMLAudioElement WAV when tab is hidden so background timer throttling cannot mute it
  if (typeof document !== 'undefined' && document.hidden) {
    playWavFallbackBell();
    return;
  }

  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) {
      playWavFallbackBell();
      return;
    }

    const triggerWebAudioBell = () => {
      const t0 = ctx.currentTime + 0.01;
      scheduleBellStrike(ctx, 783.99, t0, 0.46, 0.62); // G5
      scheduleBellStrike(ctx, 1046.5, t0 + 0.22, 0.68, 0.68); // C6
    };

    if (ctx.state === 'running') {
      triggerWebAudioBell();
    } else {
      ctx
        .resume()
        .then(() => {
          if (ctx.state === 'running') {
            triggerWebAudioBell();
          } else {
            playWavFallbackBell();
          }
        })
        .catch(() => {
          playWavFallbackBell();
        });
    }
  } catch {
    playWavFallbackBell();
  }
};

/**
 * Plays a gentle ascending 3-note chime on the Guest Portal when staff complete a request.
 */
export const playCompletionChime = (): void => {
  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) {
      playWavFallbackBell();
      return;
    }

    const playNotes = () => {
      const t0 = ctx.currentTime + 0.01;
      scheduleBellStrike(ctx, 523.25, t0, 0.25, 0.42); // C5
      scheduleBellStrike(ctx, 659.25, t0 + 0.14, 0.28, 0.45); // E5
      scheduleBellStrike(ctx, 783.99, t0 + 0.28, 0.45, 0.5); // G5
    };

    if (ctx.state === 'running') {
      playNotes();
    } else {
      void ctx.resume().then(playNotes).catch(() => undefined);
    }
  } catch {
    // Ignore autoplay errors on untouched guest devices
  }
};

/**
 * Shared hook that persists staff notification sound preference across all Staff Portal tabs
 * and immediately unlocks + rings a confirmation chime when toggled on or tested.
 */
export const useNotificationSound = () => {
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = window.localStorage.getItem(SOUND_PREF_STORAGE_KEY);
    return saved === null ? true : saved === 'true';
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SOUND_PREF_STORAGE_KEY, String(soundEnabled));
    }
  }, [soundEnabled]);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) {
        void unlockNotificationAudio().finally(() => {
          playNewRequestChime({ force: true });
        });
      }
      return next;
    });
  }, []);

  const testSound = useCallback(() => {
    if (!soundEnabled) {
      setSoundEnabled(true);
    }
    void unlockNotificationAudio().finally(() => {
      playNewRequestChime({ force: true });
    });
  }, [soundEnabled]);

  return { soundEnabled, toggleSound, testSound };
};
