import { ArrowRightLeft, Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import type { FlowDeckModule, ModuleComponentProps } from "@/modules/types";

function TextToolsView({
  settings,
  activeCommand,
  onCommandHandled,
}: ModuleComponentProps) {
  const indent = settings.jsonIndent === "4" ? 4 : 2;
  const trimFirst = settings.trimWhitespace !== false;

  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const runTransform = (kind: string) => {
    setError(null);
    const source = trimFirst ? input.trim() : input;
    try {
      switch (kind) {
        case "json-pretty":
          setOutput(JSON.stringify(JSON.parse(source), null, indent));
          break;
        case "json-minify":
          setOutput(JSON.stringify(JSON.parse(source)));
          break;
        case "b64-encode":
          setOutput(btoa(unescape(encodeURIComponent(source))));
          break;
        case "b64-decode":
          setOutput(decodeURIComponent(escape(atob(source))));
          break;
        case "url-encode":
          setOutput(encodeURIComponent(source));
          break;
        case "url-decode":
          setOutput(decodeURIComponent(source));
          break;
        case "upper":
          setOutput(source.toUpperCase());
          break;
        case "lower":
          setOutput(source.toLowerCase());
          break;
        case "sort-lines":
          setOutput(
            source
              .split("\n")
              .sort((a, b) => a.localeCompare(b))
              .join("\n")
          );
          break;
        case "dedupe-lines":
          setOutput(Array.from(new Set(source.split("\n"))).join("\n"));
          break;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  useEffect(() => {
    if (!activeCommand) return;
    if (activeCommand === "format-json" && input.trim()) {
      runTransform("json-pretty");
    } else if (activeCommand === "base64-encode" && input.trim()) {
      runTransform("b64-encode");
    }
    onCommandHandled();
  }, [activeCommand]);

  const copyOutput = async () => {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "json-pretty", label: `JSON Format (${indent}sp)` },
              { id: "json-minify", label: "JSON Minify" },
              { id: "b64-encode", label: "Base64 Encode" },
              { id: "b64-decode", label: "Base64 Decode" },
              { id: "url-encode", label: "URL Encode" },
              { id: "url-decode", label: "URL Decode" },
              { id: "upper", label: "UPPERCASE" },
              { id: "lower", label: "lowercase" },
              { id: "sort-lines", label: "Sort Lines" },
              { id: "dedupe-lines", label: "Deduplicate Lines" },
            ].map((op) => (
              <Button
                key={op.id}
                size="sm"
                variant="secondary"
                onClick={() => runTransform(op.id)}
              >
                {op.label}
              </Button>
            ))}
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">Input</span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!output}
                  onClick={() => {
                    setInput(output);
                    setOutput("");
                  }}
                >
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                  Use output as input
                </Button>
              </div>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Paste JSON, text, URLs, or lines to transform..."
                className="min-h-[300px] w-full resize-y rounded-lg border border-zinc-800 bg-zinc-950/90 p-3 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-[var(--fd-accent-border)] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">
                  Output
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!output}
                  onClick={() => void copyOutput()}
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? "Copied" : "Copy Output"}
                </Button>
              </div>
              <textarea
                readOnly
                value={output}
                placeholder="Transformed output will appear here..."
                className="min-h-[300px] w-full resize-y rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 font-mono text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none"
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export const textToolsModule: FlowDeckModule = {
  manifest: {
    id: "builtin.text-tools",
    name: "Text Utilities",
    version: "1.0.0",
    description:
      "Offline JSON formatter, Base64/URL encoder, case converter, and line sorting tools.",
    author: "FlowDeck",
    category: "Utilities",
    source: "builtin",
    icon: "type",
    permissions: ["clipboard"],
    defaultEnabled: true,
    defaultPinned: true,
    settingsSchema: [
      {
        key: "jsonIndent",
        label: "JSON Indentation",
        description: "Number of spaces used when pretty-printing JSON.",
        type: "select",
        defaultValue: "2",
        options: [
          { value: "2", label: "2 spaces" },
          { value: "4", label: "4 spaces" },
        ],
      },
      {
        key: "trimWhitespace",
        label: "Trim Input Whitespace",
        description: "Trim leading and trailing whitespace before transforming.",
        type: "boolean",
        defaultValue: true,
      },
    ],
    commands: [
      {
        id: "format-json",
        title: "Format JSON input",
        description: "Pretty-print current text input as JSON",
      },
      {
        id: "base64-encode",
        title: "Base64 encode input",
        description: "Encode current text input to Base64",
      },
    ],
  },
  Component: TextToolsView,
};
