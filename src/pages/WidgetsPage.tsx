import {
  Code2,
  LayoutGrid,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { ConfirmDialog, Dialog } from "@/components/ui/Dialog";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/stores/useAppStore";
import { useToastStore } from "@/stores/useToastStore";
import { useWidgetsStore } from "@/stores/useWidgetsStore";
import type { CustomWidget } from "@/types/core";
import {
  BUILTIN_WIDGETS,
  STARTER_CUSTOM_WIDGET_HTML,
  type BuiltInWidgetMeta,
} from "@/widgets/registry";

export function WidgetsPage() {
  const activeWorkspaceId = useAppStore((s) => s.settings.activeWorkspaceId);
  const workspaces = useAppStore((s) => s.workspaces);
  const setActivePage = useAppStore((s) => s.setActivePage);
  const confirmDestructive = useAppStore((s) => s.settings.confirmDestructive);
  const pushToast = useToastStore((s) => s.push);

  const customWidgets = useWidgetsStore((s) => s.customWidgets);
  const loadCustomWidgets = useWidgetsStore((s) => s.loadCustomWidgets);
  const addWidgetToBoard = useWidgetsStore((s) => s.addWidgetToBoard);
  const createCustomWidget = useWidgetsStore((s) => s.createCustomWidget);
  const updateCustomWidget = useWidgetsStore((s) => s.updateCustomWidget);
  const deleteCustomWidget = useWidgetsStore((s) => s.deleteCustomWidget);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CustomWidget | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [widgetCat, setWidgetCat] = useState("Custom");
  const [defaultSpan, setDefaultSpan] = useState<1 | 2>(1);
  const [html, setHtml] = useState(STARTER_CUSTOM_WIDGET_HTML);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CustomWidget | null>(null);

  useEffect(() => {
    void loadCustomWidgets();
  }, [loadCustomWidgets]);

  const activeWsName =
    workspaces.find((w) => w.id === activeWorkspaceId)?.name ?? "Board";

  const filteredBuiltIn = useMemo(() => {
    const q = search.trim().toLowerCase();
    return BUILTIN_WIDGETS.filter((w) => {
      if (category !== "all" && w.category !== category) return false;
      if (
        q &&
        !w.name.toLowerCase().includes(q) &&
        !w.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [search, category]);

  const handleAddBuiltIn = async (meta: BuiltInWidgetMeta) => {
    await addWidgetToBoard({
      workspaceId: activeWorkspaceId,
      widgetType: meta.type,
      title: meta.name,
      span: meta.defaultSpan,
      accent: meta.defaultAccent,
      config: meta.defaultConfig,
    });
    pushToast(`Added "${meta.name}" to ${activeWsName}`, "success");
  };

  const handleAddCustom = async (cw: CustomWidget) => {
    await addWidgetToBoard({
      workspaceId: activeWorkspaceId,
      widgetType: `custom.${cw.id}`,
      title: cw.name,
      span: cw.defaultSpan,
      accent: "default",
      config: {},
    });
    pushToast(`Added "${cw.name}" to ${activeWsName}`, "success");
  };

  const openCreateCustom = () => {
    setEditing(null);
    setName("My Mini Widget");
    setDescription("Custom interactive glass widget");
    setWidgetCat("Custom");
    setDefaultSpan(1);
    setHtml(STARTER_CUSTOM_WIDGET_HTML);
    setError(null);
    setDialogOpen(true);
  };

  const openEditCustom = (cw: CustomWidget) => {
    setEditing(cw);
    setName(cw.name);
    setDescription(cw.description);
    setWidgetCat(cw.category);
    setDefaultSpan(cw.defaultSpan === 2 ? 2 : 1);
    setHtml(cw.html);
    setError(null);
    setDialogOpen(true);
  };

  const handleSaveCustom = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (editing) {
        await updateCustomWidget({
          id: editing.id,
          name,
          description,
          category: widgetCat,
          html,
          defaultSpan,
        });
        pushToast(`Updated custom widget "${name}"`, "success");
      } else {
        await createCustomWidget({
          name,
          description,
          category: widgetCat,
          html,
          defaultSpan,
        });
        pushToast(`Created custom widget "${name}"`, "success");
      }
      setDialogOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Widgets"
        description={`Browse ready-to-use widgets or build your own custom HTML/JS widgets to pin on "${activeWsName}".`}
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setActivePage("dashboard")}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Open Board
            </Button>
            <Button size="sm" variant="primary" onClick={openCreateCustom}>
              <Plus className="h-3.5 w-3.5" />
              Create Custom Widget
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search widgets..."
            className="pl-9"
          />
        </div>
        <Select
          aria-label="Filter widgets by category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="w-40"
        >
          <option value="all" className="bg-zinc-900">
            All categories
          </option>
          <option value="Focus" className="bg-zinc-900">
            Focus
          </option>
          <option value="Productivity" className="bg-zinc-900">
            Productivity
          </option>
          <option value="Launcher" className="bg-zinc-900">
            Launcher
          </option>
          <option value="System" className="bg-zinc-900">
            System
          </option>
        </Select>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            My Custom Widgets
          </h2>
          <span className="text-xs text-zinc-500">
            {customWidgets.length} created
          </span>
        </div>

        {customWidgets.length === 0 ? (
          <div className="fd-glass-well flex flex-wrap items-center justify-between gap-3 rounded-2xl border-dashed px-5 py-5 text-xs text-zinc-400">
            <span>
              Build personal mini-widgets (trackers, counters, embeds, tools) with HTML, CSS & JS — they run safely sandboxed on your Board.
            </span>
            <Button size="sm" variant="secondary" onClick={openCreateCustom}>
              <Sparkles className="h-3.5 w-3.5" />
              New Custom Widget
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {customWidgets.map((cw) => (
              <Card key={cw.id}>
                <CardContent className="flex h-full flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Code2 className="h-4 w-4 text-[var(--fd-accent)]" />
                        <h3 className="text-sm font-semibold text-zinc-100">
                          {cw.name}
                        </h3>
                      </div>
                      <Badge variant="accent">{cw.category}</Badge>
                    </div>
                    <p className="mt-1.5 text-xs text-zinc-400">
                      {cw.description || "Custom HTML/JS widget"}
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/[0.08] pt-2.5">
                    <div className="flex items-center gap-0.5">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => openEditCustom(cw)}
                        aria-label="Edit custom widget"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          if (confirmDestructive) setPendingDelete(cw);
                          else void deleteCustomWidget(cw.id);
                        }}
                        aria-label="Delete custom widget"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-zinc-500 hover:text-red-400" />
                      </Button>
                    </div>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => void handleAddCustom(cw)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add to Board
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Ready-to-Use Built-in Widgets
          </h2>
          <span className="text-xs text-zinc-500">
            {filteredBuiltIn.length} available
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filteredBuiltIn.map((meta) => {
            const Icon = meta.icon;
            return (
              <Card key={meta.type}>
                <CardContent className="flex h-full flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.09] bg-black/30 text-[var(--fd-accent)]">
                          <Icon className="h-4 w-4" />
                        </div>
                        <h3 className="text-sm font-semibold text-zinc-100">
                          {meta.name}
                        </h3>
                      </div>
                      <Badge variant="muted">{meta.category}</Badge>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                      {meta.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/[0.08] pt-2.5">
                    <span className="text-[11px] text-zinc-500">
                      {meta.defaultSpan === 2 ? "Wide (2 cols)" : "Compact (1 col)"}
                    </span>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => void handleAddBuiltIn(meta)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add to Board
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? "Edit Custom Widget" : "Create Custom Widget"}
        description="Author a sandboxed HTML/CSS/JS widget. Persist state via window.parent.postMessage({ type: 'flowdeck:widget-save', config })."
      >
        <form
          onSubmit={(e) => void handleSaveCustom(e)}
          className="max-h-[72vh] space-y-3.5 overflow-y-auto pr-1"
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">Name</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">
                Default Width
              </label>
              <Select
                value={String(defaultSpan)}
                onChange={(e) =>
                  setDefaultSpan(e.target.value === "2" ? 2 : 1)
                }
              >
                <option value="1" className="bg-zinc-900">
                  1 Column (Compact)
                </option>
                <option value="2" className="bg-zinc-900">
                  2 Columns (Wide)
                </option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">
                Description
              </label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">
                Category
              </label>
              <Input
                value={widgetCat}
                onChange={(e) => setWidgetCat(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">
              Widget HTML / CSS / JS
            </label>
            <Textarea
              value={html}
              onChange={(e) => setHtml(e.target.value)}
              className="min-h-[240px] font-mono text-xs"
            />
          </div>

          {error && <p className="text-xs text-red-300">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editing ? "Save Widget" : "Create Widget"}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) void deleteCustomWidget(pendingDelete.id);
        }}
        title="Delete custom widget?"
        description={`"${pendingDelete?.name ?? ""}" and all instances on your boards will be removed.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
