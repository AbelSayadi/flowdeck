import { z } from "zod";

export const AccentColorSchema = z.enum(["sky", "emerald", "amber", "violet"]);
export type AccentColor = z.infer<typeof AccentColorSchema>;

export const ThemePresetSchema = z.enum([
  "midnight",
  "ocean",
  "obsidian",
  "amethyst",
  "slate",
]);
export type ThemePreset = z.infer<typeof ThemePresetSchema>;

export const GlassStrengthSchema = z.enum(["clear", "balanced", "frosted"]);
export type GlassStrength = z.infer<typeof GlassStrengthSchema>;

export const IdeaStatusSchema = z.enum([
  "idea",
  "planned",
  "in_progress",
  "completed",
]);
export type IdeaStatus = z.infer<typeof IdeaStatusSchema>;

export const NavPageSchema = z.enum([
  "dashboard",
  "widgets",
  "workspaces",
  "modules",
  "workflows",
  "ai-assistant",
  "ideas-vault",
  "activity",
  "settings",
]);
export type NavPage = z.infer<typeof NavPageSchema>;

export const AppInfoSchema = z.object({
  name: z.string(),
  version: z.string(),
  os: z.string(),
  arch: z.string(),
});
export type AppInfo = z.infer<typeof AppInfoSchema>;

export const StorageInfoSchema = z.object({
  dbPath: z.string(),
  dbSizeBytes: z.number(),
  workspaceCount: z.number(),
  ideaCount: z.number(),
  activityCount: z.number(),
});
export type StorageInfo = z.infer<typeof StorageInfoSchema>;

export const AppSettingsSchema = z.object({
  accentColor: AccentColorSchema,
  compactMode: z.boolean(),
  sidebarCollapsed: z.boolean(),
  clock24h: z.boolean(),
  confirmDestructive: z.boolean(),
  activeWorkspaceId: z.string(),
  themePreset: ThemePresetSchema.default("midnight"),
  glassStrength: GlassStrengthSchema.default("balanced"),
  minimizeToTray: z.boolean().default(true),
  globalHotkey: z.string().default("Alt+Space"),
});
export type AppSettings = z.infer<typeof AppSettingsSchema>;

export const WorkspaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  color: AccentColorSchema,
  isDefault: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Workspace = z.infer<typeof WorkspaceSchema>;

export const CreateWorkspaceInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60, "Max 60 characters"),
  description: z.string().trim().max(240).default(""),
  color: AccentColorSchema.default("sky"),
});
export type CreateWorkspaceInput = z.infer<typeof CreateWorkspaceInputSchema>;

export const UpdateWorkspaceInputSchema = CreateWorkspaceInputSchema.extend({
  id: z.string().min(1),
});
export type UpdateWorkspaceInput = z.infer<typeof UpdateWorkspaceInputSchema>;

export const DashboardWidgetConfigSchema = z.object({
  id: z.string(),
  visible: z.boolean(),
  span: z.number().int().min(1).max(2),
});
export type DashboardWidgetConfig = z.infer<typeof DashboardWidgetConfigSchema>;

export const IdeaSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  category: z.string(),
  status: IdeaStatusSchema,
  isDevTask: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Idea = z.infer<typeof IdeaSchema>;

export const CreateIdeaInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(140, "Max 140 characters"),
  description: z.string().trim().max(2000).default(""),
  category: z.string().trim().min(1).max(40).default("General"),
  status: IdeaStatusSchema.default("idea"),
});
export type CreateIdeaInput = z.infer<typeof CreateIdeaInputSchema>;

export const UpdateIdeaInputSchema = CreateIdeaInputSchema.extend({
  id: z.string().min(1),
  isDevTask: z.boolean(),
});
export type UpdateIdeaInput = z.infer<typeof UpdateIdeaInputSchema>;

export const ActivityEntrySchema = z.object({
  id: z.string(),
  action: z.string(),
  category: z.string(),
  details: z.string(),
  createdAt: z.string(),
});
export type ActivityEntry = z.infer<typeof ActivityEntrySchema>;

export const LocalDataExportSchema = z.object({
  exportedAt: z.string(),
  appVersion: z.string(),
  settings: AppSettingsSchema,
  workspaces: z.array(WorkspaceSchema),
  ideas: z.array(IdeaSchema),
  activity: z.array(ActivityEntrySchema),
});
export type LocalDataExport = z.infer<typeof LocalDataExportSchema>;

export const ModuleStateSchema = z.object({
  id: z.string(),
  enabled: z.boolean(),
  pinnedSidebar: z.boolean(),
  updatedAt: z.string(),
});
export type ModuleState = z.infer<typeof ModuleStateSchema>;

