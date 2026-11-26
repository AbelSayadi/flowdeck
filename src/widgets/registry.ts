import {
  Calculator,
  CalendarClock,
  CheckSquare,
  Clock,
  Cpu,
  Flame,
  Globe,
  Headphones,
  History,
  Hourglass,
  Lightbulb,
  Rocket,
  Sparkles,
  StickyNote,
  type LucideIcon,
} from "lucide-react";
import { addLocalDays, formatLocalDate } from "@/lib/date";

export interface BuiltInWidgetMeta {
  type: string;
  name: string;
  description: string;
  category: "Focus" | "Productivity" | "Launcher" | "System";
  icon: LucideIcon;
  defaultSpan: 1 | 2;
  defaultAccent: string;
  defaultConfig: Record<string, unknown>;
}

export const BUILTIN_WIDGETS: BuiltInWidgetMeta[] = [
  {
    type: "clock_focus",
    name: "Clock & Pomodoro Focus",
    description:
      "Live desktop clock with 25/5/15-minute focus timer presets.",
    category: "Focus",
    icon: Clock,
    defaultSpan: 1,
    defaultAccent: "sky",
    defaultConfig: { presetMinutes: 25 },
  },
  {
    type: "hourglass_focus",
    name: "Hourglass Sand Timer",
    description:
      "Animated wooden & glass sand clock with falling sand grains and automatic 180° flip & refill.",
    category: "Focus",
    icon: Hourglass,
    defaultSpan: 1,
    defaultAccent: "amber",
    defaultConfig: { durationMinutes: 25, autoLoop: true, cycles: 0 },
  },
  {
    type: "todo_list",
    name: "Tasks & Checklist",
    description:
      "Interactive per-board task checklist with progress bar and instant SQLite persistence.",
    category: "Productivity",
    icon: CheckSquare,
    defaultSpan: 1,
    defaultAccent: "emerald",
    defaultConfig: { items: [] },
  },
  {
    type: "habit_tracker",
    name: "Daily Habit Streaks",
    description:
      "7-day habit grid to track daily routines and build streaks right on your board.",
    category: "Focus",
    icon: Flame,
    defaultSpan: 1,
    defaultAccent: "violet",
    defaultConfig: {
      habits: [
        {
          id: "h-default",
          name: "Deep Focus",
          days: [false, false, false, false, false, false, false],
        },
      ],
    },
  },
  {
    type: "sticky_note",
    name: "Frosted Sticky Note",
    description:
      "Quick auto-saving frosted glass note pinned directly onto your board.",
    category: "Productivity",
    icon: StickyNote,
    defaultSpan: 1,
    defaultAccent: "amber",
    defaultConfig: { text: "" },
  },
  {
    type: "countdown",
    name: "Countdown & Deadline",
    description:
      "Live countdown to any target date, project milestone, or release.",
    category: "Focus",
    icon: CalendarClock,
    defaultSpan: 1,
    defaultAccent: "sky",
    defaultConfig: {
      eventLabel: "Next Milestone",
      targetDate: formatLocalDate(addLocalDays(new Date(), 14)),
    },
  },
  {
    type: "quick_launch",
    name: "Quick Launch & Modules",
    description:
      "One-click launcher for pinned Windows apps/folders and key FlowDeck modules.",
    category: "Launcher",
    icon: Rocket,
    defaultSpan: 1,
    defaultAccent: "default",
    defaultConfig: {},
  },
  {
    type: "ideas_vault",
    name: "Ideas Vault Pulse",
    description:
      "Live status summary and recent ideas from your local Ideas Vault.",
    category: "Productivity",
    icon: Lightbulb,
    defaultSpan: 2,
    defaultAccent: "default",
    defaultConfig: {},
  },
  {
    type: "recent_activity",
    name: "Recent Activity",
    description:
      "Live feed of recent workflows, launcher actions, and automation events.",
    category: "System",
    icon: History,
    defaultSpan: 1,
    defaultAccent: "default",
    defaultConfig: {},
  },
  {
    type: "system_monitor",
    name: "Live System Monitor",
    description:
      "Real-time Windows CPU & RAM usage bars, local SQLite size, and FlowDeck runtime health.",
    category: "System",
    icon: Cpu,
    defaultSpan: 1,
    defaultAccent: "sky",
    defaultConfig: {},
  },
  {
    type: "ambient_mixer",
    name: "Ambient Focus Mixer",
    description:
      "Offline synthesized rain, brown noise, lo-fi hum, and fireplace crackle sliders for deep focus.",
    category: "Focus",
    icon: Headphones,
    defaultSpan: 1,
    defaultAccent: "violet",
    defaultConfig: { levels: { rain: 0.35, brown: 0.2, drone: 0, crackle: 0 } },
  },
  {
    type: "quick_calc",
    name: "Quick Calc & Converters",
    description:
      "Instant math expressions, px-to-rem, and HEX-to-RGB color conversion with 1-click copy.",
    category: "Productivity",
    icon: Calculator,
    defaultSpan: 1,
    defaultAccent: "emerald",
    defaultConfig: {},
  },
  {
    type: "world_clock",
    name: "World Clock Strip",
    description:
      "Live glanceable clocks across UTC, New York, London, and Tokyo timezones.",
    category: "Productivity",
    icon: Globe,
    defaultSpan: 1,
    defaultAccent: "sky",
    defaultConfig: {},
  },
  {
    type: "daily_intention",
    name: "Daily #1 Intention",
    description:
      "Set your single most important goal for today and jot an evening reflection.",
    category: "Focus",
    icon: Sparkles,
    defaultSpan: 1,
    defaultAccent: "amber",
    defaultConfig: {},
  },
];

