import {
  AppWindow,
  FileText,
  FolderOpen,
  Globe,
  Pencil,
  Pin,
  PinOff,
  Play,
  Plus,
  Rocket,
  Search,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { ConfirmDialog, Dialog } from "@/components/ui/Dialog";
import { Input, Select } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/PageHeader";
import { Switch } from "@/components/ui/Switch";
import { api } from "@/lib/tauri";
import type { FlowDeckModule, ModuleComponentProps } from "@/modules/types";
import { useAppStore } from "@/stores/useAppStore";
import type { LauncherItem, LauncherKind } from "@/types/core";

const KIND_ICON = {
  app: AppWindow,
  folder: FolderOpen,
  file: FileText,
  url: Globe,
};

function LauncherView({
  settings,
  activeCommand,
  onCommandHandled,
}: ModuleComponentProps) {
  const activeWorkspaceId = useAppStore((s) => s.settings.activeWorkspaceId);
  const confirmDestructive = useAppStore((s) => s.settings.confirmDestructive);
  const refreshActivity = useAppStore((s) => s.refreshActivity);

  const [items, setItems] = useState<LauncherItem[]>([]);
  const [homeDir, setHomeDir] = useState<string>("");
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState("all");
  const [scopeAll, setScopeAll] = useState(
    settings.defaultScope === "all"
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<LauncherItem | null>(null);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<LauncherKind>("folder");
  const [target, setTarget] = useState("");
  const [category, setCategory] = useState("General");
  const [pinned, setPinned] = useState(true);
  const [workspaceScope, setWorkspaceScope] = useState<string>(activeWorkspaceId);
  const [pendingDelete, setPendingDelete] = useState<LauncherItem | null>(null);

  const load = useCallback(async () => {
    const [list, home] = await Promise.all([
      api.listLauncherItems(),
      api.getUserHomeDir(),
    ]);
    setItems(list);
    setHomeDir(home);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = useCallback(() => {
    setEditing(null);
    setName("");
    setKind("folder");
    setTarget("");
    setCategory("General");
    setPinned(true);
    setWorkspaceScope(activeWorkspaceId);
    setErrorMsg(null);
    setDialogOpen(true);
  }, [activeWorkspaceId]);

  useEffect(() => {
    if (!activeCommand) return;
    if (activeCommand === "add-shortcut") {
      openCreate();
    }
    onCommandHandled();
  }, [activeCommand, openCreate, onCommandHandled]);

  const openEdit = (item: LauncherItem) => {
    setEditing(item);
    setName(item.name);
    setKind(item.kind);
    setTarget(item.target);
    setCategory(item.category);
    setPinned(item.pinned);
    setWorkspaceScope(item.workspaceId);
    setErrorMsg(null);
    setDialogOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      if (editing) {
        await api.updateLauncherItem({
          id: editing.id,
          workspaceId: workspaceScope,
          name,
          kind,
          target,
          category,
          pinned,
        });
      } else {
        await api.createLauncherItem({
          workspaceId: workspaceScope,
          name,
          kind,
          target,
          category,
          pinned,
        });
      }
      setDialogOpen(false);
      await Promise.all([load(), refreshActivity()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleLaunch = async (item: LauncherItem) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const updated = await api.launchItem(item.id);
      setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      setStatusMsg(`Launched "${item.name}"`);
      void refreshActivity();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleTogglePin = async (item: LauncherItem) => {
    const updated = await api.updateLauncherItem({
      id: item.id,
      workspaceId: item.workspaceId,
      name: item.name,
      kind: item.kind,
      target: item.target,
      category: item.category,
      pinned: !item.pinned,
    });
    setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
  };

  const handleDelete = async (item: LauncherItem) => {
    await api.deleteLauncherItem(item.id);
    await Promise.all([load(), refreshActivity()]);
  };

  const addQuickPreset = async (
    presetName: string,
    presetKind: LauncherKind,
    presetTarget: string,
    presetCat: string
  ) => {
    try {
      await api.createLauncherItem({
        workspaceId: "all",
        name: presetName,
        kind: presetKind,
        target: presetTarget,
        category: presetCat,
        pinned: true,
      });
      await Promise.all([load(), refreshActivity()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (
        !scopeAll &&
        item.workspaceId !== "all" &&
        item.workspaceId !== activeWorkspaceId
      ) {
        return false;
      }
      if (kindFilter !== "all" && item.kind !== kindFilter) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.target.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, scopeAll, activeWorkspaceId, kindFilter, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter shortcuts by name or path..."
            className="pl-9"
          />
        </div>
        <Select
          aria-label="Filter by type"
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value)}
          className="w-36"
        >
          <option value="all">All types</option>
          <option value="app">Apps</option>
          <option value="folder">Folders</option>
          <option value="file">Files</option>
          <option value="url">URLs</option>
        </Select>
        <Button
          size="sm"
          variant={scopeAll ? "primary" : "secondary"}
          onClick={() => setScopeAll((s) => !s)}
        >
          {scopeAll ? "All Workspaces" : "This Workspace"}
        </Button>
        <Button variant="primary" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Shortcut
        </Button>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-2 text-xs text-red-200">
          {errorMsg}
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Rocket className="h-5 w-5" />}
          title="No launcher shortcuts yet"
          description="Add your favorite Windows apps, project folders, files, or web tools to launch them in one click."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button variant="primary" onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Add Custom Shortcut
              </Button>
              {homeDir && (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      void addQuickPreset(
                        "Downloads",
                        "folder",
                        `${homeDir}\\Downloads`,
                        "Folders"
                      )
                    }
                  >
                    + Downloads Folder
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      void addQuickPreset("Notepad", "app", "notepad.exe", "Apps")
                    }
                  >
                    + Notepad
                  </Button>
                </>
              )}
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((item) => {
            const Icon = KIND_ICON[item.kind];
            return (
              <Card key={item.id}>
                <CardContent className="flex h-full flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-black/30 text-[var(--fd-accent)]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="truncate text-sm font-semibold text-zinc-100">
                            {item.name}
                          </h3>
                          <Badge variant="muted">{item.kind}</Badge>
                          <Badge variant="default">{item.category}</Badge>
                        </div>
                        <p
                          className="mt-1 truncate font-mono text-[11px] text-zinc-400"
                          title={item.target}
                        >
                          {item.target}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => void handleTogglePin(item)}
                        title={item.pinned ? "Unpin from Dashboard" : "Pin to Dashboard"}
                      >
                        {item.pinned ? (
                          <PinOff className="h-3.5 w-3.5 text-[var(--fd-accent)]" />
                        ) : (
                          <Pin className="h-3.5 w-3.5" />
                        )}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => openEdit(item)}
                        aria-label="Edit shortcut"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          if (confirmDestructive) setPendingDelete(item);
                          else void handleDelete(item);
                        }}
                        aria-label="Delete shortcut"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-zinc-500 hover:text-red-400" />
                      </Button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/[0.07] pt-2.5">
                    <span className="text-[11px] text-zinc-500">
                      {item.launchCount} launches
                    </span>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => void handleLaunch(item)}
                    >
                      <Play className="h-3.5 w-3.5" />
                      Launch
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? "Edit Shortcut" : "Add Shortcut"}
        description="Launch local Windows apps, folders, files, or URLs directly from FlowDeck."
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">Name</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. FlowDeck Folder"
                autoFocus
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">Type</label>
              <Select
                value={kind}
                onChange={(e) => setKind(e.target.value as LauncherKind)}
              >
                <option value="folder">Folder</option>
                <option value="app">Application (.exe or command)</option>
                <option value="file">File</option>
                <option value="url">Web URL</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">
              Target Path or URL
            </label>
            <Input
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder={
                kind === "url"
                  ? "https://github.com"
                  : kind === "app"
                    ? "notepad.exe or C:\\Path\\App.exe"
                    : "D:\\MyDEV\\FlowDeck"
              }
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">
                Category
              </label>
              <Input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="General, Dev, Media..."
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">
                Workspace Scope
              </label>
              <Select
                value={workspaceScope}
                onChange={(e) => setWorkspaceScope(e.target.value)}
              >
                <option value={activeWorkspaceId}>Current workspace</option>
                <option value="all">All workspaces</option>
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-zinc-300">
              Pin to Dashboard Quick Launch
            </span>
            <Switch
              checked={pinned}
              onCheckedChange={setPinned}
              ariaLabel="Pin to Dashboard"
            />
          </div>

          {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editing ? "Save Changes" : "Add Shortcut"}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) void handleDelete(pendingDelete);
        }}
        title="Delete shortcut?"
        description={`Remove "${pendingDelete?.name ?? ""}" from your launcher?`}
        confirmLabel="Delete"
      />
    </div>
  );
}

export const launcherModule: FlowDeckModule = {
  manifest: {
    id: "builtin.launcher",
    name: "App & Folder Launcher",
    version: "1.0.0",
    description:
      "One-click launcher for Windows applications, project folders, files, and URLs.",
    author: "FlowDeck",
    category: "Workflow Tools",
    source: "builtin",
    icon: "rocket",
    permissions: ["local_storage", "app_launch", "file_read"],
    defaultEnabled: true,
    defaultPinned: true,
    settingsSchema: [
      {
        key: "defaultScope",
        label: "Default Filter Scope",
        description: "Show shortcuts for the active workspace or all workspaces.",
        type: "select",
        defaultValue: "workspace",
        options: [
          { value: "workspace", label: "Active workspace + shared" },
          { value: "all", label: "All workspaces" },
        ],
      },
    ],
    commands: [
      {
        id: "add-shortcut",
        title: "Add new launcher shortcut",
        description: "Open the new app/folder shortcut dialog",
      },
    ],
  },
  Component: LauncherView,
};