export const SystemSnapshotSchema = z.object({
  os: z.string(),
  arch: z.string(),
  family: z.string(),
  cpuThreads: z.number(),
  appVersion: z.string(),
  dbPath: z.string(),
  dbSizeBytes: z.number(),
  capturedAt: z.string(),
});
export type SystemSnapshot = z.infer<typeof SystemSnapshotSchema>;

export const LauncherKindSchema = z.enum(["app", "folder", "file", "url"]);
export type LauncherKind = z.infer<typeof LauncherKindSchema>;

export const LauncherItemSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  name: z.string(),
  kind: LauncherKindSchema,
  target: z.string(),
  category: z.string(),
  pinned: z.boolean(),
  launchCount: z.number(),
  lastLaunchedAt: z.string().nullable(),
  createdAt: z.string(),
});
export type LauncherItem = z.infer<typeof LauncherItemSchema>;

export const CreateLauncherItemInputSchema = z.object({
  workspaceId: z.string().default("all"),
  name: z.string().trim().min(1, "Name is required").max(80),
  kind: LauncherKindSchema,
  target: z.string().trim().min(1, "Target path or URL is required").max(1000),
  category: z.string().trim().default("General"),
  pinned: z.boolean().default(false),
});
export type CreateLauncherItemInput = z.infer<
  typeof CreateLauncherItemInputSchema
>;

export const UpdateLauncherItemInputSchema =
  CreateLauncherItemInputSchema.extend({
    id: z.string().min(1),
  });
export type UpdateLauncherItemInput = z.infer<
  typeof UpdateLauncherItemInputSchema
>;

export const NoteSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  title: z.string(),
  content: z.string(),
  tags: z.array(z.string()),
  pinned: z.boolean(),
  linkedIdeaId: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Note = z.infer<typeof NoteSchema>;

export const CreateNoteInputSchema = z.object({
  workspaceId: z.string(),
  title: z.string().trim().min(1, "Title is required").max(140),
  content: z.string().default(""),
  tags: z.array(z.string()).default([]),
  pinned: z.boolean().default(false),
  linkedIdeaId: z.string().nullable().default(null),
});
export type CreateNoteInput = z.infer<typeof CreateNoteInputSchema>;

export const UpdateNoteInputSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1, "Title is required").max(140),
  content: z.string(),
  tags: z.array(z.string()),
  pinned: z.boolean(),
  linkedIdeaId: z.string().nullable(),
});
export type UpdateNoteInput = z.infer<typeof UpdateNoteInputSchema>;

export const FileSearchInputSchema = z.object({
  rootDir: z.string().trim().min(1),
  query: z.string().default(""),
  extensions: z.array(z.string()).default([]),
  maxResults: z.number().int().min(1).max(300).default(100),
  ignoreCommonDirs: z.boolean().default(true),
});
export type FileSearchInput = z.infer<typeof FileSearchInputSchema>;

export const FileSearchResultSchema = z.object({
  name: z.string(),
  path: z.string(),
  parent: z.string(),
  isDir: z.boolean(),
  sizeBytes: z.number(),
  modifiedAt: z.string().nullable(),
});
export type FileSearchResult = z.infer<typeof FileSearchResultSchema>;

export const SessionTargetSchema = z.object({
  label: z.string().trim().min(1),
  kind: LauncherKindSchema,
  target: z.string().trim().min(1),
});
export type SessionTarget = z.infer<typeof SessionTargetSchema>;

export const SessionSnapshotSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  name: z.string(),
  description: z.string(),
  targets: z.array(SessionTargetSchema),
  createdAt: z.string(),
  lastRestoredAt: z.string().nullable(),
});
export type SessionSnapshot = z.infer<typeof SessionSnapshotSchema>;

export const CreateSessionInputSchema = z.object({
  workspaceId: z.string(),
  name: z.string().trim().min(1, "Session name is required").max(80),
  description: z.string().trim().max(240).default(""),
  targets: z.array(SessionTargetSchema).min(1, "Add at least one target"),
});
export type CreateSessionInput = z.infer<typeof CreateSessionInputSchema>;

export const UpdateSessionInputSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, "Session name is required").max(80),
  description: z.string().trim().max(240).default(""),
  targets: z.array(SessionTargetSchema).min(1, "Add at least one target"),
});
export type UpdateSessionInput = z.infer<typeof UpdateSessionInputSchema>;

export const WorkflowStepSchema = z.object({
  id: z.string().min(1),
  actionType: z.string().min(1),
  label: z.string().min(1),
  params: z.record(z.string(), z.unknown()),
  continueOnError: z.boolean().default(false),
});
export type WorkflowStep = z.infer<typeof WorkflowStepSchema>;

export const WorkflowSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  name: z.string(),
  description: z.string(),
  favorite: z.boolean(),
  steps: z.array(WorkflowStepSchema),
  runCount: z.number(),
  lastRunAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Workflow = z.infer<typeof WorkflowSchema>;

