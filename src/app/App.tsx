import { invoke } from "@tauri-apps/api/core";
import { CheckCircle2, Cpu, Layers, Terminal } from "lucide-react";
import { useEffect, useState } from "react";

interface AppInfo {
  name: string;
  version: string;
  os: string;
  arch: string;
}

export function App() {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    invoke<AppInfo>("get_app_info")
      .then((info) => {
        if (active) {
          setAppInfo(info);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : String(err));
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 p-8 text-zinc-100">
      <div className="w-full max-w-xl rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-sky-400">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-zinc-50">
              FlowDeck
            </h1>
            <p className="text-xs text-zinc-400">
              Phase 0 — Desktop Foundation Ready
            </p>
          </div>
        </div>

        <div className="mt-6 space-y-3 border-t border-zinc-800/80 pt-5">
          <div className="flex items-center justify-between rounded-lg border border-zinc-800/70 bg-zinc-950/60 px-3.5 py-2.5 text-sm">
            <span className="flex items-center gap-2 text-zinc-400">
              <Terminal className="h-4 w-4 text-zinc-500" />
              Rust IPC Bridge
            </span>
            {error ? (
              <span className="text-xs font-medium text-red-400">
                Unavailable ({error})
              </span>
            ) : appInfo ? (
              <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Connected
              </span>
            ) : (
              <span className="text-xs text-zinc-500">Connecting...</span>
            )}
          </div>

          <div className="flex items-center justify-between rounded-lg border border-zinc-800/70 bg-zinc-950/60 px-3.5 py-2.5 text-sm">
            <span className="flex items-center gap-2 text-zinc-400">
              <Cpu className="h-4 w-4 text-zinc-500" />
              Runtime Target
            </span>
            <span className="font-mono text-xs text-zinc-200">
              {appInfo
                ? `${appInfo.name} v${appInfo.version} (${appInfo.os}/${appInfo.arch})`
                : "Detecting..."}
            </span>
          </div>
        </div>
      </div>
    </main>
  );
}
