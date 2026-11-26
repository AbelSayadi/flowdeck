import {
  CheckSquare,
  Lightbulb,
  NotebookPen,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { ConfirmDialog, Dialog } from "@/components/ui/Dialog";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { EmptyState, PageHeader } from "@/components/ui/PageHeader";
import { formatRelativeDate } from "@/lib/cn";
import { api } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useModulesStore } from "@/stores/useModulesStore";
import type { Idea, IdeaStatus } from "@/types/core";

const STATUS_OPTIONS: { value: IdeaStatus; label: string }[] = [
  { value: "idea", label: "Idea" },
  { value: "planned", label: "Planned" },
  { value: "in_progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
];

const CATEGORY_PRESETS = [
  "General",
  "Productivity",
  "File Tools",
  "Media Tools",
  "Workflow Tools",
  "Development",
  "AI",
];

const STATUS_BADGE: Record<
  IdeaStatus,
  "muted" | "accent" | "warning" | "success"
> = {
  idea: "muted",
  planned: "accent",
  in_progress: "warning",
  completed: "success",
};

export function IdeasVaultPage() {
  const ideas = useAppStore((s) => s.ideas);
  const activeWorkspaceId = useAppStore((s) => s.settings.activeWorkspaceId);
  const confirmDestructive = useAppStore((s) => s.settings.confirmDestructive);
  const createIdea = useAppStore((s) => s.createIdea);
  const updateIdea = useAppStore((s) => s.updateIdea);
  const deleteIdea = useAppStore((s) => s.deleteIdea);
  const openModule = useModulesStore((s) => s.openModule);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Idea | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("General");
  const [status, setStatus] = useState<IdeaStatus>("idea");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<Idea | null>(null);

  const categories = useMemo(() => {
    const set = new Set(CATEGORY_PRESETS);
    for (const idea of ideas) set.add(idea.category);
    return Array.from(set);
  }, [ideas]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ideas.filter((idea) => {
      if (statusFilter === "dev_tasks" && !idea.isDevTask) return false;
      if (
        statusFilter !== "all" &&
        statusFilter !== "dev_tasks" &&
        idea.status !== statusFilter
      ) {
        return false;
      }
      if (categoryFilter !== "all" && idea.category !== categoryFilter) {
        return false;
      }
      if (
        q &&
        !idea.title.toLowerCase().includes(q) &&
        !idea.description.toLowerCase().includes(q) &&
        !idea.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [ideas, search, statusFilter, categoryFilter]);

  const openCreate = () => {
    setEditing(null);
    setTitle("");
    setDescription("");
    setCategory("General");
    setStatus("idea");
    setFormError(null);
    setDialogOpen(true);
  };

  const openEdit = (idea: Idea) => {
    setEditing(idea);
    setTitle(idea.title);
    setDescription(idea.description);
    setCategory(idea.category);
    setStatus(idea.status);
    setFormError(null);
    setDialogOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError("Please enter a title.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await updateIdea({
          id: editing.id,
          title: title.trim(),
          description: description.trim(),
          category: category.trim() || "General",
          status,
          isDevTask: editing.isDevTask,
        });
      } else {
        await createIdea({
          title: title.trim(),
          description: description.trim(),
          category: category.trim() || "General",
          status,
        });
      }
      setDialogOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const requestDelete = (idea: Idea) => {
    if (confirmDestructive) {
      setPendingDelete(idea);
    } else {
      void deleteIdea(idea.id);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Ideas Vault"
        description="Capture future module ideas, organize them by status, and promote them into development tasks."
        actions={
          <Button variant="primary" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Idea
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ideas..."
            className="pl-9"
          />
        </div>

        <Select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-40"
        >
          <option value="all">All statuses</option>
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
          <option value="dev_tasks">Dev Tasks Only</option>
        </Select>

        <Select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-44"
        >
          <option value="all">All categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Lightbulb className="h-5 w-5" />}
          title={
            ideas.length === 0 ? "Your Ideas Vault is empty" : "No matching ideas"
          }
          description={
            ideas.length === 0
              ? "Save ideas for future FlowDeck modules, tools, or workflows as they come up."
              : "Try adjusting your search or filter criteria."
          }
          action={
            ideas.length === 0 ? (
              <Button variant="primary" onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Capture First Idea
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((idea) => (
            <Card key={idea.id} className="flex flex-col justify-between">
              <CardContent className="flex h-full flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-zinc-100">
                      {idea.title}
                    </h3>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => openEdit(idea)}
                        title="Edit idea"
                        aria-label="Edit idea"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => requestDelete(idea)}
                        title="Delete idea"
                        aria-label="Delete idea"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-zinc-500 hover:text-red-400" />
                      </Button>
                    </div>
                  </div>

                  {idea.description && (
                    <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-zinc-400">
                      {idea.description}
                    </p>
                  )}
                </div>

                <div className="space-y-3 border-t border-zinc-800/70 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={STATUS_BADGE[idea.status]}>
                        {STATUS_OPTIONS.find((s) => s.value === idea.status)
                          ?.label ?? idea.status}
                      </Badge>
                      <Badge variant="muted">{idea.category}</Badge>
                      {idea.isDevTask && (
                        <Badge variant="accent">Dev Task</Badge>
                      )}
                    </div>
                    <span className="text-[11px] text-zinc-500">
                      {formatRelativeDate(idea.updatedAt)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <select
                      aria-label={`Change status for ${idea.title}`}
                      value={idea.status}
                      onChange={(e) =>
                        void updateIdea({
                          id: idea.id,
                          title: idea.title,
                          description: idea.description,
                          category: idea.category,
                          status: e.target.value as IdeaStatus,
                          isDevTask: idea.isDevTask,
                        })
                      }
                      className="h-7 rounded-md border border-zinc-800 bg-zinc-950 px-2 text-xs text-zinc-300 focus:border-[var(--fd-accent-border)] focus:outline-none cursor-pointer"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          await api.createNote({
                            workspaceId: activeWorkspaceId,
                            title: idea.title,
                            content: idea.description,
                            tags: [idea.category.toLowerCase()],
                            pinned: false,
                            linkedIdeaId: idea.id,
                          });
                          await openModule("builtin.quick-notes");
                        }}
                        title="Create linked Quick Note"
                      >
                        <NotebookPen className="h-3.5 w-3.5" />
                        Note
                      </Button>

                      <Button
                        size="sm"
                        variant={idea.isDevTask ? "primary" : "secondary"}
                        onClick={() =>
                          void updateIdea({
                            id: idea.id,
                            title: idea.title,
                            description: idea.description,
                            category: idea.category,
                            status:
                              !idea.isDevTask && idea.status === "idea"
                                ? "planned"
                                : idea.status,
                            isDevTask: !idea.isDevTask,
                          })
                        }
                      >
                        <CheckSquare className="h-3.5 w-3.5" />
                        {idea.isDevTask ? "Dev Task" : "Convert to Task"}
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? "Edit Idea" : "New Idea"}
        description="Stored locally in your FlowDeck SQLite database."
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300">Title</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Batch Image Converter Module"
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
              placeholder="What problem does this solve? Key capabilities or notes..."
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">
                Category
              </label>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">
                Status
              </label>
              <Select
                value={status}
                onChange={(e) => setStatus(e.target.value as IdeaStatus)}
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {formError && <p className="text-xs text-red-400">{formError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => setDialogOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? "Saving..." : editing ? "Save Changes" : "Add Idea"}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) void deleteIdea(pendingDelete.id);
        }}
        title="Delete idea?"
        description={`"${pendingDelete?.title ?? ""}" will be permanently removed from your local Ideas Vault.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
