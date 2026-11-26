import { Check, FolderKanban, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { ConfirmDialog, Dialog } from "@/components/ui/Dialog";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/stores/useAppStore";
import type { AccentColor, Workspace } from "@/types/core";

const COLOR_DOT: Record<AccentColor, string> = {
  sky: "bg-sky-400",
  emerald: "bg-emerald-400",
  amber: "bg-amber-400",
  violet: "bg-violet-400",
};

export function WorkspacesPage() {
  const workspaces = useAppStore((s) => s.workspaces);
  const activeWorkspaceId = useAppStore((s) => s.settings.activeWorkspaceId);
  const confirmDestructive = useAppStore((s) => s.settings.confirmDestructive);
  const switchWorkspace = useAppStore((s) => s.switchWorkspace);
  const createWorkspace = useAppStore((s) => s.createWorkspace);
  const updateWorkspace = useAppStore((s) => s.updateWorkspace);
  const deleteWorkspace = useAppStore((s) => s.deleteWorkspace);
  const setActivePage = useAppStore((s) => s.setActivePage);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Workspace | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState<AccentColor>("sky");
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Workspace | null>(null);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setColor("sky");
    setError(null);
    setDialogOpen(true);
  };

  const openEdit = (ws: Workspace) => {
    setEditing(ws);
    setName(ws.name);
    setDescription(ws.description);
    setColor(ws.color);
    setError(null);
    setDialogOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Workspace name is required.");
      return;
    }
    setError(null);
    try {
      if (editing) {
        await updateWorkspace({
          id: editing.id,
          name: name.trim(),
          description: description.trim(),
          color,
        });
      } else {
        await createWorkspace({
          name: name.trim(),
          description: description.trim(),
          color,
        });
      }
      setDialogOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const requestDelete = (ws: Workspace) => {
    if (confirmDestructive) {
      setPendingDelete(ws);
    } else {
      void deleteWorkspace(ws.id);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Workspaces"
        description="Separate environments for different areas of your work. Each workspace keeps its own dashboard layout."
        actions={
          <Button variant="primary" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            New Workspace
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {workspaces.map((ws) => {
          const isActive = ws.id === activeWorkspaceId;
          return (
            <Card
              key={ws.id}
              className={
                isActive ? "border-[var(--fd-accent-border)]" : undefined
              }
            >
              <CardContent className="flex h-full flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${COLOR_DOT[ws.color]}`}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-zinc-100">
                          {ws.name}
                        </h3>
                        {isActive && <Badge variant="accent">Active</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-zinc-400">
                        {ws.description || "No description"}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => openEdit(ws)}
                      aria-label={`Edit ${ws.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      disabled={workspaces.length <= 1}
                      onClick={() => requestDelete(ws)}
                      aria-label={`Delete ${ws.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-zinc-500 hover:text-red-400" />
                    </Button>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-zinc-800/70 pt-3">
                  {isActive ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setActivePage("dashboard")}
                    >
                      <FolderKanban className="h-3.5 w-3.5" />
                      Open Dashboard
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={async () => {
                        await switchWorkspace(ws.id);
                        setActivePage("dashboard");
                      }}
                    >
                      <Check className="h-3.5 w-3.5" />
                      Switch & Open
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? "Edit Workspace" : "Create Workspace"}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300">Name</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. GameVFXDB, Freelance, Media"
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300">
              Description
            </label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short context for this workspace..."
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300">
              Indicator Color
            </label>
            <Select
              value={color}
              onChange={(e) => setColor(e.target.value as AccentColor)}
            >
              <option value="sky">Sky</option>
              <option value="emerald">Emerald</option>
              <option value="amber">Amber</option>
              <option value="violet">Violet</option>
            </Select>
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editing ? "Save Changes" : "Create"}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) void deleteWorkspace(pendingDelete.id);
        }}
        title="Delete workspace?"
        description={`"${pendingDelete?.name ?? ""}" and its custom dashboard layout will be removed.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
