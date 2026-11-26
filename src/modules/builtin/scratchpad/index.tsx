import { Check, Copy, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import type { FlowDeckModule, ModuleComponentProps } from "@/modules/types";

function ScratchpadView({
  settings,
  updateSettings,
  activeCommand,
  onCommandHandled,
}: ModuleComponentProps) {
  const persistedText =
    typeof settings.content === "string" ? settings.content : "";
  const fontStyle = settings.fontStyle === "sans" ? "sans" : "mono";
  const showWordCount = settings.showWordCount !== false;

  const [text, setText] = useState(persistedText);
  const [copied, setCopied] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    setText(persistedText);
  }, [persistedText]);

  useEffect(() => {
    if (text === persistedText) return;
    const handle = setTimeout(() => {
      void updateSettings({ content: text }).then(() => {
        setSavedAt(new Date().toLocaleTimeString());
      });
    }, 350);
    return () => clearTimeout(handle);
  }, [text, persistedText, updateSettings]);

  const copyAll = async () => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const clearPad = () => {
    setText("");
    void updateSettings({ content: "" });
  };

  useEffect(() => {
    if (!activeCommand) return;
    if (activeCommand === "copy-all") {
      void copyAll();
    } else if (activeCommand === "clear-pad") {
      clearPad();
    }
    onCommandHandled();
  }, [activeCommand]);

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const lines = text ? text.split("\n").length : 0;

  return (
    <Card className="flex flex-col">
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-zinc-400">
            {showWordCount
              ? `${words} words · ${text.length} chars · ${lines} lines`
              : "Local persistent scratchpad"}
          </div>
          <div className="flex items-center gap-2">
            {savedAt && (
              <span className="text-[11px] text-zinc-500">Saved {savedAt}</span>
            )}
            <Button
              size="sm"
              variant="secondary"
              disabled={!text}
              onClick={() => void copyAll()}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!text}
              onClick={clearPad}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </Button>
          </div>
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Jot down quick notes, commands, or temporary text. Saved automatically to SQLite..."
          className={cn(
            "min-h-[380px] w-full resize-y rounded-lg border border-zinc-800 bg-zinc-950/90 p-3.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:border-[var(--fd-accent-border)] focus:outline-none",
            fontStyle === "mono" ? "font-mono text-xs" : "font-sans"
          )}
        />
      </CardContent>
    </Card>
  );
}

export const scratchpadModule: FlowDeckModule = {
  manifest: {
    id: "builtin.scratchpad",
    name: "Quick Scratchpad",
    version: "1.0.0",
    description:
      "Fast local scratchpad with auto-save to SQLite, word stats, and instant copy.",
    author: "FlowDeck",
    category: "Productivity",
    source: "builtin",
    icon: "sticky-note",
    permissions: ["local_storage", "clipboard"],
    defaultEnabled: true,
    defaultPinned: false,
    settingsSchema: [
      {
        key: "fontStyle",
        label: "Editor Font",
        description: "Choose between monospace or sans-serif text.",
        type: "select",
        defaultValue: "mono",
        options: [
          { value: "mono", label: "Monospace" },
          { value: "sans", label: "Sans-serif" },
        ],
      },
      {
        key: "showWordCount",
        label: "Show Word & Character Count",
        description: "Display live word, character, and line counts.",
        type: "boolean",
        defaultValue: true,
      },
    ],
    commands: [
      {
        id: "copy-all",
        title: "Copy scratchpad contents",
        description: "Copy all scratchpad text to clipboard",
      },
      {
        id: "clear-pad",
        title: "Clear scratchpad",
        description: "Erase current scratchpad text",
      },
    ],
  },
  Component: ScratchpadView,
};
