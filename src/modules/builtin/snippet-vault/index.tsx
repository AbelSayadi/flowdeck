import { Check, Copy, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import type { FlowDeckModule, ModuleComponentProps } from "@/modules/types";
import { useToastStore } from "@/stores/useToastStore";

interface SnippetItem {
  id: string;
  title: string;
  category: string;
  body: string;
}

const DEFAULT_SNIPPETS: SnippetItem[] = [
  {
    id: "snip-git-clean",
    title: "Git Undo Last Commit (Keep Changes)",
    category: "Terminal",
    body: "git reset --soft HEAD~1",
  },
  {
    id: "snip-ai-review",
    title: "AI Code Review Prompt",
    category: "AI Prompt",
    body: "Review {{file}} for bugs, edge cases, and performance bottlenecks. Keep suggestions concise.",
  },
];

function extractVars(body: string): string[] {
  const matches = body.matchAll(/\{\{([a-zA-Z0-9_-]+)\}\}/g);
  return Array.from(new Set(Array.from(matches, (m) => m[1])));
}

function SnippetVaultView({ settings, updateSettings }: ModuleComponentProps) {
  const pushToast = useToastStore((s) => s.push);
  const snippets = Array.isArray(settings.items)
    ? (settings.items as SnippetItem[])
    : DEFAULT_SNIPPETS;

  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Terminal");
  const [body, setBody] = useState("");
  const [varValues, setVarValues] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return snippets;
    return snippets.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.body.toLowerCase().includes(q)
    );
  }, [snippets, query]);

  const addSnippet = async () => {
    if (!title.trim() || !body.trim()) return;
    const next: SnippetItem[] = [
      {
        id: `snip-${Date.now()}`,
        title: title.trim(),
        category: category.trim() || "General",
        body: body.trim(),
      },
      ...snippets,
    ];
    await updateSettings({ items: next });
    setTitle("");
    setBody("");
    pushToast("Snippet saved to vault", "success");
  };

  const removeSnippet = async (id: string) => {
    await updateSettings({ items: snippets.filter((s) => s.id !== id) });
  };

  const copyRendered = async (item: SnippetItem) => {
    let rendered = item.body;
    for (const v of extractVars(item.body)) {
      const val = varValues[`${item.id}:${v}`] ?? "";
      if (val) {
        rendered = rendered.replaceAll(`{{${v}}}`, val);
      }
    }
    await navigator.clipboard.writeText(rendered);
    setCopiedId(item.id);
    pushToast(`Copied "${item.title}"`, "success");
    window.setTimeout(() => setCopiedId(null), 1300);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-2.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_140px]">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Snippet title (e.g. Deploy Script or Prompt)..."
              className="h-8 text-xs"
            />
            <Input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Category"
              className="h-8 text-xs"
            />
          </div>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            placeholder="Paste command, code, or AI prompt... Use {{variable}} for quick fill-in fields."
            className="w-full rounded-xl border border-white/[0.08] bg-black/25 p-2.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[var(--fd-accent-border)] focus:outline-none"
          />
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="primary"
              disabled={!title.trim() || !body.trim()}
              onClick={() => void addSnippet()}
            >
              <Plus className="h-3.5 w-3.5" />
              Save Snippet
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-500" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search snippets and prompts..."
              className="h-8 pl-8 text-xs"
            />
          </div>

          <div className="space-y-2">
            {filtered.map((item) => {
              const vars = extractVars(item.body);
              return (
                <div
                  key={item.id}
                  className="fd-glass-well space-y-2 rounded-xl p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-zinc-100">
                        {item.title}
                      </span>
                      <Badge variant="muted">{item.category}</Badge>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void copyRendered(item)}
                      >
                        {copiedId === item.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedId === item.id ? "Copied" : "Copy"}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => void removeSnippet(item.id)}
                        aria-label="Delete snippet"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-zinc-500 hover:text-red-400" />
                      </Button>
                    </div>
                  </div>
                  <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-black/30 p-2 font-mono text-[11px] text-zinc-300">
                    {item.body}
                  </pre>
                  {vars.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {vars.map((v) => (
                        <Input
                          key={v}
                          value={varValues[`${item.id}:${v}`] ?? ""}
                          onChange={(e) =>
                            setVarValues((prev) => ({
                              ...prev,
                              [`${item.id}:${v}`]: e.target.value,
                            }))
                          }
                          placeholder={`{{${v}}}`}
                          className="h-7 w-40 font-mono text-[11px]"
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export const snippetVaultModule: FlowDeckModule = {
  manifest: {
    id: "builtin.snippet-vault",
    name: "Snippet & Prompt Vault",
    version: "1.0.0",
    description:
      "Save reusable commands, code snippets, and AI prompts with {{variable}} fill-in and 1-click copy.",
    author: "FlowDeck",
    category: "Developer",
    source: "builtin",
    icon: "terminal",
    permissions: ["local_storage", "clipboard"],
    defaultEnabled: true,
    defaultPinned: true,
    settingsSchema: [],
    commands: [],
  },
  Component: SnippetVaultView,
};
