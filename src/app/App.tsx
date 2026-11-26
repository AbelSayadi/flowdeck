import { listen } from "@tauri-apps/api/event";
import { Layers } from "lucide-react";
import { lazy, Suspense, useEffect } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { registerBuiltInModules } from "@/modules";
import { DashboardPage } from "@/pages/DashboardPage";
import { useAppStore } from "@/stores/useAppStore";
import { useModulesStore } from "@/stores/useModulesStore";
import { useWorkflowsStore } from "@/stores/useWorkflowsStore";
import { useTriggerScheduler } from "@/workflows/useTriggerScheduler";

const WidgetsPage = lazy(() =>
  import("@/pages/WidgetsPage").then((m) => ({ default: m.WidgetsPage }))
);
const WorkspacesPage = lazy(() =>
  import("@/pages/WorkspacesPage").then((m) => ({ default: m.WorkspacesPage }))
);
const ModuleManagerPage = lazy(() =>
  import("@/pages/ModuleManagerPage").then((m) => ({
    default: m.ModuleManagerPage,
  }))
);
const ModuleHostPage = lazy(() =>
  import("@/pages/ModuleHostPage").then((m) => ({ default: m.ModuleHostPage }))
);
const WorkflowsPage = lazy(() =>
  import("@/pages/WorkflowsPage").then((m) => ({ default: m.WorkflowsPage }))
);
const AIAssistantPage = lazy(() =>
  import("@/pages/AIAssistantPage").then((m) => ({
    default: m.AIAssistantPage,
  }))
);
const IdeasVaultPage = lazy(() =>
  import("@/pages/IdeasVaultPage").then((m) => ({ default: m.IdeasVaultPage }))
);
const ActivityPage = lazy(() =>
  import("@/pages/ActivityPage").then((m) => ({ default: m.ActivityPage }))
);
const SettingsPage = lazy(() =>
  import("@/pages/SettingsPage").then((m) => ({ default: m.SettingsPage }))
);
const FloatingWidgetView = lazy(() =>
  import("@/widgets/FloatingWidgetView").then((m) => ({
    default: m.FloatingWidgetView,
  }))
);

registerBuiltInModules();

function PageFallback() {
  return (
    <div className="flex items-center gap-2 py-12 text-xs text-zinc-400">
      <Layers className="h-4 w-4 animate-pulse text-[var(--fd-accent)]" />
      Loading view...
    </div>
  );
}

function MainApp() {
  const initialized = useAppStore((s) => s.initialized);
  const activePage = useAppStore((s) => s.activePage);
  const bootstrap = useAppStore((s) => s.bootstrap);
  const loadModules = useModulesStore((s) => s.loadModules);
  const loadWorkflows = useWorkflowsStore((s) => s.loadWorkflows);
  const loadTriggers = useWorkflowsStore((s) => s.loadTriggers);
  const activeModuleId = useModulesStore((s) => s.activeModuleId);
  const openModule = useModulesStore((s) => s.openModule);

  useTriggerScheduler();

  useEffect(() => {
    void Promise.all([
      bootstrap(),
      loadModules(),
      loadWorkflows(),
      loadTriggers(),
    ]);
  }, [bootstrap, loadModules, loadWorkflows, loadTriggers]);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    void listen<string>("flowdeck:tray-navigate", (event) => {
      if (event.payload) {
        void openModule(event.payload);
      }
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  }, [openModule]);

  if (!initialized) {
    return (
      <div className="fd-glass-shell flex h-screen w-screen items-center justify-center text-zinc-300">
        <div className="flex items-center gap-2.5 text-sm">
          <img
            src="/flowdeck-icon.png"
            alt="FlowDeck"
            className="h-6 w-6 animate-pulse object-contain"
          />
          <span>Loading FlowDeck...</span>
        </div>
      </div>
    );
  }

  const renderPage = () => {
    switch (activePage) {
      case "dashboard":
        return <DashboardPage />;
      case "widgets":
        return <WidgetsPage />;
      case "workspaces":
        return <WorkspacesPage />;
      case "modules":
        return activeModuleId ? (
          <ModuleHostPage moduleId={activeModuleId} />
        ) : (
          <ModuleManagerPage />
        );
      case "workflows":
        return <WorkflowsPage />;
      case "ai-assistant":
        return <AIAssistantPage />;
      case "ideas-vault":
        return <IdeasVaultPage />;
      case "activity":
        return <ActivityPage />;
      case "settings":
        return <SettingsPage />;
    }
  };

  return (
    <AppShell>
      <Suspense fallback={<PageFallback />}>{renderPage()}</Suspense>
    </AppShell>
  );
}

export function App() {
  const floatingWidgetId =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("widget")
      : null;

  if (floatingWidgetId) {
    return (
      <Suspense fallback={<PageFallback />}>
        <FloatingWidgetView widgetId={floatingWidgetId} />
      </Suspense>
    );
  }

  return <MainApp />;
}
