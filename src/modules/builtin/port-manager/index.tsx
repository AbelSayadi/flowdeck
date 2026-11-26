import { RefreshCw, Search, Skull } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { api } from "@/lib/tauri";
import type { FlowDeckModule, ModuleComponentProps } from "@/modules/types";
import { useToastStore } from "@/stores/useToastStore";

interface PortRow {
  port: number;
  address: string;
  pid: number;
  processName: string;
}

const DEV_PORTS = new Set([1420, 3000, 3001, 4000, 5000, 5173, 5174, 5432, 6379, 8000, 8080, 8888, 11434]);

function PortManagerView({ activeCommand, onCommandHandled }: ModuleComponentProps) {
  const pushToast = useToastStore((s) => s.push);
  const [ports, setPorts] = useState<PortRow[]>([]);
  const [query, setQuery] = useState("");
  const [devOnly, setDevOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.listListeningPorts();
      setPorts(list);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (activeCommand === "refresh") {
      void load();
      onCommandHandled();
    }
  }, [activeCommand, load, onCommandHandled]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ports.filter((p) => {
      if (devOnly && !DEV_PORTS.has(p.port) && p.port < 1024) return false;
      if (!q) return true;
      return (
        String(p.port).includes(q) ||
        String(p.pid).includes(q) ||
        p.processName.toLowerCase().includes(q)
      );
    });
  }, [ports, query, devOnly]);

  const killPid = async (row: PortRow) => {
    try {
      await api.killProcessByPid(row.pid);
      pushToast(`Terminated ${row.processName} (PID ${row.pid})`, "success");
      await load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : String(err), "error");
    }
  };

  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-500" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by port, PID, or process name (e.g. node, 5173)..."
              className="h-8 pl-8 text-xs"
            />
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={devOnly ? "primary" : "secondary"}
              onClick={() => setDevOnly((v) => !v)}
            >
              {devOnly ? "User/Dev Ports" : "All Ports"}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => void load()}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        </div>

        <div className="max-h-[520px] space-y-1.5 overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-zinc-500">
              {loading ? "Scanning listening TCP ports..." : "No matching listening ports."}
            </p>
          ) : (
            filtered.map((row) => (
              <div
                key={`${row.port}-${row.pid}`}
                className="fd-glass-well flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-xs"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Badge variant={DEV_PORTS.has(row.port) ? "accent" : "muted"}>
                    :{row.port}
                  </Badge>
                  <div className="min-w-0">
                    <div className="truncate font-medium text-zinc-100">
                      {row.processName}
                    </div>
                    <div className="font-mono text-[10px] text-zinc-500">
                      PID {row.pid} · {row.address}
                    </div>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => void killPid(row)}
                  title={`Kill PID ${row.pid}`}
                >
                  <Skull className="h-3.5 w-3.5" />
                  Kill
                </Button>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export const portManagerModule: FlowDeckModule = {
  manifest: {
    id: "builtin.port-manager",
    name: "Dev Port Manager",
    version: "1.0.0",
    description:
      "Inspect listening localhost TCP ports and terminate stuck dev servers in one click.",
    author: "FlowDeck",
    category: "Developer",
    source: "builtin",
    icon: "cpu",
    permissions: ["system_info"],
    defaultEnabled: true,
    defaultPinned: true,
    settingsSchema: [],
    commands: [
      {
        id: "refresh",
        title: "Refresh listening ports",
        description: "Rescan active Windows TCP listening ports",
      },
    ],
  },
  Component: PortManagerView,
};
