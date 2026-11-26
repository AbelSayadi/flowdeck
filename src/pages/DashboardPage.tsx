import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Columns2,
  Cpu,
  Database,
  Eye,
  EyeOff,
  FileSearch,
  History,
  NotebookPen,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Square,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { cn, formatBytes, formatRelativeDate } from "@/lib/cn";
import { api } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useModulesStore } from "@/stores/useModulesStore";
import type { DashboardWidgetConfig, LauncherItem } from "@/types/core";

const WIDGET_LABELS: Record<string, string> = {
  clock_focus: "Clock & Focus Timer",
  quick_actions: "Quick Actions",
  ideas_summary: "Ideas Vault",
  recent_activity: "Recent Activity",
  system_status: "Local Storage & Runtime",
};

function ClockFocusWidget({ clock24h }: { clock24h: boolean }) {
  const [now, setNow] = useState(() => new Date());
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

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
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <div className="font-mono text-3xl font-semibold tracking-tight text-zinc-50">
          {timeStr}
        </div>
        <div className="mt-0.5 text-xs text-zinc-400">{dateStr}</div>
      </div>

      <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/70 px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-4">
          <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            Focus
          </span>
          <span className="font-mono text-lg font-semibold text-zinc-100">
            {mins}:{secs}
          </span>
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <Button
            size="sm"
            variant={running ? "secondary" : "primary"}
            onClick={() => setRunning((r) => !r)}
          >
            {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {running ? "Pause" : "Start"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setRunning(false);
              setSecondsLeft(25 * 60);
            }}
            aria-label="Reset focus timer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const workspaces = useAppStore((s) => s.workspaces);
  const settings = useAppStore((s) => s.settings);
  const layout = useAppStore((s) => s.layout);
  const ideas = useAppStore((s) => s.ideas);
  const activity = useAppStore((s) => s.activity);
  const appInfo = useAppStore((s) => s.appInfo);
  const storageInfo = useAppStore((s) => s.storageInfo);
  const saveLayout = useAppStore((s) => s.saveLayout);
  const resetLayout = useAppStore((s) => s.resetLayout);
  const setActivePage = useAppStore((s) => s.setActivePage);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const openModule = useModulesStore((s) => s.openModule);

  const [customizing, setCustomizing] = useState(false);
  const [pinnedShortcuts, setPinnedShortcuts] = useState<LauncherItem[]>([]);

  useEffect(() => {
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
            .slice(0, 4)
        )
      )
      .catch(() => {});
  }, [settings.activeWorkspaceId]);

  const activeWorkspace = workspaces.find(
    (w) => w.id === settings.activeWorkspaceId
  );

  const updateWidget = (
    id: string,
    patch: Partial<DashboardWidgetConfig>
  ) => {
    const next = layout.map((w) => (w.id === id ? { ...w, ...patch } : w));
    void saveLayout(next);
  };

  const moveWidget = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= layout.length) return;
    const next = [...layout];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    void saveLayout(next);
  };

  const visibleWidgets = customizing
    ? layout
    : layout.filter((w) => w.visible);

  const renderWidgetBody = (id: string) => {
    switch (id) {
      case "clock_focus":
        return <ClockFocusWidget clock24h={settings.clock24h} />;

      case "quick_actions":
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                className="justify-start"
                onClick={() => void openModule("builtin.launcher")}
              >
                <Rocket className="h-4 w-4 text-[var(--fd-accent)]" />
                App Launcher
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
                Command Palette
              </Button>
            </div>
            {pinnedShortcuts.length > 0 && (
              <div className="space-y-1.5 border-t border-white/[0.08] pt-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  Pinned Quick Launch
                </div>
                <div className="flex flex-wrap gap-1.5">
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
              </div>
            )}
          </div>
        );

      case "ideas_summary": {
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
                  className="rounded-lg border border-zinc-800/70 bg-zinc-950/60 px-3 py-2"
                >
                  <div className="text-lg font-semibold text-zinc-100">
                    {stat.value}
                  </div>
                  <div className="text-[11px] text-zinc-500">{stat.label}</div>
                </div>
              ))}
            </div>

            {ideas.length === 0 ? (
              <div className="flex items-center justify-between rounded-lg border border-dashed border-zinc-800 px-3.5 py-3 text-xs text-zinc-400">
                <span>No module ideas captured yet.</span>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => setActivePage("ideas-vault")}
                >
                  Open Ideas Vault
                </Button>
              </div>
            ) : (
              <div className="space-y-1.5">
                {ideas.slice(0, 4).map((idea) => (
                  <button
                    key={idea.id}
                    type="button"
                    onClick={() => setActivePage("ideas-vault")}
                    className="flex w-full items-center justify-between rounded-lg border border-zinc-800/70 bg-zinc-950/50 px-3 py-2 text-left text-xs transition-colors hover:border-zinc-700 cursor-pointer"
                  >
                    <span className="truncate font-medium text-zinc-200">
                      {idea.title}
                    </span>
                    <div className="ml-3 flex shrink-0 items-center gap-1.5">
                      {idea.isDevTask && <Badge variant="accent">Dev Task</Badge>}
                      <Badge variant="muted">{idea.category}</Badge>
                    </div>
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
            {activity.slice(0, 5).map((entry) => (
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
            <div className="pt-1">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setActivePage("activity")}
              >
                <History className="h-3.5 w-3.5" />
                View all activity
              </Button>
            </div>
          </div>
        );

      case "system_status":
        return (
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-zinc-800/70 bg-zinc-950/60 px-3 py-2">
              <span className="flex items-center gap-2 text-zinc-400">
                <Database className="h-3.5 w-3.5 text-zinc-500" />
                SQLite Storage
              </span>
              <span className="flex items-center gap-1.5 font-medium text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Local ({formatBytes(storageInfo?.dbSizeBytes ?? 0)})
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-zinc-800/70 bg-zinc-950/60 px-3 py-2">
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

      default:
        return null;
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={activeWorkspace ? activeWorkspace.name : "Dashboard"}
        description={
          activeWorkspace?.description ||
          "Personal command center — local-first desktop shell."
        }
        actions={
          <>
            {customizing && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void resetLayout()}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Layout
              </Button>
            )}
            <Button
              size="sm"
              variant={customizing ? "primary" : "secondary"}
              onClick={() => setCustomizing((c) => !c)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {customizing ? "Done" : "Customize"}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {visibleWidgets.map((widget) => {
          const fullIndex = layout.findIndex((w) => w.id === widget.id);
          return (
            <Card
              key={widget.id}
              className={cn(
                widget.span === 2 && "lg:col-span-2",
                !widget.visible && "opacity-50"
              )}
            >
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {widget.id === "clock_focus" && (
                    <Clock className="h-4 w-4 text-[var(--fd-accent)]" />
                  )}
                  {WIDGET_LABELS[widget.id] ?? widget.id}
                </CardTitle>

                {customizing && (
                  <div className="flex items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      disabled={fullIndex === 0}
                      onClick={() => moveWidget(fullIndex, -1)}
                      title="Move up"
                      aria-label="Move widget up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      disabled={fullIndex === layout.length - 1}
                      onClick={() => moveWidget(fullIndex, 1)}
                      title="Move down"
                      aria-label="Move widget down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() =>
                        updateWidget(widget.id, {
                          span: widget.span === 2 ? 1 : 2,
                        })
                      }
                      title={
                        widget.span === 2 ? "Half width" : "Full width"
                      }
                      aria-label="Toggle widget width"
                    >
                      {widget.span === 2 ? (
                        <Square className="h-3.5 w-3.5" />
                      ) : (
                        <Columns2 className="h-3.5 w-3.5" />
                      )}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() =>
                        updateWidget(widget.id, { visible: !widget.visible })
                      }
                      title={widget.visible ? "Hide widget" : "Show widget"}
                      aria-label="Toggle widget visibility"
                    >
                      {widget.visible ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </div>
                )}
              </CardHeader>
              <CardContent>{renderWidgetBody(widget.id)}</CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
