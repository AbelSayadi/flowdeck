import { ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/Card";
import { api } from "@/lib/tauri";
import type { ModuleComponentProps } from "@/modules/types";

export function ImportedModuleFrame({
  manifest,
  settings,
  updateSettings,
}: ModuleComponentProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bridgeNotice, setBridgeNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setError(null);
    void api
      .getImportedModuleEntry(manifest.id)
      .then((content) => {
        if (active) setHtml(content);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      active = false;
    };
  }, [manifest.id]);

  const sendInit = () => {
    iframeRef.current?.contentWindow?.postMessage(
      {
        type: "flowdeck:init",
        manifest,
        settings,
      },
      "*"
    );
  };

  useEffect(() => {
    sendInit();
  }, [settings]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const msg = event.data as
        | { type?: string; patch?: Record<string, unknown>; text?: string }
        | undefined;
      if (!msg || typeof msg !== "object") return;

      if (msg.type === "flowdeck:save-settings" && msg.patch) {
        if (!manifest.permissions.includes("local_storage")) {
          setBridgeNotice(
            "Blocked save-settings: module lacks 'local_storage' permission."
          );
          return;
        }
        void updateSettings(msg.patch).then(() => {
          setBridgeNotice("Saved module state locally.");
          setTimeout(() => setBridgeNotice(null), 1800);
        });
      } else if (msg.type === "flowdeck:copy" && typeof msg.text === "string") {
        if (!manifest.permissions.includes("clipboard")) {
          setBridgeNotice(
            "Blocked copy: module lacks 'clipboard' permission."
          );
          return;
        }
        void navigator.clipboard.writeText(msg.text).then(() => {
          setBridgeNotice("Copied to clipboard.");
          setTimeout(() => setBridgeNotice(null), 1500);
        });
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [manifest.permissions, updateSettings]);

  if (error) {
    return (
      <Card>
        <CardContent className="text-xs text-red-300">{error}</CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-2 text-[11px] text-zinc-400">
        <span className="flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          Sandboxed Custom Module Host (`allow-scripts` only)
        </span>
        {bridgeNotice && (
          <span className="text-[var(--fd-accent)]">{bridgeNotice}</span>
        )}
      </div>
      {html !== null ? (
        <iframe
          ref={iframeRef}
          title={manifest.name}
          sandbox="allow-scripts"
          srcDoc={html}
          onLoad={sendInit}
          className="h-[520px] w-full border-0 bg-transparent"
        />
      ) : (
        <div className="p-6 text-xs text-zinc-500">Loading module...</div>
      )}
    </Card>
  );
}