export function getBuiltInWidgetMeta(
  type: string
): BuiltInWidgetMeta | undefined {
  return BUILTIN_WIDGETS.find((w) => w.type === type);
}

export interface BoardPreset {
  id: string;
  name: string;
  description: string;
  widgetTypes: string[];
}

export const BOARD_PRESETS: BoardPreset[] = [
  {
    id: "focus",
    name: "Focus",
    description: "Hourglass timer, ambient mixer, daily intention, and tasks.",
    widgetTypes: [
      "hourglass_focus",
      "ambient_mixer",
      "daily_intention",
      "todo_list",
    ],
  },
  {
    id: "daily",
    name: "Daily",
    description: "Clock, tasks, sticky note, habit streaks, and world clock.",
    widgetTypes: [
      "clock_focus",
      "todo_list",
      "sticky_note",
      "habit_tracker",
      "world_clock",
    ],
  },
  {
    id: "developer",
    name: "Developer",
    description: "Live system monitor, quick calc, quick launch, and ideas pulse.",
    widgetTypes: [
      "system_monitor",
      "quick_calc",
      "quick_launch",
      "ideas_vault",
    ],
  },
];

export const WIDGET_ACCENT_STYLES: Record<string, string> = {
  default: "",
  sky: "border-sky-400/25 shadow-[0_8px_30px_rgba(56,189,248,0.08),inset_0_1px_0_rgba(56,189,248,0.16)]",
  emerald:
    "border-emerald-400/25 shadow-[0_8px_30px_rgba(52,211,153,0.08),inset_0_1px_0_rgba(52,211,153,0.16)]",
  amber:
    "border-amber-400/25 shadow-[0_8px_30px_rgba(251,191,36,0.08),inset_0_1px_0_rgba(251,191,36,0.16)]",
  violet:
    "border-violet-400/25 shadow-[0_8px_30px_rgba(167,139,250,0.08),inset_0_1px_0_rgba(167,139,250,0.16)]",
  rose: "border-rose-400/25 shadow-[0_8px_30px_rgba(251,113,133,0.08),inset_0_1px_0_rgba(251,113,133,0.16)]",
};

export const STARTER_CUSTOM_WIDGET_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    :root { color-scheme: dark; }
    body {
      margin: 0; padding: 12px; background: transparent; color: #f4f4f5;
      font-family: "Inter", "Segoe UI", system-ui, sans-serif;
    }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .count { font-size: 32px; font-weight: 700; font-family: monospace; color: #38bdf8; }
    button {
      border: 1px solid rgba(255,255,255,0.15); background: rgba(255,255,255,0.08);
      color: #f4f4f5; border-radius: 8px; padding: 6px 12px; font-size: 12px; cursor: pointer;
    }
    button:hover { background: rgba(56,189,248,0.25); }
  </style>
</head>
<body>
  <div class="row">
    <div>
      <div style="font-size:11px;color:#a1a1aa">Custom Counter</div>
      <div id="val" class="count">0</div>
    </div>
    <div class="row">
      <button id="dec">-</button>
      <button id="inc">+</button>
    </div>
  </div>
  <script>
    let count = 0;
    const el = document.getElementById("val");
    const render = () => { el.textContent = String(count); };
    window.addEventListener("message", (e) => {
      if (e.data && e.data.type === "flowdeck:widget-init") {
        count = Number(e.data.config?.count || 0);
        render();
      }
    });
    const save = () => {
      render();
      window.parent.postMessage({ type: "flowdeck:widget-save", config: { count } }, "*");
    };
    document.getElementById("inc").onclick = () => { count++; save(); };
    document.getElementById("dec").onclick = () => { count = Math.max(0, count - 1); save(); };
  </script>
</body>
</html>`;
