import { History, RefreshCw, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { Select } from "@/components/ui/Input";
import { EmptyState, PageHeader } from "@/components/ui/PageHeader";
import { formatRelativeDate } from "@/lib/cn";
import { useAppStore } from "@/stores/useAppStore";

export function ActivityPage() {
  const activity = useAppStore((s) => s.activity);
  const confirmDestructive = useAppStore((s) => s.settings.confirmDestructive);
  const refreshActivity = useAppStore((s) => s.refreshActivity);
  const clearActivity = useAppStore((s) => s.clearActivity);

  const [category, setCategory] = useState("all");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const filtered = useMemo(() => {
    if (category === "all") return activity;
    return activity.filter((a) => a.category === category);
  }, [activity, category]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Activity & History"
        description="Local execution log of FlowDeck operations stored in SQLite."
        actions={
          <>
            <Select
              aria-label="Filter activity category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-8 w-36 text-xs"
            >
              <option value="all">All categories</option>
              <option value="ai">AI Assistant</option>
              <option value="workflows">Workflows</option>
              <option value="launcher">Launcher</option>
              <option value="notes">Notes</option>
              <option value="files">Files</option>
              <option value="sessions">Sessions</option>
              <option value="modules">Modules</option>
              <option value="ideas">Ideas</option>
              <option value="workspace">Workspaces</option>
              <option value="settings">Settings</option>
              <option value="system">System</option>
            </Select>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void refreshActivity()}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={activity.length === 0}
              onClick={() => {
                if (confirmDestructive) setConfirmOpen(true);
                else void clearActivity();
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </Button>
          </>
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<History className="h-5 w-5" />}
          title="No activity entries"
          description="Actions you take across workspaces, ideas, and settings will appear here."
        />
      ) : (
        <Card className="divide-y divide-zinc-800/80 overflow-hidden">
          {filtered.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-zinc-100">
                    {entry.action}
                  </span>
                  <Badge variant="muted">{entry.category}</Badge>
                </div>
                {entry.details && (
                  <p className="mt-0.5 truncate text-xs text-zinc-400">
                    {entry.details}
                  </p>
                )}
              </div>
              <span
                className="shrink-0 text-xs text-zinc-500"
                title={new Date(entry.createdAt).toLocaleString()}
              >
                {formatRelativeDate(entry.createdAt)}
              </span>
            </div>
          ))}
        </Card>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void clearActivity()}
        title="Clear activity log?"
        description="All recorded activity entries will be removed from your local database."
        confirmLabel="Clear Log"
      />
    </div>
  );
}
