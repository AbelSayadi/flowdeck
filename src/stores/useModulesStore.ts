import { create } from "zustand";
import { api } from "@/lib/tauri";
import { ImportedModuleFrame } from "@/modules/imported/ImportedModuleFrame";
import { moduleRegistry } from "@/modules/registry";
import { ModuleManifestSchema } from "@/modules/types";
import { useAppStore } from "@/stores/useAppStore";

export interface RuntimeModuleState {
  enabled: boolean;
  pinnedSidebar: boolean;
}

interface ModulesStoreState {
  loaded: boolean;
  registryVersion: number;
  states: Record<string, RuntimeModuleState>;
  settingsByModule: Record<string, Record<string, unknown>>;
  activeModuleId: string | null;
  pendingCommandId: string | null;

  loadModules: () => Promise<void>;
  setModuleEnabled: (moduleId: string, enabled: boolean) => Promise<void>;
  setModulePinned: (moduleId: string, pinnedSidebar: boolean) => Promise<void>;
  loadModuleSettings: (moduleId: string) => Promise<Record<string, unknown>>;
  updateModuleSettings: (
    moduleId: string,
    patch: Record<string, unknown>
  ) => Promise<void>;
  removeImportedModule: (moduleId: string) => Promise<void>;
  openModule: (moduleId: string, commandId?: string) => Promise<void>;
  closeModule: () => void;
  clearPendingCommand: () => void;
}

export const useModulesStore = create<ModulesStoreState>((set, get) => ({
  loaded: false,
  registryVersion: 0,
  states: {},
  settingsByModule: {},
  activeModuleId: null,
  pendingCommandId: null,

  async loadModules() {
    const [persisted, imported] = await Promise.all([
      api.listModuleStates(),
      api.listImportedModules(),
    ]);

    for (const rec of imported) {
      const parsed = ModuleManifestSchema.safeParse(rec.manifest);
      if (parsed.success) {
        moduleRegistry.registerOrReplace({
          manifest: parsed.data,
          Component: ImportedModuleFrame,
        });
      }
    }

    const persistedMap = new Map(persisted.map((s) => [s.id, s]));
    const states: Record<string, RuntimeModuleState> = {};

    for (const mod of moduleRegistry.getAll()) {
      const existing = persistedMap.get(mod.manifest.id);
      states[mod.manifest.id] = existing
        ? {
            enabled: existing.enabled,
            pinnedSidebar: existing.pinnedSidebar,
          }
        : {
            enabled: mod.manifest.defaultEnabled,
            pinnedSidebar: mod.manifest.defaultPinned,
          };
    }

    set((s) => ({
      loaded: true,
      registryVersion: s.registryVersion + 1,
      states,
    }));
  },

  async setModuleEnabled(moduleId, enabled) {
    const current = get().states[moduleId] ?? {
      enabled: true,
      pinnedSidebar: false,
    };
    const nextPinned = enabled ? current.pinnedSidebar : false;
    set((s) => ({
      states: {
        ...s.states,
        [moduleId]: { enabled, pinnedSidebar: nextPinned },
      },
      activeModuleId:
        !enabled && s.activeModuleId === moduleId ? null : s.activeModuleId,
    }));
    await api.saveModuleState(moduleId, enabled, nextPinned);
    await useAppStore.getState().refreshActivity();
  },

  async setModulePinned(moduleId, pinnedSidebar) {
    const current = get().states[moduleId] ?? {
      enabled: true,
      pinnedSidebar: false,
    };
    const enabled = pinnedSidebar ? true : current.enabled;
    set((s) => ({
      states: {
        ...s.states,
        [moduleId]: { enabled, pinnedSidebar },
      },
    }));
    await api.saveModuleState(moduleId, enabled, pinnedSidebar);
    await useAppStore.getState().refreshActivity();
  },

  async loadModuleSettings(moduleId) {
    const mod = moduleRegistry.getById(moduleId);
    const defaults = mod ? moduleRegistry.getDefaultSettings(mod.manifest) : {};
    const persisted = await api.getModuleSettings(moduleId);
    const merged = { ...defaults, ...persisted };
    set((s) => ({
      settingsByModule: {
        ...s.settingsByModule,
        [moduleId]: merged,
      },
    }));
    return merged;
  },

  async updateModuleSettings(moduleId, patch) {
    const mod = moduleRegistry.getById(moduleId);
    const defaults = mod ? moduleRegistry.getDefaultSettings(mod.manifest) : {};
    const existing = get().settingsByModule[moduleId] ?? defaults;
    const merged = { ...defaults, ...existing, ...patch };
    set((s) => ({
      settingsByModule: {
        ...s.settingsByModule,
        [moduleId]: merged,
      },
    }));
    await api.saveModuleSettings(moduleId, merged);
  },

  async removeImportedModule(moduleId) {
    await api.removeImportedModule(moduleId);
    moduleRegistry.unregister(moduleId);
    set((s) => ({
      activeModuleId: s.activeModuleId === moduleId ? null : s.activeModuleId,
    }));
    await Promise.all([
      get().loadModules(),
      useAppStore.getState().refreshActivity(),
    ]);
  },

  async openModule(moduleId, commandId) {
    const state = get().states[moduleId];
    if (state && !state.enabled) {
      return;
    }
    if (!get().settingsByModule[moduleId]) {
      await get().loadModuleSettings(moduleId);
    }
    set({
      activeModuleId: moduleId,
      pendingCommandId: commandId ?? null,
    });
    useAppStore.getState().setActivePage("modules");
  },

  closeModule() {
    set({ activeModuleId: null, pendingCommandId: null });
  },

  clearPendingCommand() {
    set({ pendingCommandId: null });
  },
}));
