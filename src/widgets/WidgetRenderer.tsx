import {
  Check,
  CheckCircle2,
  Cpu,
  Database,
  FileSearch,
  History,
  NotebookPen,
  Pause,
  Play,
  Plus,
  Rocket,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn, formatBytes, formatRelativeDate } from "@/lib/cn";
import { addLocalDays, formatLocalDate } from "@/lib/date";
import { api } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useModulesStore } from "@/stores/useModulesStore";
import { playTimerChime, useTimerStore } from "@/stores/useTimerStore";
import { useWidgetsStore } from "@/stores/useWidgetsStore";
import type { LauncherItem, WidgetInstance } from "@/types/core";
import { AmbientMixerWidget } from "@/widgets/AmbientMixerWidget";
import { DailyIntentionWidget } from "@/widgets/DailyIntentionWidget";
import { HourglassWidget } from "@/widgets/HourglassWidget";
import { QuickCalcWidget } from "@/widgets/QuickCalcWidget";
import { WorldClockWidget } from "@/widgets/WorldClockWidget";

interface WidgetRenderProps {
  instance: WidgetInstance;
  focused?: boolean;
  onUpdateConfig: (nextConfig: Record<string, unknown>) => void;
}

function ClockFocusWidget({
  widgetId,
  clock24h,
  focused,
}: {
  widgetId: string;
  clock24h: boolean;
  focused?: boolean;
}) {
  const [now, setNow] = useState(() => new Date());
  const ensureTimer = useTimerStore((s) => s.ensureTimer);
  const patchTimer = useTimerStore((s) => s.patchTimer);
  const soundEnabled = useTimerStore((s) => s.soundEnabled);
  const timerState = useTimerStore((s) => s.timers[widgetId]);

  useEffect(() => {
    ensureTimer(widgetId, { durationMinutes: 25, autoLoop: false });
  }, [widgetId, ensureTimer]);

  const preset = timerState?.durationMinutes ?? 25;
  const running = timerState?.running ?? false;
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.ceil(
      (useTimerStore.getState().timers[widgetId]
        ? useTimerStore.getState().getLiveRemainingMs(widgetId)
        : 25 * 60 * 1000) / 1000
    )
  );

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!running) {
      setSecondsLeft(Math.ceil((timerState?.remainingMs ?? preset * 60 * 1000) / 1000));
      return;
    }
    const id = setInterval(() => {
      const liveMs = useTimerStore.getState().getLiveRemainingMs(widgetId);
      const nextSecs = Math.ceil(liveMs / 1000);
      setSecondsLeft(nextSecs);
      if (liveMs <= 0) {
        patchTimer(widgetId, { running: false, remainingMs: 0 });
        if (soundEnabled) playTimerChime();
      }
    }, 500);
    return () => clearInterval(id);
  }, [running, widgetId, patchTimer, soundEnabled, timerState?.remainingMs, preset]);

  const timeStr = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: !clock24h,
  });
  const dateStr = now.toLocaleDateString([], {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div
      className={cn(
        "flex flex-col justify-between gap-4",
        focused ? "items-center py-6 text-center" : "sm:flex-row sm:items-center"
      )}
    >
      <div>
        <div
          className={cn(
            "font-mono font-semibold tracking-tight text-zinc-50",
            focused ? "text-6xl" : "text-3xl"
          )}
        >
          {timeStr}
        </div>
        <div className="mt-1 text-xs text-zinc-400">{dateStr}</div>
      </div>

      <div className="fd-glass-well rounded-xl px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex gap-1">
            {[25, 15, 5].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  patchTimer(widgetId, {
                    running: false,
                    durationMinutes: m,
                    remainingMs: m * 60 * 1000,
                  });
                  setSecondsLeft(m * 60);
                }}
                className={cn(
                  "rounded px-1.5 py-0.5 text-[10px] font-medium cursor-pointer",
                  preset === m
                    ? "bg-[var(--fd-accent-soft)] text-[var(--fd-accent)]"
                    : "text-zinc-500 hover:text-zinc-300"
                )}
              >
                {m}m
              </button>
            ))}
          </div>
          <span className="font-mono text-lg font-semibold text-zinc-100">
            {mins}:{secs}
          </span>
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <Button
            size="sm"
            variant={running ? "secondary" : "primary"}
            onClick={() => {
              const live = useTimerStore.getState().getLiveRemainingMs(widgetId);
              const nextMs = live <= 0 ? preset * 60 * 1000 : live;
              patchTimer(widgetId, { running: !running, remainingMs: nextMs });
              setSecondsLeft(Math.ceil(nextMs / 1000));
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
            variant="ghost"
            onClick={() => {
              patchTimer(widgetId, {
                running: false,
                remainingMs: preset * 60 * 1000,
              });
              setSecondsLeft(preset * 60);
            }}
            aria-label="Reset timer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

interface TodoItem {
  id: string;
  text: string;
  done: boolean;
}

function TodoWidget({ instance, onUpdateConfig }: WidgetRenderProps) {
  const items = Array.isArray(instance.config.items)
    ? (instance.config.items as TodoItem[])
    : [];
  const [draft, setDraft] = useState("");

  const addItem = () => {
    const text = draft.trim();
    if (!text) return;
    const next: TodoItem[] = [
      ...items,
      { id: `t-${Date.now()}`, text, done: false },
    ];
    setDraft("");
    onUpdateConfig({ ...instance.config, items: next });
  };

  const toggleItem = (id: string) => {
    const next = items.map((i) => (i.id === id ? { ...i, done: !i.done } : i));
    onUpdateConfig({ ...instance.config, items: next });
  };

  const removeItem = (id: string) => {
    const next = items.filter((i) => i.id !== id);
    onUpdateConfig({ ...instance.config, items: next });
  };

  const doneCount = items.filter((i) => i.done).length;
  const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0;

  return (
    <div className="space-y-2.5">
      <div className="flex gap-1.5">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") addItem();
          }}
          placeholder="Add a task..."
          className="h-8 text-xs"
        />
        <Button size="sm" variant="primary" onClick={addItem}>
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </div>

      {items.length > 0 && (
        <div className="flex items-center gap-2 text-[10px] text-zinc-400">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-[var(--fd-accent)] transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
          <span>
            {doneCount}/{items.length}
          </span>
        </div>
      )}

      <div className="max-h-44 space-y-1 overflow-y-auto">
        {items.length === 0 ? (
          <p className="py-3 text-center text-xs text-zinc-500">
            No tasks yet.
          </p>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="fd-glass-well flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs"
            >
              <button
                type="button"
                onClick={() => toggleItem(item.id)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
              >
                <span
                  className={cn(
                    "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                    item.done
                      ? "border-[var(--fd-accent-border)] bg-[var(--fd-accent-soft)] text-[var(--fd-accent)]"
                      : "border-white/20"
                  )}
                >
                  {item.done && <Check className="h-3 w-3" />}
                </span>
                <span
                  className={cn(
                    "truncate",
                    item.done ? "text-zinc-500 line-through" : "text-zinc-200"
                  )}
                >
                  {item.text}
                </span>
              </button>
              <button
                type="button"
                onClick={() => removeItem(item.id)}
                className="text-zinc-600 hover:text-red-400 cursor-pointer"
                aria-label="Remove task"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

interface HabitRow {
  id: string;
  name: string;
  days: boolean[];
}

const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];

function HabitTrackerWidget({ instance, onUpdateConfig }: WidgetRenderProps) {
  const habits = Array.isArray(instance.config.habits)
    ? (instance.config.habits as HabitRow[])
    : [];
  const [draft, setDraft] = useState("");

  const addHabit = () => {
    const name = draft.trim();
    if (!name) return;
    const next: HabitRow[] = [
      ...habits,
      {
        id: `h-${Date.now()}`,
        name,
        days: [false, false, false, false, false, false, false],
      },
    ];
    setDraft("");
    onUpdateConfig({ ...instance.config, habits: next });
  };

  const toggleDay = (habitId: string, dayIdx: number) => {
    const next = habits.map((h) =>
      h.id === habitId
        ? { ...h, days: h.days.map((d, i) => (i === dayIdx ? !d : d)) }
        : h
    );
    onUpdateConfig({ ...instance.config, habits: next });
  };

  const removeHabit = (habitId: string) => {
    onUpdateConfig({
      ...instance.config,
      habits: habits.filter((h) => h.id !== habitId),
    });
  };

  return (
    <div className="space-y-2.5">
      <div className="flex gap-1.5">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") addHabit();
          }}
          placeholder="Add habit (e.g. Read 20m)..."
          className="h-8 text-xs"
        />
        <Button size="sm" variant="primary" onClick={addHabit}>
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="space-y-1.5">
        {habits.map((h) => (
          <div
            key={h.id}
            className="fd-glass-well flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs"
          >
            <span className="truncate font-medium text-zinc-200">{h.name}</span>
            <div className="flex items-center gap-1">
              {h.days.map((done, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => toggleDay(h.id, i)}
                  className={cn(
                    "flex h-6 w-6 items-center justify-center rounded-md border text-[10px] font-medium transition-colors cursor-pointer",
                    done
                      ? "border-[var(--fd-accent-border)] bg-[var(--fd-accent-soft)] text-[var(--fd-accent)]"
                      : "border-white/[0.08] bg-black/25 text-zinc-500 hover:text-zinc-200"
                  )}
                >
                  {DAY_LABELS[i]}
                </button>
              ))}
              <button
                type="button"
                onClick={() => removeHabit(h.id)}
                className="ml-1 text-zinc-600 hover:text-red-400 cursor-pointer"
                aria-label="Remove habit"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function StickyNoteWidget({
  instance,
  focused,
  onUpdateConfig,
}: WidgetRenderProps) {
  const persisted =
    typeof instance.config.text === "string" ? instance.config.text : "";
  const [text, setText] = useState(persisted);

  useEffect(() => {
    setText(persisted);
  }, [persisted]);

  useEffect(() => {
    if (text === persisted) return;
    const t = setTimeout(() => {
      onUpdateConfig({ ...instance.config, text });
    }, 400);
    return () => clearTimeout(t);
  }, [text, persisted]);

  return (
    <textarea
      value={text}
      onChange={(e) => setText(e.target.value)}
      placeholder="Jot a quick note right on your board..."
      className={cn(
        "w-full resize-none rounded-xl border border-white/[0.08] bg-black/20 p-3 text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:border-[var(--fd-accent-border)] focus:outline-none",
        focused ? "min-h-[360px] text-sm" : "min-h-[120px]"
      )}
    />
  );
}

function CountdownWidget({ instance, onUpdateConfig }: WidgetRenderProps) {
  const eventLabel =
    typeof instance.config.eventLabel === "string"
      ? instance.config.eventLabel
      : "Target Date";
  const targetDate =
    typeof instance.config.targetDate === "string"
      ? instance.config.targetDate
      : formatLocalDate(addLocalDays(new Date(), 7));

  const diffMs = new Date(`${targetDate}T00:00:00`).getTime() - Date.now();
  const daysLeft = Math.ceil(diffMs / 86400000);

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between">
        <div>
          <div className="font-mono text-3xl font-bold text-[var(--fd-accent)]">
            {daysLeft >= 0 ? `${daysLeft}d` : `${Math.abs(daysLeft)}d ago`}
          </div>
          <div className="text-xs text-zinc-300">{eventLabel}</div>
        </div>
        <Badge variant="muted">{targetDate}</Badge>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Input
          value={eventLabel}
          onChange={(e) =>
            onUpdateConfig({ ...instance.config, eventLabel: e.target.value })
          }
          placeholder="Event label"
          className="h-7 text-xs"
        />
        <Input
          type="date"
          value={targetDate}
          onChange={(e) =>
            onUpdateConfig({ ...instance.config, targetDate: e.target.value })
          }
          className="h-7 text-xs"
        />
      </div>
    </div>
  );
}

function CustomHtmlWidget({
  instance,
  focused,
  onUpdateConfig,
}: WidgetRenderProps) {
  const customId = instance.widgetType.replace(/^custom\./, "");
  const customWidget = useWidgetsStore((s) =>
    s.customWidgets.find((w) => w.id === customId)
  );
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const sendInit = () => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: "flowdeck:widget-init", config: instance.config },
      "*"
    );
  };

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow) return;
      const msg = e.data as { type?: string; config?: Record<string, unknown> };
      if (msg?.type === "flowdeck:widget-save" && msg.config) {
        onUpdateConfig({ ...instance.config, ...msg.config });
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [instance.config, onUpdateConfig]);

  if (!customWidget) {
    return (
      <p className="text-xs text-zinc-500">
        Custom widget definition was removed.
      </p>
    );
  }

  return (
    <iframe
      ref={iframeRef}
      title={instance.title}
      sandbox="allow-scripts"
      srcDoc={customWidget.html}
      onLoad={sendInit}
      className={cn(
        "w-full border-0 bg-transparent",
        focused ? "h-[420px]" : "h-[160px]"
      )}
    />
  );
}

export function WidgetRenderer({
  instance,
  focused,
  onUpdateConfig,
}: WidgetRenderProps) {
  const settings = useAppStore((s) => s.settings);
  const ideas = useAppStore((s) => s.ideas);
  const activity = useAppStore((s) => s.activity);
  const appInfo = useAppStore((s) => s.appInfo);
  const storageInfo = useAppStore((s) => s.storageInfo);
  const setActivePage = useAppStore((s) => s.setActivePage);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const openModule = useModulesStore((s) => s.openModule);

  const [pinnedShortcuts, setPinnedShortcuts] = useState<LauncherItem[]>([]);
  const [liveMetrics, setLiveMetrics] = useState<{
    memoryLoadPercent: number;
    memoryUsedMb: number;
    memoryTotalMb: number;
    cpuPercent: number;
  } | null>(null);

  useEffect(() => {
    if (instance.widgetType !== "system_monitor") return;
    let active = true;
    const poll = () => {
      void api
        .getLiveSystemMetrics()
        .then((m) => {
          if (active) setLiveMetrics(m);
        })
        .catch(() => {});
    };
    poll();
    const id = window.setInterval(poll, 2500);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [instance.widgetType]);

  useEffect(() => {
    if (instance.widgetType !== "quick_launch") return;
    void api
      .listLauncherItems()
      .then((list) =>
        setPinnedShortcuts(
          list
            .filter(
              (i) =>
                i.pinned &&
                (i.workspaceId === "all" ||
                  i.workspaceId === settings.activeWorkspaceId)
            )
            .slice(0, 6)
        )
      )
      .catch(() => {});
  }, [instance.widgetType, settings.activeWorkspaceId]);

  if (instance.widgetType.startsWith("custom.")) {
    return (
      <CustomHtmlWidget
        instance={instance}
        focused={focused}
        onUpdateConfig={onUpdateConfig}
      />
    );
  }

  switch (instance.widgetType) {
    case "clock_focus":
      return (
        <ClockFocusWidget
          widgetId={instance.id}
          clock24h={settings.clock24h}
          focused={focused}
        />
      );
    case "hourglass_focus":
      return (
        <HourglassWidget
          instance={instance}
          focused={focused}
          onUpdateConfig={onUpdateConfig}
        />
      );
    case "todo_list":
      return (
        <TodoWidget
          instance={instance}
          focused={focused}
          onUpdateConfig={onUpdateConfig}
        />
      );
    case "habit_tracker":
      return (
        <HabitTrackerWidget
          instance={instance}
          focused={focused}
          onUpdateConfig={onUpdateConfig}
        />
      );
    case "sticky_note":
      return (
        <StickyNoteWidget
          instance={instance}
          focused={focused}
          onUpdateConfig={onUpdateConfig}
        />
      );
    case "countdown":
      return (
        <CountdownWidget
          instance={instance}
          focused={focused}
          onUpdateConfig={onUpdateConfig}
        />
      );
    case "quick_launch":
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              className="justify-start"
              onClick={() => void openModule("builtin.launcher")}
            >
              <Rocket className="h-4 w-4 text-[var(--fd-accent)]" />
              Launcher
            </Button>
            <Button
              variant="secondary"
              className="justify-start"
              onClick={() => void openModule("builtin.quick-notes")}
            >
              <NotebookPen className="h-4 w-4 text-zinc-300" />
              Quick Notes
            </Button>
            <Button
              variant="secondary"
              className="justify-start"
              onClick={() => void openModule("builtin.file-search")}
            >
              <FileSearch className="h-4 w-4 text-zinc-300" />
              File Search
            </Button>
            <Button
              variant="secondary"
              className="justify-start"
              onClick={() => setCommandPaletteOpen(true)}
            >
              <Search className="h-4 w-4 text-zinc-300" />
              Ctrl+K
            </Button>
          </div>
          {pinnedShortcuts.length > 0 && (
            <div className="flex flex-wrap gap-1.5 border-t border-white/[0.08] pt-2.5">
              {pinnedShortcuts.map((item) => (
                <Button
                  key={item.id}
                  size="sm"
                  variant="primary"
                  onClick={() => void api.launchItem(item.id)}
                >
                  <Play className="h-3 w-3" />
                  {item.name}
                </Button>
              ))}
            </div>
          )}
        </div>
      );
    case "ideas_vault": {
      const counts = {
        idea: ideas.filter((i) => i.status === "idea").length,
        planned: ideas.filter((i) => i.status === "planned").length,
        in_progress: ideas.filter((i) => i.status === "in_progress").length,
        completed: ideas.filter((i) => i.status === "completed").length,
      };
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-4 gap-2">
            {[
              { label: "Ideas", value: counts.idea },
              { label: "Planned", value: counts.planned },
              { label: "In Progress", value: counts.in_progress },
              { label: "Completed", value: counts.completed },
            ].map((stat) => (
              <div
                key={stat.label}
                className="fd-glass-well rounded-xl px-3 py-2"
              >
                <div className="text-lg font-semibold text-zinc-100">
                  {stat.value}
                </div>
                <div className="text-[11px] text-zinc-400">{stat.label}</div>
              </div>
            ))}
          </div>
          {ideas.length > 0 && (
            <div className="space-y-1.5">
              {ideas.slice(0, focused ? 10 : 3).map((idea) => (
                <button
                  key={idea.id}
                  type="button"
                  onClick={() => setActivePage("ideas-vault")}
                  className="fd-glass-well flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs hover:border-white/20 cursor-pointer"
                >
                  <span className="truncate font-medium text-zinc-200">
                    {idea.title}
                  </span>
                  <Badge variant="muted">{idea.category}</Badge>
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }
    case "recent_activity":
      return activity.length === 0 ? (
        <p className="text-xs text-zinc-500">No recent activity logged.</p>
      ) : (
        <div className="space-y-2">
          {activity.slice(0, focused ? 12 : 4).map((entry) => (
            <div
              key={entry.id}
              className="flex items-start justify-between gap-2 text-xs"
            >
              <div className="min-w-0">
                <div className="font-medium text-zinc-200">{entry.action}</div>
                {entry.details && (
                  <div className="truncate text-zinc-500">{entry.details}</div>
                )}
              </div>
              <span className="shrink-0 text-[11px] text-zinc-500">
                {formatRelativeDate(entry.createdAt)}
              </span>
            </div>
          ))}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setActivePage("activity")}
          >
            <History className="h-3.5 w-3.5" />
            All activity
          </Button>
        </div>
      );
    case "system_monitor":
      return (
        <div className="space-y-2 text-xs">
          {liveMetrics && liveMetrics.memoryTotalMb > 0 && (
            <div className="grid grid-cols-2 gap-2">
              <div className="fd-glass-well space-y-1.5 rounded-lg p-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-zinc-400">CPU</span>
                  <span className="font-mono font-semibold text-[var(--fd-accent)]">
                    {liveMetrics.cpuPercent}%
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className="h-full rounded-full bg-[var(--fd-accent)] transition-all duration-500"
                    style={{ width: `${liveMetrics.cpuPercent}%` }}
                  />
                </div>
              </div>
              <div className="fd-glass-well space-y-1.5 rounded-lg p-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-zinc-400">RAM</span>
                  <span className="font-mono font-semibold text-emerald-400">
                    {liveMetrics.memoryLoadPercent}%
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                    style={{ width: `${liveMetrics.memoryLoadPercent}%` }}
                  />
                </div>
                <div className="font-mono text-[10px] text-zinc-500">
                  {(liveMetrics.memoryUsedMb / 1024).toFixed(1)} /{" "}
                  {(liveMetrics.memoryTotalMb / 1024).toFixed(1)} GB
                </div>
              </div>
            </div>
          )}
          <div className="fd-glass-well flex items-center justify-between rounded-lg px-3 py-2">
            <span className="flex items-center gap-2 text-zinc-400">
              <Database className="h-3.5 w-3.5 text-zinc-500" />
              SQLite Storage
            </span>
            <span className="flex items-center gap-1.5 font-medium text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {formatBytes(storageInfo?.dbSizeBytes ?? 0)}
            </span>
          </div>
          <div className="fd-glass-well flex items-center justify-between rounded-lg px-3 py-2">
            <span className="flex items-center gap-2 text-zinc-400">
              <Cpu className="h-3.5 w-3.5 text-zinc-500" />
              Runtime
            </span>
            <span className="font-mono text-zinc-200">
              {appInfo
                ? `v${appInfo.version} (${appInfo.os}/${appInfo.arch})`
                : "—"}
            </span>
          </div>
        </div>
      );
    case "ambient_mixer":
      return (
        <AmbientMixerWidget
          instance={instance}
          onUpdateConfig={onUpdateConfig}
        />
      );
    case "quick_calc":
      return <QuickCalcWidget />;
    case "world_clock":
      return (
        <WorldClockWidget instance={instance} clock24h={settings.clock24h} />
      );
    case "daily_intention":
      return (
        <DailyIntentionWidget
          instance={instance}
          onUpdateConfig={onUpdateConfig}
        />
      );
    default:
      return (
        <p className="text-xs text-zinc-500">
          Unknown widget type: {instance.widgetType}
        </p>
      );
  }
}
