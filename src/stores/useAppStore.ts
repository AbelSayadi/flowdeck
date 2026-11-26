import { create } from "zustand";
import { api } from "@/lib/tauri";
import type {
  ActivityEntry,
  AppInfo,
  AppSettings,
  CreateIdeaInput,
  CreateWorkspaceInput,
  DashboardWidgetConfig,
  Idea,
  NavPage,
  StorageInfo,
  UpdateIdeaInput,
  UpdateWorkspaceInput,
  Workspace,
} from "@/types/core";

export const DEFAULT_WIDGETS: DashboardWidgetConfig[] = [
  { id: "clock_focus", visible: true, span: 1 },
  { id: "quick_actions", visible: true, span: 1 },
  { id: "ideas_summary", visible: true, span: 2 },
  { id: "recent_activity", visible: true, span: 1 },
  { id: "system_status", visible: true, span: 1 },
];

interface AppState {
  initialized: boolean;
  loading: boolean;
  error: string | null;
  activePage: NavPage;
  commandPaletteOpen: boolean;

  appInfo: AppInfo | null;
  storageInfo: StorageInfo | null;
  settings: AppSettings;
  workspaces: Workspace[];
  layout: DashboardWidgetConfig[];
  ideas: Idea[];
  activity: ActivityEntry[];

  bootstrap: () => Promise<void>;
  setActivePage: (page: NavPage) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  clearError: () => void;

  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  resetSettings: () => Promise<void>;

  switchWorkspace: (workspaceId: string) => Promise<void>;
  createWorkspace: (input: CreateWorkspaceInput) => Promise<Workspace>;
  updateWorkspace: (input: UpdateWorkspaceInput) => Promise<void>;
  deleteWorkspace: (id: string) => Promise<void>;

  saveLayout: (widgets: DashboardWidgetConfig[]) => Promise<void>;
  resetLayout: () => Promise<void>;

  createIdea: (input: CreateIdeaInput) => Promise<Idea>;
  updateIdea: (input: UpdateIdeaInput) => Promise<Idea>;
  deleteIdea: (id: string) => Promise<void>;

  refreshActivity: () => Promise<void>;
  clearActivity: () => Promise<void>;
  refreshStorageInfo: () => Promise<void>;
}

const DEFAULT_SETTINGS: AppSettings = {
  accentColor: "sky",
  compactMode: false,
  sidebarCollapsed: false,
  clock24h: true,
  confirmDestructive: true,
  activeWorkspaceId: "ws-personal",
  themePreset: "midnight",
  glassStrength: "balanced",
  minimizeToTray: true,
  globalHotkey: "Alt+Space",
};

function applyThemeAttributes(settings: AppSettings) {
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-accent", settings.accentColor);
    document.documentElement.setAttribute("data-theme", settings.themePreset);
    document.documentElement.setAttribute("data-glass", settings.glassStrength);
  }
}

