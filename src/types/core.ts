import { z } from "zod";

export const AccentColorSchema = z.enum(["sky", "emerald", "amber", "violet"]);
export type AccentColor = z.infer<typeof AccentColorSchema>;

export const IdeaStatusSchema = z.enum([
  "idea",
  "planned",
  "in_progress",
  "completed",
]);
export type IdeaStatus = z.infer<typeof IdeaStatusSchema>;

export const NavPageSchema = z.enum([
  "dashboard",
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
