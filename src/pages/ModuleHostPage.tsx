import { ArrowLeft, Pin, PinOff, Settings } from "lucide-react";
import { useEffect, useState } from "react";
import { ModuleSettingsDialog } from "@/components/modules/ModuleSettingsDialog";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState, PageHeader } from "@/components/ui/PageHeader";
import { getModuleIcon } from "@/modules/icons";
import { moduleRegistry } from "@/modules/registry";
import { useModulesStore } from "@/stores/useModulesStore";

export function ModuleHostPage({ moduleId }: { moduleId: string }) {
  const states = useModulesStore((s) => s.states);
  const settingsByModule = useModulesStore((s) => s.settingsByModule);
  const loadModuleSettings = useModulesStore((s) => s.loadModuleSettings);
  const updateModuleSettings = useModulesStore((s) => s.updateModuleSettings);
  const setModulePinned = useModulesStore((s) => s.setModulePinned);
  const closeModule = useModulesStore((s) => s.closeModule);
  const pendingCommandId = useModulesStore((s) => s.pendingCommandId);
  const clearPendingCommand = useModulesStore((s) => s.clearPendingCommand);

  const [settingsOpen, setSettingsOpen] = useState(false);

  const mod = moduleRegistry.getById(moduleId);

  useEffect(() => {
    if (mod && !settingsByModule[moduleId]) {
      void loadModuleSettings(moduleId);
    }
  }, [mod, moduleId, settingsByModule, loadModuleSettings]);

  if (!mod) {
    return (
      <EmptyState
        icon={<ArrowLeft className="h-5 w-5" />}
        title="Module not found"
        description={`No module with ID "${moduleId}" is currently registered.`}
        action={
          <Button variant="secondary" onClick={closeModule}>
            Back to Module Manager
          </Button>
        }
      />
    );
  }

  const { manifest, Component } = mod;
  const Icon = getModuleIcon(manifest.icon);
  const state = states[moduleId] ?? {
    enabled: manifest.defaultEnabled,
    pinnedSidebar: manifest.defaultPinned,
  };
  const settings =
    settingsByModule[moduleId] ?? moduleRegistry.getDefaultSettings(manifest);

  return (
    <div className="space-y-5">
      <PageHeader
        title={manifest.name}
        description={manifest.description}
        actions={
          <>
            <Badge variant="muted">v{manifest.version}</Badge>
            <Button size="sm" variant="ghost" onClick={closeModule}>
              <ArrowLeft className="h-3.5 w-3.5" />
              All Modules
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                void setModulePinned(manifest.id, !state.pinnedSidebar)
              }
            >
              {state.pinnedSidebar ? (
                <PinOff className="h-3.5 w-3.5 text-[var(--fd-accent)]" />
              ) : (
                <Pin className="h-3.5 w-3.5" />
              )}
              {state.pinnedSidebar ? "Unpin" : "Pin"}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings className="h-3.5 w-3.5" />
              Settings
            </Button>
          </>
        }
      />

      {!state.enabled ? (
        <EmptyState
          icon={<Icon className="h-5 w-5" />}
          title="Module is disabled"
          description="Enable this module in Module Manager to use it."
          action={
            <Button variant="primary" onClick={closeModule}>
              Open Module Manager
            </Button>
          }
        />
      ) : (
        <Component
          manifest={manifest}
          settings={settings}
          updateSettings={(patch) => updateModuleSettings(manifest.id, patch)}
          activeCommand={pendingCommandId}
          onCommandHandled={clearPendingCommand}
        />
      )}

      <ModuleSettingsDialog
        manifest={settingsOpen ? manifest : null}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
