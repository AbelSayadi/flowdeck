import { useEffect } from "react";
import { api } from "@/lib/tauri";
import { useWorkflowsStore } from "@/stores/useWorkflowsStore";

export function useTriggerScheduler() {
  useEffect(() => {
    const tick = async () => {
      const store = useWorkflowsStore.getState();
      if (store.liveRun?.running) return;
      const enabled = store.triggers.filter((t) => t.enabled);
      if (enabled.length === 0) return;

      const now = new Date();
      for (const trigger of enabled) {
        const wf = store.workflows.find((w) => w.id === trigger.workflowId);
        if (!wf) continue;

        if (trigger.kind === "interval") {
          const mins = Math.max(1, Number(trigger.config.intervalMinutes ?? 30));
          const last = trigger.lastFiredAt
            ? new Date(trigger.lastFiredAt).getTime()
            : new Date(trigger.createdAt).getTime();
          if (now.getTime() - last >= mins * 60_000) {
            await api.markTriggerFired(trigger.id);
            await store.loadTriggers();
            await store.runWorkflow(wf, { trigger_name: trigger.name });
            return;
          }
        } else if (trigger.kind === "daily") {
          const targetHHMM = String(trigger.config.timeHHMM ?? "09:00");
          const currentHHMM = `${String(now.getHours()).padStart(2, "0")}:${String(
            now.getMinutes()
          ).padStart(2, "0")}`;
          const today = now.toISOString().slice(0, 10);
          const firedToday = trigger.lastFiredAt?.slice(0, 10) === today;
          if (currentHHMM === targetHHMM && !firedToday) {
            await api.markTriggerFired(trigger.id);
            await store.loadTriggers();
            await store.runWorkflow(wf, { trigger_name: trigger.name });
            return;
          }
        } else if (trigger.kind === "file_watch") {
          const watchDir = String(trigger.config.watchDir ?? "").trim();
          if (!watchDir) continue;
          const since = trigger.lastFiredAt ?? trigger.createdAt;
          const ext = String(trigger.config.extension ?? "").trim() || undefined;
          try {
            const changedFile = await api.pollDirectoryChanges(
              watchDir,
              since,
              ext
            );
            if (changedFile) {
              await api.markTriggerFired(trigger.id);
              await store.loadTriggers();
              await store.runWorkflow(wf, {
                trigger_name: trigger.name,
                trigger_file: changedFile,
              });
              return;
            }
          } catch {
            // Ignore unreachable watch dir during background poll
          }
        }
      }
    };

    const id = setInterval(() => {
      void tick();
    }, 15_000);
    return () => clearInterval(id);
  }, []);
}
