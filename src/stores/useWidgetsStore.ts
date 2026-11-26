import { create } from "zustand";
import { api } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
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

  loadForWorkspace: (workspaceId: string) => Promise<void>;
  loadCustomWidgets: () => Promise<void>;
  addWidgetToBoard: (
    input: CreateWidgetInstanceInput
  ) => Promise<WidgetInstance>;
  updateWidgetInstance: (input: UpdateWidgetInstanceInput) => Promise<void>;
  reorderInstances: (
    workspaceId: string,
    orderedIds: string[]
  ) => Promise<void>;
  removeWidgetInstance: (id: string) => Promise<void>;

  createCustomWidget: (input: CreateCustomWidgetInput) => Promise<CustomWidget>;
  updateCustomWidget: (input: UpdateCustomWidgetInput) => Promise<void>;
  deleteCustomWidget: (id: string) => Promise<void>;
}

export const useWidgetsStore = create<WidgetsStoreState>((set, get) => ({
  instances: [],
  customWidgets: [],
  loading: false,

  async loadForWorkspace(workspaceId) {
    set({ loading: true });
    try {
      const [instances, customWidgets] = await Promise.all([
        api.listWidgetInstances(workspaceId),
        api.listCustomWidgets(),
      ]);
      set({ instances, customWidgets, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  async loadCustomWidgets() {
    const customWidgets = await api.listCustomWidgets();
    set({ customWidgets });
  },

  async addWidgetToBoard(input) {
    const created = await api.createWidgetInstance(input);
    set((s) => ({ instances: [...s.instances, created] }));
    void useAppStore.getState().refreshActivity();
    return created;
  },

  async updateWidgetInstance(input) {
    const updated = await api.updateWidgetInstance(input);
    set((s) => ({
      instances: s.instances.map((w) => (w.id === updated.id ? updated : w)),
    }));
  },

  async reorderInstances(workspaceId, orderedIds) {
    const map = new Map(get().instances.map((w) => [w.id, w]));
    const reordered = orderedIds
      .map((id, idx) => {
        const item = map.get(id);
        return item ? { ...item, orderIndex: idx } : null;
      })
      .filter((x): x is WidgetInstance => x !== null);
    set({ instances: reordered });
    await api.reorderWidgetInstances(workspaceId, orderedIds);
  },

  async removeWidgetInstance(id) {
    set((s) => ({ instances: s.instances.filter((w) => w.id !== id) }));
    await api.deleteWidgetInstance(id);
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
