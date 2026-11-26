import {
  Lightbulb,
  NotebookPen,
  Pin,
  PinOff,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { Input, Select } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/PageHeader";
import { cn, formatRelativeDate } from "@/lib/cn";
import { api } from "@/lib/tauri";
import type { FlowDeckModule, ModuleComponentProps } from "@/modules/types";
import { useAppStore } from "@/stores/useAppStore";
import { useModulesStore } from "@/stores/useModulesStore";
import type { Note } from "@/types/core";

function QuickNotesView({
  activeCommand,
  onCommandHandled,
}: ModuleComponentProps) {
  const activeWorkspaceId = useAppStore((s) => s.settings.activeWorkspaceId);
  const confirmDestructive = useAppStore((s) => s.settings.confirmDestructive);
  const ideas = useAppStore((s) => s.ideas);
  const createIdea = useAppStore((s) => s.createIdea);
  const setActivePage = useAppStore((s) => s.setActivePage);
  const refreshActivity = useAppStore((s) => s.refreshActivity);
  const closeModule = useModulesStore((s) => s.closeModule);

  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tagsRaw, setTagsRaw] = useState("");
  const [linkedIdeaId, setLinkedIdeaId] = useState<string | null>(null);
  const [pinned, setPinned] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Note | null>(null);

  const load = useCallback(async (selectId?: string) => {
    const list = await api.listNotes();
    setNotes(list);
    if (selectId) {
      setSelectedId(selectId);
    } else if (list.length > 0) {
      setSelectedId((prev) =>
        prev && list.some((n) => n.id === prev) ? prev : list[0].id
      );
    } else {
      setSelectedId(null);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = useMemo(
    () => notes.find((n) => n.id === selectedId) ?? null,
    [notes, selectedId]
  );

  useEffect(() => {
    if (!selected) return;
    setTitle(selected.title);
    setContent(selected.content);
    setTagsRaw(selected.tags.join(", "));
    setLinkedIdeaId(selected.linkedIdeaId);
    setPinned(selected.pinned);
  }, [selected?.id]);

  const handleCreate = useCallback(async () => {
    const created = await api.createNote({
      workspaceId: activeWorkspaceId,
      title: "Untitled Note",
      content: "",
      tags: [],
      pinned: false,
      linkedIdeaId: null,
    });
    await Promise.all([load(created.id), refreshActivity()]);
  }, [activeWorkspaceId, load, refreshActivity]);

  useEffect(() => {
    if (!activeCommand) return;
    if (activeCommand === "new-note") {
      void handleCreate();
    }
    onCommandHandled();
  }, [activeCommand, handleCreate, onCommandHandled]);

  const saveCurrent = useCallback(
    async (
      overrides?: Partial<{
        title: string;
        content: string;
        tagsRaw: string;
        pinned: boolean;
        linkedIdeaId: string | null;
      }>
    ) => {
      if (!selected) return;
      const nextTitle = (overrides?.title ?? title).trim() || "Untitled Note";
      const nextContent = overrides?.content ?? content;
      const nextTags = (overrides?.tagsRaw ?? tagsRaw)
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const nextPinned = overrides?.pinned ?? pinned;
      const nextLinked =
        overrides && "linkedIdeaId" in overrides
          ? (overrides.linkedIdeaId ?? null)
          : linkedIdeaId;

      const updated = await api.updateNote({
        id: selected.id,
        title: nextTitle,
        content: nextContent,
        tags: nextTags,
        pinned: nextPinned,
        linkedIdeaId: nextLinked,
      });
      setNotes((prev) =>
        prev
          .map((n) => (n.id === updated.id ? updated : n))
          .sort((a, b) => Number(b.pinned) - Number(a.pinned))
      );
      setSavedNotice(`Saved ${new Date().toLocaleTimeString()}`);
    },
    [selected, title, content, tagsRaw, pinned, linkedIdeaId]
  );

  useEffect(() => {
    if (!selected) return;
    const sameTags = selected.tags.join(", ") === tagsRaw;
    if (
      title === selected.title &&
      content === selected.content &&
      sameTags &&
      pinned === selected.pinned &&
      linkedIdeaId === selected.linkedIdeaId
    ) {
      return;
    }
    const timer = setTimeout(() => {
      void saveCurrent();
    }, 450);
    return () => clearTimeout(timer);
  }, [selected, title, content, tagsRaw, pinned, linkedIdeaId, saveCurrent]);

  const handlePromoteToIdea = async () => {
    if (!selected) return;
    const createdIdea = await createIdea({
      title: title.trim() || "Untitled Idea",
      description: content.trim(),
      category: "General",
      status: "idea",
    });
    setLinkedIdeaId(createdIdea.id);
    await saveCurrent({ linkedIdeaId: createdIdea.id });
    setSavedNotice("Promoted to Ideas Vault and linked.");
  };

  const handleDelete = async (note: Note) => {
    await api.deleteNote(note.id);
    await Promise.all([load(), refreshActivity()]);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [notes, search]);

  const linkedIdea = ideas.find((i) => i.id === linkedIdeaId);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
      <Card className="flex flex-col">
        <CardContent className="flex h-full flex-col gap-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notes..."
                className="h-8 pl-8 text-xs"
              />
            </div>
            <Button
              size="icon"
              variant="primary"
              onClick={() => void handleCreate()}
              title="New Note"
              aria-label="Create note"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          <div className="max-h-[460px] flex-1 space-y-1.5 overflow-y-auto pr-0.5">
            {filtered.length === 0 ? (
              <p className="py-8 text-center text-xs text-zinc-500">
                No notes yet.
              </p>
            ) : (
              filtered.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => setSelectedId(note.id)}
                  className={cn(
                    "w-full rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer",
                    note.id === selectedId
                      ? "border-[var(--fd-accent-border)] bg-[var(--fd-accent-soft)]"
                      : "border-white/[0.06] bg-black/20 hover:border-white/[0.12] hover:bg-white/[0.04]"
                  )}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="truncate text-xs font-semibold text-zinc-100">
                      {note.title}
                    </span>
                    {note.pinned && (
                      <Pin className="h-3 w-3 shrink-0 text-[var(--fd-accent)]" />
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-zinc-400">
                    {note.content || "Empty note"}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] text-zinc-500">
                    <span>{formatRelativeDate(note.updatedAt)}</span>
                    {note.linkedIdeaId && (
                      <span className="text-[var(--fd-accent)]">
                        Linked Idea
                      </span>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {!selected ? (
        <EmptyState
          icon={<NotebookPen className="h-5 w-5" />}
          title="No note selected"
          description="Create a quick note to capture thoughts, project context, or ideas you can promote directly to the Ideas Vault."
          action={
            <Button variant="primary" onClick={() => void handleCreate()}>
              <Plus className="h-4 w-4" />
              New Quick Note
            </Button>
          }
        />
      ) : (
        <Card>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Note title..."
                className="flex-1 text-base font-semibold"
              />
              <div className="flex items-center gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    const next = !pinned;
                    setPinned(next);
                    void saveCurrent({ pinned: next });
                  }}
                  title={pinned ? "Unpin note" : "Pin note"}
                >
                  {pinned ? (
                    <PinOff className="h-4 w-4 text-[var(--fd-accent)]" />
                  ) : (
                    <Pin className="h-4 w-4" />
                  )}
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    if (confirmDestructive) setPendingDelete(selected);
                    else void handleDelete(selected);
                  }}
                  aria-label="Delete note"
                >
                  <Trash2 className="h-4 w-4 text-zinc-500 hover:text-red-400" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Input
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder="Tags (comma-separated, e.g. dev, vfx)"
                className="h-8 text-xs"
              />
              <Select
                aria-label="Link to Ideas Vault item"
                value={linkedIdeaId ?? ""}
                onChange={(e) => {
                  const val = e.target.value || null;
                  setLinkedIdeaId(val);
                  void saveCurrent({ linkedIdeaId: val });
                }}
                className="h-8 text-xs"
              >
                <option value="" className="bg-zinc-900">
                  No linked Idea
                </option>
                {ideas.map((idea) => (
                  <option key={idea.id} value={idea.id} className="bg-zinc-900">
                    Idea: {idea.title}
                  </option>
                ))}
              </Select>
            </div>

            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your note here... Changes auto-save to SQLite."
              className="min-h-[320px] w-full resize-y rounded-xl border border-white/[0.08] bg-black/25 p-3.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:border-[var(--fd-accent-border)] focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
              <div className="flex items-center gap-2">
                {linkedIdea ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      closeModule();
                      setActivePage("ideas-vault");
                    }}
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-[var(--fd-accent)]" />
                    View Linked Idea: {linkedIdea.title}
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => void handlePromoteToIdea()}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Promote to Ideas Vault
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {selected.tags.map((tag) => (
                  <Badge key={tag} variant="muted">
                    #{tag}
                  </Badge>
                ))}
                {savedNotice && (
                  <span className="text-[11px] text-zinc-500">
                    {savedNotice}
                  </span>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) void handleDelete(pendingDelete);
        }}
        title="Delete note?"
        description={`"${pendingDelete?.title ?? ""}" will be permanently removed.`}
        confirmLabel="Delete"
      />
    </div>
  );
}

export const quickNotesModule: FlowDeckModule = {
  manifest: {
    id: "builtin.quick-notes",
    name: "Quick Notes",
    version: "1.0.0",
    description:
      "Local multi-note workspace with tags, pinning, auto-save, and direct Ideas Vault linking.",
    author: "FlowDeck",
    category: "Productivity",
    source: "builtin",
    icon: "notebook",
    permissions: ["local_storage"],
    defaultEnabled: true,
    defaultPinned: true,
    settingsSchema: [],
    commands: [
      {
        id: "new-note",
        title: "Create new quick note",
        description: "Add a blank note in Quick Notes",
      },
    ],
  },
  Component: QuickNotesView,
};
