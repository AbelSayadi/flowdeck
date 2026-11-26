import { listen } from "@tauri-apps/api/event";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Columns2,
  Copy,
  GripVertical,
  LayoutGrid,
  Maximize2,
  Pencil,
  PictureInPicture2,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { EmptyState, PageHeader } from "@/components/ui/PageHeader";
import { cn } from "@/lib/cn";
import { api } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useToastStore } from "@/stores/useToastStore";
import { useWidgetsStore } from "@/stores/useWidgetsStore";
import type { WidgetInstance } from "@/types/core";
import { WidgetRenderer } from "@/widgets/WidgetRenderer";
import {
  BOARD_PRESETS,
  BUILTIN_WIDGETS,
  WIDGET_ACCENT_STYLES,
  getBuiltInWidgetMeta,
  type BoardPreset,
} from "@/widgets/registry";

const ACCENT_OPTIONS = ["default", "sky", "emerald", "amber", "violet", "rose"];

export function DashboardPage() {
  const workspaces = useAppStore((s) => s.workspaces);
  const activeWorkspaceId = useAppStore((s) => s.settings.activeWorkspaceId);
  const setActivePage = useAppStore((s) => s.setActivePage);
  const pushToast = useToastStore((s) => s.push);

  const instances = useWidgetsStore((s) => s.instances);
  const customWidgets = useWidgetsStore((s) => s.customWidgets);
  const loadForWorkspace = useWidgetsStore((s) => s.loadForWorkspace);
  const addWidgetToBoard = useWidgetsStore((s) => s.addWidgetToBoard);
  const updateWidgetInstance = useWidgetsStore((s) => s.updateWidgetInstance);
  const reorderInstances = useWidgetsStore((s) => s.reorderInstances);
  const removeWidgetInstance = useWidgetsStore((s) => s.removeWidgetInstance);

  const [customizing, setCustomizing] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [focusedWidgetId, setFocusedWidgetId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [dragCursor, setDragCursor] = useState<{ x: number; y: number } | null>(
    null
  );
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  useEffect(() => {
    void loadForWorkspace(activeWorkspaceId);
  }, [activeWorkspaceId, loadForWorkspace]);

  // Live-sync widget config updates coming from floating desktop windows
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    void listen<WidgetInstance>("flowdeck:widget-updated", (event) => {
      const updated = event.payload;
      if (!updated) return;
      useWidgetsStore.setState((s) => ({
        instances: s.instances.map((w) => (w.id === updated.id ? updated : w)),
      }));
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  }, []);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);
  const focusedWidget =
    instances.find((w) => w.id === focusedWidgetId) ?? null;

  const moveWidget = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= instances.length) return;
    const ordered = instances.map((w) => w.id);
    const [moved] = ordered.splice(index, 1);
    ordered.splice(target, 0, moved);
    void reorderInstances(activeWorkspaceId, ordered);
  };

  const startPointerDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    instId: string
  ) => {
    if (e.button !== 0) return;
    const targetEl = e.target as HTMLElement;
    if (targetEl.closest("button, select, input, textarea, a")) return;

    const startX = e.clientX;
    const startY = e.clientY;
    let active = false;
    let currentOver: string | null = null;

    const findHoverCard = (x: number, y: number): string | null => {
      for (const [id, el] of cardRefs.current.entries()) {
        if (id === instId) continue;
        const rect = el.getBoundingClientRect();
        if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
          return id;
        }
      }
      return null;
    };

    const onMove = (ev: PointerEvent) => {
      if (!active) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
        active = true;
        setDraggedId(instId);
        document.body.style.userSelect = "none";
      }
      setDragCursor({ x: ev.clientX, y: ev.clientY });
      const hovered = findHoverCard(ev.clientX, ev.clientY);
      if (hovered !== currentOver) {
        currentOver = hovered;
        setDragOverId(hovered);
      }
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.body.style.userSelect = "";
      setDraggedId(null);
      setDragOverId(null);
      setDragCursor(null);
    };

    const onUp = () => {
      if (active && currentOver && currentOver !== instId) {
        const ordered = instances.map((w) => w.id);
        const fromIdx = ordered.indexOf(instId);
        const toIdx = ordered.indexOf(currentOver);
        if (fromIdx !== -1 && toIdx !== -1) {
          const [moved] = ordered.splice(fromIdx, 1);
          ordered.splice(toIdx, 0, moved);
          void reorderInstances(activeWorkspaceId, ordered);
        }
      }
      cleanup();
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const handleDetachWidget = async (inst: WidgetInstance) => {
    try {
      let bounds:
        | { x?: number; y?: number; width?: number; height?: number }
        | undefined;
      try {
        const raw = window.localStorage.getItem(`flowdeck:float-bounds:${inst.id}`);
        if (raw) bounds = JSON.parse(raw);
      } catch {
        // Ignore malformed bounds
      }
      await api.openFloatingWidget(inst.id, inst.title, bounds);
      pushToast(`Floated "${inst.title}" on top of your desktop`, "success");
    } catch (err) {
      pushToast(err instanceof Error ? err.message : String(err), "error");
    }
  };

  const handleUpdateConfig = (
    inst: WidgetInstance,
    config: Record<string, unknown>
  ) => {
    void updateWidgetInstance({
      id: inst.id,
      title: inst.title,
      span: inst.span,
      accent: inst.accent,
      config,
    });
  };

  const handleDuplicateWidget = async (inst: WidgetInstance) => {
    try {
      await addWidgetToBoard({
        workspaceId: activeWorkspaceId,
        widgetType: inst.widgetType,
        title: `${inst.title} (Copy)`,
        span: inst.span,
        accent: inst.accent,
        config: inst.config,
      });
      pushToast(`Duplicated "${inst.title}"`, "success");
    } catch {
      // Toast already surfaced by store
    }
  };

  const handleCommitRename = async (inst: WidgetInstance) => {
    const nextTitle = renameDraft.trim();
    setRenamingId(null);
    if (!nextTitle || nextTitle === inst.title) return;
    await updateWidgetInstance({
      id: inst.id,
      title: nextTitle,
      span: inst.span,
      accent: inst.accent,
      config: inst.config,
    });
    pushToast(`Renamed widget to "${nextTitle}"`, "success");
  };

  const handleApplyPreset = async (preset: BoardPreset) => {
    try {
      for (const wtype of preset.widgetTypes) {
        const meta = getBuiltInWidgetMeta(wtype);
        if (!meta) continue;
        await addWidgetToBoard({
          workspaceId: activeWorkspaceId,
          widgetType: meta.type,
          title: meta.name,
          span: meta.defaultSpan,
          accent: meta.defaultAccent,
          config: meta.defaultConfig,
        });
      }
      pushToast(`Added "${preset.name}" starter widgets`, "success");
    } catch {
      // Toast already surfaced by store
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={activeWorkspace ? `${activeWorkspace.name} Board` : "Dashboard"}
        description={
          activeWorkspace?.description ||
          "Personal glass board — drag widgets to reorder, float any widget on top of your desktop, or double-click a header for Focus Mode."
        }
        actions={
          <>
            <Button
              size="sm"
              variant="primary"
              onClick={() => setPickerOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Widget
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setActivePage("widgets")}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Widget Gallery
            </Button>
            <Button
              size="sm"
              variant={customizing ? "primary" : "secondary"}
              onClick={() => setCustomizing((c) => !c)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {customizing ? "Done" : "Edit Board"}
            </Button>
          </>
        }
      />

      {customizing && (
        <div className="fd-glass-well flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-xs">
          <span className="flex items-center gap-1.5 text-zinc-300">
            <Sparkles className="h-3.5 w-3.5 text-[var(--fd-accent)]" />
            Add a starter preset to this board:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {BOARD_PRESETS.map((preset) => (
              <Button
                key={preset.id}
                size="sm"
                variant="secondary"
                onClick={() => void handleApplyPreset(preset)}
                title={preset.description}
              >
                + {preset.name}
              </Button>
            ))}
          </div>
        </div>
      )}

      {instances.length === 0 ? (
        <EmptyState
          icon={<LayoutGrid className="h-5 w-5" />}
          title="This board has no widgets yet"
          description="Add individual widgets or load a Focus, Daily, or Developer starter preset."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button variant="primary" onClick={() => setPickerOpen(true)}>
                <Plus className="h-4 w-4" />
                Add Widget
              </Button>
              {BOARD_PRESETS.map((preset) => (
                <Button
                  key={preset.id}
                  variant="secondary"
                  onClick={() => void handleApplyPreset(preset)}
                >
                  {preset.name} Preset
                </Button>
              ))}
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {instances.map((inst, idx) => {
            const meta = getBuiltInWidgetMeta(inst.widgetType);
            const Icon = meta?.icon;
            return (
              <div
                key={inst.id}
                ref={(el) => {
                  if (el) cardRefs.current.set(inst.id, el);
                  else cardRefs.current.delete(inst.id);
                }}
                className={cn(inst.span === 2 && "lg:col-span-2")}
              >
                <Card
                  className={cn(
                    "h-full transition-all",
                    WIDGET_ACCENT_STYLES[inst.accent],
                    draggedId === inst.id &&
                      "opacity-45 scale-[0.985] border-dashed border-[var(--fd-accent-border)]",
                    dragOverId === inst.id &&
                      "ring-2 ring-[var(--fd-accent)] border-[var(--fd-accent-border)] scale-[1.01]"
                  )}
                >
                  <CardHeader
                    onPointerDown={(e) => startPointerDrag(e, inst.id)}
                    onDoubleClick={() => setFocusedWidgetId(inst.id)}
                    className="select-none cursor-grab active:cursor-grabbing"
                    title="Drag header to reorder · Double-click for Focus Mode"
                  >
                  <CardTitle className="flex items-center gap-2">
                    <GripVertical className="h-3.5 w-3.5 shrink-0 text-zinc-600" />
                    {Icon && (
                      <Icon className="h-4 w-4 shrink-0 text-[var(--fd-accent)]" />
                    )}
                    {renamingId === inst.id ? (
                      <div className="flex items-center gap-1">
                        <Input
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") void handleCommitRename(inst);
                            if (e.key === "Escape") setRenamingId(null);
                          }}
                          autoFocus
                          className="h-6 w-36 px-2 text-xs"
                        />
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => void handleCommitRename(inst)}
                          aria-label="Save widget title"
                        >
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        </Button>
                      </div>
                    ) : (
                      <span>{inst.title}</span>
                    )}
                  </CardTitle>

                  <div className="flex items-center gap-1">
                    {customizing ? (
                      <>
                        <select
                          aria-label="Widget glow color"
                          value={inst.accent}
                          onChange={(e) =>
                            void updateWidgetInstance({
                              id: inst.id,
                              title: inst.title,
                              span: inst.span,
                              accent: e.target.value,
                              config: inst.config,
                            })
                          }
                          className="h-7 rounded-md border border-white/10 bg-black/30 px-1.5 text-[11px] text-zinc-300"
                        >
                          {ACCENT_OPTIONS.map((a) => (
                            <option key={a} value={a} className="bg-zinc-900">
                              {a}
                            </option>
                          ))}
                        </select>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            setRenamingId(inst.id);
                            setRenameDraft(inst.title);
                          }}
                          title="Rename widget"
                          aria-label="Rename widget"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => void handleDuplicateWidget(inst)}
                          title="Duplicate widget"
                          aria-label="Duplicate widget"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          disabled={idx === 0}
                          onClick={() => moveWidget(idx, -1)}
                          aria-label="Move up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          disabled={idx === instances.length - 1}
                          onClick={() => moveWidget(idx, 1)}
                          aria-label="Move down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() =>
                            void updateWidgetInstance({
                              id: inst.id,
                              title: inst.title,
                              span: inst.span === 2 ? 1 : 2,
                              accent: inst.accent,
                              config: inst.config,
                            })
                          }
                          title="Toggle width"
                        >
                          {inst.span === 2 ? (
                            <Square className="h-3.5 w-3.5" />
                          ) : (
                            <Columns2 className="h-3.5 w-3.5" />
                          )}
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => void removeWidgetInstance(inst.id)}
                          title="Remove from board"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-zinc-500 hover:text-red-400" />
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => void handleDetachWidget(inst)}
                          title="Float on Desktop (Always-on-Top)"
                          aria-label="Detach widget into floating window"
                        >
                          <PictureInPicture2 className="h-3.5 w-3.5 text-zinc-500 hover:text-[var(--fd-accent)]" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => setFocusedWidgetId(inst.id)}
                          title="Focus Mode"
                          aria-label="Open widget in Focus Mode"
                        >
                          <Maximize2 className="h-3.5 w-3.5 text-zinc-500 hover:text-zinc-200" />
                        </Button>
                      </>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <WidgetRenderer
                    instance={inst}
                    onUpdateConfig={(cfg) => handleUpdateConfig(inst, cfg)}
                  />
                </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      )}

      {draggedId && dragCursor && (
        <div
          className="pointer-events-none fixed z-50 flex items-center gap-2 rounded-xl border border-[var(--fd-accent-border)] bg-zinc-950/90 px-3 py-1.5 text-xs font-medium text-zinc-100 shadow-2xl backdrop-blur-md"
          style={{
            left: dragCursor.x + 14,
            top: dragCursor.y + 14,
          }}
        >
          <GripVertical className="h-3.5 w-3.5 text-[var(--fd-accent)]" />
          Moving {instances.find((w) => w.id === draggedId)?.title ?? "Widget"}
        </div>
      )}

      <Dialog
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Add Widget to Board"
        description="Choose a built-in or custom widget to add to your active workspace."
      >
        <div className="max-h-[64vh] space-y-4 overflow-y-auto pr-1">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {BUILTIN_WIDGETS.map((meta) => {
              const Icon = meta.icon;
              const onBoardCount = instances.filter(
                (w) => w.widgetType === meta.type
              ).length;
              return (
                <button
                  key={meta.type}
                  type="button"
                  onClick={async () => {
                    await addWidgetToBoard({
                      workspaceId: activeWorkspaceId,
                      widgetType: meta.type,
                      title: meta.name,
                      span: meta.defaultSpan,
                      accent: meta.defaultAccent,
                      config: meta.defaultConfig,
                    });
                    setPickerOpen(false);
                    pushToast(`Added "${meta.name}"`, "success");
                  }}
                  className="fd-glass-well flex items-start gap-2.5 rounded-xl p-3 text-left transition-colors hover:border-[var(--fd-accent-border)] cursor-pointer"
                >
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--fd-accent)]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-zinc-100">
                        {meta.name}
                      </span>
                      {onBoardCount > 0 && (
                        <Badge variant="accent">On board ({onBoardCount})</Badge>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-400">
                      {meta.description}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {customWidgets.length > 0 && (
            <div className="space-y-2 border-t border-white/[0.08] pt-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Your Custom Widgets
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {customWidgets.map((cw) => (
                  <button
                    key={cw.id}
                    type="button"
                    onClick={async () => {
                      await addWidgetToBoard({
                        workspaceId: activeWorkspaceId,
                        widgetType: `custom.${cw.id}`,
                        title: cw.name,
                        span: cw.defaultSpan,
                        accent: "default",
                        config: {},
                      });
                      setPickerOpen(false);
                      pushToast(`Added "${cw.name}"`, "success");
                    }}
                    className="fd-glass-well rounded-xl p-3 text-left transition-colors hover:border-[var(--fd-accent-border)] cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-zinc-100">
                      {cw.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-400">
                      {cw.description || "Custom widget"}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </Dialog>

      <Dialog
        open={Boolean(focusedWidget)}
        onClose={() => setFocusedWidgetId(null)}
        title={focusedWidget ? `${focusedWidget.title} — Focus Mode` : ""}
        description="Distraction-free expanded widget view. Press Esc to return to your board."
      >
        {focusedWidget && (
          <WidgetRenderer
            instance={focusedWidget}
            focused
            onUpdateConfig={(cfg) => handleUpdateConfig(focusedWidget, cfg)}
          />
        )}
      </Dialog>
    </div>
  );
}