export const CreateWorkflowInputSchema = z.object({
  workspaceId: z.string().default("all"),
  name: z.string().trim().min(1, "Workflow name is required").max(100),
  description: z.string().trim().max(300).default(""),
  favorite: z.boolean().default(false),
  steps: z.array(WorkflowStepSchema).min(1, "Add at least one step"),
});
export type CreateWorkflowInput = z.infer<typeof CreateWorkflowInputSchema>;

export const UpdateWorkflowInputSchema = CreateWorkflowInputSchema.extend({
  id: z.string().min(1),
});
export type UpdateWorkflowInput = z.infer<typeof UpdateWorkflowInputSchema>;

export const WorkflowStepLogSchema = z.object({
  stepId: z.string(),
  label: z.string(),
  actionType: z.string(),
  status: z.string(),
  message: z.string(),
  durationMs: z.number(),
});
export type WorkflowStepLog = z.infer<typeof WorkflowStepLogSchema>;

export const WorkflowRunSchema = z.object({
  id: z.string(),
  workflowId: z.string(),
  workflowName: z.string(),
  status: z.enum(["completed", "failed", "cancelled"]),
  startedAt: z.string(),
  finishedAt: z.string(),
  durationMs: z.number(),
  error: z.string().nullable(),
  stepLogs: z.array(WorkflowStepLogSchema),
});
export type WorkflowRun = z.infer<typeof WorkflowRunSchema>;

export const RecordWorkflowRunInputSchema = z.object({
  workflowId: z.string(),
  workflowName: z.string(),
  status: z.enum(["completed", "failed", "cancelled"]),
  startedAt: z.string(),
  finishedAt: z.string(),
  durationMs: z.number(),
  error: z.string().nullable(),
  stepLogs: z.array(WorkflowStepLogSchema),
});
export type RecordWorkflowRunInput = z.infer<
  typeof RecordWorkflowRunInputSchema
>;

export const CommandOutputSchema = z.object({
  exitCode: z.number(),
  stdout: z.string(),
  stderr: z.string(),
});
export type CommandOutput = z.infer<typeof CommandOutputSchema>;

export const AiProviderViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(["ollama", "gemini", "openai", "anthropic"]),
  baseUrl: z.string(),
  model: z.string(),
  hasApiKey: z.boolean(),
  apiKeyMasked: z.string(),
  isActive: z.boolean(),
  updatedAt: z.string(),
});
export type AiProviderView = z.infer<typeof AiProviderViewSchema>;

export const UpdateAiProviderInputSchema = z.object({
  id: z.string().min(1),
  baseUrl: z.string().trim().min(1),
  model: z.string().trim().min(1),
  apiKey: z.string().nullable().default(null),
  clearApiKey: z.boolean().default(false),
});
export type UpdateAiProviderInput = z.infer<typeof UpdateAiProviderInputSchema>;

export const AiConversationSchema = z.object({
  id: z.string(),
  title: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type AiConversation = z.infer<typeof AiConversationSchema>;

export const AiToolCallSchema = z.object({
  id: z.string(),
  toolName: z.string(),
  args: z.record(z.string(), z.unknown()),
  reason: z.string(),
  status: z.string(),
  resultSummary: z.string().nullable(),
});
export type AiToolCall = z.infer<typeof AiToolCallSchema>;

export const AiMessageSchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  role: z.string(),
  content: z.string(),
  plan: z.array(z.string()),
  toolCalls: z.array(AiToolCallSchema),
  createdAt: z.string(),
});
export type AiMessage = z.infer<typeof AiMessageSchema>;

export const AiTaskEntrySchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  toolName: z.string(),
  argsJson: z.string(),
  status: z.string(),
  resultSummary: z.string(),
  createdAt: z.string(),
});
export type AiTaskEntry = z.infer<typeof AiTaskEntrySchema>;

export const AiOrchestratorResponseSchema = z.object({
  reply: z.string(),
  plan: z.array(z.string()),
  toolCalls: z.array(AiToolCallSchema),
  providerName: z.string(),
  model: z.string(),
});
export type AiOrchestratorResponse = z.infer<
  typeof AiOrchestratorResponseSchema
>;

export const ImportedModuleRecordSchema = z.object({
  id: z.string(),
  manifest: z.record(z.string(), z.unknown()),
  installDir: z.string(),
  entryFile: z.string(),
  installedAt: z.string(),
});
export type ImportedModuleRecord = z.infer<typeof ImportedModuleRecordSchema>;

export const ModuleInspectionResultSchema = z.object({
  sourceKind: z.string(),
  manifest: z.record(z.string(), z.unknown()),
  entryFile: z.string(),
  fileCount: z.number(),
  warnings: z.array(z.string()),
});
export type ModuleInspectionResult = z.infer<
  typeof ModuleInspectionResultSchema
