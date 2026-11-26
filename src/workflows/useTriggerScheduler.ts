import { useEffect, useRef } from "react";
import { isDailyTriggerDue } from "@/lib/date";
import { api } from "@/lib/tauri";
import { useWorkflowsStore } from "@/stores/useWorkflowsStore";
import type { Workflow, WorkflowTrigger } from "@/types/core";

export interface PendingTriggerRun {
  trigger: WorkflowTrigger;
  workflow: Workflow;
  vars: Record<string, string>;
}

/**
 * Evaluate enabled triggers in order and return the first due trigger, or null.
 * Pure enough to unit-test with injected pollDirectory and now.
 */
export async function findDueTrigger(
  triggers: WorkflowTrigger[],
  workflows: Workflow[],
  now: Date,
  pollDirectory: (
    watchDir: string,
    sinceIso: string,
    ext?: string
  ) => Promise<string | null> = api.pollDirectoryChanges
): Promise<PendingTriggerRun | null> {
  const enabled = triggers.filter((t) => t.enabled);
  for (const trigger of enabled) {
    const wf = workflows.find((w) => w.id === trigger.workflowId);
    if (!wf) continue;

    if (trigger.kind === "interval") {
      const mins = Math.max(1, Number(trigger.config.intervalMinutes ?? 30));
      const last = trigger.lastFiredAt
        ? new Date(trigger.lastFiredAt).getTime()
        : new Date(trigger.createdAt).getTime();
      if (now.getTime() - last >= mins * 60_000) {
        return {
          trigger,
          workflow: wf,
          vars: { trigger_name: trigger.name },
        };
      }
    } else if (trigger.kind === "daily") {
      const targetHHMM = String(trigger.config.timeHHMM ?? "09:00");
      if (isDailyTriggerDue(targetHHMM, trigger.lastFiredAt, now)) {
        return {
          trigger,
          workflow: wf,
          vars: { trigger_name: trigger.name },
        };
      }
    } else if (trigger.kind === "file_watch") {
      const watchDir = String(trigger.config.watchDir ?? "").trim();
      if (!watchDir) continue;
      const since = trigger.lastFiredAt ?? trigger.createdAt;
      const ext = String(trigger.config.extension ?? "").trim() || undefined;
      try {
        const changedFile = await pollDirectory(watchDir, since, ext);
        if (changedFile) {
          return {
            trigger,
            workflow: wf,
            vars: {
              trigger_name: trigger.name,
              trigger_file: changedFile,
            },
          };
        }
      } catch {
        // Ignore unreachable watch dir during background poll
      }
    }
  }
  return null;
}

/**
 * Single-flight background trigger scheduler.
 *
 * Policy when another workflow is already running:
 * - Coalesce at most one pending due trigger so events that occur during an
 *   active run are not silently dropped; it runs on the next idle tick.
 * - A single-flight guard (`inFlightRef`) guarantees slow directory polls
 *   cannot overlap across 15s ticks.
 */
export function useTriggerScheduler() {
  const inFlightRef = useRef(false);
  const pendingRef = useRef<PendingTriggerRun | null>(null);

  useEffect(() => {
    const tick = async () => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      try {
        const store = useWorkflowsStore.getState();

        // If a workflow is currently active, check whether a trigger is due
        // and coalesce one pending run instead of dropping it.
        if (store.liveRun?.running) {
          if (!pendingRef.current) {
            const due = await findDueTrigger(
              store.triggers,
              store.workflows,
              new Date()
            );
            if (due) {
              pendingRef.current = due;
            }
          }
          return;
        }

        const nextRun =
          pendingRef.current ??
          (await findDueTrigger(store.triggers, store.workflows, new Date()));
        pendingRef.current = null;

        if (!nextRun) return;

        await api.markTriggerFired(nextRun.trigger.id);
        await store.loadTriggers();
        await store.runWorkflow(nextRun.workflow, nextRun.vars);
      } finally {
        inFlightRef.current = false;
      }
    };

    const id = setInterval(() => {
      void tick();
    }, 15_000);
    return () => clearInterval(id);
  }, []);
}
