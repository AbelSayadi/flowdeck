import { describe, expect, it, vi } from "vitest";
import { api } from "@/lib/tauri";
import { useToastStore } from "@/stores/useToastStore";
import { useWidgetsStore } from "@/stores/useWidgetsStore";
import type { WidgetInstance } from "@/types/core";

const sampleWidgets: WidgetInstance[] = [
  {
    id: "w-1",
    workspaceId: "ws-personal",
    widgetType: "clock_focus",
    title: "Clock",
    span: 1,
    orderIndex: 0,
    accent: "sky",
    config: {},
    createdAt: "2026-11-26T00:00:00Z",
    updatedAt: "2026-11-26T00:00:00Z",
  },
  {
    id: "w-2",
    workspaceId: "ws-personal",
    widgetType: "todo_list",
    title: "Tasks",
    span: 1,
    orderIndex: 1,
    accent: "emerald",
    config: {},
    createdAt: "2026-11-26T00:00:00Z",
    updatedAt: "2026-11-26T00:00:00Z",
  },
];

describe("useWidgetsStore rollback on persistence failure", () => {
  it("rolls back reorder when API rejects", async () => {
    useWidgetsStore.setState({ instances: sampleWidgets, lastError: null });
    useToastStore.setState({ toasts: [] });

    const spy = vi
      .spyOn(api, "reorderWidgetInstances")
      .mockRejectedValueOnce(new Error("DB locked"));

    const ok = await useWidgetsStore
      .getState()
      .reorderInstances("ws-personal", ["w-2", "w-1"]);

    expect(ok).toBe(false);
    expect(useWidgetsStore.getState().instances.map((w) => w.id)).toEqual([
      "w-1",
      "w-2",
    ]);
    expect(useWidgetsStore.getState().lastError).toContain("DB locked");
    expect(useToastStore.getState().toasts.length).toBeGreaterThan(0);

    spy.mockRestore();
  });

  it("rolls back remove when API rejects", async () => {
    useWidgetsStore.setState({ instances: sampleWidgets, lastError: null });
    useToastStore.setState({ toasts: [] });

    const spy = vi
      .spyOn(api, "deleteWidgetInstance")
      .mockRejectedValueOnce(new Error("Delete failed"));

    const ok = await useWidgetsStore.getState().removeWidgetInstance("w-1");

    expect(ok).toBe(false);
    expect(useWidgetsStore.getState().instances.map((w) => w.id)).toEqual([
      "w-1",
      "w-2",
    ]);
    expect(useWidgetsStore.getState().lastError).toContain("Delete failed");

    spy.mockRestore();
  });
});
