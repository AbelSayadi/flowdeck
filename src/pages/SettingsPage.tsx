import {
  Bot,
  DatabaseBackup,
  Download,
  Palette,
  RotateCcw,
  Shield,
  Sliders,
  HardDrive,
  Upload,
} from "lucide-react";
import { useEffect, useState } from "react";
import { AIProvidersTab } from "@/components/settings/AIProvidersTab";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Switch } from "@/components/ui/Switch";
import { cn, formatBytes } from "@/lib/cn";
import { formatLocalDate } from "@/lib/date";
import { api } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useModulesStore } from "@/stores/useModulesStore";
import { useTimerStore } from "@/stores/useTimerStore";
import { useToastStore } from "@/stores/useToastStore";
import { useWidgetsStore } from "@/stores/useWidgetsStore";
import { useWorkflowsStore } from "@/stores/useWorkflowsStore";
import type { AccentColor, GlassStrength, ThemePreset } from "@/types/core";

const ACCENTS: { id: AccentColor; label: string; swatch: string }[] = [
  { id: "sky", label: "Sky", swatch: "bg-sky-400" },
  { id: "emerald", label: "Emerald", swatch: "bg-emerald-400" },
  { id: "amber", label: "Amber", swatch: "bg-amber-400" },
  { id: "violet", label: "Violet", swatch: "bg-violet-400" },
];

const THEMES: { id: ThemePreset; label: string; swatch: string }[] = [
  { id: "midnight", label: "Midnight Glass", swatch: "bg-zinc-900" },
  { id: "ocean", label: "Deep Ocean", swatch: "bg-cyan-950" },
  { id: "obsidian", label: "Forest Obsidian", swatch: "bg-emerald-950" },
  { id: "amethyst", label: "Dusk Amethyst", swatch: "bg-violet-950" },
  { id: "slate", label: "Frost Slate", swatch: "bg-slate-700" },
];

const GLASS_LEVELS: { id: GlassStrength; label: string }[] = [
  { id: "clear", label: "Clear (More Transparent)" },
  { id: "balanced", label: "Balanced" },
  { id: "frosted", label: "Frosted (More Blur)" },
];

const HOTKEY_PRESETS = [
  { label: "Alt+Space", value: "Alt+Space" },
  { label: "Ctrl+Shift+Space", value: "Ctrl+Shift+Space" },
  { label: "Ctrl+Alt+F", value: "Ctrl+Alt+F" },
  { label: "Disabled", value: "" },
];

type SettingsTab = "appearance" | "dashboard" | "ai" | "behavior" | "storage";

