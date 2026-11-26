import { useEffect, useState } from "react";
import type { WidgetInstance } from "@/types/core";

interface CityZone {
  label: string;
  timeZone: string;
}

const DEFAULT_ZONES: CityZone[] = [
  { label: "UTC", timeZone: "UTC" },
  { label: "New York", timeZone: "America/New_York" },
  { label: "London", timeZone: "Europe/London" },
  { label: "Tokyo", timeZone: "Asia/Tokyo" },
];

export function WorldClockWidget({
  instance,
  clock24h,
}: {
  instance: WidgetInstance;
  clock24h: boolean;
}) {
  const zones = Array.isArray(instance.config.zones)
    ? (instance.config.zones as CityZone[])
    : DEFAULT_ZONES;
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="grid grid-cols-2 gap-2">
      {zones.map((z) => {
        let timeText = "—";
        try {
          timeText = now.toLocaleTimeString([], {
            timeZone: z.timeZone,
            hour: "2-digit",
            minute: "2-digit",
            hour12: !clock24h,
          });
        } catch {
          timeText = "Invalid TZ";
        }
        return (
          <div
            key={z.label}
            className="fd-glass-well flex items-center justify-between rounded-xl px-3 py-2"
          >
            <span className="text-xs font-medium text-zinc-300">{z.label}</span>
            <span className="font-mono text-sm font-semibold text-zinc-100">
              {timeText}
            </span>
          </div>
        );
      })}
    </div>
  );
}
