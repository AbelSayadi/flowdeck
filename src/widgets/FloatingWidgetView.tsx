import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Pin, PinOff, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useWidgetsStore } from "@/stores/useWidgetsStore";
import type { WidgetInstance } from "@/types/core";
import { WidgetRenderer } from "@/widgets/WidgetRenderer";

export function FloatingWidgetView({ widgetId }: { widgetId: string }) {
  const bootstrap = useAppStore((s) => s.bootstrap);
  const loadCustomWidgets = useWidgetsStore((s) => s.loadCustomWidgets);
  const [instance, setInstance] = useState<WidgetInstance | null>(null);
  const [pinnedTop, setPinnedTop] = useState(true);
  const [opacity, setOpacity] = useState(() => {
    const saved = window.localStorage.getItem(`flowdeck:float-opacity:${widgetId}`);
    const parsed = saved ? Number(saved) : 1;
    return Number.isFinite(parsed) && parsed >= 0.45 && parsed <= 1 ? parsed : 1;
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([
      bootstrap(),
      loadCustomWidgets(),
      api
        .getWidgetInstance(widgetId)
        .then(setInstance)
        .catch((err: unknown) =>
          setError(err instanceof Error ? err.message : String(err))
        ),
    ]);
  }, [widgetId, bootstrap, loadCustomWidgets]);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    void listen<WidgetInstance>("flowdeck:widget-updated", (event) => {
      if (event.payload?.id === widgetId) {
        setInstance(event.payload);
      }
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  }, [widgetId]);

  const persistBounds = async () => {
    try {
      const win = getCurrentWindow();
      const [pos, size] = await Promise.all([
        win.outerPosition(),
        win.innerSize(),
      ]);
      const scale = window.devicePixelRatio || 1;
      window.localStorage.setItem(
        `flowdeck:float-bounds:${widgetId}`,
        JSON.stringify({
          x: Math.round(pos.x / scale),
          y: Math.round(pos.y / scale),
          width: Math.round(size.width / scale),
          height: Math.round(size.height / scale),
        })
      );
    } catch {
      // Ignore if bounds unavailable
    }
  };

  const handleToggleTop = async () => {
    const next = !pinnedTop;
    setPinnedTop(next);
    const label = getCurrentWindow().label;
    await api.setFloatingAlwaysOnTop(label, next);
  };

  const handleClose = async () => {
    await persistBounds();
    await getCurrentWindow().close();
  };

  const handleUpdateConfig = async (config: Record<string, unknown>) => {
    if (!instance) return;
    const updated = await api.updateWidgetInstance({
      id: instance.id,
      title: instance.title,
      span: instance.span,
      accent: instance.accent,
      config,
    });
    setInstance(updated);
  };

  return (
    <div
      className="fd-glass-shell flex h-screen w-screen flex-col overflow-hidden rounded-2xl border border-white/[0.12] text-zinc-100 transition-opacity"
      style={{ opacity }}
    >
      <div
        data-tauri-drag-region
        onMouseDown={(e) => {
          if (e.button === 0 && !(e.target as HTMLElement).closest("button, input")) {
            void getCurrentWindow().startDragging();
          }
        }}
        className="fd-glass-topbar flex h-10 shrink-0 cursor-move items-center justify-between gap-2 border-b border-white/[0.08] px-3 select-none"
      >
        <div
          data-tauri-drag-region
          className="flex min-w-0 items-center gap-2 text-xs font-semibold text-zinc-100"
        >
          <img
            src="/flowdeck-icon.png"
            alt="FlowDeck"
            className="h-4 w-4 object-contain"
          />
          <span className="truncate">{instance?.title ?? "Widget"}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <input
            type="range"
            min={0.45}
            max={1}
            step={0.05}
            value={opacity}
            onChange={(e) => {
              const v = Number(e.target.value);
              setOpacity(v);
              window.localStorage.setItem(`flowdeck:float-opacity:${widgetId}`, String(v));
            }}
            title={`Opacity ${Math.round(opacity * 100)}%`}
            aria-label="Floating widget opacity"
            className="h-1 w-14 accent-[var(--fd-accent)] cursor-pointer"
          />
          <Button
            size="icon"
            variant="ghost"
            onClick={() => void handleToggleTop()}
            title={pinnedTop ? "Always on top (ON)" : "Always on top (OFF)"}
          >
            {pinnedTop ? (
              <Pin className="h-3.5 w-3.5 text-[var(--fd-accent)]" />
            ) : (
              <PinOff className="h-3.5 w-3.5 text-zinc-500" />
            )}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => void handleClose()}
            title="Close floating widget"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5">
        {error ? (
          <p className="text-xs text-red-300">{error}</p>
        ) : !instance ? (
          <p className="text-xs text-zinc-500">Loading widget...</p>
        ) : (
          <WidgetRenderer
            instance={instance}
            onUpdateConfig={(cfg) => void handleUpdateConfig(cfg)}
          />
        )}
      </div>
    </div>
  );
}
