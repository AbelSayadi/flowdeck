import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  GitBranch,
  History,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Sparkles,
  Square,
  Star,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { EmptyState, PageHeader } from "@/components/ui/PageHeader";
import { TriggersPanel } from "@/components/workflows/TriggersPanel";
import { WorkflowEditorDialog } from "@/components/workflows/WorkflowEditorDialog";
import { cn, formatRelativeDate } from "@/lib/cn";
import { useAppStore } from "@/stores/useAppStore";
import { useWorkflowsStore } from "@/stores/useWorkflowsStore";
import type { Workflow } from "@/types/core";
import { getActionDef } from "@/workflows/actionRegistry";

export function WorkflowsPage() {
  const activeWorkspaceId = useAppStore((s) => s.settings.activeWorkspaceId);
  const confirmDestructive = useAppStore((s) => s.settings.confirmDestructive);

  const workflows = useWorkflowsStore((s) => s.workflows);
  const runs = useWorkflowsStore((s) => s.runs);
  const triggers = useWorkflowsStore((s) => s.triggers);
  const liveRun = useWorkflowsStore((s) => s.liveRun);
  const loadWorkflows = useWorkflowsStore((s) => s.loadWorkflows);
  const loadRuns = useWorkflowsStore((s) => s.loadRuns);
  const loadTriggers = useWorkflowsStore((s) => s.loadTriggers);
  const createWorkflow = useWorkflowsStore((s) => s.createWorkflow);
  const updateWorkflow = useWorkflowsStore((s) => s.updateWorkflow);
  const duplicateWorkflow = useWorkflowsStore((s) => s.duplicateWorkflow);
  const deleteWorkflow = useWorkflowsStore((s) => s.deleteWorkflow);
  const runWorkflow = useWorkflowsStore((s) => s.runWorkflow);
  const pauseRun = useWorkflowsStore((s) => s.pauseRun);
  const resumeRun = useWorkflowsStore((s) => s.resumeRun);
  const cancelRun = useWorkflowsStore((s) => s.cancelRun);
  const submitRunInput = useWorkflowsStore((s) => s.submitRunInput);
  const dismissLiveRun = useWorkflowsStore((s) => s.dismissLiveRun);

  const [tab, setTab] = useState<"workflows" | "triggers" | "history">(
    "workflows"
  );
  const [search, setSearch] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Workflow | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Workflow | null>(null);
  const [pendingSensitiveRun, setPendingSensitiveRun] =
    useState<Workflow | null>(null);
  const [inputDraft, setInputDraft] = useState("");
  const [expandedRunId, setExpandedRunId] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([loadWorkflows(), loadRuns(), loadTriggers()]);
  }, [loadWorkflows, loadRuns, loadTriggers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workflows.filter((wf) => {
      if (
        q &&
        !wf.name.toLowerCase().includes(q) &&
        !wf.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [workflows, search]);

  const handleRunClick = (wf: Workflow) => {
    const hasShell = wf.steps.some((s) => getActionDef(s.actionType)?.sensitive);
    if (hasShell) {
      setPendingSensitiveRun(wf);
    } else {
      void runWorkflow(wf);
    }
  };

  const createSampleWorkflow = async () => {
    await createWorkflow({
      workspaceId: activeWorkspaceId,
      name: "Start Focus Session",
      description:
        "Asks your session goal, creates a Quick Note, copies a summary, and notifies you.",
      favorite: true,
      steps: [
        {
          id: "sample-1",
          actionType: "ask_input",
          label: "Ask session goal",
          params: { prompt: "What is your main goal for this session?" },
          continueOnError: false,
        },
        {
          id: "sample-2",
          actionType: "create_note",
          label: "Create session note",
          params: {
            title: "Focus Session — {{date}}",
            content: "Started at {{time}}\nGoal: {{input}}",
          },
          continueOnError: false,
        },
        {
          id: "sample-3",
          actionType: "copy_text",
          label: "Copy status to clipboard",
          params: { text: "Focus ({{date}} {{time}}): {{input}}" },
          continueOnError: true,
        },
        {
          id: "sample-4",
          actionType: "notify",
          label: "Notify ready",
          params: { message: "Focus session ready: {{input}}" },
          continueOnError: false,
        },
      ],
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Workflows"
        description="Chain desktop actions, commands, and module steps into repeatable personal workflows."
        actions={
          <div className="flex items-center gap-2">
            <div className="fd-glass-well flex rounded-xl p-0.5">
              <button
                type="button"
                onClick={() => setTab("workflows")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  tab === "workflows"
                    ? "bg-white/[0.12] text-zinc-50"
                    : "text-zinc-400 hover:text-zinc-200"
                )}
              >
                Workflows ({workflows.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("triggers")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  tab === "triggers"
                    ? "bg-white/[0.12] text-zinc-50"
                    : "text-zinc-400 hover:text-zinc-200"
                )}
              >
                Triggers ({triggers.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("history")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  tab === "history"
                    ? "bg-white/[0.12] text-zinc-50"
                    : "text-zinc-400 hover:text-zinc-200"
                )}
              >
                History ({runs.length})
              </button>
            </div>
            <Button
              variant="primary"
              onClick={() => {
                setEditing(null);
                setEditorOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New Workflow
            </Button>
          </div>
        }
      />

      {liveRun && (
        <Card className="border-[var(--fd-accent-border)]">
          <CardHeader>
            <div className="flex items-center gap-2">
              <CardTitle>
                {liveRun.running
                  ? liveRun.paused
                    ? `Paused: ${liveRun.workflowName}`
                    : `Running: ${liveRun.workflowName}`
                  : `Finished: ${liveRun.workflowName}`}
              </CardTitle>
              <Badge
                variant={
                  liveRun.running
                    ? liveRun.paused
                      ? "warning"
                      : "accent"
                    : "success"
                }
              >
                {liveRun.running
                  ? liveRun.paused
                    ? "Paused"
                    : "Running"
                  : "Done"}
              </Badge>
            </div>
            <div className="flex items-center gap-1.5">
              {liveRun.running ? (
                <>
                  {liveRun.paused ? (
                    <Button size="sm" variant="primary" onClick={resumeRun}>
                      <Play className="h-3.5 w-3.5" />
                      Resume
                    </Button>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={pauseRun}>
                      <Pause className="h-3.5 w-3.5" />
                      Pause
                    </Button>
                  )}
                  <Button size="sm" variant="danger" onClick={cancelRun}>
                    <Square className="h-3.5 w-3.5" />
                    Cancel
                  </Button>
                </>
              ) : (
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={dismissLiveRun}
                  aria-label="Dismiss runner"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </CardHeader>

          <CardContent className="space-y-3">
            {liveRun.lastNotice && (
              <div className="rounded-xl border border-[var(--fd-accent-border)] bg-[var(--fd-accent-soft)] px-3.5 py-2 text-xs text-zinc-100">
                {liveRun.lastNotice}
              </div>
            )}

            {liveRun.pendingInputPrompt && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitRunInput(inputDraft);
                  setInputDraft("");
                }}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3"
              >
                <span className="w-full text-xs font-medium text-amber-200">
                  {liveRun.pendingInputPrompt}
                </span>
                <Input
                  value={inputDraft}
                  onChange={(e) => setInputDraft(e.target.value)}
                  placeholder="Type your response..."
                  className="flex-1"
                  autoFocus
                />
                <Button type="submit" size="sm" variant="primary">
                  Continue
                </Button>
              </form>
            )}

            <div className="flex flex-wrap gap-2">
              {Object.entries(liveRun.stepStatuses).map(([stepId, status], i) => (
                <div
                  key={stepId}
                  className="fd-glass-well flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs"
                >
                  <span className="text-zinc-400">Step {i + 1}</span>
                  <Badge
                    variant={
                      status === "completed"
                        ? "success"
                        : status === "failed"
                          ? "danger"
                          : status === "running"
                            ? "accent"
                            : status === "cancelled"
                              ? "warning"
                              : "muted"
                    }
                  >
                    {status}
                  </Badge>
                  {liveRun.stepMessages[stepId] && (
                    <span className="max-w-[240px] truncate text-[11px] text-zinc-400">
                      {liveRun.stepMessages[stepId]}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {tab === "workflows" ? (
        <>
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search workflows..."
              className="pl-9"
            />
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<GitBranch className="h-5 w-5" />}
              title="No workflows created yet"
              description="Build repeatable sequences of desktop apps, folders, notes, waits, and commands."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    variant="primary"
                    onClick={() => {
                      setEditing(null);
                      setEditorOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    Create Workflow
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => void createSampleWorkflow()}
                  >
                    <Sparkles className="h-4 w-4" />
                    Add "Start Focus Session" Example
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {filtered.map((wf) => (
                <Card key={wf.id}>
                  <CardContent className="flex h-full flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-semibold text-zinc-100">
                              {wf.name}
                            </h3>
                            <Badge variant="muted">
                              {wf.steps.length} steps
                            </Badge>
                          </div>
                          {wf.description && (
                            <p className="mt-1 text-xs text-zinc-400">
                              {wf.description}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() =>
                              void updateWorkflow({
                                id: wf.id,
                                workspaceId: wf.workspaceId,
                                name: wf.name,
                                description: wf.description,
                                favorite: !wf.favorite,
                                steps: wf.steps,
                              })
                            }
                            title={
                              wf.favorite
                                ? "Remove favorite"
                                : "Favorite workflow"
                            }
                          >
                            <Star
                              className={cn(
                                "h-3.5 w-3.5",
                                wf.favorite
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-zinc-500"
                              )}
                            />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => {
                              setEditing(wf);
                              setEditorOpen(true);
                            }}
                            title="Edit workflow"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => void duplicateWorkflow(wf.id)}
                            title="Duplicate workflow"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => {
                              if (confirmDestructive) setPendingDelete(wf);
                              else void deleteWorkflow(wf.id);
                            }}
                            title="Delete workflow"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-zinc-500 hover:text-red-400" />
                          </Button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {wf.steps.map((s, idx) => (
                          <span
                            key={s.id}
                            className="fd-glass-well rounded-md px-2 py-1 text-[11px] text-zinc-300"
                          >
                            {idx + 1}. {s.label}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-white/[0.08] pt-3">
                      <span className="text-[11px] text-zinc-500">
                        {wf.runCount} runs
                        {wf.lastRunAt
                          ? ` · Last ${formatRelativeDate(wf.lastRunAt)}`
                          : ""}
                      </span>
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={Boolean(liveRun?.running)}
                        onClick={() => handleRunClick(wf)}
                      >
                        <Play className="h-3.5 w-3.5" />
                        Run Workflow
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      ) : tab === "triggers" ? (
        <TriggersPanel />
      ) : runs.length === 0 ? (
        <EmptyState
          icon={<History className="h-5 w-5" />}
          title="No workflow runs recorded yet"
          description="Run any workflow to inspect step-by-step execution logs, durations, and errors here."
        />
      ) : (
        <Card className="divide-y divide-white/[0.07] overflow-hidden">
          {runs.map((run) => {
            const expanded = expandedRunId === run.id;
            return (
              <div key={run.id} className="px-4 py-3">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedRunId(expanded ? null : run.id)
                  }
                  className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    {expanded ? (
                      <ChevronDown className="h-4 w-4 text-zinc-500" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-zinc-500" />
                    )}
                    {run.status === "completed" ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : run.status === "failed" ? (
                      <XCircle className="h-4 w-4 text-red-400" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-amber-400" />
                    )}
                    <div>
                      <div className="text-sm font-medium text-zinc-100">
                        {run.workflowName}
                      </div>
                      {run.error && (
                        <div className="text-xs text-red-300">{run.error}</div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-zinc-400">
                    <Badge
                      variant={
                        run.status === "completed"
                          ? "success"
                          : run.status === "failed"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {run.status}
                    </Badge>
                    <span className="font-mono text-[11px]">
                      {run.durationMs}ms
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      {formatRelativeDate(run.startedAt)}
                    </span>
                  </div>
                </button>

                {expanded && (
                  <div className="mt-3 space-y-1.5 pl-7">
                    {run.stepLogs.map((log) => (
                      <div
                        key={log.stepId}
                        className="fd-glass-well flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-zinc-200">
                            {log.label}
                          </span>
                          <span className="ml-2 text-zinc-400">
                            {log.message}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <Badge
                            variant={
                              log.status === "completed"
                                ? "success"
                                : log.status === "failed"
                                  ? "danger"
                                  : "muted"
                            }
                          >
                            {log.status}
                          </Badge>
                          <span className="font-mono text-[10px] text-zinc-500">
                            {log.durationMs}ms
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </Card>
      )}

      <WorkflowEditorDialog
        open={editorOpen}
        editing={editing}
        onClose={() => setEditorOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) void deleteWorkflow(pendingDelete.id);
        }}
        title="Delete workflow?"
        description={`"${pendingDelete?.name ?? ""}" will be removed from your workflows library.`}
        confirmLabel="Delete"
      />

      <ConfirmDialog
        open={Boolean(pendingSensitiveRun)}
        onClose={() => setPendingSensitiveRun(null)}
        onConfirm={() => {
          if (pendingSensitiveRun) void runWorkflow(pendingSensitiveRun);
        }}
        title="Approve shell command execution?"
        description={`"${pendingSensitiveRun?.name ?? ""}" includes one or more PowerShell command steps. Confirm to run them locally.`}
        confirmLabel="Approve & Run"
      />
    </div>
  );
}
