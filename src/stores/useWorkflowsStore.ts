import { create } from "zustand";
import { api } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type {
  CreateWorkflowInput,
  UpdateWorkflowInput,
  Workflow,
  WorkflowRun,
} from "@/types/core";
import {
  WorkflowExecutionController,
  type LiveRunState,
} from "@/workflows/runner";

let activeController: WorkflowExecutionController | null = null;

interface WorkflowsStoreState {
  workflows: Workflow[];
  runs: WorkflowRun[];
  liveRun: LiveRunState | null;

  loadWorkflows: () => Promise<void>;
  loadRuns: (workflowId?: string) => Promise<void>;
  createWorkflow: (input: CreateWorkflowInput) => Promise<Workflow>;
  updateWorkflow: (input: UpdateWorkflowInput) => Promise<Workflow>;
  duplicateWorkflow: (id: string) => Promise<Workflow>;
  deleteWorkflow: (id: string) => Promise<void>;

  runWorkflow: (workflow: Workflow) => Promise<void>;
  pauseRun: () => void;
  resumeRun: () => void;
  cancelRun: () => void;
  submitRunInput: (value: string) => void;
  dismissLiveRun: () => void;
}

export const useWorkflowsStore = create<WorkflowsStoreState>((set, get) => ({
  workflows: [],
  runs: [],
  liveRun: null,

  async loadWorkflows() {
    const workflows = await api.listWorkflows();
    set({ workflows });
  },

  async loadRuns(workflowId) {
    const runs = await api.listWorkflowRuns(workflowId, 60);
    set({ runs });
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

  async runWorkflow(workflow) {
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
    await controller.run(workflow);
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
