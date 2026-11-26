import {
  AlertTriangle,
  Download,
  ExternalLink,
  FolderPlus,
  Info,
  Pin,
  PinOff,
  Puzzle,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ModuleSettingsDialog } from "@/components/modules/ModuleSettingsDialog";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { ConfirmDialog, Dialog } from "@/components/ui/Dialog";
import { Input, Select } from "@/components/ui/Input";
import { EmptyState, PageHeader } from "@/components/ui/PageHeader";
import { Switch } from "@/components/ui/Switch";
import { api } from "@/lib/tauri";
import { getModuleIcon } from "@/modules/icons";
import { moduleRegistry } from "@/modules/registry";
import {
  PERMISSION_DESCRIPTIONS,
  type FlowDeckModule,
  type ModuleManifest,
  type ModulePermission,
} from "@/modules/types";
import { useAppStore } from "@/stores/useAppStore";
import { useModulesStore } from "@/stores/useModulesStore";
import type { ModuleInspectionResult } from "@/types/core";

export function ModuleManagerPage() {
  const confirmDestructive = useAppStore((s) => s.settings.confirmDestructive);
  const refreshActivity = useAppStore((s) => s.refreshActivity);

  const states = useModulesStore((s) => s.states);
  const registryVersion = useModulesStore((s) => s.registryVersion);
  const loadModules = useModulesStore((s) => s.loadModules);
  const setModuleEnabled = useModulesStore((s) => s.setModuleEnabled);
  const setModulePinned = useModulesStore((s) => s.setModulePinned);
  const removeImportedModule = useModulesStore((s) => s.removeImportedModule);
  const openModule = useModulesStore((s) => s.openModule);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [configuring, setConfiguring] = useState<ModuleManifest | null>(null);
  const [inspecting, setInspecting] = useState<ModuleManifest | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [importOpen, setImportOpen] = useState(false);
  const [sourcePath, setSourcePath] = useState("");
  const [inspection, setInspection] = useState<ModuleInspectionResult | null>(
    null
  );
  const [importError, setImportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const [templateOpen, setTemplateOpen] = useState(false);
  const [tplDir, setTplDir] = useState("");
  const [tplId, setTplId] = useState("custom.my-tool");
  const [tplName, setTplName] = useState("My Custom Tool");
  const [tplDesc, setTplDesc] = useState("Personal custom FlowDeck module.");
  const [tplCategory, setTplCategory] = useState("Custom");
  const [tplAutoInstall, setTplAutoInstall] = useState(true);
  const [tplError, setTplError] = useState<string | null>(null);

  const [exportingMod, setExportingMod] = useState<ModuleManifest | null>(null);
  const [exportPath, setExportPath] = useState("");
  const [exportError, setExportError] = useState<string | null>(null);

  const [pendingRemove, setPendingRemove] = useState<ModuleManifest | null>(
    null
  );

  useEffect(() => {
    void api.getUserHomeDir().then((home) => {
      setTplDir(`${home}\\FlowDeckModules`);
    });
  }, []);

  const allModules = useMemo(
    () => moduleRegistry.getAll(),
    [registryVersion]
  );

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

  const builtInModules = filterList(
    allModules.filter((m) => m.manifest.source === "builtin")
  );
  const customModules = filterList(
    allModules.filter((m) => m.manifest.source !== "builtin")
  );

  const handleInspect = async (e: FormEvent) => {
    e.preventDefault();
    setImportError(null);
    setInspection(null);
    try {
      const res = await api.inspectModuleSource(sourcePath);
      setInspection(res);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleInstall = async () => {
    setImporting(true);
    setImportError(null);
    try {
      const rec = await api.installImportedModule(sourcePath);
      await Promise.all([loadModules(), refreshActivity()]);
      setImportOpen(false);
      setInspection(null);
      setSourcePath("");
      setNotice(`Installed module "${rec.id}" successfully.`);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : String(err));
    } finally {
      setImporting(false);
    }
  };

  const handleCreateTemplate = async (e: FormEvent) => {
    e.preventDefault();
    setTplError(null);
    try {
      const res = await api.createCustomModuleTemplate({
        destinationDir: tplDir,
        id: tplId,
        name: tplName,
        description: tplDesc,
        category: tplCategory,
        autoInstall: tplAutoInstall,
      });
      await Promise.all([loadModules(), refreshActivity()]);
      setTemplateOpen(false);
      setNotice(
        res.installed
          ? `Created & installed custom module at ${res.moduleDir}`
          : `Scaffolded custom module template at ${res.moduleDir}`
      );
    } catch (err) {
      setTplError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleExportZip = async (e: FormEvent) => {
    e.preventDefault();
    if (!exportingMod) return;
    setExportError(null);
    try {
      const out = await api.exportModuleZip(exportingMod.id, exportPath);
      setExportingMod(null);
      setNotice(`Exported module ZIP to ${out}`);
      await refreshActivity();
    } catch (err) {
      setExportError(err instanceof Error ? err.message : String(err));
    }
  };

  const renderCard = (mod: FlowDeckModule) => {
    const { manifest } = mod;
    const Icon = getModuleIcon(manifest.icon);
    const st = states[manifest.id] ?? {
      enabled: manifest.defaultEnabled,
      pinnedSidebar: manifest.defaultPinned,
    };
    const isCustom = manifest.source !== "builtin";

    return (
      <Card
        key={manifest.id}
        className={!st.enabled ? "opacity-65" : undefined}
      >
        <CardContent className="flex h-full flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-black/30 text-[var(--fd-accent)]">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-zinc-100">
                      {manifest.name}
                    </h3>
                    <Badge variant="muted">v{manifest.version}</Badge>
                    <Badge variant="default">{manifest.category}</Badge>
                    {isCustom && <Badge variant="accent">{manifest.source}</Badge>}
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

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
            <div className="flex flex-wrap items-center gap-1">
              <Button
                size="sm"
                variant="ghost"
                disabled={!st.enabled}
                onClick={() =>
                  void setModulePinned(manifest.id, !st.pinnedSidebar)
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

              {isCustom && (
                <>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setExportingMod(manifest);
                      setExportPath(
                        `${tplDir}\\${manifest.id.replace(/\./g, "-")}.zip`
                      );
                      setExportError(null);
                    }}
                    title="Export as ZIP"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (confirmDestructive) setPendingRemove(manifest);
                      else void removeImportedModule(manifest.id);
                    }}
                    title="Remove module"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-zinc-500 hover:text-red-400" />
                  </Button>
                </>
              )}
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
        description="Enable, configure, import from folder/ZIP, export, and scaffold custom FlowDeck modules."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setTplError(null);
                setTemplateOpen(true);
              }}
            >
              <FolderPlus className="h-3.5 w-3.5" />
              Create Custom Module
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setImportError(null);
                setInspection(null);
                setImportOpen(true);
              }}
            >
              <Upload className="h-3.5 w-3.5" />
              Import Module
            </Button>
          </div>
        }
      />

      {notice && (
        <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          {notice}
        </div>
      )}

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
          <option value="all" className="bg-zinc-900">
            All categories
          </option>
          {categories.map((cat) => (
            <option key={cat} value={cat} className="bg-zinc-900">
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
          <option value="all" className="bg-zinc-900">
            All states
          </option>
          <option value="enabled" className="bg-zinc-900">
            Enabled
          </option>
          <option value="disabled" className="bg-zinc-900">
            Disabled
          </option>
        </Select>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Custom & Imported Modules
          </h2>
          <span className="text-xs text-zinc-500">
            {customModules.length} installed
          </span>
        </div>

        {customModules.length === 0 ? (
          <div className="fd-glass-well rounded-2xl border-dashed px-5 py-6 text-xs text-zinc-400">
            No custom or imported modules installed yet. Click{" "}
            <strong className="text-zinc-200">Create Custom Module</strong> to
            scaffold and install a starter module, or{" "}
            <strong className="text-zinc-200">Import Module</strong> to load a
            local folder or `.zip` package.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {customModules.map(renderCard)}
          </div>
        )}
      </section>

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

      <ModuleSettingsDialog
        manifest={configuring}
        onClose={() => setConfiguring(null)}
      />

      <Dialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Module (Folder or ZIP)"
        description="FlowDeck validates manifest.json and displays all declared permissions before installing."
      >
        <div className="space-y-4">
          <form onSubmit={(e) => void handleInspect(e)} className="flex gap-2">
            <Input
              value={sourcePath}
              onChange={(e) => setSourcePath(e.target.value)}
              placeholder="C:\Path\to\module-folder or C:\Path\to\module.zip"
              autoFocus
            />
            <Button type="submit" variant="secondary">
              Inspect
            </Button>
          </form>

          {importError && <p className="text-xs text-red-300">{importError}</p>}

          {inspection && (
            <div className="space-y-3 rounded-xl border border-white/[0.10] bg-black/30 p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold text-zinc-100">
                    {String(inspection.manifest.name)}
                  </div>
                  <div className="font-mono text-[11px] text-zinc-400">
                    {String(inspection.manifest.id)} · v
                    {String(inspection.manifest.version)} ({inspection.sourceKind}
                    , {inspection.fileCount} files)
                  </div>
                </div>
                <Badge variant="success">Manifest Valid</Badge>
              </div>

              <p className="text-zinc-300">
                {String(inspection.manifest.description)}
              </p>

              {inspection.warnings.length > 0 && (
                <div className="space-y-1 rounded-lg border border-amber-400/30 bg-amber-500/10 p-2.5 text-amber-200">
                  {inspection.warnings.map((w) => (
                    <div key={w} className="flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      {w}
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-1">
                <div className="font-medium text-zinc-200">
                  Declared Permissions
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {((inspection.manifest.permissions as ModulePermission[]) ??
                    []
                  ).length === 0 ? (
                    <span className="text-zinc-500">None</span>
                  ) : (
                    (
                      (inspection.manifest.permissions as ModulePermission[]) ??
                      []
                    ).map((p) => (
                      <Badge
                        key={p}
                        variant={
                          PERMISSION_DESCRIPTIONS[p]?.sensitive
                            ? "warning"
                            : "muted"
                        }
                      >
                        {PERMISSION_DESCRIPTIONS[p]?.label ?? p}
                      </Badge>
                    ))
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="secondary"
                  onClick={() => setImportOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  disabled={importing}
                  onClick={() => void handleInstall()}
                >
                  {importing ? "Installing..." : "Approve & Install"}
                </Button>
              </div>
            </div>
          )}
        </div>
      </Dialog>

      <Dialog
        open={templateOpen}
        onClose={() => setTemplateOpen(false)}
        title="Create Custom Module Template"
        description="Scaffold a ready-to-run custom module folder with manifest.json, index.html, and README.md."
      >
        <form
          onSubmit={(e) => void handleCreateTemplate(e)}
          className="space-y-3.5"
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">
                Module ID
              </label>
              <Input
                value={tplId}
                onChange={(e) => setTplId(e.target.value)}
                placeholder="custom.my-tool"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">Name</label>
              <Input
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder="My Custom Tool"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">
              Description
            </label>
            <Input
              value={tplDesc}
              onChange={(e) => setTplDesc(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">
                Category
              </label>
              <Input
                value={tplCategory}
                onChange={(e) => setTplCategory(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">
                Parent Folder
              </label>
              <Input
                value={tplDir}
                onChange={(e) => setTplDir(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-zinc-300">
              Install into FlowDeck immediately
            </span>
            <Switch
              checked={tplAutoInstall}
              onCheckedChange={setTplAutoInstall}
              ariaLabel="Install immediately"
            />
          </div>

          {tplError && <p className="text-xs text-red-300">{tplError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => setTemplateOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create Module
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(exportingMod)}
        onClose={() => setExportingMod(null)}
        title={`Export ${exportingMod?.name ?? "Module"} as ZIP`}
      >
        <form
          onSubmit={(e) => void handleExportZip(e)}
          className="space-y-3.5"
        >
          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">
              Destination .zip Path
            </label>
            <Input
              value={exportPath}
              onChange={(e) => setExportPath(e.target.value)}
              autoFocus
            />
          </div>
          {exportError && <p className="text-xs text-red-300">{exportError}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <Button
              variant="secondary"
              onClick={() => setExportingMod(null)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Export ZIP
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(inspecting)}
        onClose={() => setInspecting(null)}
        title={inspecting ? inspecting.name : "Module Details"}
        description={inspecting?.id}
      >
        {inspecting && (
          <div className="space-y-4 text-xs">
            <div className="fd-glass-well grid grid-cols-2 gap-2 rounded-xl p-3">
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
                        className="fd-glass-well flex items-start justify-between gap-2 rounded-lg px-3 py-2"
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
          </div>
        )}
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingRemove)}
        onClose={() => setPendingRemove(null)}
        onConfirm={() => {
          if (pendingRemove) void removeImportedModule(pendingRemove.id);
        }}
        title="Remove imported module?"
        description={`"${pendingRemove?.name ?? ""}" and its installed files will be deleted from FlowDeck.`}
        confirmLabel="Remove"
      />
    </div>
  );
}
