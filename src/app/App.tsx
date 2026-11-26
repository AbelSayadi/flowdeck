import { Bot, GitBranch, Layers } from "lucide-react";
import { useEffect } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { registerBuiltInModules } from "@/modules";
import { ActivityPage } from "@/pages/ActivityPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { IdeasVaultPage } from "@/pages/IdeasVaultPage";
import { ModuleHostPage } from "@/pages/ModuleHostPage";
import { ModuleManagerPage } from "@/pages/ModuleManagerPage";
import { PlannedPage } from "@/pages/PlannedPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { WorkspacesPage } from "@/pages/WorkspacesPage";
import { useAppStore } from "@/stores/useAppStore";
import { useModulesStore } from "@/stores/useModulesStore";

registerBuiltInModules();

export function App() {
  const initialized = useAppStore((s) => s.initialized);
  const activePage = useAppStore((s) => s.activePage);
  const bootstrap = useAppStore((s) => s.bootstrap);
  const loadModules = useModulesStore((s) => s.loadModules);
  const activeModuleId = useModulesStore((s) => s.activeModuleId);

  useEffect(() => {
    void Promise.all([bootstrap(), loadModules()]);
  }, [bootstrap, loadModules]);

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
        return (
          <PlannedPage
            title="Workflows"
            phase="Phase 4"
            description="Chain module actions and desktop commands into repeatable personal workflows."
            icon={<GitBranch className="h-5 w-5" />}
            highlights={[
              "Sequential workflow builder and action registry",
              "Open apps, folders, and module actions",
              "Run, pause, cancel, and inspect history",
              "Workspace-specific favorite workflows",
            ]}
          />
        );
      case "ai-assistant":
        return (
          <PlannedPage
            title="AI Assistant"
            phase="Phase 5"
            description="Optional local or API-backed orchestrator agent that uses approved FlowDeck tools."
            icon={<Bot className="h-5 w-5" />}
            highlights={[
              "Provider-agnostic adapter architecture (Gemini, Anthropic, OpenAI, Ollama)",
              "Tool calling with explicit approval for sensitive actions",
              "Task planning and execution logs",
              "Completely optional — core app stays 100% offline",
            ]}
          />
        );
    }
  };

  return <AppShell>{renderPage()}</AppShell>;
}