export const useAppStore = create<AppState>((set, get) => ({
  initialized: false,
  loading: true,
  error: null,
  activePage: "dashboard",
  commandPaletteOpen: false,

  appInfo: null,
  storageInfo: null,
  settings: DEFAULT_SETTINGS,
  workspaces: [],
  layout: DEFAULT_WIDGETS,
  ideas: [],
  activity: [],

  async bootstrap() {
    set({ loading: true, error: null });
    try {
      const [appInfo, settings, workspaces, ideas, activity, storageInfo] =
        await Promise.all([
          api.getAppInfo(),
          api.getSettings(),
          api.listWorkspaces(),
          api.listIdeas(),
          api.listActivity(100),
          api.getStorageInfo(),
        ]);

      const activeWorkspaceId = workspaces.some(
        (w) => w.id === settings.activeWorkspaceId
      )
        ? settings.activeWorkspaceId
        : (workspaces[0]?.id ?? "ws-personal");

      const layout = await api.getWorkspaceLayout(activeWorkspaceId);
      const resolvedSettings = { ...settings, activeWorkspaceId };
      applyThemeAttributes(resolvedSettings);

      set({
        initialized: true,
        loading: false,
        appInfo,
        storageInfo,
        settings: resolvedSettings,
        workspaces,
        layout,
        ideas,
        activity,
      });
    } catch (err) {
      set({
        initialized: true,
        loading: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },

  setActivePage(page) {
    set({ activePage: page });
  },

  setCommandPaletteOpen(open) {
    set({ commandPaletteOpen: open });
  },

  clearError() {
    set({ error: null });
  },

  async updateSettings(patch) {
    const next = { ...get().settings, ...patch };
    applyThemeAttributes(next);
    set({ settings: next });
    try {
      const saved = await api.updateSettings(next);
      set({ settings: saved });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    }
  },

  async resetSettings() {
    try {
      const defaults = await api.resetSettings();
      applyThemeAttributes(defaults);
      const layout = await api.getWorkspaceLayout(defaults.activeWorkspaceId);
      const activity = await api.listActivity(100);
      set({ settings: defaults, layout, activity });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    }
  },

  async switchWorkspace(workspaceId) {
    const next = { ...get().settings, activeWorkspaceId: workspaceId };
    set({ settings: next });
    try {
      const [saved, layout] = await Promise.all([
        api.updateSettings(next),
        api.getWorkspaceLayout(workspaceId),
      ]);
      set({ settings: saved, layout });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    }
  },

  async createWorkspace(input) {
    const created = await api.createWorkspace(input);
    const [workspaces, activity, storageInfo] = await Promise.all([
      api.listWorkspaces(),
      api.listActivity(100),
      api.getStorageInfo(),
    ]);
    set({ workspaces, activity, storageInfo });
    return created;
  },

  async updateWorkspace(input) {
    await api.updateWorkspace(input);
    const [workspaces, activity] = await Promise.all([
      api.listWorkspaces(),
      api.listActivity(100),
    ]);
    set({ workspaces, activity });
  },

  async deleteWorkspace(id) {
    await api.deleteWorkspace(id);
    const [settings, workspaces, activity, storageInfo] = await Promise.all([
      api.getSettings(),
      api.listWorkspaces(),
      api.listActivity(100),
      api.getStorageInfo(),
    ]);
    const layout = await api.getWorkspaceLayout(settings.activeWorkspaceId);
    set({ settings, workspaces, layout, activity, storageInfo });
  },

  async saveLayout(widgets) {
    set({ layout: widgets });
    try {
      const saved = await api.saveWorkspaceLayout(
        get().settings.activeWorkspaceId,
        widgets
      );
      set({ layout: saved });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    }
  },

  async resetLayout() {
    await get().saveLayout(DEFAULT_WIDGETS);
  },

  async createIdea(input) {
    const created = await api.createIdea(input);
    const [ideas, activity, storageInfo] = await Promise.all([
      api.listIdeas(),
      api.listActivity(100),
      api.getStorageInfo(),
    ]);
    set({ ideas, activity, storageInfo });
    return created;
  },

  async updateIdea(input) {
    const updated = await api.updateIdea(input);
    const [ideas, activity] = await Promise.all([
      api.listIdeas(),
      api.listActivity(100),
    ]);
    set({ ideas, activity });
    return updated;
  },

  async deleteIdea(id) {
    await api.deleteIdea(id);
    const [ideas, activity, storageInfo] = await Promise.all([
      api.listIdeas(),
      api.listActivity(100),
      api.getStorageInfo(),
    ]);
    set({ ideas, activity, storageInfo });
  },

  async refreshActivity() {
    const activity = await api.listActivity(100);
    set({ activity });
  },

  async clearActivity() {
    await api.clearActivity();
    const storageInfo = await api.getStorageInfo();
    set({ activity: [], storageInfo });
  },

  async refreshStorageInfo() {
    const storageInfo = await api.getStorageInfo();
    set({ storageInfo });
  },
}));
