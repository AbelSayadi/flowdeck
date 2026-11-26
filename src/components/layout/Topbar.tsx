import { FolderKanban, Search } from "lucide-react";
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

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-zinc-800/80 bg-zinc-950/90 px-4">
      <div className="flex items-center gap-2">
        <FolderKanban className="h-3.5 w-3.5 text-zinc-500" />
        <span className="text-xs text-zinc-500">Workspace</span>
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
            className="h-7 rounded-md border border-zinc-800 bg-zinc-900 pl-6 pr-7 text-xs font-medium text-zinc-100 transition-colors hover:border-zinc-700 focus:border-[var(--fd-accent-border)] focus:outline-none cursor-pointer"
          >
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setCommandPaletteOpen(true)}
        className="flex h-8 w-64 items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/80 px-3 text-xs text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-200 cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <Search className="h-3.5 w-3.5 text-zinc-500" />
          Search commands...
        </span>
        <kbd className="rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
          Ctrl K
        </kbd>
      </button>
    </header>
  );
}