export function SettingsPage() {
  const settings = useAppStore((s) => s.settings);
  const storageInfo = useAppStore((s) => s.storageInfo);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const resetSettings = useAppStore((s) => s.resetSettings);
  const refreshActivity = useAppStore((s) => s.refreshActivity);
  const bootstrap = useAppStore((s) => s.bootstrap);
  const loadModules = useModulesStore((s) => s.loadModules);
  const loadWorkflows = useWorkflowsStore((s) => s.loadWorkflows);
  const loadTriggers = useWorkflowsStore((s) => s.loadTriggers);
  const loadWidgetsForWorkspace = useWidgetsStore((s) => s.loadForWorkspace);
  const soundEnabled = useTimerStore((s) => s.soundEnabled);
  const setSoundEnabled = useTimerStore((s) => s.setSoundEnabled);
  const pushToast = useToastStore((s) => s.push);

  const [tab, setTab] = useState<SettingsTab>("appearance");
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [backupPath, setBackupPath] = useState("");
  const [restorePath, setRestorePath] = useState("");
  const [launchOnStartup, setLaunchOnStartup] = useState(false);
  const [hotkeyInput, setHotkeyInput] = useState(
    settings.globalHotkey ?? "Alt+Space"
  );
  const [savingHotkey, setSavingHotkey] = useState(false);

  useEffect(() => {
    setHotkeyInput(settings.globalHotkey ?? "Alt+Space");
  }, [settings.globalHotkey]);

  useEffect(() => {
    void api.getLaunchOnStartup().then(setLaunchOnStartup).catch(() => {});
  }, []);

  const applyGlobalHotkey = async (nextHotkey: string) => {
    setSavingHotkey(true);
    try {
      const saved = await api.updateGlobalHotkey(nextHotkey);
      setHotkeyInput(saved);
      useAppStore.setState((s) => ({
        settings: { ...s.settings, globalHotkey: saved },
      }));
      pushToast(
        saved
          ? `Global summon hotkey set to ${saved}`
          : "Global summon hotkey disabled",
        "success"
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setSavingHotkey(false);
    }
  };

  useEffect(() => {
    void api.getUserHomeDir().then((home) => {
      const today = formatLocalDate();
      setBackupPath(`${home}\\FlowDeckBackups\\flowdeck-${today}.db`);
    });
  }, []);

  const handleExport = async () => {
    try {
      const data = await api.exportLocalData();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `flowdeck-export-${formatLocalDate()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setExportStatus("Exported local data snapshot as JSON.");
      await refreshActivity();
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        description="Configure FlowDeck's appearance, dashboard defaults, behavior, and local storage."
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-[200px_1fr]">
        <nav className="space-y-1">
          {[
            { id: "appearance" as const, label: "Appearance", icon: Palette },
            { id: "dashboard" as const, label: "Dashboard", icon: Sliders },
            { id: "ai" as const, label: "AI Providers", icon: Bot },
            { id: "behavior" as const, label: "Behavior", icon: Shield },
            { id: "storage" as const, label: "Storage & Data", icon: HardDrive },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer",
                  active
                    ? "border border-[var(--fd-accent-border)] bg-[var(--fd-accent-soft)] text-zinc-50"
                    : "border border-transparent text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="space-y-4">
          {tab === "appearance" && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Appearance</CardTitle>
                  <CardDescription>
                    Dark theme is enabled by default. Choose your accent color and layout density.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <div className="text-xs font-medium text-zinc-300">
                    Glass Theme Preset
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          void updateSettings({ themePreset: t.id })
                        }
                        className={cn(
                          "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer",
                          settings.themePreset === t.id
                            ? "border-[var(--fd-accent-border)] bg-[var(--fd-accent-soft)] text-zinc-50"
                            : "border-white/[0.09] bg-black/25 text-zinc-400 hover:border-white/[0.18] hover:text-zinc-200"
                        )}
                      >
                        <span
                          className={`h-3 w-3 rounded-full border border-white/20 ${t.swatch}`}
                        />
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border-t border-white/[0.08] pt-4">
                  <div className="text-xs font-medium text-zinc-300">
                    Glass Translucency
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {GLASS_LEVELS.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() =>
                          void updateSettings({ glassStrength: g.id })
                        }
                        className={cn(
                          "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                          settings.glassStrength === g.id
                            ? "border-[var(--fd-accent-border)] bg-[var(--fd-accent-soft)] text-zinc-50"
                            : "border-white/[0.09] bg-black/25 text-zinc-400 hover:border-white/[0.18] hover:text-zinc-200"
                        )}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border-t border-white/[0.08] pt-4">
                  <div className="text-xs font-medium text-zinc-300">
                    Accent Color
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {ACCENTS.map((accent) => (
                      <button
                        key={accent.id}
                        type="button"
                        onClick={() =>
                          void updateSettings({ accentColor: accent.id })
                        }
                        className={cn(
                          "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer",
                          settings.accentColor === accent.id
                            ? "border-[var(--fd-accent-border)] bg-[var(--fd-accent-soft)] text-zinc-50"
                            : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                        )}
                      >
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${accent.swatch}`}
                        />
                        {accent.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-zinc-800/70 pt-4">
                  <div>
                    <div className="text-sm font-medium text-zinc-200">
                      Compact spacing
                    </div>
                    <div className="text-xs text-zinc-500">
                      Reduce outer content padding to fit more information on screen.
                    </div>
                  </div>
                  <Switch
                    checked={settings.compactMode}
                    onCheckedChange={(compactMode) =>
                      void updateSettings({ compactMode })
                    }
                    ariaLabel="Toggle compact spacing"
                  />
                </div>

                <div className="flex items-center justify-between border-t border-zinc-800/70 pt-4">
                  <div>
                    <div className="text-sm font-medium text-zinc-200">
                      Collapse sidebar
                    </div>
                    <div className="text-xs text-zinc-500">
                      Show icons only in the navigation sidebar (toggle anytime with Ctrl+B).
                    </div>
                  </div>
                  <Switch
                    checked={settings.sidebarCollapsed}
                    onCheckedChange={(sidebarCollapsed) =>
                      void updateSettings({ sidebarCollapsed })
                    }
                    ariaLabel="Toggle sidebar collapsed"
                  />
                </div>
              </CardContent>
            </Card>
          )}

          {tab === "dashboard" && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Dashboard Preferences</CardTitle>
                  <CardDescription>
                    Control clock display and visible widgets for the active workspace.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-zinc-200">
                      24-hour clock
                    </div>
                    <div className="text-xs text-zinc-500">
                      Display time in 24-hour format in the Clock & Focus widget.
                    </div>
                  </div>
                  <Switch
                    checked={settings.clock24h}
                    onCheckedChange={(clock24h) =>
                      void updateSettings({ clock24h })
                    }
                    ariaLabel="Toggle 24-hour clock"
                  />
                </div>

                <div className="flex items-center justify-between border-t border-white/[0.08] pt-4">
                  <div>
                    <div className="text-sm font-medium text-zinc-200">
                      Focus timer completion chime
                    </div>
                    <div className="text-xs text-zinc-500">
                      Play a soft offline bell sound when your Hourglass or Pomodoro timer finishes.
                    </div>
                  </div>
                  <Switch
                    checked={soundEnabled}
                    onCheckedChange={setSoundEnabled}
                    ariaLabel="Toggle focus timer completion chime"
                  />
                </div>

                <div className="border-t border-white/[0.08] pt-4">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      await api.resetWorkspaceWidgets(settings.activeWorkspaceId);
                      await loadWidgetsForWorkspace(settings.activeWorkspaceId);
                      pushToast("Board widgets reset to defaults", "success");
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Active Board to Default Widgets
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {tab === "ai" && <AIProvidersTab />}

          {tab === "behavior" && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Application Behavior</CardTitle>
                  <CardDescription>
                    Safety and confirmation preferences.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-zinc-200">
                      Minimize to System Tray on Close
                    </div>
                    <div className="text-xs text-zinc-500">
                      Keep FlowDeck running quietly in the Windows notification tray when closing the window.
                    </div>
                  </div>
                  <Switch
                    checked={settings.minimizeToTray}
                    onCheckedChange={(minimizeToTray) =>
                      void updateSettings({ minimizeToTray })
                    }
                    ariaLabel="Toggle minimize to system tray"
                  />
                </div>

                <div className="flex items-center justify-between border-t border-white/[0.08] pt-4">
                  <div>
                    <div className="text-sm font-medium text-zinc-200">
                      Launch FlowDeck on Windows Startup
                    </div>
                    <div className="text-xs text-zinc-500">
                      Automatically start FlowDeck when you sign in to Windows so your hotkey and clipboard history are always ready.
                    </div>
                  </div>
                  <Switch
                    checked={launchOnStartup}
                    onCheckedChange={async (next) => {
                      try {
                        const saved = await api.setLaunchOnStartup(next);
                        setLaunchOnStartup(saved);
                        pushToast(
                          saved
                            ? "FlowDeck will launch on Windows startup"
                            : "Removed FlowDeck from Windows startup",
                          "success"
                        );
                      } catch (err) {
                        pushToast(
                          err instanceof Error ? err.message : String(err),
                          "error"
                        );
                      }
                    }}
                    ariaLabel="Toggle launch on Windows startup"
                  />
                </div>

                <div className="space-y-2.5 border-t border-white/[0.08] pt-4">
                  <div>
                    <div className="text-sm font-medium text-zinc-200">
                      Global Summon Hotkey
                    </div>
                    <div className="text-xs text-zinc-500">
                      Press this shortcut anywhere in Windows to show or hide FlowDeck instantly (even when minimized to tray).
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {HOTKEY_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        disabled={savingHotkey}
                        onClick={() => void applyGlobalHotkey(preset.value)}
                        className={cn(
                          "rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                          (settings.globalHotkey ?? "") === preset.value
                            ? "border-[var(--fd-accent-border)] bg-[var(--fd-accent-soft)] text-zinc-50"
                            : "border-white/[0.09] bg-black/25 text-zinc-400 hover:border-white/[0.18] hover:text-zinc-200"
                        )}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={hotkeyInput}
                      onChange={(e) => setHotkeyInput(e.target.value)}
                      placeholder="Alt+Space (leave empty to disable)"
                      className="h-8 max-w-xs font-mono text-xs"
                    />
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={savingHotkey}
                      onClick={() => void applyGlobalHotkey(hotkeyInput)}
                    >
                      Apply Hotkey
                    </Button>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-white/[0.08] pt-4">
                  <div>
                    <div className="text-sm font-medium text-zinc-200">
                      Confirm destructive actions
                    </div>
                    <div className="text-xs text-zinc-500">
                      Ask before deleting ideas, workspaces, or clearing activity logs.
                    </div>
                  </div>
                  <Switch
                    checked={settings.confirmDestructive}
                    onCheckedChange={(confirmDestructive) =>
                      void updateSettings({ confirmDestructive })
                    }
                    ariaLabel="Toggle confirm destructive actions"
                  />
                </div>

                <div className="flex items-center justify-between border-t border-zinc-800/70 pt-4">
                  <div>
                    <div className="text-sm font-medium text-zinc-200">
                      Reset all preferences
                    </div>
                    <div className="text-xs text-zinc-500">
                      Restore default accent, layout density, and behavior settings.
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => setConfirmReset(true)}
                  >
                    Reset Settings
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {tab === "storage" && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Local Storage & Data</CardTitle>
                  <CardDescription>
                    All data stays on your computer in a local SQLite database. No cloud sync or telemetry.
                  </CardDescription>
                </div>
                <Badge variant="success">Local-first</Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2 rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-3.5 text-xs">
                  <div className="flex justify-between gap-4">
                    <span className="text-zinc-500">Database Path</span>
                    <span className="truncate font-mono text-zinc-200">
                      {storageInfo?.dbPath ?? "—"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-zinc-500">Database Size</span>
                    <span className="font-mono text-zinc-200">
                      {formatBytes(storageInfo?.dbSizeBytes ?? 0)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-zinc-500">Stored Records</span>
                    <span className="font-mono text-zinc-200">
                      {storageInfo
                        ? `${storageInfo.workspaceCount} workspaces · ${storageInfo.ideaCount} ideas · ${storageInfo.activityCount} activity`
                        : "—"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void handleExport()}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export JSON Snapshot
                  </Button>
                  {exportStatus && (
                    <span className="text-xs text-zinc-400">{exportStatus}</span>
                  )}
                </div>

                <div className="space-y-2 border-t border-white/[0.08] pt-4">
                  <div className="text-xs font-medium text-zinc-200">
                    SQLite Database Backup
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={backupPath}
                      onChange={(e) => setBackupPath(e.target.value)}
                      className="h-8 font-mono text-xs"
                    />
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={async () => {
                        try {
                          const saved = await api.backupDatabase(backupPath);
                          pushToast(`Backup saved to ${saved}`, "success");
                          await refreshActivity();
                        } catch (err) {
                          pushToast(
                            err instanceof Error ? err.message : String(err),
                            "error"
                          );
                        }
                      }}
                    >
                      <DatabaseBackup className="h-3.5 w-3.5" />
                      Backup .db
                    </Button>
                  </div>
                </div>

                <div className="space-y-2 border-t border-white/[0.08] pt-4">
                  <div className="text-xs font-medium text-zinc-200">
                    Restore from SQLite Backup
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={restorePath}
                      onChange={(e) => setRestorePath(e.target.value)}
                      placeholder="C:\Users\...\flowdeck-backup.db"
                      className="h-8 font-mono text-xs"
                    />
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={!restorePath.trim()}
                      onClick={() => setConfirmRestore(true)}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Restore
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => void resetSettings()}
        title="Reset preferences to defaults?"
        description="Your workspaces, ideas, and activity history will not be deleted."
        confirmLabel="Reset"
      />

      <ConfirmDialog
        open={confirmRestore}
        onClose={() => setConfirmRestore(false)}
        onConfirm={async () => {
          try {
            await api.restoreDatabase(restorePath);
            await Promise.all([
              bootstrap(),
              loadModules(),
              loadWorkflows(),
              loadTriggers(),
            ]);
            pushToast("SQLite database restored and reloaded.", "success");
          } catch (err) {
            pushToast(
              err instanceof Error ? err.message : String(err),
              "error"
            );
          }
        }}
        title="Restore database from backup?"
        description="This replaces your current flowdeck.db with the selected backup file and reloads FlowDeck's state."
        confirmLabel="Restore Database"
      />
    </div>
  );
}
