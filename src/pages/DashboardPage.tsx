import {
  ArrowDown,
  ArrowUp,
  Columns2,
  GripVertical,
  LayoutGrid,
  Maximize2,
  PictureInPicture2,
  Plus,
  SlidersHorizontal,
  Square,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState, PageHeader } from "@/components/ui/PageHeader";
import { cn } from "@/lib/cn";
import { api } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useToastStore } from "@/stores/useToastStore";
import { useWidgetsStore } from "@/stores/useWidgetsStore";
import type { WidgetInstance } from "@/types/core";
import { WidgetRenderer } from "@/widgets/WidgetRenderer";
import {
  BUILTIN_WIDGETS,
  WIDGET_ACCENT_STYLES,
  getBuiltInWidgetMeta,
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
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  useEffect(() => {
    void loadForWorkspace(activeWorkspaceId);
  }, [activeWorkspaceId, loadForWorkspace]);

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

  const handleDropOnWidget = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const ordered = instances.map((w) => w.id);
    const fromIdx = ordered.indexOf(draggedId);
    const toIdx = ordered.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const [moved] = ordered.splice(fromIdx, 1);
    ordered.splice(toIdx, 0, moved);
    setDraggedId(null);
    setDragOverId(null);
    void reorderInstances(activeWorkspaceId, ordered);
  };

  const handleDetachWidget = async (inst: WidgetInstance) => {
    try {
      await api.openFloatingWidget(inst.id, inst.title);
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

      {instances.length === 0 ? (
        <EmptyState
          icon={<LayoutGrid className="h-5 w-5" />}
          title="This board has no widgets yet"
          description="Add ready-to-use widgets or your own custom HTML/JS widgets to build your personal command center."
          action={
            <Button variant="primary" onClick={() => setPickerOpen(true)}>
              <Plus className="h-4 w-4" />
              Add First Widget
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {instances.map((inst, idx) => {
            const meta = getBuiltInWidgetMeta(inst.widgetType);
            const Icon = meta?.icon;
            return (
              <Card
                key={inst.id}
                draggable
                onDragStart={(e) => {
                  setDraggedId(inst.id);
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", inst.id);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (draggedId && draggedId !== inst.id) {
                    setDragOverId(inst.id);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverId === inst.id) {
                    setDragOverId(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropOnWidget(inst.id);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                className={cn(
                  "transition-all",
                  inst.span === 2 && "lg:col-span-2",
                  WIDGET_ACCENT_STYLES[inst.accent],
                  draggedId === inst.id && "opacity-55 scale-[0.99]",
                  dragOverId === inst.id &&
                    "ring-2 ring-[var(--fd-accent)] border-[var(--fd-accent-border)]"
                )}
              >
                <CardHeader
                  onDoubleClick={() => setFocusedWidgetId(inst.id)}
                  className="select-none cursor-grab active:cursor-grabbing"
                  title="Drag to reorder · Double-click for Focus Mode"
                >
                  <CardTitle className="flex items-center gap-2">
                    <GripVertical className="h-3.5 w-3.5 shrink-0 text-zinc-600" />
                    {Icon && (
                      <Icon className="h-4 w-4 text-[var(--fd-accent)]" />
                    )}
                    {inst.title}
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
            );
          })}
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
                  <div>
                    <div className="text-xs font-semibold text-zinc-100">
                      {meta.name}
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
