import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  FolderKanban,
  Minus,
  Minimize2,
  Search,
  Square,
  X,
} from "lucide-react";
import { api } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";

const ACCENT_DOT: Record<string, string> = {
  sky: "bg-sky-400",
  emerald: "bg-emerald-400",
  amber: "bg-amber-400",
  violet: "bg-violet-400",
};

export function Topbar() {
  const workspaces = useAppStore((s) => s.workspaces);
  const activeWorkspaceId = useAppStore((s) => s.settings.activeWorkspaceId);
  const switchWorkspace = useAppStore((s) => s.switchWorkspace);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);

  const handleDragStart = (e: React.MouseEvent<HTMLElement>) => {
    if (
      e.button === 0 &&
      !(e.target as HTMLElement).closest("button, select, input, a")
    ) {
      void getCurrentWindow().startDragging();
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLElement>) => {
    if (!(e.target as HTMLElement).closest("button, select, input, a")) {
      void getCurrentWindow().toggleMaximize();
    }
  };

  return (
    <header
      data-tauri-drag-region
      onMouseDown={handleDragStart}
      onDoubleClick={handleDoubleClick}
      className="fd-glass-topbar flex h-12 shrink-0 items-center justify-between gap-4 border-b border-white/[0.08] px-4 select-none"
    >
      <div className="flex items-center gap-2">
        <FolderKanban className="h-3.5 w-3.5 text-zinc-400" />
        <span className="text-xs text-zinc-400">Workspace</span>
        <div className="relative flex items-center">
          <span
            className={`pointer-events-none absolute left-2.5 h-2 w-2 rounded-full ${
              ACCENT_DOT[activeWorkspace?.color ?? "sky"] ?? "bg-sky-400"
            }`}
          />
          <select
            aria-label="Select workspace"
            value={activeWorkspaceId}
            onChange={(e) => void switchWorkspace(e.target.value)}
            className="h-7 rounded-lg border border-white/[0.10] bg-white/[0.06] pl-6 pr-7 text-xs font-medium text-zinc-100 backdrop-blur-md transition-colors hover:border-white/[0.18] focus:border-[var(--fd-accent-border)] focus:outline-none cursor-pointer"
          >
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id} className="bg-zinc-900 text-zinc-100">
                {ws.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex h-8 w-56 items-center justify-between rounded-xl border border-white/[0.09] bg-white/[0.05] px-3 text-xs text-zinc-300 backdrop-blur-md transition-colors hover:border-white/[0.16] hover:bg-white/[0.09] hover:text-zinc-100 cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5 text-zinc-500" />
            Search commands...
          </span>
          <kbd className="rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
            Ctrl K
          </kbd>
        </button>

        <button
          type="button"
          onClick={() => void api.hideToTray()}
          title="Hide to Windows System Tray (runs in background)"
          aria-label="Hide to system tray"
          className="flex h-8 items-center gap-1.5 rounded-xl border border-white/[0.09] bg-white/[0.05] px-2.5 text-xs text-zinc-300 backdrop-blur-md transition-colors hover:border-white/[0.16] hover:bg-white/[0.09] hover:text-zinc-100 cursor-pointer"
        >
          <Minimize2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Tray</span>
        </button>

        {/* Custom frameless window controls */}
        <div className="ml-1 flex items-center gap-0.5 border-l border-white/[0.08] pl-2">
          <button
            type="button"
            onClick={() => void getCurrentWindow().minimize()}
            title="Minimize"
            aria-label="Minimize window"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-zinc-100 cursor-pointer"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void getCurrentWindow().toggleMaximize()}
            title="Maximize / Restore"
            aria-label="Maximize or restore window"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-zinc-100 cursor-pointer"
          >
            <Square className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => void getCurrentWindow().close()}
            title="Close (Minimizes to Tray if enabled)"
            aria-label="Close window"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-red-500/20 hover:text-red-300 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
