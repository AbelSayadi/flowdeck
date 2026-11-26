import { Pause, Play, Repeat, RotateCw } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { playTimerChime, useTimerStore } from "@/stores/useTimerStore";
import type { WidgetInstance } from "@/types/core";

interface HourglassWidgetProps {
  instance: WidgetInstance;
  focused?: boolean;
  onUpdateConfig: (nextConfig: Record<string, unknown>) => void;
}

const PRESETS = [1, 5, 15, 25, 45];

const FALLING_GRAINS = [
  { dx: -1.4, delay: 0.0, speed: 1.0, r: 1.3 },
  { dx: 1.1, delay: 0.14, speed: 1.12, r: 1.1 },
  { dx: -0.3, delay: 0.27, speed: 0.94, r: 1.45 },
  { dx: 0.7, delay: 0.39, speed: 1.18, r: 1.0 },
  { dx: -1.0, delay: 0.51, speed: 1.04, r: 1.2 },
  { dx: 0.2, delay: 0.63, speed: 0.9, r: 1.35 },
  { dx: 1.5, delay: 0.76, speed: 1.08, r: 1.05 },
  { dx: -0.6, delay: 0.88, speed: 1.15, r: 1.25 },
];

export function HourglassWidget({
  instance,
  focused,
  onUpdateConfig,
}: HourglassWidgetProps) {
  const uid = useId().replace(/:/g, "");
  const savedMinutes =
    typeof instance.config.durationMinutes === "number" &&
    instance.config.durationMinutes > 0
      ? instance.config.durationMinutes
      : 25;
  const savedAutoLoop =
    typeof instance.config.autoLoop === "boolean"
      ? instance.config.autoLoop
      : true;
  const savedCycles =
    typeof instance.config.cycles === "number" ? instance.config.cycles : 0;

  const ensureTimer = useTimerStore((s) => s.ensureTimer);
  const patchTimer = useTimerStore((s) => s.patchTimer);
  const soundEnabled = useTimerStore((s) => s.soundEnabled);
  const timerState = useTimerStore((s) => s.timers[instance.id]);

  useEffect(() => {
    ensureTimer(instance.id, {
      durationMinutes: savedMinutes,
      autoLoop: savedAutoLoop,
      cycles: savedCycles,
    });
  }, [instance.id, savedMinutes, savedAutoLoop, savedCycles, ensureTimer]);

  const durationMinutes = timerState?.durationMinutes ?? savedMinutes;
  const autoLoop = timerState?.autoLoop ?? savedAutoLoop;
  const cycles = timerState?.cycles ?? savedCycles;
  const running = timerState?.running ?? false;
  const flipping = timerState?.flipping ?? false;

  const totalMs = Math.max(10_000, durationMinutes * 60 * 1000);
  const [remainingMs, setRemainingMs] = useState(() =>
    useTimerStore.getState().timers[instance.id]
      ? useTimerStore.getState().getLiveRemainingMs(instance.id)
      : totalMs
  );
  const [animPhase, setAnimPhase] = useState(0);

  const lastTickRef = useRef<number | null>(null);
  const flipTimeoutRef = useRef<number | null>(null);
  const flipGuardRef = useRef(false);

  useEffect(() => {
    if (!running) {
      setRemainingMs(timerState?.remainingMs ?? totalMs);
    }
  }, [timerState?.remainingMs, running, totalMs]);

  useEffect(() => {
    return () => {
      if (flipTimeoutRef.current !== null) {
        window.clearTimeout(flipTimeoutRef.current);
      }
    };
  }, []);

  const triggerFlipAndRefill = (completedSession: boolean, restartAfter: boolean) => {
    if (flipGuardRef.current || flipping) return;
    flipGuardRef.current = true;
    patchTimer(instance.id, { running: false, flipping: true, remainingMs: 0 });

    if (completedSession && soundEnabled) {
      playTimerChime();
    }

    let nextCycles = cycles;
    if (completedSession) {
      nextCycles = cycles + 1;
      patchTimer(instance.id, { cycles: nextCycles });
      onUpdateConfig({
        ...instance.config,
        durationMinutes,
        autoLoop,
        cycles: nextCycles,
      });
    }

    flipTimeoutRef.current = window.setTimeout(() => {
      const refilled = Math.max(10_000, durationMinutes * 60 * 1000);
      flipGuardRef.current = false;
      setRemainingMs(refilled);
      patchTimer(instance.id, {
        flipping: false,
        remainingMs: refilled,
        running: restartAfter,
      });
      if (restartAfter) {
        lastTickRef.current = null;
      }
    }, 950);
  };

  // Smooth 60fps animation loop for falling sand + precise countdown
  useEffect(() => {
    if (!running || flipping) {
      lastTickRef.current = null;
      return;
    }

    let rafId = 0;
    const step = (now: number) => {
      if (lastTickRef.current === null) {
        lastTickRef.current = now;
      }
      const dt = Math.min(200, now - lastTickRef.current);
      lastTickRef.current = now;

      setAnimPhase((p) => (p + dt * 0.0022) % 1);
      const live = useTimerStore.getState().getLiveRemainingMs(instance.id);
      setRemainingMs(live);
      if (live <= 0 && !flipGuardRef.current) {
        triggerFlipAndRefill(true, autoLoop);
        return;
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [running, flipping, autoLoop, durationMinutes, cycles, instance.id]);

  const progress = Math.min(1, Math.max(0, 1 - remainingMs / totalMs));
  const topFraction = Math.max(0, 1 - progress);
  const bottomFraction = progress;

  // Geometry inside viewBox 0 0 180 260
  // Top bulb interior: y from 40 to 124 (neck at y=128)
  // Bottom bulb interior: y from 136 to 220 (base at y=220)
  const topSurfaceY = 44 + (1 - Math.pow(topFraction, 0.72)) * 78;
  const topDip = running && topFraction > 0.04 ? 6.5 : 1.5;

  // Bottom pile builds from y=220 upward to y=156 with a conical peak
  const bottomBaseY = 220;
  const bottomEdgeY = bottomBaseY - Math.pow(bottomFraction, 0.85) * 52;
  const bottomPeakY =
    bottomFraction <= 0.005
      ? bottomBaseY
      : Math.max(146, bottomEdgeY - Math.min(18, 6 + bottomFraction * 16));

  const streamActive = running && !flipping && topFraction > 0.002;
  const streamEndY = Math.min(bottomBaseY - 1, bottomPeakY + 2);

  const totalSecs = Math.ceil(remainingMs / 1000);
  const mins = String(Math.floor(totalSecs / 60)).padStart(2, "0");
  const secs = String(totalSecs % 60).padStart(2, "0");

  const selectPreset = (m: number) => {
    flipGuardRef.current = false;
    const nextMs = m * 60 * 1000;
    setRemainingMs(nextMs);
    patchTimer(instance.id, {
      running: false,
      flipping: false,
      durationMinutes: m,
      remainingMs: nextMs,
    });
    onUpdateConfig({
      ...instance.config,
      durationMinutes: m,
      autoLoop,
      cycles,
    });
  };

  const toggleAutoLoop = () => {
    const next = !autoLoop;
    patchTimer(instance.id, { autoLoop: next });
    onUpdateConfig({
      ...instance.config,
      durationMinutes,
      autoLoop: next,
      cycles,
    });
  };

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4",
        focused
          ? "flex-col py-4 text-center"
          : "flex-col sm:flex-row sm:items-center"
      )}
    >
      {/* Animated Wooden & Glass Hourglass */}
      <div
        className={cn(
          "relative flex shrink-0 items-center justify-center",
          focused ? "h-72 w-52" : "h-44 w-32"
        )}
      >
        {/* Subtle warm ambient glow behind glass when active */}
        <div
          className={cn(
            "pointer-events-none absolute inset-4 rounded-full blur-2xl transition-opacity duration-700",
            running
              ? "bg-amber-400/20 opacity-100"
              : flipping
                ? "bg-sky-400/25 opacity-100"
                : "bg-amber-500/10 opacity-40"
          )}
        />

        <svg
          viewBox="0 0 180 260"
          className="relative h-full w-full drop-shadow-[0_14px_26px_rgba(0,0,0,0.55)]"
          style={{
            transform: flipping ? "rotate(180deg) scale(1.06)" : "rotate(0deg) scale(1)",
            transition: flipping
              ? "transform 0.9s cubic-bezier(0.34, 1.38, 0.64, 1)"
              : "none",
          }}
        >
          <defs>
            {/* Turned walnut wood gradient */}
            <linearGradient id={`${uid}-wood`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#3b2314" />
              <stop offset="28%" stopColor="#6e4226" />
              <stop offset="52%" stopColor="#8b5634" />
              <stop offset="78%" stopColor="#5a341c" />
              <stop offset="100%" stopColor="#2c190e" />
            </linearGradient>

            {/* Brass accent gradient */}
            <linearGradient id={`${uid}-brass`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#7c5d26" />
              <stop offset="35%" stopColor="#e5c171" />
              <stop offset="65%" stopColor="#b98a3b" />
              <stop offset="100%" stopColor="#63481a" />
            </linearGradient>

            {/* Golden sand gradient */}
            <linearGradient id={`${uid}-sand`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="45%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>

            {/* Sand highlight for cone */}
            <linearGradient id={`${uid}-sand-pile`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="40%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>

            {/* Glass reflection gradient */}
            <linearGradient id={`${uid}-glass`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
              <stop offset="18%" stopColor="rgba(255,255,255,0.06)" />
              <stop offset="82%" stopColor="rgba(255,255,255,0.03)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.22)" />
            </linearGradient>

            {/* Top glass chamber clip */}
            <clipPath id={`${uid}-top-bulb`}>
              <path d="M 48 38 C 48 82, 62 110, 86 126 L 94 126 C 118 110, 132 82, 132 38 Z" />
            </clipPath>

            {/* Bottom glass chamber clip */}
            <clipPath id={`${uid}-bot-bulb`}>
              <path d="M 86 134 C 62 150, 48 178, 48 222 L 132 222 C 132 178, 118 150, 94 134 Z" />
            </clipPath>
          </defs>

          {/* Side Pillars (left & right) */}
          <rect x="33" y="34" width="6" height="192" rx="3" fill={`url(#${uid}-wood)`} />
          <rect x="141" y="34" width="6" height="192" rx="3" fill={`url(#${uid}-wood)`} />
          {/* Brass collars on pillars */}
          <rect x="31.5" y="38" width="9" height="5" rx="2" fill={`url(#${uid}-brass)`} />
          <rect x="139.5" y="38" width="9" height="5" rx="2" fill={`url(#${uid}-brass)`} />
          <rect x="31.5" y="217" width="9" height="5" rx="2" fill={`url(#${uid}-brass)`} />
          <rect x="139.5" y="217" width="9" height="5" rx="2" fill={`url(#${uid}-brass)`} />

          {/* Glass shell background */}
          <path
            d="M 46 36 C 46 82, 60 112, 85 128 C 87 129.5, 87 130.5, 85 132 C 60 148, 46 178, 46 224 L 134 224 C 134 178, 120 148, 95 132 C 93 130.5, 93 129.5, 95 128 C 120 112, 134 82, 134 36 Z"
            fill={`url(#${uid}-glass)`}
            stroke="rgba(226, 232, 240, 0.34)"
            strokeWidth="1.8"
          />

          {/* TOP BULB SAND */}
          <g clipPath={`url(#${uid}-top-bulb)`}>
            {topFraction > 0.002 && (
              <path
                d={`M 42 ${topSurfaceY} Q 90 ${topSurfaceY + topDip} 138 ${topSurfaceY} L 138 130 L 42 130 Z`}
                fill={`url(#${uid}-sand)`}
              />
            )}
            {/* Subtle top sand surface highlight */}
            {topFraction > 0.04 && (
              <path
                d={`M 48 ${topSurfaceY} Q 90 ${topSurfaceY + topDip} 132 ${topSurfaceY}`}
                fill="none"
                stroke="rgba(254, 249, 195, 0.55)"
                strokeWidth="1.5"
              />
            )}
          </g>

          {/* FALLING SAND STREAM & SPARKLING GRAINS */}
          {streamActive && (
            <g>
              {/* Continuous golden core stream */}
              <line
                x1="90"
                y1="126"
                x2="90"
                y2={streamEndY}
                stroke="#fbbf24"
                strokeWidth="2.4"
                strokeLinecap="round"
                opacity="0.92"
              />
              {/* Animated shimmering dash overlay */}
              <line
                x1="90"
                y1="126"
                x2="90"
                y2={streamEndY}
                stroke="#fef08a"
                strokeWidth="1.3"
                strokeDasharray="3 5"
                strokeDashoffset={-animPhase * 32}
                opacity="0.95"
              />
              {/* Individual falling grains */}
              {FALLING_GRAINS.map((g, idx) => {
                const t = (animPhase * g.speed + g.delay) % 1;
                const y = 128 + t * Math.max(8, streamEndY - 128);
                const x = 90 + g.dx * (0.4 + t * 0.9);
                return (
                  <circle
                    key={idx}
                    cx={x}
                    cy={y}
                    r={g.r}
                    fill={idx % 2 === 0 ? "#fef08a" : "#f59e0b"}
                    opacity={0.45 + (1 - Math.abs(t - 0.5) * 1.4) * 0.55}
                  />
                );
              })}
              {/* Tiny landing sparkle at cone peak */}
              <circle
                cx={90 + Math.sin(animPhase * Math.PI * 6) * 2.5}
                cy={Math.max(145, bottomPeakY - 1.5)}
                r="1.4"
                fill="#fef9c3"
                opacity="0.85"
              />
            </g>
          )}

          {/* BOTTOM BULB SAND PILE (Conical Mound) */}
          <g clipPath={`url(#${uid}-bot-bulb)`}>
            {bottomFraction > 0.002 && (
              <>
                <path
                  d={`M 42 ${bottomBaseY} L 42 ${bottomEdgeY} Q 68 ${bottomEdgeY} 90 ${bottomPeakY} Q 112 ${bottomEdgeY} 138 ${bottomEdgeY} L 138 ${bottomBaseY} Z`}
                  fill={`url(#${uid}-sand-pile)`}
                />
                <path
                  d={`M 50 ${bottomEdgeY + 1} Q 70 ${bottomEdgeY} 90 ${bottomPeakY} Q 110 ${bottomEdgeY} 130 ${bottomEdgeY + 1}`}
                  fill="none"
                  stroke="rgba(254, 249, 195, 0.48)"
                  strokeWidth="1.4"
                />
              </>
            )}
          </g>

          {/* Specular glass reflections */}
          <path
            d="M 55 46 C 55 76, 65 98, 80 114"
            fill="none"
            stroke="rgba(255,255,255,0.34)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M 55 212 C 55 184, 65 162, 80 146"
            fill="none"
            stroke="rgba(255,255,255,0.24)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {/* Top & Bottom Turned Wooden Caps */}
          <rect x="24" y="18" width="132" height="14" rx="6" fill={`url(#${uid}-wood)`} />
          <rect x="30" y="30" width="120" height="7" rx="3" fill={`url(#${uid}-brass)`} />
          <rect x="30" y="223" width="120" height="7" rx="3" fill={`url(#${uid}-brass)`} />
          <rect x="24" y="228" width="132" height="14" rx="6" fill={`url(#${uid}-wood)`} />
          {/* Wood cap top edge highlight */}
          <line x1="30" y1="20.5" x2="150" y2="20.5" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
          <line x1="30" y1="230.5" x2="150" y2="230.5" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
        </svg>
      </div>

      {/* Timer Readout & Controls */}
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div>
          <div
            className={cn(
              "font-mono font-bold tracking-tight text-amber-100",
              focused ? "text-5xl" : "text-3xl"
            )}
          >
            {mins}:{secs}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
            <span>
              {flipping
                ? "Flipping & refilling sand..."
                : running
                  ? "Sand flowing..."
                  : remainingMs === totalMs
                    ? "Ready to focus"
                    : "Paused"}
            </span>
            {cycles > 0 && (
              <span className="rounded-full border border-amber-400/25 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                {cycles} {cycles === 1 ? "cycle" : "cycles"}
              </span>
            )}
          </div>
        </div>

        {/* Duration Presets */}
        <div
          className={cn(
            "flex flex-wrap gap-1",
            focused && "justify-center"
          )}
        >
          {PRESETS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => selectPreset(m)}
              className={cn(
                "rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                durationMinutes === m
                  ? "border-amber-400/40 bg-amber-500/20 text-amber-200"
                  : "border-white/[0.08] bg-black/25 text-zinc-400 hover:border-white/20 hover:text-zinc-200"
              )}
            >
              {m}m
            </button>
          ))}
        </div>

        {/* Action Buttons */}
        <div
          className={cn(
            "flex flex-wrap items-center gap-1.5",
            focused && "justify-center"
          )}
        >
          <Button
            size="sm"
            variant={running ? "secondary" : "primary"}
            disabled={flipping}
            onClick={() => {
              if (remainingMs <= 0) {
                triggerFlipAndRefill(false, true);
              } else {
                const live = useTimerStore.getState().getLiveRemainingMs(instance.id);
                setRemainingMs(live);
                patchTimer(instance.id, {
                  remainingMs: live,
                  running: !running,
                });
              }
            }}
          >
            {running ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {running ? "Pause" : "Start"}
          </Button>

          <Button
            size="sm"
            variant="secondary"
            disabled={flipping}
            onClick={() => triggerFlipAndRefill(false, running)}
            title="Flip hourglass 180° and refill sand"
          >
            <RotateCw className={cn("h-3.5 w-3.5", flipping && "animate-spin")} />
            Flip
          </Button>

          <Button
            size="sm"
            variant={autoLoop ? "secondary" : "ghost"}
            onClick={toggleAutoLoop}
            title="Automatically flip and restart when sand runs out"
            className={cn(
              autoLoop && "border-amber-400/35 text-amber-200"
            )}
          >
            <Repeat className="h-3.5 w-3.5" />
            {autoLoop ? "Auto-Flip ON" : "Auto-Flip OFF"}
          </Button>
        </div>
      </div>
    </div>
  );
}
