import { CloudRain, Flame, Volume2, VolumeX, Waves, Wind } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import type { WidgetInstance } from "@/types/core";

interface ChannelDef {
  id: "rain" | "brown" | "drone" | "crackle";
  label: string;
  icon: typeof CloudRain;
}

const CHANNELS: ChannelDef[] = [
  { id: "rain", label: "Soft Rain", icon: CloudRain },
  { id: "brown", label: "Brown Noise", icon: Wind },
  { id: "drone", label: "Warm Lo-Fi Hum", icon: Waves },
  { id: "crackle", label: "Fireplace", icon: Flame },
];

type Levels = Record<ChannelDef["id"], number>;

export function AmbientMixerWidget({
  instance,
  onUpdateConfig,
}: {
  instance: WidgetInstance;
  onUpdateConfig: (cfg: Record<string, unknown>) => void;
}) {
  const saved = (instance.config.levels as Partial<Levels> | undefined) ?? {};
  const [levels, setLevels] = useState<Levels>({
    rain: typeof saved.rain === "number" ? saved.rain : 0.35,
    brown: typeof saved.brown === "number" ? saved.brown : 0.2,
    drone: typeof saved.drone === "number" ? saved.drone : 0,
    crackle: typeof saved.crackle === "number" ? saved.crackle : 0,
  });
  const [playing, setPlaying] = useState(false);

  const ctxRef = useRef<AudioContext | null>(null);
  const gainsRef = useRef<Partial<Record<ChannelDef["id"], GainNode>>>({});

  const stopAudio = () => {
    if (ctxRef.current) {
      void ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
      gainsRef.current = {};
    }
    setPlaying(false);
  };

  const startAudio = () => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    ctxRef.current = ctx;

    const makeNoiseBuffer = (brown: boolean) => {
      const length = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        if (brown) {
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = lastOut * 3.2;
        } else {
          data[i] = white * 0.45;
        }
      }
      return buf;
    };

    // Rain: bandpassed white noise
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = makeNoiseBuffer(false);
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = "bandpass";
    rainFilter.frequency.value = 1100;
    rainFilter.Q.value = 0.7;
    const rainGain = ctx.createGain();
    rainGain.gain.value = levels.rain * 0.25;
    rainSrc.connect(rainFilter).connect(rainGain).connect(ctx.destination);
    rainSrc.start();
    gainsRef.current.rain = rainGain;

    // Brown noise: lowpassed brownian noise
    const brownSrc = ctx.createBufferSource();
    brownSrc.buffer = makeNoiseBuffer(true);
    brownSrc.loop = true;
    const brownFilter = ctx.createBiquadFilter();
    brownFilter.type = "lowpass";
    brownFilter.frequency.value = 280;
    const brownGain = ctx.createGain();
    brownGain.gain.value = levels.brown * 0.35;
    brownSrc.connect(brownFilter).connect(brownGain).connect(ctx.destination);
    brownSrc.start();
    gainsRef.current.brown = brownGain;

    // Warm drone: gentle dual detuned sine oscillators
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = "sine";
    osc2.type = "triangle";
    osc1.frequency.value = 110;
    osc2.frequency.value = 164.81;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = "lowpass";
    droneFilter.frequency.value = 240;
    const droneGain = ctx.createGain();
    droneGain.gain.value = levels.drone * 0.14;
    osc1.connect(droneFilter);
    osc2.connect(droneFilter);
    droneFilter.connect(droneGain).connect(ctx.destination);
    osc1.start();
    osc2.start();
    gainsRef.current.drone = droneGain;

    // Fireplace crackle: sparse impulse buffer
    const crkLen = ctx.sampleRate * 3;
    const crkBuf = ctx.createBuffer(1, crkLen, ctx.sampleRate);
    const crkData = crkBuf.getChannelData(0);
    for (let i = 0; i < crkLen; i++) {
      crkData[i] = Math.random() > 0.9982 ? (Math.random() * 2 - 1) * 0.9 : 0;
    }
    const crkSrc = ctx.createBufferSource();
    crkSrc.buffer = crkBuf;
    crkSrc.loop = true;
    const crkFilter = ctx.createBiquadFilter();
    crkFilter.type = "highpass";
    crkFilter.frequency.value = 1800;
    const crkGain = ctx.createGain();
    crkGain.gain.value = levels.crackle * 0.35;
    crkSrc.connect(crkFilter).connect(crkGain).connect(ctx.destination);
    crkSrc.start();
    gainsRef.current.crackle = crkGain;

    setPlaying(true);
  };

  useEffect(() => {
    return () => {
      if (ctxRef.current) {
        void ctxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const updateLevel = (id: ChannelDef["id"], value: number) => {
    const next = { ...levels, [id]: value };
    setLevels(next);
    const gain = gainsRef.current[id];
    if (gain && ctxRef.current) {
      const scale =
        id === "rain" ? 0.25 : id === "brown" ? 0.35 : id === "drone" ? 0.14 : 0.35;
      gain.gain.setTargetAtTime(value * scale, ctxRef.current.currentTime, 0.05);
    }
    onUpdateConfig({ ...instance.config, levels: next });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-zinc-400">
          {playing ? "Offline synth audio playing" : "Focus soundscape ready"}
        </span>
        <Button
          size="sm"
          variant={playing ? "primary" : "secondary"}
          onClick={() => (playing ? stopAudio() : startAudio())}
        >
          {playing ? (
            <Volume2 className="h-3.5 w-3.5" />
          ) : (
            <VolumeX className="h-3.5 w-3.5" />
          )}
          {playing ? "Mute" : "Play Mix"}
        </Button>
      </div>

      <div className="space-y-2">
        {CHANNELS.map((ch) => {
          const Icon = ch.icon;
          const val = levels[ch.id];
          return (
            <div
              key={ch.id}
              className="fd-glass-well flex items-center gap-2.5 rounded-lg px-2.5 py-1.5"
            >
              <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--fd-accent)]" />
              <span className="w-24 shrink-0 text-[11px] text-zinc-300">
                {ch.label}
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={val}
                onChange={(e) => updateLevel(ch.id, Number(e.target.value))}
                aria-label={`${ch.label} volume`}
                className="h-1.5 flex-1 accent-[var(--fd-accent)] cursor-pointer"
              />
              <span className="w-8 text-right font-mono text-[10px] text-zinc-400">
                {Math.round(val * 100)}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
