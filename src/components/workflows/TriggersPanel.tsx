import { Clock, FolderSync, Plus, Trash2, Zap } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { Input, Select } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/PageHeader";
import { Switch } from "@/components/ui/Switch";
import { formatRelativeDate } from "@/lib/cn";
import { useWorkflowsStore } from "@/stores/useWorkflowsStore";
import type { TriggerKind } from "@/types/core";

export function TriggersPanel() {
  const workflows = useWorkflowsStore((s) => s.workflows);
  const triggers = useWorkflowsStore((s) => s.triggers);
  const createTrigger = useWorkflowsStore((s) => s.createTrigger);
  const toggleTrigger = useWorkflowsStore((s) => s.toggleTrigger);
  const deleteTrigger = useWorkflowsStore((s) => s.deleteTrigger);

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [workflowId, setWorkflowId] = useState(workflows[0]?.id ?? "");
  const [kind, setKind] = useState<TriggerKind>("interval");
  const [intervalMinutes, setIntervalMinutes] = useState(30);
  const [timeHHMM, setTimeHHMM] = useState("09:00");
  const [watchDir, setWatchDir] = useState("");
  const [extension, setExtension] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const chosenWf = workflowId || workflows[0]?.id;
    if (!chosenWf) {
      setError("Create at least one workflow first.");
      return;
    }
    const config =
      kind === "interval"
        ? { intervalMinutes: Math.max(1, intervalMinutes) }
        : kind === "daily"
          ? { timeHHMM }
          : { watchDir: watchDir.trim(), extension: extension.trim() };

    if (kind === "file_watch" && !watchDir.trim()) {
      setError("Watch folder path is required.");
      return;
    }

    try {
      await createTrigger({
        workflowId: chosenWf,
        name: name.trim() || `${kind} trigger`,
        kind,
        config,
        enabled: true,
      });
      setOpen(false);
      setName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const describeConfig = (tKind: TriggerKind, cfg: Record<string, unknown>) => {
    if (tKind === "interval") {
      return `Every ${cfg.intervalMinutes ?? 30} minutes`;
    }
    if (tKind === "daily") {
      return `Daily at ${cfg.timeHHMM ?? "09:00"}`;
    }
    const ext = cfg.extension ? ` (*.${cfg.extension})` : "";
    return `Watch ${cfg.watchDir ?? ""}${ext}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-zinc-400">
          Scheduled and file-system triggers automatically run workflows while FlowDeck is open. File watch triggers populate{" "}
          <code className="font-mono text-zinc-200">{"{{trigger_file}}"}</code>.
        </p>
        <Button
          size="sm"
          variant="primary"
          disabled={workflows.length === 0}
          onClick={() => {
            setWorkflowId(workflows[0]?.id ?? "");
            setError(null);
            setOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          New Trigger
        </Button>
      </div>

      {triggers.length === 0 ? (
        <EmptyState
          icon={<Zap className="h-5 w-5" />}
          title="No automation triggers configured"
          description="Attach an interval schedule, daily clock time, or folder watcher to any workflow."
          action={
            workflows.length > 0 ? (
              <Button
                variant="primary"
                onClick={() => {
                  setWorkflowId(workflows[0].id);
                  setOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Create First Trigger
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {triggers.map((trg) => {
            const wf = workflows.find((w) => w.id === trg.workflowId);
            return (
              <Card key={trg.id} className={!trg.enabled ? "opacity-65" : undefined}>
                <CardContent className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {trg.kind === "file_watch" ? (
                          <FolderSync className="h-4 w-4 text-[var(--fd-accent)]" />
                        ) : (
                          <Clock className="h-4 w-4 text-[var(--fd-accent)]" />
                        )}
                        <h3 className="truncate text-sm font-semibold text-zinc-100">
                          {trg.name}
                        </h3>
                        <Badge variant="muted">{trg.kind}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-zinc-400">
                        Workflow:{" "}
                        <span className="text-zinc-200">
                          {wf?.name ?? trg.workflowId}
                        </span>
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-400">
                        {describeConfig(trg.kind, trg.config)}
                      </p>
                    </div>
                    <Switch
                      checked={trg.enabled}
                      onCheckedChange={(en) => void toggleTrigger(trg.id, en)}
                      ariaLabel={`Toggle ${trg.name}`}
                    />
                  </div>

                  <div className="flex items-center justify-between border-t border-white/[0.08] pt-2.5 text-[11px] text-zinc-500">
                    <span>
                      {trg.lastFiredAt
                        ? `Last fired ${formatRelativeDate(trg.lastFiredAt)}`
                        : "Never fired"}
                    </span>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => void deleteTrigger(trg.id)}
                      aria-label="Delete trigger"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-zinc-500 hover:text-red-400" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="New Automation Trigger"
        description="Schedule a workflow or watch a local folder for new/modified files."
      >
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-3.5">
          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">
              Trigger Name
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Morning Startup or Watch Downloads"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">
                Workflow
              </label>
              <Select
                value={workflowId}
                onChange={(e) => setWorkflowId(e.target.value)}
              >
                {workflows.map((wf) => (
                  <option key={wf.id} value={wf.id} className="bg-zinc-900">
                    {wf.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">
                Trigger Type
              </label>
              <Select
                value={kind}
                onChange={(e) => setKind(e.target.value as TriggerKind)}
              >
                <option value="interval" className="bg-zinc-900">
                  Repeating Interval
                </option>
                <option value="daily" className="bg-zinc-900">
                  Daily Time
                </option>
                <option value="file_watch" className="bg-zinc-900">
                  Folder File Watch
                </option>
              </Select>
            </div>
          </div>

          {kind === "interval" && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">
                Interval (minutes)
              </label>
              <Input
                type="number"
                min={1}
                max={1440}
                value={intervalMinutes}
                onChange={(e) => setIntervalMinutes(Number(e.target.value))}
              />
            </div>
          )}

          {kind === "daily" && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300">
                Time (24h HH:MM)
              </label>
              <Input
                type="time"
                value={timeHHMM}
                onChange={(e) => setTimeHHMM(e.target.value)}
              />
            </div>
          )}

          {kind === "file_watch" && (
            <div className="grid grid-cols-[1fr_110px] gap-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-300">
                  Folder to Watch
                </label>
                <Input
                  value={watchDir}
                  onChange={(e) => setWatchDir(e.target.value)}
                  placeholder="C:\Users\Abel\Downloads"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-300">
                  Extension
                </label>
                <Input
                  value={extension}
                  onChange={(e) => setExtension(e.target.value)}
                  placeholder="png (opt)"
                />
              </div>
            </div>
          )}

          {error && <p className="text-xs text-red-300">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create Trigger
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
