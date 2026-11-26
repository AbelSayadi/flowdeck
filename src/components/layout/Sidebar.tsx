import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { NAV_ITEMS } from "@/components/layout/navigation";
import { cn } from "@/lib/cn";
import { getModuleIcon } from "@/modules/icons";
import { moduleRegistry } from "@/modules/registry";
import { useAppStore } from "@/stores/useAppStore";
import { useModulesStore } from "@/stores/useModulesStore";

export function Sidebar() {
  const activePage = useAppStore((s) => s.activePage);
  const setActivePage = useAppStore((s) => s.setActivePage);
  const collapsed = useAppStore((s) => s.settings.sidebarCollapsed);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const ideaCount = useAppStore((s) => s.ideas.length);

  const moduleStates = useModulesStore((s) => s.states);
  const activeModuleId = useModulesStore((s) => s.activeModuleId);
  const openModule = useModulesStore((s) => s.openModule);
  const closeModule = useModulesStore((s) => s.closeModule);

  const pinnedModules = moduleRegistry.getAll().filter((mod) => {
    const st = moduleStates[mod.manifest.id];
    const enabled = st ? st.enabled : mod.manifest.defaultEnabled;
    const pinned = st ? st.pinnedSidebar : mod.manifest.defaultPinned;
    return enabled && pinned;
  });

  return (
    <aside
      className={cn(
        "fd-glass-sidebar flex h-full shrink-0 flex-col border-r border-white/[0.08] transition-[width] duration-150",
        collapsed ? "w-15" : "w-56"
      )}
    >
      <div className="flex h-12 items-center justify-between border-b border-white/[0.08] px-3">
        <button
          type="button"
          onClick={() => {
            closeModule();
            setActivePage("dashboard");
          }}
          className="flex items-center gap-2.5 overflow-hidden text-left cursor-pointer"
          title="FlowDeck"
        >
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-black/25 p-1">
            <img
              src="/flowdeck-icon.png"
              alt="FlowDeck"
              className="h-full w-full object-contain"
            />
          </div>
          {!collapsed && (
            <span className="truncate text-sm font-semibold tracking-tight text-zinc-100">
              FlowDeck
            </span>
          )}
        </button>

        {!collapsed && (
          <button
            type="button"
            onClick={() => updateSettings({ sidebarCollapsed: true })}
            className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-900 hover:text-zinc-200 cursor-pointer"
            title="Collapse sidebar (Ctrl+B)"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav
        className="flex-1 space-y-1 overflow-y-auto p-2"
        aria-label="Main navigation"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            activePage === item.id &&
            !(item.id === "modules" && activeModuleId !== null);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                closeModule();
                setActivePage(item.id);
              }}
              title={collapsed ? item.label : undefined}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors cursor-pointer",
                collapsed && "justify-center px-0",
                isActive
                  ? "border border-[var(--fd-accent-border)] bg-[var(--fd-accent-soft)] text-zinc-50"
                  : "border border-transparent text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  isActive ? "text-[var(--fd-accent)]" : "text-zinc-500"
                )}
              />
              {!collapsed && (
                <>
                  <span className="flex-1 truncate text-left font-medium">
                    {item.label}
                  </span>
                  {item.id === "ideas-vault" && ideaCount > 0 && (
                    <span className="rounded bg-zinc-800/90 px-1.5 py-0.5 text-[10px] font-medium text-zinc-300">
                      {ideaCount}
                    </span>
                  )}
                  {item.plannedPhase && (
                    <span className="text-[10px] text-zinc-600">
                      {item.plannedPhase.replace("Phase ", "P")}
                    </span>
                  )}
                </>
              )}
            </button>
          );
        })}

        {pinnedModules.length > 0 && (
          <div className="pt-3">
            {!collapsed && (
              <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-600">
                Pinned Modules
              </div>
            )}
            <div className="space-y-1">
              {pinnedModules.map((mod) => {
                const Icon = getModuleIcon(mod.manifest.icon);
                const isActive =
                  activePage === "modules" &&
                  activeModuleId === mod.manifest.id;
                return (
                  <button
                    key={mod.manifest.id}
                    type="button"
                    onClick={() => void openModule(mod.manifest.id)}
                    title={collapsed ? mod.manifest.name : undefined}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors cursor-pointer",
                      collapsed && "justify-center px-0",
                      isActive
                        ? "border border-[var(--fd-accent-border)] bg-[var(--fd-accent-soft)] text-zinc-50"
                        : "border border-transparent text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        isActive ? "text-[var(--fd-accent)]" : "text-zinc-500"
                      )}
                    />
                    {!collapsed && (
                      <span className="flex-1 truncate text-left text-xs font-medium">
                        {mod.manifest.name}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      {collapsed && (
        <div className="border-t border-zinc-800/80 p-2">
          <button
            type="button"
            onClick={() => updateSettings({ sidebarCollapsed: false })}
            className="flex h-8 w-full items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-900 hover:text-zinc-200 cursor-pointer"
            title="Expand sidebar (Ctrl+B)"
            aria-label="Expand sidebar"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}
    </aside>
  );
}
