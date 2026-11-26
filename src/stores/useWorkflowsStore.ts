import { create } from "zustand";
import { api } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type {
  CreateTriggerInput,
  CreateWorkflowInput,
  UpdateWorkflowInput,
  Workflow,
  WorkflowRun,
  WorkflowTrigger,
} from "@/types/core";
import {
  WorkflowExecutionController,
  type LiveRunState,
} from "@/workflows/runner";

let activeController: WorkflowExecutionController | null = null;

interface WorkflowsStoreState {
  workflows: Workflow[];
  runs: WorkflowRun[];
  triggers: WorkflowTrigger[];
  liveRun: LiveRunState | null;

  loadWorkflows: () => Promise<void>;
  loadRuns: (workflowId?: string) => Promise<void>;
  loadTriggers: () => Promise<void>;
  createWorkflow: (input: CreateWorkflowInput) => Promise<Workflow>;
  updateWorkflow: (input: UpdateWorkflowInput) => Promise<Workflow>;
  duplicateWorkflow: (id: string) => Promise<Workflow>;
  deleteWorkflow: (id: string) => Promise<void>;

  createTrigger: (input: CreateTriggerInput) => Promise<WorkflowTrigger>;
  toggleTrigger: (id: string, enabled: boolean) => Promise<void>;
  deleteTrigger: (id: string) => Promise<void>;

  runWorkflow: (
    workflow: Workflow,
    initialVars?: Record<string, string>
  ) => Promise<void>;
  pauseRun: () => void;
  resumeRun: () => void;
  cancelRun: () => void;
  submitRunInput: (value: string) => void;
  dismissLiveRun: () => void;
}

export const useWorkflowsStore = create<WorkflowsStoreState>((set, get) => ({
  workflows: [],
  runs: [],
  triggers: [],
  liveRun: null,

  async loadWorkflows() {
    const workflows = await api.listWorkflows();
    set({ workflows });
  },

  async loadRuns(workflowId) {
    const runs = await api.listWorkflowRuns(workflowId, 60);
    set({ runs });
  },

  async loadTriggers() {
    const triggers = await api.listWorkflowTriggers();
    set({ triggers });
  },

  async createWorkflow(input) {
    const created = await api.createWorkflow(input);
    await Promise.all([
      get().loadWorkflows(),
      useAppStore.getState().refreshActivity(),
    ]);
    return created;
  },

  async updateWorkflow(input) {
    const updated = await api.updateWorkflow(input);
    await get().loadWorkflows();
    return updated;
  },

  async duplicateWorkflow(id) {
    const copy = await api.duplicateWorkflow(id);
    await Promise.all([
      get().loadWorkflows(),
      useAppStore.getState().refreshActivity(),
    ]);
    return copy;
  },

  async deleteWorkflow(id) {
    await api.deleteWorkflow(id);
    await Promise.all([
      get().loadWorkflows(),
      useAppStore.getState().refreshActivity(),
    ]);
  },

  async createTrigger(input) {
    const created = await api.createWorkflowTrigger(input);
    await Promise.all([
      get().loadTriggers(),
      useAppStore.getState().refreshActivity(),
    ]);
    return created;
  },

  async toggleTrigger(id, enabled) {
    await api.toggleWorkflowTrigger(id, enabled);
    await get().loadTriggers();
  },

  async deleteTrigger(id) {
    await api.deleteWorkflowTrigger(id);
    await get().loadTriggers();
  },

  async runWorkflow(workflow, initialVars) {
    if (activeController && get().liveRun?.running) {
      return;
    }
    const controller = new WorkflowExecutionController(workflow, {
      onStateChange: (liveRun) => set({ liveRun }),
      onComplete: async () => {
        activeController = null;
        await Promise.all([
          get().loadWorkflows(),
          get().loadRuns(),
          useAppStore.getState().refreshActivity(),
        ]);
      },
    });
    activeController = controller;
    await controller.run(workflow, initialVars);
  },

  pauseRun() {
    activeController?.pause();
  },

  resumeRun() {
    activeController?.resume();
  },

  cancelRun() {
    activeController?.cancel();
  },

  submitRunInput(value) {
    activeController?.submitInput(value);
  },

  dismissLiveRun() {
    if (!get().liveRun?.running) {
      set({ liveRun: null });
    }
  },
}));
