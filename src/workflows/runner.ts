import { api } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useModulesStore } from "@/stores/useModulesStore";
import type { Workflow, WorkflowStep, WorkflowStepLog } from "@/types/core";
import { interpolateTemplate } from "@/workflows/actionRegistry";

export type LiveStepStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "cancelled"
  | "skipped";

export interface LiveRunState {
  workflowId: string;
  workflowName: string;
  running: boolean;
  paused: boolean;
  currentStepIndex: number;
  stepStatuses: Record<string, LiveStepStatus>;
  stepMessages: Record<string, string>;
  pendingInputPrompt: string | null;
  lastNotice: string | null;
}

export interface RunnerCallbacks {
  onStateChange: (state: LiveRunState) => void;
  onComplete: () => Promise<void>;
}

export class WorkflowExecutionController {
  private cancelled = false;
  private paused = false;
  private inputResolver: ((val: string | null) => void) | null = null;
  private state: LiveRunState;
  private readonly callbacks: RunnerCallbacks;

  constructor(workflow: Workflow, callbacks: RunnerCallbacks) {
    this.callbacks = callbacks;
    const stepStatuses: Record<string, LiveStepStatus> = {};
    for (const s of workflow.steps) {
      stepStatuses[s.id] = "pending";
    }
    this.state = {
      workflowId: workflow.id,
      workflowName: workflow.name,
      running: true,
      paused: false,
      currentStepIndex: 0,
      stepStatuses,
      stepMessages: {},
      pendingInputPrompt: null,
      lastNotice: null,
    };
  }

  private emit() {
    this.callbacks.onStateChange({
      ...this.state,
      stepStatuses: { ...this.state.stepStatuses },
      stepMessages: { ...this.state.stepMessages },
    });
  }

  pause() {
    this.paused = true;
    this.state.paused = true;
    this.emit();
  }

  resume() {
    this.paused = false;
    this.state.paused = false;
    this.emit();
  }

  cancel() {
    this.cancelled = true;
    this.paused = false;
    this.state.paused = false;
    if (this.inputResolver) {
      const resolve = this.inputResolver;
      this.inputResolver = null;
      resolve(null);
    }
    this.emit();
  }

  submitInput(value: string) {
    if (this.inputResolver) {
      const resolve = this.inputResolver;
      this.inputResolver = null;
      this.state.pendingInputPrompt = null;
      this.emit();
      resolve(value);
    }
  }

  private async waitWhilePaused(): Promise<void> {
    while (this.paused && !this.cancelled) {
      await new Promise((r) => setTimeout(r, 120));
    }
  }