>;

export const CreateModuleTemplateInputSchema = z.object({
  destinationDir: z.string().trim().min(1),
  id: z.string().trim().min(3),
  name: z.string().trim().min(1),
  description: z.string().trim().default(""),
  category: z.string().trim().default("Custom"),
  autoInstall: z.boolean().default(true),
});
export type CreateModuleTemplateInput = z.infer<
  typeof CreateModuleTemplateInputSchema
>;

export const TemplateCreationResultSchema = z.object({
  moduleDir: z.string(),
  installed: ImportedModuleRecordSchema.nullable(),
});
export type TemplateCreationResult = z.infer<
  typeof TemplateCreationResultSchema
>;

export const TriggerKindSchema = z.enum(["interval", "daily", "file_watch"]);
export type TriggerKind = z.infer<typeof TriggerKindSchema>;

export const WorkflowTriggerSchema = z.object({
  id: z.string(),
  workflowId: z.string(),
  name: z.string(),
  kind: TriggerKindSchema,
  config: z.record(z.string(), z.unknown()),
  enabled: z.boolean(),
  lastFiredAt: z.string().nullable(),
  createdAt: z.string(),
});
export type WorkflowTrigger = z.infer<typeof WorkflowTriggerSchema>;

export const CreateTriggerInputSchema = z.object({
  workflowId: z.string().min(1),
  name: z.string().trim().min(1).max(80),
  kind: TriggerKindSchema,
  config: z.record(z.string(), z.unknown()),
  enabled: z.boolean().default(true),
});
export type CreateTriggerInput = z.infer<typeof CreateTriggerInputSchema>;

export const AgentProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  systemPrompt: z.string(),
  allowedTools: z.array(z.string()),
  isActive: z.boolean(),
  createdAt: z.string(),
});
export type AgentProfile = z.infer<typeof AgentProfileSchema>;

export const CreateAgentProfileInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().default(""),
  systemPrompt: z.string().trim().min(1),
  allowedTools: z.array(z.string()).default([]),
});
export type CreateAgentProfileInput = z.infer<
  typeof CreateAgentProfileInputSchema
>;

export const McpServerSchema = z.object({
  id: z.string(),
  name: z.string(),
  endpointUrl: z.string(),
  enabled: z.boolean(),
  lastStatus: z.string(),
  tools: z.array(z.string()),
  createdAt: z.string(),
});
export type McpServer = z.infer<typeof McpServerSchema>;

export const CreateMcpServerInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  endpointUrl: z.string().trim().min(1),
});
export type CreateMcpServerInput = z.infer<typeof CreateMcpServerInputSchema>;

export const WidgetInstanceSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  widgetType: z.string(),
  title: z.string(),
  span: z.number().int().min(1).max(2),
  orderIndex: z.number(),
  accent: z.string(),
  config: z.record(z.string(), z.unknown()),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type WidgetInstance = z.infer<typeof WidgetInstanceSchema>;

export const CreateWidgetInstanceInputSchema = z.object({
  workspaceId: z.string().min(1),
  widgetType: z.string().min(1),
  title: z.string().trim().min(1).max(80),
  span: z.number().int().min(1).max(2).default(1),
  accent: z.string().default("default"),
  config: z.record(z.string(), z.unknown()).default({}),
});
export type CreateWidgetInstanceInput = z.infer<
  typeof CreateWidgetInstanceInputSchema
>;

export const UpdateWidgetInstanceInputSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(80),
  span: z.number().int().min(1).max(2),
  accent: z.string(),
  config: z.record(z.string(), z.unknown()),
});
export type UpdateWidgetInstanceInput = z.infer<
  typeof UpdateWidgetInstanceInputSchema
>;

export const CustomWidgetSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.string(),
  html: z.string(),
  defaultSpan: z.number().int().min(1).max(2),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type CustomWidget = z.infer<typeof CustomWidgetSchema>;

export const CreateCustomWidgetInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().default(""),
  category: z.string().trim().default("Custom"),
  html: z.string().trim().min(1),
  defaultSpan: z.number().int().min(1).max(2).default(1),
});
export type CreateCustomWidgetInput = z.infer<
  typeof CreateCustomWidgetInputSchema
>;

export const UpdateCustomWidgetInputSchema =
  CreateCustomWidgetInputSchema.extend({
    id: z.string().min(1),
  });
export type UpdateCustomWidgetInput = z.infer<
  typeof UpdateCustomWidgetInputSchema
>;

export const ClipboardEntrySchema = z.object({
  id: z.string(),
  content: z.string(),
  pinned: z.boolean(),
  createdAt: z.string(),
});
export type ClipboardEntry = z.infer<typeof ClipboardEntrySchema>;
