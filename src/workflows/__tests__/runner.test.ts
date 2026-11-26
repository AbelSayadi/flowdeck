import { describe, expect, it, vi } from "vitest";
import { api } from "@/lib/tauri";
import { useToastStore } from "@/stores/useToastStore";
import type { Workflow } from "@/types/core";
import { WorkflowExecutionController, type LiveRunState } from "@/workflows/runner";

describe("WorkflowExecutionController cleanup", () => {
  it("completes cleanup and surfaces notice when recordWorkflowRun rejects", async () => {
    const spy = vi
      .spyOn(api, "recordWorkflowRun")
      .mockRejectedValueOnce(new Error("SQLite disk full"));
    useToastStore.setState({ toasts: [] });

    const states: LiveRunState[] = [];
    const onComplete = vi.fn().mockResolvedValue(undefined);

    const wf: Workflow = {
      id: "wf-test-1",
      workspaceId: "ws-personal",
      name: "Test Notify",
      description: "",
      favorite: false,
      steps: [
        {
          id: "s1",
          actionType: "notify",
          label: "Say hi",
          params: { message: "Hello" },
          continueOnError: false,
        },
      ],
      runCount: 0,
      lastRunAt: null,
      createdAt: "2026-11-26T00:00:00Z",
      updatedAt: "2026-11-26T00:00:00Z",
    };

    const controller = new WorkflowExecutionController(wf, {
      onStateChange: (s) => states.push(s),
      onComplete,
    });

    await expect(controller.run(wf)).resolves.toBeUndefined();

    expect(onComplete).toHaveBeenCalledTimes(1);
    const finalState = states[states.length - 1];
    expect(finalState.running).toBe(false);
    expect(finalState.stepStatuses.s1).toBe("completed");
    expect(finalState.lastNotice).toContain("SQLite disk full");
    expect(
      useToastStore.getState().toasts.some((t) => t.variant === "error")
    ).toBe(true);

    spy.mockRestore();
  });
});