  private async interruptibleSleep(ms: number): Promise<void> {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (this.cancelled) return;
      await this.waitWhilePaused();
      if (this.cancelled) return;
      await new Promise((r) => setTimeout(r, Math.min(120, end - Date.now())));
    }
  }

  private async requestUserInput(prompt: string): Promise<string | null> {
    this.state.pendingInputPrompt = prompt;
    this.emit();
    return new Promise((resolve) => {
      this.inputResolver = resolve;
    });
  }

  private async executeStep(
    step: WorkflowStep,
    vars: { input: string }
  ): Promise<string> {
    const p = step.params;
    const str = (key: string) =>
      interpolateTemplate(String(p[key] ?? ""), vars).trim();

    switch (step.actionType) {
      case "open_app": {
        const target = str("target");
        await api.openTarget("app", target);
        return `Launched app: ${target}`;
      }
      case "open_path": {
        const kind = p.kind === "file" ? "file" : "folder";
        const target = str("target");
        await api.openTarget(kind, target);
        return `Opened ${kind}: ${target}`;
      }
      case "open_url": {
        const target = str("target");
        await api.openTarget("url", target);
        return `Opened URL: ${target}`;
      }
      case "run_command": {
        const command = str("command");
        const workingDir = str("workingDir") || undefined;
        const result = await api.runApprovedCommand(command, workingDir);
        if (result.exitCode !== 0) {
          throw new Error(
            result.stderr || `Command exited with code ${result.exitCode}`
          );
        }
        return result.stdout
          ? `Exit 0: ${result.stdout.slice(0, 140)}`
          : "Command completed (exit 0)";
      }
      case "copy_text": {
        const text = interpolateTemplate(String(p.text ?? ""), vars);
        await navigator.clipboard.writeText(text);
        return `Copied ${text.length} chars to clipboard`;
      }
      case "wait": {
        const secs = Math.max(0, Math.min(300, Number(p.seconds ?? 1)));
        await this.interruptibleSleep(secs * 1000);
        if (this.cancelled) {
          throw new Error("Cancelled during wait");
        }
        return `Waited ${secs}s`;
      }
      case "notify": {
        const msg = str("message") || step.label;
        this.state.lastNotice = msg;
        this.emit();
        return msg;
      }
      case "ask_input": {
        const prompt = str("prompt") || "Enter value:";
        const answer = await this.requestUserInput(prompt);
        if (answer === null || this.cancelled) {
          throw new Error("Cancelled while waiting for input");
        }
        vars.input = answer;
        return `Received input (${answer.length} chars)`;
      }
      case "create_note": {
        const title = str("title") || "Workflow Note";
        const content = interpolateTemplate(String(p.content ?? ""), vars);
        const workspaceId = useAppStore.getState().settings.activeWorkspaceId;
        await api.createNote({
          workspaceId,
          title,
          content,
          tags: ["workflow"],
          pinned: false,
          linkedIdeaId: null,
        });
        return `Created Quick Note: "${title}"`;
      }
      case "open_module": {
        const moduleId = String(p.moduleId ?? "builtin.quick-notes");
        await useModulesStore.getState().openModule(moduleId);
        return `Opened module: ${moduleId}`;
      }
      default:
        throw new Error(`Unsupported action type: ${step.actionType}`);
    }
  }

  async run(workflow: Workflow): Promise<void> {
    const startedAt = new Date().toISOString();
    const startMs = Date.now();
    const logs: WorkflowStepLog[] = [];
    const vars = { input: "" };

    let finalStatus: "completed" | "failed" | "cancelled" = "completed";
    let finalError: string | null = null;

    this.emit();

    for (let idx = 0; idx < workflow.steps.length; idx++) {
      const step = workflow.steps[idx];
      await this.waitWhilePaused();

      if (this.cancelled) {
        finalStatus = "cancelled";
        this.state.stepStatuses[step.id] = "cancelled";
        logs.push({
          stepId: step.id,
          label: step.label,
          actionType: step.actionType,
          status: "cancelled",
          message: "Cancelled before execution",
          durationMs: 0,
        });
        continue;
      }

      this.state.currentStepIndex = idx;
      this.state.stepStatuses[step.id] = "running";
      this.emit();

      const stepStart = Date.now();
      try {
        const message = await this.executeStep(step, vars);
        const durationMs = Date.now() - stepStart;
        this.state.stepStatuses[step.id] = "completed";
        this.state.stepMessages[step.id] = message;
        logs.push({
          stepId: step.id,
          label: step.label,
          actionType: step.actionType,
          status: "completed",
          message,
          durationMs,
        });
        this.emit();
      } catch (err) {
        const durationMs = Date.now() - stepStart;
        const msg = err instanceof Error ? err.message : String(err);
        if (this.cancelled) {
          finalStatus = "cancelled";
          this.state.stepStatuses[step.id] = "cancelled";
          this.state.stepMessages[step.id] = msg;
          logs.push({
            stepId: step.id,
            label: step.label,
            actionType: step.actionType,
            status: "cancelled",
            message: msg,
            durationMs,
          });
          this.emit();
          break;
        }

        this.state.stepStatuses[step.id] = "failed";
        this.state.stepMessages[step.id] = msg;
        logs.push({
          stepId: step.id,
          label: step.label,
          actionType: step.actionType,
          status: "failed",
          message: msg,
          durationMs,
        });
        this.emit();

        if (!step.continueOnError) {
          finalStatus = "failed";
          finalError = `${step.label}: ${msg}`;
          for (let j = idx + 1; j < workflow.steps.length; j++) {
            const skipped = workflow.steps[j];
            this.state.stepStatuses[skipped.id] = "skipped";
            logs.push({
              stepId: skipped.id,
              label: skipped.label,
              actionType: skipped.actionType,
              status: "skipped",
              message: "Skipped due to previous error",
              durationMs: 0,
            });
          }
          break;
        }
      }
    }

    const finishedAt = new Date().toISOString();
    const durationMs = Date.now() - startMs;

    this.state.running = false;
    this.state.paused = false;
    this.state.pendingInputPrompt = null;
    this.emit();

    await api.recordWorkflowRun({
      workflowId: workflow.id,
      workflowName: workflow.name,
      status: finalStatus,
      startedAt,
      finishedAt,
      durationMs,
      error: finalError,
      stepLogs: logs,
    });

    await this.callbacks.onComplete();
  }
}
