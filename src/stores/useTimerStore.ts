import { create } from "zustand";

export interface TimerEntry {
  durationMinutes: number;
  remainingMs: number;
  running: boolean;
  flipping: boolean;
  autoLoop: boolean;
  cycles: number;
  lastUpdatedAt: number;
}

interface TimerStoreState {
  timers: Record<string, TimerEntry>;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  ensureTimer: (
    id: string,
    defaults: { durationMinutes: number; autoLoop?: boolean; cycles?: number }
  ) => TimerEntry;
  patchTimer: (id: string, patch: Partial<TimerEntry>) => void;
  getLiveRemainingMs: (id: string) => number;
}

export function playTimerChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Warm two-note glass bell chime
    const notes = [587.33, 880.0]; // D5 -> A5
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.16 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.16 + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.95);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1500);
  } catch {
    // Ignore if audio context is unavailable
  }
}

const SOUND_KEY = "flowdeck:timer-sound-enabled";

export const useTimerStore = create<TimerStoreState>((set, get) => ({
  timers: {},
  soundEnabled:
    typeof window !== "undefined"
      ? window.localStorage.getItem(SOUND_KEY) !== "false"
      : true,

  setSoundEnabled: (enabled) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(SOUND_KEY, String(enabled));
    }
    set({ soundEnabled: enabled });
  },

  ensureTimer: (id, defaults) => {
    const existing = get().timers[id];
    if (existing) return existing;
    const entry: TimerEntry = {
      durationMinutes: defaults.durationMinutes,
      remainingMs: Math.max(10_000, defaults.durationMinutes * 60 * 1000),
      running: false,
      flipping: false,
      autoLoop: defaults.autoLoop ?? true,
      cycles: defaults.cycles ?? 0,
      lastUpdatedAt: Date.now(),
    };
    set((s) => ({ timers: { ...s.timers, [id]: entry } }));
    return entry;
  },

  patchTimer: (id, patch) => {
    set((s) => {
      const prev = s.timers[id];
      if (!prev) return s;
      return {
        timers: {
          ...s.timers,
          [id]: { ...prev, ...patch, lastUpdatedAt: Date.now() },
        },
      };
    });
  },

  getLiveRemainingMs: (id) => {
    const t = get().timers[id];
    if (!t) return 0;
    if (!t.running || t.flipping) return t.remainingMs;
    const elapsed = Math.max(0, Date.now() - t.lastUpdatedAt);
    return Math.max(0, t.remainingMs - elapsed);
  },
}));
