import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Plus,
  Trash2,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { useAppStore } from "@/stores/useAppStore";
import { useWorkflowsStore } from "@/stores/useWorkflowsStore";
import type { Workflow, WorkflowStep } from "@/types/core";
import {
  ACTION_REGISTRY,
  getActionDef,
  getDefaultParamsForAction,
} from "@/workflows/actionRegistry";

interface WorkflowEditorDialogProps {
  open: boolean;
  editing: Workflow | null;
  onClose: () => void;
}

function makeStep(actionType: string): WorkflowStep {
  const def = getActionDef(actionType);
  return {
    id: `step-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    actionType,
    label: def?.name ?? actionType,
    params: getDefaultParamsForAction(actionType),
    continueOnError: false,
  };
}

export function WorkflowEditorDialog({
  open,
  editing,
  onClose,
}: WorkflowEditorDialogProps) {
  const activeWorkspaceId = useAppStore((s) => s.settings.activeWorkspaceId);
  const createWorkflow = useWorkflowsStore((s) => s.createWorkflow);
  const updateWorkflow = useWorkflowsStore((s) => s.updateWorkflow);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [workspaceScope, setWorkspaceScope] = useState(activeWorkspaceId);
  const [favorite, setFavorite] = useState(false);
  const [steps, setSteps] = useState<WorkflowStep[]>([]);
  const [newActionType, setNewActionType] = useState("open_path");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setName(editing.name);
      setDescription(editing.description);
      setWorkspaceScope(editing.workspaceId);
      setFavorite(editing.favorite);
      setSteps(editing.steps.map((s) => ({ ...s, params: { ...s.params } })));
    } else {
      setName("");
      setDescription("");
      setWorkspaceScope(activeWorkspaceId);
      setFavorite(false);
      setSteps([makeStep("notify")]);
    }
    setError(null);
  }, [open, editing, activeWorkspaceId]);

  const updateStep = (idx: number, patch: Partial<WorkflowStep>) => {
    setSteps((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, ...patch } : s))
    );
  };

  const updateStepParam = (idx: number, key: string, value: unknown) => {
    setSteps((prev) =>
      prev.map((s, i) =>
        i === idx ? { ...s, params: { ...s.params, [key]: value } } : s
      )
    );
  };

  const moveStep = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= steps.length) return;
    setSteps((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Workflow name is required.");
      return;
    }
    if (steps.length === 0) {
      setError("Add at least one step.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await updateWorkflow({
          id: editing.id,
          workspaceId: workspaceScope,
          name: name.trim(),
          description: description.trim(),
          favorite,
          steps,
        });
      } else {
        await createWorkflow({
          workspaceId: workspaceScope,
          name: name.trim(),
          description: description.trim(),
          favorite,
          steps,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editing ? "Edit Workflow" : "Create Workflow"}
      description="Build a sequential workflow using FlowDeck's Action Registry. Use {{input}}, {{date}}, or {{time}} in text fields."
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="max-h-[72vh] space-y-4 overflow-y-auto pr-1"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">Name</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Start Dev Session"
              autoFocus
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">
              Workspace Scope
            </label>
            <Select
              value={workspaceScope}
              onChange={(e) => setWorkspaceScope(e.target.value)}
            >
              <option value={activeWorkspaceId} className="bg-zinc-900">
                Current workspace
              </option>
              <option value="all" className="bg-zinc-900">
                All workspaces
              </option>
            </Select>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-zinc-300">
            Description
          </label>
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What does this workflow automate?"
          />
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs text-zinc-300">Mark as favorite</span>
          <Switch
            checked={favorite}
            onCheckedChange={setFavorite}
            ariaLabel="Mark workflow as favorite"
          />
        </div>

        <div className="space-y-2.5 border-t border-white/[0.08] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-200">
              Steps ({steps.length})
            </span>
            <div className="flex items-center gap-1.5">
              <Select
                aria-label="Choose action to add"
                value={newActionType}
                onChange={(e) => setNewActionType(e.target.value)}
                className="h-8 w-52 text-xs"
              >
                {ACTION_REGISTRY.map((a) => (
                  <option key={a.type} value={a.type} className="bg-zinc-900">
                    [{a.category}] {a.name}
                  </option>
                ))}
              </Select>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  setSteps((prev) => [...prev, makeStep(newActionType)])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add Step
              </Button>
            </div>
          </div>

          <div className="space-y-2.5">
            {steps.map((step, idx) => {
              const def = getActionDef(step.actionType);
              return (
                <div
                  key={step.id}
                  className="fd-glass-well space-y-2.5 rounded-xl p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <Badge variant="accent">#{idx + 1}</Badge>
                      <Input
                        value={step.label}
                        onChange={(e) =>
                          updateStep(idx, { label: e.target.value })
                        }
                        className="h-7 text-xs font-medium"
                      />
                      {def?.sensitive && (
                        <Badge variant="warning">
                          <AlertTriangle className="h-3 w-3" />
                          Shell
                        </Badge>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <Button
                        size="icon"
                        variant="ghost"
                        disabled={idx === 0}
                        onClick={() => moveStep(idx, -1)}
                        aria-label="Move step up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        disabled={idx === steps.length - 1}
                        onClick={() => moveStep(idx, 1)}
                        aria-label="Move step down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() =>
                          setSteps((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Remove step"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-zinc-500 hover:text-red-400" />
                      </Button>
                    </div>
                  </div>

                  {def?.fields.map((field) => {
                    const val = step.params[field.key] ?? field.defaultValue;
                    return (
                      <div key={field.key} className="space-y-1">
                        <label className="text-[11px] text-zinc-400">
                          {field.label}
                        </label>
                        {field.type === "select" ? (
                          <Select
                            value={String(val)}
                            onChange={(e) =>
                              updateStepParam(idx, field.key, e.target.value)
                            }
                            className="h-8 text-xs"
                          >
                            {field.options?.map((opt) => (
                              <option
                                key={opt.value}
                                value={opt.value}
                                className="bg-zinc-900"
                              >
                                {opt.label}
                              </option>
                            ))}
                          </Select>
                        ) : field.type === "textarea" ? (
                          <Textarea
                            value={String(val)}
                            placeholder={field.placeholder}
                            onChange={(e) =>
                              updateStepParam(idx, field.key, e.target.value)
                            }
                            className="min-h-[60px] font-mono text-xs"
                          />
                        ) : field.type === "number" ? (
                          <Input
                            type="number"
                            min={0}
                            max={300}
                            value={Number(val)}
                            onChange={(e) =>
                              updateStepParam(
                                idx,
                                field.key,
                                Number(e.target.value)
                              )
                            }
                            className="h-8 text-xs"
                          />
                        ) : (
                          <Input
                            value={String(val)}
                            placeholder={field.placeholder}
                            onChange={(e) =>
                              updateStepParam(idx, field.key, e.target.value)
                            }
                            className="h-8 text-xs"
                          />
                        )}
                      </div>
                    );
                  })}

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-zinc-500">
                      Continue workflow if this step fails
                    </span>
                    <Switch
                      checked={step.continueOnError}
                      onCheckedChange={(continueOnError) =>
                        updateStep(idx, { continueOnError })
                      }
                      ariaLabel="Continue on error"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {error && <p className="text-xs text-red-400">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving
              ? "Saving..."
              : editing
                ? "Save Workflow"
                : "Create Workflow"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
