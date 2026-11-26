import { Layers } from "lucide-react";
import { useEffect } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { registerBuiltInModules } from "@/modules";
import { AIAssistantPage } from "@/pages/AIAssistantPage";
import { ActivityPage } from "@/pages/ActivityPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { IdeasVaultPage } from "@/pages/IdeasVaultPage";
import { ModuleHostPage } from "@/pages/ModuleHostPage";
import { ModuleManagerPage } from "@/pages/ModuleManagerPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { WorkflowsPage } from "@/pages/WorkflowsPage";
import { WorkspacesPage } from "@/pages/WorkspacesPage";
import { useAppStore } from "@/stores/useAppStore";
import { useModulesStore } from "@/stores/useModulesStore";
import { useWorkflowsStore } from "@/stores/useWorkflowsStore";
import { useTriggerScheduler } from "@/workflows/useTriggerScheduler";

registerBuiltInModules();

export function App() {
  const initialized = useAppStore((s) => s.initialized);
  const activePage = useAppStore((s) => s.activePage);
  const bootstrap = useAppStore((s) => s.bootstrap);
  const loadModules = useModulesStore((s) => s.loadModules);
  const loadWorkflows = useWorkflowsStore((s) => s.loadWorkflows);
  const loadTriggers = useWorkflowsStore((s) => s.loadTriggers);
  const activeModuleId = useModulesStore((s) => s.activeModuleId);

  useTriggerScheduler();

  useEffect(() => {
    void Promise.all([
      bootstrap(),
      loadModules(),
      loadWorkflows(),
      loadTriggers(),
    ]);
  }, [bootstrap, loadModules, loadWorkflows, loadTriggers]);

  if (!initialized) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-zinc-950 text-zinc-300">
        <div className="flex items-center gap-2.5 text-sm">
          <Layers className="h-5 w-5 animate-pulse text-sky-400" />
          <span>Loading FlowDeck...</span>
        </div>
      </div>
    );
  }

  const renderPage = () => {
    switch (activePage) {
      case "dashboard":
        return <DashboardPage />;
      case "workspaces":
        return <WorkspacesPage />;
      case "modules":
        return activeModuleId ? (
          <ModuleHostPage moduleId={activeModuleId} />
        ) : (
          <ModuleManagerPage />
        );
      case "ideas-vault":
        return <IdeasVaultPage />;
      case "activity":
        return <ActivityPage />;
      case "settings":
        return <SettingsPage />;
      case "workflows":
        return <WorkflowsPage />;
      case "ai-assistant":
        return <AIAssistantPage />;
    }
  };

  return <AppShell>{renderPage()}</AppShell>;
}
