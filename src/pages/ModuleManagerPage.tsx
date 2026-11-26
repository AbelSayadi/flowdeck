import {
  ExternalLink,
  Info,
  Pin,
  PinOff,
  Puzzle,
  Search,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { useMemo, useState } from "react";
import { ModuleSettingsDialog } from "@/components/modules/ModuleSettingsDialog";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { Input, Select } from "@/components/ui/Input";
import { EmptyState, PageHeader } from "@/components/ui/PageHeader";
import { Switch } from "@/components/ui/Switch";
import { getModuleIcon } from "@/modules/icons";
import { moduleRegistry } from "@/modules/registry";
import {
  PERMISSION_DESCRIPTIONS,
  type FlowDeckModule,
  type ModuleManifest,
} from "@/modules/types";
import { useModulesStore } from "@/stores/useModulesStore";

export function ModuleManagerPage() {
  const states = useModulesStore((s) => s.states);
  const setModuleEnabled = useModulesStore((s) => s.setModuleEnabled);
  const setModulePinned = useModulesStore((s) => s.setModulePinned);
  const openModule = useModulesStore((s) => s.openModule);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [configuring, setConfiguring] = useState<ModuleManifest | null>(null);
  const [inspecting, setInspecting] = useState<ModuleManifest | null>(null);

  const allModules = moduleRegistry.getAll();

  const categories = useMemo(() => {
    return Array.from(new Set(allModules.map((m) => m.manifest.category)));
  }, [allModules]);

  const filterList = (list: FlowDeckModule[]) => {
    const q = search.trim().toLowerCase();
    return list.filter(({ manifest }) => {
      const st = states[manifest.id] ?? {
        enabled: manifest.defaultEnabled,
        pinnedSidebar: manifest.defaultPinned,
      };
      if (statusFilter === "enabled" && !st.enabled) return false;
      if (statusFilter === "disabled" && st.enabled) return false;
      if (categoryFilter !== "all" && manifest.category !== categoryFilter) {
        return false;
      }
      if (
        q &&
        !manifest.name.toLowerCase().includes(q) &&
        !manifest.description.toLowerCase().includes(q) &&
        !manifest.category.toLowerCase().includes(q) &&
        !manifest.id.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  };

  const builtInModules = filterList(moduleRegistry.getBySource("builtin"));
  const customModules = filterList([
    ...moduleRegistry.getBySource("custom"),
    ...moduleRegistry.getBySource("imported"),
  ]);

  const renderCard = (mod: FlowDeckModule) => {
    const { manifest } = mod;
    const Icon = getModuleIcon(manifest.icon);
    const st = states[manifest.id] ?? {
      enabled: manifest.defaultEnabled,
      pinnedSidebar: manifest.defaultPinned,
    };

    return (
      <Card
        key={manifest.id}
        className={!st.enabled ? "opacity-65" : undefined}
      >
        <CardContent className="flex h-full flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-[var(--fd-accent)]">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-zinc-100">
                      {manifest.name}
                    </h3>
                    <Badge variant="muted">v{manifest.version}</Badge>
                    <Badge variant="default">{manifest.category}</Badge>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                    {manifest.description}
                  </p>
                </div>
              </div>

              <Switch
                checked={st.enabled}
                onCheckedChange={(enabled) =>
                  void setModuleEnabled(manifest.id, enabled)
                }
                ariaLabel={`Toggle ${manifest.name}`}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/70 pt-3">
            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant="ghost"
                disabled={!st.enabled}
                onClick={() =>
                  void setModulePinned(manifest.id, !st.pinnedSidebar)
                }
                title={
                  st.pinnedSidebar
                    ? "Unpin from sidebar"
                    : "Pin to sidebar"
                }
              >
                {st.pinnedSidebar ? (
                  <PinOff className="h-3.5 w-3.5 text-[var(--fd-accent)]" />
                ) : (
                  <Pin className="h-3.5 w-3.5" />
                )}
                {st.pinnedSidebar ? "Pinned" : "Pin"}
              </Button>

              <Button
                size="sm"
                variant="ghost"
                onClick={() => setConfiguring(manifest)}
              >
                <Settings className="h-3.5 w-3.5" />
                Configure
              </Button>

              <Button
                size="sm"
                variant="ghost"
                onClick={() => setInspecting(manifest)}
              >
                <Info className="h-3.5 w-3.5" />
                Details
              </Button>
            </div>

            <Button
              size="sm"
              variant="primary"
              disabled={!st.enabled}
              onClick={() => void openModule(manifest.id)}
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Module Manager"
        description="Enable, configure, pin to sidebar, and launch independent FlowDeck modules."
        actions={
          <Badge variant="accent">{allModules.length} installed</Badge>
        }
      />

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search modules..."
            className="pl-9"
          />
        </div>
        <Select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-40"
        >
          <option value="all">All categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-36"
        >
          <option value="all">All states</option>
          <option value="enabled">Enabled</option>
          <option value="disabled">Disabled</option>
        </Select>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Built-in Modules
          </h2>
          <span className="text-xs text-zinc-500">
            {builtInModules.length} shown
          </span>
        </div>

        {builtInModules.length === 0 ? (
          <EmptyState
            icon={<Puzzle className="h-5 w-5" />}
            title="No matching built-in modules"
            description="Adjust your search or filters to view installed built-in modules."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {builtInModules.map(renderCard)}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Custom & Imported Modules
          </h2>
          <Badge variant="muted">Import in Phase 6</Badge>
        </div>

        {customModules.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/30 px-5 py-6 text-xs text-zinc-500">
            No custom or imported modules installed yet. Importing local module folders and ZIP packages with manifest & permission review will be added in Phase 6.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {customModules.map(renderCard)}
          </div>
        )}
      </section>

      <ModuleSettingsDialog
        manifest={configuring}
        onClose={() => setConfiguring(null)}
      />

      <Dialog
        open={Boolean(inspecting)}
        onClose={() => setInspecting(null)}
        title={inspecting ? inspecting.name : "Module Details"}
        description={inspecting?.id}
      >
        {inspecting && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-3">
              <div>
                <span className="text-zinc-500">Version</span>
                <div className="font-mono text-zinc-200">
                  v{inspecting.version}
                </div>
              </div>
              <div>
                <span className="text-zinc-500">Author</span>
                <div className="text-zinc-200">{inspecting.author}</div>
              </div>
              <div>
                <span className="text-zinc-500">Category</span>
                <div className="text-zinc-200">{inspecting.category}</div>
              </div>
              <div>
                <span className="text-zinc-500">Source</span>
                <div className="capitalize text-zinc-200">
                  {inspecting.source}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5 font-medium text-zinc-200">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                Declared Permissions
              </div>
              {inspecting.permissions.length === 0 ? (
                <p className="text-zinc-500">No special permissions required.</p>
              ) : (
                <div className="space-y-1.5">
                  {inspecting.permissions.map((perm) => {
                    const meta = PERMISSION_DESCRIPTIONS[perm];
                    return (
                      <div
                        key={perm}
                        className="flex items-start justify-between gap-2 rounded-lg border border-zinc-800/70 bg-zinc-950/60 px-3 py-2"
                      >
                        <div>
                          <div className="font-medium text-zinc-200">
                            {meta.label}
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            {meta.description}
                          </div>
                        </div>
                        <Badge variant={meta.sensitive ? "warning" : "muted"}>
                          {meta.sensitive ? "Sensitive" : "Standard"}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {inspecting.commands.length > 0 && (
              <div className="space-y-1.5">
                <div className="font-medium text-zinc-200">
                  Registered Commands (Ctrl+K)
                </div>
                <div className="space-y-1">
                  {inspecting.commands.map((cmd) => (
                    <div
                      key={cmd.id}
                      className="flex items-center justify-between rounded-lg border border-zinc-800/70 bg-zinc-950/60 px-3 py-1.5"
                    >
                      <span className="text-zinc-200">{cmd.title}</span>
                      <span className="font-mono text-[11px] text-zinc-500">
                        {cmd.id}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}
