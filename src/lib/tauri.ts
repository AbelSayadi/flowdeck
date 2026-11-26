import { invoke } from "@tauri-apps/api/core";
import { z } from "zod";
import {
  ActivityEntrySchema,
  AgentProfileSchema,
  AiConversationSchema,
  AiMessageSchema,
  AiOrchestratorResponseSchema,
  AiProviderViewSchema,
  AiTaskEntrySchema,
  AppInfoSchema,
  AppSettingsSchema,
  ClipboardEntrySchema,
  CommandOutputSchema,
  CreateAgentProfileInputSchema,
  CreateCustomWidgetInputSchema,
  CreateIdeaInputSchema,
  CreateLauncherItemInputSchema,
  CreateMcpServerInputSchema,
  CreateModuleTemplateInputSchema,
  CreateNoteInputSchema,
  CreateSessionInputSchema,
  CreateTriggerInputSchema,
  CreateWidgetInstanceInputSchema,
  CreateWorkflowInputSchema,
  CreateWorkspaceInputSchema,
  CustomWidgetSchema,
  DashboardWidgetConfigSchema,
  FileSearchInputSchema,
  FileSearchResultSchema,
  IdeaSchema,
  ImportedModuleRecordSchema,
  LauncherItemSchema,
  LocalDataExportSchema,
  McpServerSchema,
  ModuleInspectionResultSchema,
  ModuleStateSchema,
  NoteSchema,
  RecordWorkflowRunInputSchema,
  SessionSnapshotSchema,
  StorageInfoSchema,
  SystemSnapshotSchema,
  TemplateCreationResultSchema,
  UpdateAiProviderInputSchema,
  UpdateCustomWidgetInputSchema,
  UpdateIdeaInputSchema,
  UpdateLauncherItemInputSchema,
  UpdateNoteInputSchema,
  UpdateSessionInputSchema,
  UpdateWidgetInstanceInputSchema,
  UpdateWorkflowInputSchema,
  UpdateWorkspaceInputSchema,
  WidgetInstanceSchema,
  WorkflowRunSchema,
  WorkflowSchema,
  WorkflowTriggerSchema,
  WorkspaceSchema,
  type ActivityEntry,
  type AgentProfile,
  type AiConversation,
  type AiMessage,
  type AiOrchestratorResponse,
  type AiProviderView,
  type AiTaskEntry,
  type AiToolCall,
  type AppInfo,
  type AppSettings,
  type ClipboardEntry,
  type CommandOutput,
  type CreateAgentProfileInput,
  type CreateCustomWidgetInput,
  type CreateIdeaInput,
  type CreateLauncherItemInput,
  type CreateMcpServerInput,
  type CreateModuleTemplateInput,
  type CreateNoteInput,
  type CreateSessionInput,
  type CreateTriggerInput,
  type CreateWidgetInstanceInput,
  type CreateWorkflowInput,
  type CreateWorkspaceInput,
  type CustomWidget,
  type DashboardWidgetConfig,
  type FileSearchInput,
  type FileSearchResult,
  type Idea,
  type ImportedModuleRecord,
  type LauncherItem,
  type LauncherKind,
  type LocalDataExport,
  type McpServer,
  type ModuleInspectionResult,
  type ModuleState,
  type Note,
  type RecordWorkflowRunInput,
  type SessionSnapshot,
  type StorageInfo,
  type SystemSnapshot,
  type TemplateCreationResult,
  type UpdateAiProviderInput,
  type UpdateCustomWidgetInput,
  type UpdateIdeaInput,
  type UpdateLauncherItemInput,
  type UpdateNoteInput,
  type UpdateSessionInput,
  type UpdateWidgetInstanceInput,
  type UpdateWorkflowInput,
  type UpdateWorkspaceInput,
  type WidgetInstance,
  type Workflow,
  type WorkflowRun,
  type WorkflowTrigger,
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

  async getUserHomeDir(): Promise<string> {
    const res = await invoke("get_user_home_dir");
    return z.string().parse(res);
  },

  async listLauncherItems(): Promise<LauncherItem[]> {
    const res = await invoke("list_launcher_items");
    return z.array(LauncherItemSchema).parse(res);
  },

  async createLauncherItem(
    input: CreateLauncherItemInput
  ): Promise<LauncherItem> {
    const valid = CreateLauncherItemInputSchema.parse(input);
    const res = await invoke("create_launcher_item", { input: valid });
    return LauncherItemSchema.parse(res);
  },

  async updateLauncherItem(
    input: UpdateLauncherItemInput
  ): Promise<LauncherItem> {
    const valid = UpdateLauncherItemInputSchema.parse(input);
    const res = await invoke("update_launcher_item", { input: valid });
    return LauncherItemSchema.parse(res);
  },

  async deleteLauncherItem(id: string): Promise<void> {
    await invoke("delete_launcher_item", { id });
  },

  async launchItem(id: string): Promise<LauncherItem> {
    const res = await invoke("launch_item", { id });
    return LauncherItemSchema.parse(res);
  },

  async openTarget(kind: LauncherKind, target: string): Promise<void> {
    await invoke("open_target", { kind, target });
  },

  async revealInExplorer(path: string): Promise<void> {
    await invoke("reveal_in_explorer", { path });
  },

  async listNotes(): Promise<Note[]> {
    const res = await invoke("list_notes");
    return z.array(NoteSchema).parse(res);
  },

  async createNote(input: CreateNoteInput): Promise<Note> {
    const valid = CreateNoteInputSchema.parse(input);
    const res = await invoke("create_note", { input: valid });
    return NoteSchema.parse(res);
  },

  async updateNote(input: UpdateNoteInput): Promise<Note> {
    const valid = UpdateNoteInputSchema.parse(input);
    const res = await invoke("update_note", { input: valid });
    return NoteSchema.parse(res);
  },

  async deleteNote(id: string): Promise<void> {
    await invoke("delete_note", { id });
  },

  async searchFiles(input: FileSearchInput): Promise<FileSearchResult[]> {
    const valid = FileSearchInputSchema.parse(input);
    const res = await invoke("search_files", { input: valid });
    return z.array(FileSearchResultSchema).parse(res);
  },

  async listSessions(): Promise<SessionSnapshot[]> {
    const res = await invoke("list_sessions");
    return z.array(SessionSnapshotSchema).parse(res);
  },

  async createSession(input: CreateSessionInput): Promise<SessionSnapshot> {
    const valid = CreateSessionInputSchema.parse(input);
    const res = await invoke("create_session", { input: valid });
    return SessionSnapshotSchema.parse(res);
  },

  async updateSession(input: UpdateSessionInput): Promise<SessionSnapshot> {
    const valid = UpdateSessionInputSchema.parse(input);
    const res = await invoke("update_session", { input: valid });
    return SessionSnapshotSchema.parse(res);
  },

  async deleteSession(id: string): Promise<void> {
    await invoke("delete_session", { id });
  },

  async restoreSession(id: string): Promise<string[]> {
    const res = await invoke("restore_session", { id });
    return z.array(z.string()).parse(res);
  },

  async listWorkflows(): Promise<Workflow[]> {
    const res = await invoke("list_workflows");
    return z.array(WorkflowSchema).parse(res);
  },

  async createWorkflow(input: CreateWorkflowInput): Promise<Workflow> {
    const valid = CreateWorkflowInputSchema.parse(input);
    const res = await invoke("create_workflow", { input: valid });
    return WorkflowSchema.parse(res);
  },

  async updateWorkflow(input: UpdateWorkflowInput): Promise<Workflow> {
    const valid = UpdateWorkflowInputSchema.parse(input);
    const res = await invoke("update_workflow", { input: valid });
    return WorkflowSchema.parse(res);
  },

  async duplicateWorkflow(id: string): Promise<Workflow> {
    const res = await invoke("duplicate_workflow", { id });
    return WorkflowSchema.parse(res);
  },

  async deleteWorkflow(id: string): Promise<void> {
    await invoke("delete_workflow", { id });
  },

  async recordWorkflowRun(
    input: RecordWorkflowRunInput
  ): Promise<WorkflowRun> {
    const valid = RecordWorkflowRunInputSchema.parse(input);
    const res = await invoke("record_workflow_run", { input: valid });
    return WorkflowRunSchema.parse(res);
  },

  async listWorkflowRuns(
    workflowId?: string,
    limit = 50
  ): Promise<WorkflowRun[]> {
    const res = await invoke("list_workflow_runs", {
      workflowId: workflowId ?? null,
      limit,
    });
    return z.array(WorkflowRunSchema).parse(res);
  },

  async runApprovedCommand(
    command: string,
    workingDir?: string
  ): Promise<CommandOutput> {
    const res = await invoke("run_approved_command", {
      command,
      workingDir: workingDir || null,
    });
    return CommandOutputSchema.parse(res);
  },

  async listAiProviders(): Promise<AiProviderView[]> {
    const res = await invoke("list_ai_providers");
    return z.array(AiProviderViewSchema).parse(res);
  },

  async updateAiProvider(
    input: UpdateAiProviderInput
  ): Promise<AiProviderView> {
    const valid = UpdateAiProviderInputSchema.parse(input);
    const res = await invoke("update_ai_provider", { input: valid });
    return AiProviderViewSchema.parse(res);
  },

  async setActiveAiProvider(id: string): Promise<AiProviderView[]> {
    const res = await invoke("set_active_ai_provider", { id });
    return z.array(AiProviderViewSchema).parse(res);
  },

  async testAiProvider(id: string): Promise<string> {
    const res = await invoke("test_ai_provider", { id });
    return z.string().parse(res);
  },

  async listAiConversations(): Promise<AiConversation[]> {
    const res = await invoke("list_ai_conversations");
    return z.array(AiConversationSchema).parse(res);
  },

  async createAiConversation(title: string): Promise<AiConversation> {
    const res = await invoke("create_ai_conversation", { title });
    return AiConversationSchema.parse(res);
  },

  async deleteAiConversation(id: string): Promise<void> {
    await invoke("delete_ai_conversation", { id });
  },

  async listAiMessages(conversationId: string): Promise<AiMessage[]> {
    const res = await invoke("list_ai_messages", { conversationId });
    return z.array(AiMessageSchema).parse(res);
  },

  async saveAiMessage(input: {
    conversationId: string;
    role: string;
    content: string;
    plan: string[];
    toolCalls: AiToolCall[];
  }): Promise<AiMessage> {
    const res = await invoke("save_ai_message", { input });
    return AiMessageSchema.parse(res);
  },

  async updateAiMessageTools(
    messageId: string,
    toolCalls: AiToolCall[]
  ): Promise<void> {
    await invoke("update_ai_message_tools", { messageId, toolCalls });
  },

  async listAiTasks(limit = 100): Promise<AiTaskEntry[]> {
    const res = await invoke("list_ai_tasks", { limit });
    return z.array(AiTaskEntrySchema).parse(res);
  },

  async recordAiTask(input: {
    conversationId: string;
    toolName: string;
    argsJson: string;
    status: string;
    resultSummary: string;
  }): Promise<AiTaskEntry> {
    const res = await invoke("record_ai_task", { input });
    return AiTaskEntrySchema.parse(res);
  },

  async aiOrchestratorTurn(input: {
    history: { role: string; content: string }[];
    toolsPrompt: string;
    profilePrompt?: string | null;
  }): Promise<AiOrchestratorResponse> {
    const res = await invoke("ai_orchestrator_turn", {
      input: {
        history: input.history,
        toolsPrompt: input.toolsPrompt,
        profilePrompt: input.profilePrompt ?? null,
      },
    });
    return AiOrchestratorResponseSchema.parse(res);
  },

  async inspectModuleSource(
    sourcePath: string
  ): Promise<ModuleInspectionResult> {
    const res = await invoke("inspect_module_source", { sourcePath });
    return ModuleInspectionResultSchema.parse(res);
  },

  async installImportedModule(
    sourcePath: string
  ): Promise<ImportedModuleRecord> {
    const res = await invoke("install_imported_module", { sourcePath });
    return ImportedModuleRecordSchema.parse(res);
  },

  async listImportedModules(): Promise<ImportedModuleRecord[]> {
    const res = await invoke("list_imported_modules");
    return z.array(ImportedModuleRecordSchema).parse(res);
  },

  async getImportedModuleEntry(moduleId: string): Promise<string> {
    const res = await invoke("get_imported_module_entry", { moduleId });
    return z.string().parse(res);
  },

  async removeImportedModule(moduleId: string): Promise<void> {
    await invoke("remove_imported_module", { moduleId });
  },

  async exportModuleZip(
    moduleId: string,
    destinationPath: string
  ): Promise<string> {
    const res = await invoke("export_module_zip", {
      moduleId,
      destinationPath,
    });
    return z.string().parse(res);
  },

  async createCustomModuleTemplate(
    input: CreateModuleTemplateInput
  ): Promise<TemplateCreationResult> {
    const valid = CreateModuleTemplateInputSchema.parse(input);
    const res = await invoke("create_custom_module_template", { input: valid });
    return TemplateCreationResultSchema.parse(res);
  },

  async listWorkflowTriggers(): Promise<WorkflowTrigger[]> {
    const res = await invoke("list_workflow_triggers");
    return z.array(WorkflowTriggerSchema).parse(res);
  },

  async createWorkflowTrigger(
    input: CreateTriggerInput
  ): Promise<WorkflowTrigger> {
    const valid = CreateTriggerInputSchema.parse(input);
    const res = await invoke("create_workflow_trigger", { input: valid });
    return WorkflowTriggerSchema.parse(res);
  },

  async toggleWorkflowTrigger(id: string, enabled: boolean): Promise<void> {
    await invoke("toggle_workflow_trigger", { id, enabled });
  },

  async deleteWorkflowTrigger(id: string): Promise<void> {
    await invoke("delete_workflow_trigger", { id });
  },

  async markTriggerFired(id: string): Promise<string> {
    const res = await invoke("mark_trigger_fired", { id });
    return z.string().parse(res);
  },

  async pollDirectoryChanges(
    watchDir: string,
    sinceIso: string,
    extensionFilter?: string
  ): Promise<string | null> {
    const res = await invoke("poll_directory_changes", {
      watchDir,
      sinceIso,
      extensionFilter: extensionFilter || null,
    });
    return z.string().nullable().parse(res);
  },

  async listLocalOllamaModels(baseUrl: string): Promise<string[]> {
    const res = await invoke("list_local_ollama_models", { baseUrl });
    return z.array(z.string()).parse(res);
  },

  async listAgentProfiles(): Promise<AgentProfile[]> {
    const res = await invoke("list_agent_profiles");
    return z.array(AgentProfileSchema).parse(res);
  },

  async createAgentProfile(
    input: CreateAgentProfileInput
  ): Promise<AgentProfile> {
    const valid = CreateAgentProfileInputSchema.parse(input);
    const res = await invoke("create_agent_profile", { input: valid });
    return AgentProfileSchema.parse(res);
  },

  async setActiveAgentProfile(id: string): Promise<AgentProfile[]> {
    const res = await invoke("set_active_agent_profile", { id });
    return z.array(AgentProfileSchema).parse(res);
  },

  async deleteAgentProfile(id: string): Promise<void> {
    await invoke("delete_agent_profile", { id });
  },

  async listMcpServers(): Promise<McpServer[]> {
    const res = await invoke("list_mcp_servers");
    return z.array(McpServerSchema).parse(res);
  },

  async createMcpServer(input: CreateMcpServerInput): Promise<McpServer> {
    const valid = CreateMcpServerInputSchema.parse(input);
    const res = await invoke("create_mcp_server", { input: valid });
    return McpServerSchema.parse(res);
  },

  async toggleMcpServer(id: string, enabled: boolean): Promise<void> {
    await invoke("toggle_mcp_server", { id, enabled });
  },

  async deleteMcpServer(id: string): Promise<void> {
    await invoke("delete_mcp_server", { id });
  },

  async probeMcpServer(id: string): Promise<McpServer> {
    const res = await invoke("probe_mcp_server", { id });
    return McpServerSchema.parse(res);
  },

  async backupDatabase(destinationPath: string): Promise<string> {
    const res = await invoke("backup_database", { destinationPath });
    return z.string().parse(res);
  },

  async restoreDatabase(backupPath: string): Promise<void> {
    await invoke("restore_database", { backupPath });
  },

  async listWidgetInstances(workspaceId: string): Promise<WidgetInstance[]> {
    const res = await invoke("list_widget_instances", { workspaceId });
    return z.array(WidgetInstanceSchema).parse(res);
  },

  async createWidgetInstance(
    input: CreateWidgetInstanceInput
  ): Promise<WidgetInstance> {
    const valid = CreateWidgetInstanceInputSchema.parse(input);
    const res = await invoke("create_widget_instance", { input: valid });
    return WidgetInstanceSchema.parse(res);
  },

  async updateWidgetInstance(
    input: UpdateWidgetInstanceInput
  ): Promise<WidgetInstance> {
    const valid = UpdateWidgetInstanceInputSchema.parse(input);
    const res = await invoke("update_widget_instance", { input: valid });
    return WidgetInstanceSchema.parse(res);
  },

  async reorderWidgetInstances(
    workspaceId: string,
    orderedIds: string[]
  ): Promise<void> {
    await invoke("reorder_widget_instances", { workspaceId, orderedIds });
  },

  async deleteWidgetInstance(id: string): Promise<void> {
    await invoke("delete_widget_instance", { id });
  },

  async resetWorkspaceWidgets(workspaceId: string): Promise<WidgetInstance[]> {
    const res = await invoke("reset_workspace_widgets", { workspaceId });
    return z.array(WidgetInstanceSchema).parse(res);
  },

  async listCustomWidgets(): Promise<CustomWidget[]> {
    const res = await invoke("list_custom_widgets");
    return z.array(CustomWidgetSchema).parse(res);
  },

  async createCustomWidget(
    input: CreateCustomWidgetInput
  ): Promise<CustomWidget> {
    const valid = CreateCustomWidgetInputSchema.parse(input);
    const res = await invoke("create_custom_widget", { input: valid });
    return CustomWidgetSchema.parse(res);
  },

  async updateCustomWidget(
    input: UpdateCustomWidgetInput
  ): Promise<CustomWidget> {
    const valid = UpdateCustomWidgetInputSchema.parse(input);
    const res = await invoke("update_custom_widget", { input: valid });
    return CustomWidgetSchema.parse(res);
  },

  async deleteCustomWidget(id: string): Promise<void> {
    await invoke("delete_custom_widget", { id });
  },

  async hideToTray(): Promise<void> {
    await invoke("hide_to_tray");
  },

  async quitApp(): Promise<void> {
    await invoke("quit_app");
  },

  async updateGlobalHotkey(hotkey: string): Promise<string> {
    const res = await invoke("update_global_hotkey", { hotkey });
    return z.string().parse(res);
  },

  async listClipboardHistory(limit = 100): Promise<ClipboardEntry[]> {
    const res = await invoke("list_clipboard_history", { limit });
    return z.array(ClipboardEntrySchema).parse(res);
  },

  async toggleClipboardPin(id: string, pinned: boolean): Promise<void> {
    await invoke("toggle_clipboard_pin", { id, pinned });
  },

  async copyClipboardEntry(id: string): Promise<void> {
    await invoke("copy_clipboard_entry", { id });
  },

  async deleteClipboardEntry(id: string): Promise<void> {
    await invoke("delete_clipboard_entry", { id });
  },

  async clearClipboardHistory(keepPinned = true): Promise<void> {
    await invoke("clear_clipboard_history", { keepPinned });
  },

  async getWidgetInstance(id: string): Promise<WidgetInstance> {
    const res = await invoke("get_widget_instance", { id });
    return WidgetInstanceSchema.parse(res);
  },

  async openFloatingWidget(
    widgetId: string,
    title: string,
    bounds?: { x?: number; y?: number; width?: number; height?: number }
  ): Promise<void> {
    await invoke("open_floating_widget", {
      widgetId,
      title,
      x: bounds?.x ?? null,
      y: bounds?.y ?? null,
      width: bounds?.width ?? null,
      height: bounds?.height ?? null,
    });
  },

  async setFloatingAlwaysOnTop(
    label: string,
    alwaysOnTop: boolean
  ): Promise<void> {
    await invoke("set_floating_always_on_top", { label, alwaysOnTop });
  },

  async getLaunchOnStartup(): Promise<boolean> {
    const res = await invoke("get_launch_on_startup");
    return z.boolean().parse(res);
  },

  async setLaunchOnStartup(enabled: boolean): Promise<boolean> {
    const res = await invoke("set_launch_on_startup", { enabled });
    return z.boolean().parse(res);
  },

  async listListeningPorts(): Promise<
    { port: number; address: string; pid: number; processName: string }[]
  > {
    const res = await invoke("list_listening_ports");
    return z
      .array(
        z.object({
          port: z.number(),
          address: z.string(),
          pid: z.number(),
          processName: z.string(),
        })
      )
      .parse(res);
  },

  async killProcessByPid(pid: number): Promise<void> {
    await invoke("kill_process_by_pid", { pid });
  },

  async getLiveSystemMetrics(): Promise<{
    memoryLoadPercent: number;
    memoryUsedMb: number;
    memoryTotalMb: number;
    cpuPercent: number;
  }> {
    const res = await invoke("get_live_system_metrics");
    return z
      .object({
        memoryLoadPercent: z.number(),
        memoryUsedMb: z.number(),
        memoryTotalMb: z.number(),
        cpuPercent: z.number(),
      })
      .parse(res);
  },
};
