import { invoke } from "@tauri-apps/api/core";
import { z } from "zod";
import {
  ActivityEntrySchema,
  AppInfoSchema,
  AppSettingsSchema,
  CreateIdeaInputSchema,
  CreateWorkspaceInputSchema,
  DashboardWidgetConfigSchema,
  IdeaSchema,
  LocalDataExportSchema,
  ModuleStateSchema,
  StorageInfoSchema,
  SystemSnapshotSchema,
  UpdateIdeaInputSchema,
  UpdateWorkspaceInputSchema,
  WorkspaceSchema,
  type ActivityEntry,
  type AppInfo,
  type AppSettings,
  type CreateIdeaInput,
  type CreateWorkspaceInput,
  type DashboardWidgetConfig,
  type Idea,
  type LocalDataExport,
  type ModuleState,
  type StorageInfo,
  type SystemSnapshot,
  type UpdateIdeaInput,
  type UpdateWorkspaceInput,
  type Workspace,
} from "@/types/core";

export const api = {
  async getAppInfo(): Promise<AppInfo> {
    const res = await invoke("get_app_info");
    return AppInfoSchema.parse(res);
  },

  async getStorageInfo(): Promise<StorageInfo> {
    const res = await invoke("get_storage_info");
    return StorageInfoSchema.parse(res);
  },

  async getSettings(): Promise<AppSettings> {
    const res = await invoke("get_settings");
    return AppSettingsSchema.parse(res);
  },

  async updateSettings(settings: AppSettings): Promise<AppSettings> {
    const valid = AppSettingsSchema.parse(settings);
    const res = await invoke("update_settings", { settings: valid });
    return AppSettingsSchema.parse(res);
  },

  async resetSettings(): Promise<AppSettings> {
    const res = await invoke("reset_settings");
    return AppSettingsSchema.parse(res);
  },

  async listWorkspaces(): Promise<Workspace[]> {
    const res = await invoke("list_workspaces");
    return z.array(WorkspaceSchema).parse(res);
  },

  async createWorkspace(input: CreateWorkspaceInput): Promise<Workspace> {
    const valid = CreateWorkspaceInputSchema.parse(input);
    const res = await invoke("create_workspace", { input: valid });
    return WorkspaceSchema.parse(res);
  },

  async updateWorkspace(input: UpdateWorkspaceInput): Promise<Workspace> {
    const valid = UpdateWorkspaceInputSchema.parse(input);
    const res = await invoke("update_workspace", { input: valid });
    return WorkspaceSchema.parse(res);
  },

  async deleteWorkspace(id: string): Promise<void> {
    await invoke("delete_workspace", { id });
  },

  async getWorkspaceLayout(workspaceId: string): Promise<DashboardWidgetConfig[]> {
    const res = await invoke("get_workspace_layout", { workspaceId });
    return z.array(DashboardWidgetConfigSchema).parse(res);
  },

  async saveWorkspaceLayout(
    workspaceId: string,
    widgets: DashboardWidgetConfig[]
  ): Promise<DashboardWidgetConfig[]> {
    const valid = z.array(DashboardWidgetConfigSchema).parse(widgets);
    const res = await invoke("save_workspace_layout", {
      workspaceId,
      widgets: valid,
    });
    return z.array(DashboardWidgetConfigSchema).parse(res);
  },

  async listIdeas(): Promise<Idea[]> {
    const res = await invoke("list_ideas");
    return z.array(IdeaSchema).parse(res);
  },

  async createIdea(input: CreateIdeaInput): Promise<Idea> {
    const valid = CreateIdeaInputSchema.parse(input);
    const res = await invoke("create_idea", { input: valid });
    return IdeaSchema.parse(res);
  },

  async updateIdea(input: UpdateIdeaInput): Promise<Idea> {
    const valid = UpdateIdeaInputSchema.parse(input);
    const res = await invoke("update_idea", { input: valid });
    return IdeaSchema.parse(res);
  },

  async deleteIdea(id: string): Promise<void> {
    await invoke("delete_idea", { id });
  },

  async listActivity(limit = 100): Promise<ActivityEntry[]> {
    const res = await invoke("list_activity", { limit });
    return z.array(ActivityEntrySchema).parse(res);
  },

  async clearActivity(): Promise<void> {
    await invoke("clear_activity");
  },

  async exportLocalData(): Promise<LocalDataExport> {
    const res = await invoke("export_local_data");
    return LocalDataExportSchema.parse(res);
  },

  async listModuleStates(): Promise<ModuleState[]> {
    const res = await invoke("list_module_states");
    return z.array(ModuleStateSchema).parse(res);
  },

  async saveModuleState(
    moduleId: string,
    enabled: boolean,
    pinnedSidebar: boolean
  ): Promise<ModuleState> {
    const res = await invoke("save_module_state", {
      moduleId,
      enabled,
      pinnedSidebar,
    });
    return ModuleStateSchema.parse(res);
  },

  async getModuleSettings(moduleId: string): Promise<Record<string, unknown>> {
    const res = await invoke("get_module_settings", { moduleId });
    return z.record(z.string(), z.unknown()).parse(res);
  },

  async saveModuleSettings(
    moduleId: string,
    settings: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const res = await invoke("save_module_settings", { moduleId, settings });
    return z.record(z.string(), z.unknown()).parse(res);
  },

  async getSystemSnapshot(): Promise<SystemSnapshot> {
    const res = await invoke("get_system_snapshot");
    return SystemSnapshotSchema.parse(res);
  },
};
