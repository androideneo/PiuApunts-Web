import type { AppSettings, MascotId, MascotVariant } from '../types/piu';
import { getMascotDef } from '../data/mascots';

export const NOTIFICATION_SOUND_URL =
  '/assets/aistudio/universfield-new-notification-037-485898_c95c35d7.mp3';

export type UiSoundKind = 'click' | 'success' | 'error' | 'coin' | 'freeze' | 'streak' | 'start';

interface SoundPreferences {
  muted: boolean;
  volume: number; // 0..1
  petSounds: boolean;
  notificationSounds: boolean;
  uiSounds: boolean;
}

const DEFAULT_PREFS: SoundPreferences = {
  muted: false,
  volume: 0.72,
  petSounds: true,
  notificationSounds: true,
  uiSounds: true,
};

let prefs: SoundPreferences = { ...DEFAULT_PREFS };
let audioCtx: AudioContext | null = null;
const audioCache = new Map<string, HTMLAudioElement>();
let activeStopTimer: number | null = null;
let lastPlayedKey = '';
let lastPlayedAt = 0;

export function syncSoundPreferences(settings?: Partial<AppSettings>): void {
  if (!settings) return;
  prefs = {
    muted: Boolean(settings.soundMuted),
    volume:
      typeof settings.soundVolume === 'number'
        ? Math.max(0, Math.min(1, settings.soundVolume))
        : DEFAULT_PREFS.volume,
    petSounds: settings.petSoundsEnabled !== false,
    notificationSounds: settings.notificationSoundsEnabled !== false,
    uiSounds: settings.uiSoundsEnabled !== false,
  };
}

export function getSoundPreferences(): SoundPreferences {
  return { ...prefs };
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getCachedAudio(url: string): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  let el = audioCache.get(url);
  if (!el) {
    el = new Audio(url);
    el.preload = 'auto';
    audioCache.set(url, el);
  }
  return el;
}

export function preloadMascotAudio(mascotId?: MascotId): void {
  const def = getMascotDef(mascotId);
  if (def?.sounds) {
    Object.values(def.sounds).forEach((url) => {
      if (url) getCachedAudio(url);
    });
  }
  getCachedAudio(NOTIFICATION_SOUND_URL);
}

function playAudioFile(url: string, options?: { maxDurationMs?: number; volumeScale?: number }): void {
  if (prefs.muted || prefs.volume <= 0.01) return;
  const now = Date.now();
  if (lastPlayedKey === url && now - lastPlayedAt < 140) return;
  lastPlayedKey = url;
  lastPlayedAt = now;

  const base = getCachedAudio(url);
  if (!base) return;
  try {
    const clone = base.cloneNode() as HTMLAudioElement;
    const scale = options?.volumeScale ?? 1;
    clone.volume = Math.max(0, Math.min(1, prefs.volume * scale));
    clone.currentTime = 0;
    const p = clone.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        // Ignore autoplay restrictions before first user interaction
      });
    }
    if (options?.maxDurationMs) {
      if (activeStopTimer) window.clearTimeout(activeStopTimer);
      activeStopTimer = window.setTimeout(() => {
        try {
          clone.pause();
          clone.currentTime = 0;
        } catch {
          // ignore
        }
      }, options.maxDurationMs);
    }
  } catch {
    // Ignore unsupported audio contexts cleanly
  }
}

function playTone(params: {
  freq: number;
  endFreq?: number;
  duration?: number;
  type?: OscillatorType;
  delay?: number;
  gain?: number;
}): void {
  if (prefs.muted || prefs.volume <= 0.01) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + (params.delay ?? 0);
    const dur = params.duration ?? 0.14;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = params.type ?? 'sine';
    osc.frequency.setValueAtTime(params.freq, start);
    if (params.endFreq && params.endFreq !== params.freq) {
      osc.frequency.exponentialRampToValueAtTime(params.endFreq, start + dur);
    }
    const peak = Math.max(0.001, (params.gain ?? 0.14) * prefs.volume);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  } catch {
    // Ignore synth errors cleanly
  }
}

export function playMascotSound(
  mascotId?: MascotId,
  mood: MascotVariant | 'tap' | 'celebrate' = 'tap',
): void {
  if (prefs.muted || !prefs.petSounds || !mascotId || mascotId === 'none') return;
  const def = getMascotDef(mascotId);
  if (!def?.sounds) return;
  const key =
    mood === 'celebrating' || mood === 'celebrate'
      ? 'celebrate'
      : mood === 'thinking' || mood === 'writing'
        ? 'thinking'
        : mood === 'happy'
          ? 'happy'
          : 'tap';
  const url = def.sounds[key] || def.sounds.tap || def.sounds.happy;
  if (!url) return;
  playAudioFile(url, { maxDurationMs: key === 'thinking' ? 3200 : 2800, volumeScale: 0.92 });
}

export function playNotificationSound(force = false): void {
  if (!force && (prefs.muted || !prefs.notificationSounds)) return;
  playAudioFile(NOTIFICATION_SOUND_URL, { maxDurationMs: 1800, volumeScale: 0.85 });
}

export function playUiSound(kind: UiSoundKind): void {
  if (prefs.muted || !prefs.uiSounds) return;
  switch (kind) {
    case 'click':
      playTone({ freq: 520, endFreq: 610, duration: 0.06, type: 'triangle', gain: 0.06 });
      break;
    case 'success':
      playTone({ freq: 523.25, duration: 0.11, type: 'sine', gain: 0.1 });
      playTone({ freq: 659.25, duration: 0.11, type: 'sine', delay: 0.075, gain: 0.1 });
      playTone({ freq: 783.99, duration: 0.18, type: 'sine', delay: 0.15, gain: 0.11 });
      break;
    case 'coin':
      playTone({ freq: 880, duration: 0.08, type: 'sine', gain: 0.09 });
      playTone({ freq: 1318.5, duration: 0.16, type: 'triangle', delay: 0.06, gain: 0.1 });
      break;
    case 'freeze':
      playTone({ freq: 1046.5, endFreq: 1396.9, duration: 0.14, type: 'sine', gain: 0.08 });
      playTone({ freq: 1567.98, duration: 0.22, type: 'sine', delay: 0.09, gain: 0.07 });
      break;
    case 'streak':
      playTone({ freq: 523.25, duration: 0.1, type: 'triangle', gain: 0.1 });
      playTone({ freq: 659.25, duration: 0.1, type: 'triangle', delay: 0.08, gain: 0.1 });
      playTone({ freq: 783.99, duration: 0.1, type: 'triangle', delay: 0.16, gain: 0.11 });
      playTone({ freq: 1046.5, duration: 0.26, type: 'sine', delay: 0.24, gain: 0.12 });
      break;
    case 'start':
      playTone({ freq: 440, endFreq: 660, duration: 0.15, type: 'sine', gain: 0.09 });
      break;
    case 'error':
      playTone({ freq: 240, endFreq: 170, duration: 0.18, type: 'sawtooth', gain: 0.06 });
      break;
  }
}
