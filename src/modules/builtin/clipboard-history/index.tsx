import {
  Check,
  ClipboardList,
  Copy,
  Pin,
  PinOff,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/PageHeader";
import { formatRelativeDate } from "@/lib/cn";
import { api } from "@/lib/tauri";
import type { FlowDeckModule, ModuleComponentProps } from "@/modules/types";
import type { ClipboardEntry } from "@/types/core";

function ClipboardHistoryView(_props: ModuleComponentProps) {
  const [entries, setEntries] = useState<ClipboardEntry[]>([]);
  const [search, setSearch] = useState("");
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const load = useCallback(async () => {
    const list = await api.listClipboardHistory(150);
    setEntries(list);
  }, []);

  useEffect(() => {
    void load();
    const id = setInterval(() => void load(), 2500);
    return () => clearInterval(id);
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (pinnedOnly && !e.pinned) return false;
      if (q && !e.content.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [entries, search, pinnedOnly]);

  const handleCopy = async (id: string) => {
    await api.copyClipboardEntry(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1400);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search copied text snippets..."
            className="pl-9"
          />
        </div>
        <Button
          size="sm"
          variant={pinnedOnly ? "primary" : "secondary"}
          onClick={() => setPinnedOnly((p) => !p)}
        >
          <Pin className="h-3.5 w-3.5" />
          Pinned Only
        </Button>
        <Button size="sm" variant="secondary" onClick={() => void load()}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
        <Button
          size="sm"
          variant="danger"
          disabled={entries.length === 0}
          onClick={() => setConfirmClear(true)}
        >
          <Trash2 className="h-3.5 w-3.5" />
          Clear Unpinned
        </Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-5 w-5" />}
          title="No clipboard history yet"
          description="Copy any text anywhere in Windows — FlowDeck automatically captures it locally even while minimized in the System Tray."
        />
      ) : (
        <Card className="divide-y divide-white/[0.07] overflow-hidden">
          {filtered.map((entry) => (
            <div
              key={entry.id}
              className="flex items-start justify-between gap-3 px-4 py-3 text-xs hover:bg-white/[0.03]"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <pre className="max-h-24 overflow-hidden whitespace-pre-wrap break-words font-mono text-xs text-zinc-200">
                  {entry.content}
                </pre>
                <div className="flex items-center gap-2 text-[10px] text-zinc-500">
                  <span>{formatRelativeDate(entry.createdAt)}</span>
                  <span>· {entry.content.length} chars</span>
                  {entry.pinned && <Badge variant="accent">Pinned</Badge>}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => void handleCopy(entry.id)}
                >
                  {copiedId === entry.id ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedId === entry.id ? "Copied" : "Copy"}
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={async () => {
                    await api.toggleClipboardPin(entry.id, !entry.pinned);
                    await load();
                  }}
                  title={entry.pinned ? "Unpin" : "Pin snippet"}
                >
                  {entry.pinned ? (
                    <PinOff className="h-3.5 w-3.5 text-[var(--fd-accent)]" />
                  ) : (
                    <Pin className="h-3.5 w-3.5" />
                  )}
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={async () => {
                    await api.deleteClipboardEntry(entry.id);
                    await load();
                  }}
                  aria-label="Delete clipboard entry"
                >
                  <Trash2 className="h-3.5 w-3.5 text-zinc-500 hover:text-red-400" />
                </Button>
              </div>
            </div>
          ))}
        </Card>
      )}

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={async () => {
          await api.clearClipboardHistory(true);
          await load();
        }}
        title="Clear unpinned clipboard history?"
        description="Pinned snippets will be kept. All other clipboard entries will be deleted."
        confirmLabel="Clear Unpinned"
      />
    </div>
  );
}

export const clipboardHistoryModule: FlowDeckModule = {
  manifest: {
    id: "builtin.clipboard-history",
    name: "Clipboard History",
    version: "1.0.0",
    description:
      "Background local clipboard history watcher with instant search, pinning, and one-click re-copy.",
    author: "FlowDeck",
    category: "Productivity",
    source: "builtin",
    icon: "clipboard",
    permissions: ["local_storage", "clipboard"],
    defaultEnabled: true,
    defaultPinned: true,
    settingsSchema: [],
    commands: [],
  },
  Component: ClipboardHistoryView,
};
