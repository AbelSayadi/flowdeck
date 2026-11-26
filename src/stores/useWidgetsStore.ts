import { create } from "zustand";
import { api } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useToastStore } from "@/stores/useToastStore";
import type {
  CreateCustomWidgetInput,
  CreateWidgetInstanceInput,
  CustomWidget,
  UpdateCustomWidgetInput,
  UpdateWidgetInstanceInput,
  WidgetInstance,
} from "@/types/core";

interface WidgetsStoreState {
  instances: WidgetInstance[];
  customWidgets: CustomWidget[];
  loading: boolean;
  lastError: string | null;

  loadForWorkspace: (workspaceId: string) => Promise<void>;
  loadCustomWidgets: () => Promise<void>;
  addWidgetToBoard: (
    input: CreateWidgetInstanceInput
  ) => Promise<WidgetInstance>;
  updateWidgetInstance: (input: UpdateWidgetInstanceInput) => Promise<void>;
  reorderInstances: (
    workspaceId: string,
    orderedIds: string[]
  ) => Promise<boolean>;
  removeWidgetInstance: (id: string) => Promise<boolean>;

  createCustomWidget: (input: CreateCustomWidgetInput) => Promise<CustomWidget>;
  updateCustomWidget: (input: UpdateCustomWidgetInput) => Promise<void>;
  deleteCustomWidget: (id: string) => Promise<void>;
}

function toErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export const useWidgetsStore = create<WidgetsStoreState>((set, get) => ({
  instances: [],
  customWidgets: [],
  loading: false,
  lastError: null,

  async loadForWorkspace(workspaceId) {
    set({ loading: true, lastError: null });
    try {
      const [instances, customWidgets] = await Promise.all([
        api.listWidgetInstances(workspaceId),
        api.listCustomWidgets(),
      ]);
      set({ instances, customWidgets, loading: false });
    } catch (err) {
      const msg = toErrorMessage(err, "Failed to load board widgets.");
      set({ loading: false, lastError: msg });
      useToastStore.getState().push(msg, "error");
    }
  },

  async loadCustomWidgets() {
    try {
      const customWidgets = await api.listCustomWidgets();
      set({ customWidgets });
    } catch (err) {
      const msg = toErrorMessage(err, "Failed to load custom widgets.");
      set({ lastError: msg });
      useToastStore.getState().push(msg, "error");
    }
  },

  async addWidgetToBoard(input) {
    try {
      const created = await api.createWidgetInstance(input);
      set((s) => ({ instances: [...s.instances, created], lastError: null }));
      void useAppStore.getState().refreshActivity();
      return created;
    } catch (err) {
      const msg = toErrorMessage(err, "Failed to add widget to board.");
      set({ lastError: msg });
      useToastStore.getState().push(msg, "error");
      throw err;
    }
  },

  async updateWidgetInstance(input) {
    try {
      const updated = await api.updateWidgetInstance(input);
      set((s) => ({
        instances: s.instances.map((w) => (w.id === updated.id ? updated : w)),
        lastError: null,
      }));
    } catch (err) {
      const msg = toErrorMessage(err, "Failed to save widget changes.");
      set({ lastError: msg });
      useToastStore.getState().push(msg, "error");
    }
  },

  async reorderInstances(workspaceId, orderedIds) {
    const previous = get().instances;
    const map = new Map(previous.map((w) => [w.id, w]));
    const reordered = orderedIds
      .map((id, idx) => {
        const item = map.get(id);
        return item ? { ...item, orderIndex: idx } : null;
      })
      .filter((x): x is WidgetInstance => x !== null);
    set({ instances: reordered, lastError: null });
    try {
      await api.reorderWidgetInstances(workspaceId, orderedIds);
      return true;
    } catch (err) {
      const msg = toErrorMessage(err, "Failed to save new widget order.");
      set({ instances: previous, lastError: msg });
      useToastStore.getState().push(msg, "error");
      return false;
    }
  },

  async removeWidgetInstance(id) {
    const previous = get().instances;
    set((s) => ({
      instances: s.instances.filter((w) => w.id !== id),
      lastError: null,
    }));
    try {
      await api.deleteWidgetInstance(id);
      return true;
    } catch (err) {
      const msg = toErrorMessage(err, "Failed to remove widget from board.");
      set({ instances: previous, lastError: msg });
      useToastStore.getState().push(msg, "error");
      return false;
    }
  },

  async createCustomWidget(input) {
    const created = await api.createCustomWidget(input);
    await Promise.all([
      get().loadCustomWidgets(),
      useAppStore.getState().refreshActivity(),
    ]);
    return created;
  },

  async updateCustomWidget(input) {
    await api.updateCustomWidget(input);
    await get().loadCustomWidgets();
  },

  async deleteCustomWidget(id) {
    await api.deleteCustomWidget(id);
    const activeWs = useAppStore.getState().settings.activeWorkspaceId;
    await get().loadForWorkspace(activeWs);
  },
}));
