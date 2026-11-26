import { Cpu, Database, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { formatBytes } from "@/lib/cn";
import { api } from "@/lib/tauri";
import type { FlowDeckModule, ModuleComponentProps } from "@/modules/types";
import type { SystemSnapshot } from "@/types/core";

function SystemInfoView({
  settings,
  activeCommand,
  onCommandHandled,
}: ModuleComponentProps) {
  const showDbPath = settings.showDbPath !== false;
  const [snapshot, setSnapshot] = useState<SystemSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getSystemSnapshot();
      setSnapshot(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!activeCommand) return;
    if (activeCommand === "refresh-snapshot") {
      void load();
    }
    onCommandHandled();
  }, [activeCommand, load, onCommandHandled]);

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="text-xs text-zinc-400">
            Live local diagnostics read from the Rust backend.
          </div>
          <Button
            size="sm"
            variant="secondary"
            disabled={loading}
            onClick={() => void load()}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </div>
        )}

        {snapshot && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="space-y-2 rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-4 text-xs">
              <div className="mb-2 flex items-center gap-2 text-sm font-medium text-zinc-200">
                <Cpu className="h-4 w-4 text-[var(--fd-accent)]" />
                Environment
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Operating System</span>
                <span className="font-mono text-zinc-200">
                  {snapshot.os} ({snapshot.family})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Architecture</span>
                <span className="font-mono text-zinc-200">{snapshot.arch}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Logical CPU Threads</span>
                <span className="font-mono text-zinc-200">
                  {snapshot.cpuThreads}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">FlowDeck Version</span>
                <span className="font-mono text-zinc-200">
                  v{snapshot.appVersion}
                </span>
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-4 text-xs">
              <div className="mb-2 flex items-center gap-2 text-sm font-medium text-zinc-200">
                <Database className="h-4 w-4 text-emerald-400" />
                Local Database
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">SQLite File Size</span>
                <span className="font-mono text-zinc-200">
                  {formatBytes(snapshot.dbSizeBytes)}
                </span>
              </div>
              {showDbPath && (
                <div className="space-y-1">
                  <span className="text-zinc-500">Database Path</span>
                  <div className="break-all rounded border border-zinc-800 bg-zinc-900/70 px-2.5 py-1.5 font-mono text-[11px] text-zinc-300">
                    {snapshot.dbPath}
                  </div>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-zinc-500">Captured At</span>
                <span className="font-mono text-zinc-400">
                  {new Date(snapshot.capturedAt).toLocaleTimeString()}
                </span>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export const systemInfoModule: FlowDeckModule = {
  manifest: {
    id: "builtin.system-info",
    name: "System Info",
    version: "1.0.0",
    description:
      "Inspect local OS, CPU thread count, FlowDeck version, and SQLite database metrics.",
    author: "FlowDeck",
    category: "System",
    source: "builtin",
    icon: "cpu",
    permissions: ["system_info"],
    defaultEnabled: true,
    defaultPinned: false,
    settingsSchema: [
      {
        key: "showDbPath",
        label: "Show Full Database Path",
        description: "Display the full filesystem path to flowdeck.db.",
        type: "boolean",
        defaultValue: true,
      },
    ],
    commands: [
      {
        id: "refresh-snapshot",
        title: "Refresh system snapshot",
        description: "Re-read local system and database diagnostics",
      },
    ],
  },
  Component: SystemInfoView,
};
