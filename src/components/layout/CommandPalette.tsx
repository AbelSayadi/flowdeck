import {
  ArrowRight,
  FolderKanban,
  GitBranch,
  PanelLeft,
  Puzzle,
  Search,
  Terminal,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { NAV_ITEMS } from "@/components/layout/navigation";
import { moduleRegistry } from "@/modules/registry";
import { useAppStore } from "@/stores/useAppStore";
import { useModulesStore } from "@/stores/useModulesStore";
import { useWorkflowsStore } from "@/stores/useWorkflowsStore";

interface PaletteItem {
  id: string;
  label: string;
  group:
    | "Navigation"
    | "Modules"
    | "Module Commands"
    | "Workflows"
    | "Workspaces"
    | "Interface";
  onSelect: () => void;
}

export function CommandPalette() {
  const open = useAppStore((s) => s.commandPaletteOpen);
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const setActivePage = useAppStore((s) => s.setActivePage);
  const workspaces = useAppStore((s) => s.workspaces);
  const switchWorkspace = useAppStore((s) => s.switchWorkspace);
  const sidebarCollapsed = useAppStore((s) => s.settings.sidebarCollapsed);
  const updateSettings = useAppStore((s) => s.updateSettings);

  const moduleStates = useModulesStore((s) => s.states);
  const openModule = useModulesStore((s) => s.openModule);
  const closeModule = useModulesStore((s) => s.closeModule);
  const workflows = useWorkflowsStore((s) => s.workflows);
  const runWorkflow = useWorkflowsStore((s) => s.runWorkflow);

  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useMemo<PaletteItem[]>(() => {
    const navCommands: PaletteItem[] = NAV_ITEMS.map((item) => ({
      id: `nav-${item.id}`,
      label: `Go to ${item.label}`,
      group: "Navigation",
      onSelect: () => {
        closeModule();
        setActivePage(item.id);
      },
    }));

    const enabledModules = moduleRegistry.getAll().filter((mod) => {
      const st = moduleStates[mod.manifest.id];
      return st ? st.enabled : mod.manifest.defaultEnabled;
    });

    const moduleOpenCommands: PaletteItem[] = enabledModules.map((mod) => ({
      id: `mod-open-${mod.manifest.id}`,
      label: `Open module: ${mod.manifest.name}`,
      group: "Modules",
      onSelect: () => void openModule(mod.manifest.id),
    }));

    const moduleActionCommands: PaletteItem[] = enabledModules.flatMap((mod) =>
      mod.manifest.commands.map((cmd) => ({
        id: `mod-cmd-${mod.manifest.id}-${cmd.id}`,
        label: `${mod.manifest.name}: ${cmd.title}`,
        group: "Module Commands" as const,
        onSelect: () => void openModule(mod.manifest.id, cmd.id),
      }))
    );

    const wfCommands: PaletteItem[] = workflows.map((wf) => ({
      id: `wf-${wf.id}`,
      label: `Run workflow: ${wf.name}`,
      group: "Workflows",
      onSelect: () => {
        closeModule();
        setActivePage("workflows");
        void runWorkflow(wf);
      },
    }));

    const wsCommands: PaletteItem[] = workspaces.map((ws) => ({
      id: `ws-${ws.id}`,
      label: `Switch workspace: ${ws.name}`,
      group: "Workspaces",
      onSelect: () => void switchWorkspace(ws.id),
    }));

    const quickCommands: PaletteItem[] = [
      {
        id: "toggle-sidebar",
        label: sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar",
        group: "Interface",
        onSelect: () =>
          void updateSettings({ sidebarCollapsed: !sidebarCollapsed }),
      },
    ];

    return [
      ...navCommands,
      ...moduleOpenCommands,
      ...wfCommands,
      ...moduleActionCommands,
      ...wsCommands,
      ...quickCommands,
    ];
  }, [
    setActivePage,
    closeModule,
    moduleStates,
    openModule,
    workflows,
    runWorkflow,
    workspaces,
    switchWorkspace,
    sidebarCollapsed,
    updateSettings,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  useEffect(() => {
    if (selectedIndex >= filtered.length) {
      setSelectedIndex(0);
    }
  }, [filtered.length, selectedIndex]);

  if (!open) return null;

  const runItem = (item: PaletteItem) => {
    item.onSelect();
    setOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[14vh] backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="fd-glass-dialog w-full max-w-lg overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-3.5 py-3">
          <Search className="h-4 w-4 text-zinc-500" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setOpen(false);
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIndex((i) =>
                  filtered.length ? (i + 1) % filtered.length : 0
                );
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIndex((i) =>
                  filtered.length
                    ? (i - 1 + filtered.length) % filtered.length
                    : 0
                );
              } else if (e.key === "Enter" && filtered[selectedIndex]) {
                e.preventDefault();
                runItem(filtered[selectedIndex]);
              }
            }}
            placeholder="Type a command, module, or destination..."
            className="w-full bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          <kbd className="rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
            ESC
          </kbd>
        </div>

        <div className="max-h-72 overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-zinc-500">
              No matching commands.
            </div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => runItem(item)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                  idx === selectedIndex
                    ? "bg-zinc-800 text-zinc-50"
                    : "text-zinc-300 hover:bg-zinc-800/50"
                }`}
              >
                <span className="flex items-center gap-2">
                  {item.group === "Workspaces" ? (
                    <FolderKanban className="h-3.5 w-3.5 text-zinc-500" />
                  ) : item.group === "Interface" ? (
                    <PanelLeft className="h-3.5 w-3.5 text-zinc-500" />
                  ) : item.group === "Modules" ? (
                    <Puzzle className="h-3.5 w-3.5 text-[var(--fd-accent)]" />
                  ) : item.group === "Workflows" ? (
                    <GitBranch className="h-3.5 w-3.5 text-[var(--fd-accent)]" />
                  ) : item.group === "Module Commands" ? (
                    <Terminal className="h-3.5 w-3.5 text-zinc-500" />
                  ) : (
                    <ArrowRight className="h-3.5 w-3.5 text-zinc-500" />
                  )}
                  {item.label}
                </span>
                <span className="text-[11px] text-zinc-500">{item.group}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
