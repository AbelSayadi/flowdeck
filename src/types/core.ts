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
