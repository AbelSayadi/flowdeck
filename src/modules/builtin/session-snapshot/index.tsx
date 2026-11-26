import { Layers, Pencil, Play, Plus, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { ConfirmDialog, Dialog } from "@/components/ui/Dialog";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/PageHeader";
import { formatRelativeDate } from "@/lib/cn";
import { api } from "@/lib/tauri";
import type { FlowDeckModule, ModuleComponentProps } from "@/modules/types";
import { useAppStore } from "@/stores/useAppStore";
import type {
  LauncherItem,
  LauncherKind,
  SessionSnapshot,
  SessionTarget,
} from "@/types/core";

function SessionSnapshotView({
  activeCommand,
  onCommandHandled,
}: ModuleComponentProps) {
  const activeWorkspaceId = useAppStore((s) => s.settings.activeWorkspaceId);
  const confirmDestructive = useAppStore((s) => s.settings.confirmDestructive);
  const refreshActivity = useAppStore((s) => s.refreshActivity);

  const [sessions, setSessions] = useState<SessionSnapshot[]>([]);
  const [launcherItems, setLauncherItems] = useState<LauncherItem[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SessionSnapshot | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [targets, setTargets] = useState<SessionTarget[]>([]);
  const [newLabel, setNewLabel] = useState("");
  const [newKind, setNewKind] = useState<LauncherKind>("folder");
  const [newTarget, setNewTarget] = useState("");
  const [pendingDelete, setPendingDelete] = useState<SessionSnapshot | null>(
    null
  );

  const load = useCallback(async () => {
    const [sessList, lnkList] = await Promise.all([
      api.listSessions(),
      api.listLauncherItems(),
    ]);
    setSessions(sessList);
    setLauncherItems(lnkList);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = useCallback(() => {
    setEditing(null);
    setName("");
    setDescription("");
    setTargets([]);
    setNewLabel("");
    setNewKind("folder");
    setNewTarget("");
    setErrorMsg(null);
    setDialogOpen(true);
  }, []);

  useEffect(() => {
    if (!activeCommand) return;
    if (activeCommand === "new-session") openCreate();
    onCommandHandled();
  }, [activeCommand, openCreate, onCommandHandled]);

  const openEdit = (session: SessionSnapshot) => {
    setEditing(session);
    setName(session.name);
    setDescription(session.description);
    setTargets(session.targets);
    setNewLabel("");
    setNewTarget("");
    setErrorMsg(null);
    setDialogOpen(true);
  };

  const addTargetRow = () => {
    if (!newLabel.trim() || !newTarget.trim()) return;
    setTargets((prev) => [
      ...prev,
      { label: newLabel.trim(), kind: newKind, target: newTarget.trim() },
    ]);
    setNewLabel("");
    setNewTarget("");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      if (editing) {
        await api.updateSession({
          id: editing.id,
          name,
          description,
          targets,
        });
      } else {
        await api.createSession({
          workspaceId: activeWorkspaceId,
          name,
          description,
          targets,
        });
      }
      setDialogOpen(false);
      await Promise.all([load(), refreshActivity()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleRestore = async (session: SessionSnapshot) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const errors = await api.restoreSession(session.id);
      if (errors.length > 0) {
        setErrorMsg(`Restored with warnings: ${errors.join(" | ")}`);
      } else {
        setStatusMsg(
          `Restored "${session.name}" (${session.targets.length} targets launched).`
        );
      }
      await Promise.all([load(), refreshActivity()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDelete = async (session: SessionSnapshot) => {
    await api.deleteSession(session.id);
    await Promise.all([load(), refreshActivity()]);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-zinc-400">
          Bundle folders, apps, files, and URLs into one-click workspace sessions.
        </p>
        <Button variant="primary" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New Session Snapshot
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

      {sessions.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-5 w-5" />}
          title="No session snapshots saved"
          description="Create a snapshot of the folders, apps, and pages you open together for a project or daily routine."
          action={
            <Button variant="primary" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Create First Session
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {sessions.map((session) => (
            <Card key={session.id}>
              <CardContent className="flex h-full flex-col justify-between gap-3">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-100">
                        {session.name}
                      </h3>
                      {session.description && (
                        <p className="mt-0.5 text-xs text-zinc-400">
                          {session.description}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => openEdit(session)}
                        aria-label="Edit session"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          if (confirmDestructive) setPendingDelete(session);
                          else void handleDelete(session);
                        }}
                        aria-label="Delete session"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-zinc-500 hover:text-red-400" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    {session.targets.map((t, idx) => (
                      <div
                        key={`${t.target}-${idx}`}
                        className="fd-glass-well flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs"
                      >
                        <span className="truncate font-medium text-zinc-200">
                          {t.label}
                        </span>
                        <Badge variant="muted">{t.kind}</Badge>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-white/[0.07] pt-2.5">
                  <span className="text-[11px] text-zinc-500">
                    {session.lastRestoredAt
                      ? `Restored ${formatRelativeDate(session.lastRestoredAt)}`
                      : "Never restored"}
                  </span>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => void handleRestore(session)}
                  >
                    <Play className="h-3.5 w-3.5" />
                    Restore Session ({session.targets.length})
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? "Edit Session Snapshot" : "New Session Snapshot"}
        description="Define the folders, apps, files, and URLs to launch together."
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">
              Session Name
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. FlowDeck Dev Session"
              autoFocus
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">
              Description
            </label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional notes..."
              className="min-h-[64px]"
            />
          </div>

          <div className="space-y-2 border-t border-white/[0.08] pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-300">
                Targets ({targets.length})
              </span>
              {launcherItems.length > 0 && (
                <select
                  aria-label="Import from launcher"
                  defaultValue=""
                  onChange={(e) => {
                    const picked = launcherItems.find(
                      (i) => i.id === e.target.value
                    );
                    if (picked) {
                      setTargets((prev) => [
                        ...prev,
                        {
                          label: picked.name,
                          kind: picked.kind,
                          target: picked.target,
                        },
                      ]);
                    }
                    e.target.value = "";
                  }}
                  className="h-7 rounded-lg border border-white/[0.10] bg-black/30 px-2 text-[11px] text-zinc-300"
                >
                  <option value="" disabled>
                    + Import from Launcher
                  </option>
                  {launcherItems.map((i) => (
                    <option key={i.id} value={i.id} className="bg-zinc-900">
                      {i.name} ({i.kind})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {targets.length > 0 && (
              <div className="max-h-32 space-y-1 overflow-y-auto">
                {targets.map((t, idx) => (
                  <div
                    key={`${t.label}-${idx}`}
                    className="fd-glass-well flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs"
                  >
                    <span className="truncate text-zinc-200">
                      {t.label}{" "}
                      <span className="font-mono text-[10px] text-zinc-500">
                        ({t.target})
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setTargets((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-zinc-500 hover:text-red-400 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-[1fr_92px] gap-2">
              <Input
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Label (e.g. Project Folder)"
              />
              <Select
                value={newKind}
                onChange={(e) => setNewKind(e.target.value as LauncherKind)}
              >
                <option value="folder">Folder</option>
                <option value="app">App</option>
                <option value="file">File</option>
                <option value="url">URL</option>
              </Select>
            </div>
            <div className="flex gap-2">
              <Input
                value={newTarget}
                onChange={(e) => setNewTarget(e.target.value)}
                placeholder="Path or https:// URL"
              />
              <Button variant="secondary" onClick={addTargetRow}>
                Add
              </Button>
            </div>
          </div>

          {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editing ? "Save Session" : "Create Session"}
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
        title="Delete session snapshot?"
        description={`Remove "${pendingDelete?.name ?? ""}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}

export const sessionSnapshotModule: FlowDeckModule = {
  manifest: {
    id: "builtin.session-snapshot",
    name: "Session Snapshot",
    version: "1.0.0",
    description:
      "Save multi-target workspace sessions (folders, apps, files, URLs) and restore them in one click.",
    author: "FlowDeck",
    category: "Workflow Tools",
    source: "builtin",
    icon: "layers",
    permissions: ["local_storage", "app_launch", "file_read"],
    defaultEnabled: true,
    defaultPinned: true,
    settingsSchema: [],
    commands: [
      {
        id: "new-session",
        title: "Create new session snapshot",
        description: "Bundle folders, apps, and URLs into a restorable session",
      },
    ],
  },
  Component: SessionSnapshotView,
};
