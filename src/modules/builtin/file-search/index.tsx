import {
  Check,
  Copy,
  ExternalLink,
  File,
  FileSearch,
  Folder,
  FolderOpen,
  Rocket,
  Search,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/PageHeader";
import { formatBytes } from "@/lib/cn";
import { api } from "@/lib/tauri";
import type { FlowDeckModule, ModuleComponentProps } from "@/modules/types";
import { useAppStore } from "@/stores/useAppStore";
import type { FileSearchResult } from "@/types/core";

function FileSearchView({ settings }: ModuleComponentProps) {
  const activeWorkspaceId = useAppStore((s) => s.settings.activeWorkspaceId);
  const refreshActivity = useAppStore((s) => s.refreshActivity);

  const [rootDir, setRootDir] = useState(
    typeof settings.defaultRootDir === "string" && settings.defaultRootDir.trim()
      ? settings.defaultRootDir
      : ""
  );
  const [query, setQuery] = useState("");
  const [extensionsRaw, setExtensionsRaw] = useState("");
  const [results, setResults] = useState<FileSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [pinnedNotice, setPinnedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (rootDir) return;
    void api.getUserHomeDir().then((home) => setRootDir(home));
  }, [rootDir]);

  const runSearch = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!rootDir.trim()) return;
    setSearching(true);
    setError(null);
    setPinnedNotice(null);
    try {
      const extensions = extensionsRaw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const maxResults =
        typeof settings.maxResults === "number" ? settings.maxResults : 100;
      const ignoreCommonDirs = settings.ignoreCommonDirs !== false;
      const found = await api.searchFiles({
        rootDir: rootDir.trim(),
        query,
        extensions,
        maxResults,
        ignoreCommonDirs,
      });
      setResults(found);
      setHasSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSearching(false);
    }
  };

  const handleCopy = async (path: string) => {
    await navigator.clipboard.writeText(path);
    setCopiedPath(path);
    setTimeout(() => setCopiedPath(null), 1400);
  };

  const handlePinToLauncher = async (item: FileSearchResult) => {
    await api.createLauncherItem({
      workspaceId: activeWorkspaceId,
      name: item.name,
      kind: item.isDir ? "folder" : "file",
      target: item.path,
      category: "Pinned Files",
      pinned: true,
    });
    setPinnedNotice(`Pinned "${item.name}" to App & Folder Launcher.`);
    void refreshActivity();
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent>
          <form onSubmit={(e) => void runSearch(e)} className="space-y-3">
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-[1fr_1fr_180px_auto]">
              <Input
                value={rootDir}
                onChange={(e) => setRootDir(e.target.value)}
                placeholder="Folder path (e.g. D:\MyDEV\FlowDeck)"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filename contains..."
              />
              <Input
                value={extensionsRaw}
                onChange={(e) => setExtensionsRaw(e.target.value)}
                placeholder="Ext: md, ts, png"
              />
              <Button type="submit" variant="primary" disabled={searching}>
                <Search className="h-4 w-4" />
                {searching ? "Searching..." : "Search"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {pinnedNotice && (
        <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
          {pinnedNotice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-2 text-xs text-red-200">
          {error}
        </div>
      )}

      {!hasSearched ? (
        <EmptyState
          icon={<FileSearch className="h-5 w-5" />}
          title="Search local files fast with Rust"
          description="Enter a folder path and optional filename or extension filter. Common build folders (node_modules, .git, target) are skipped automatically."
        />
      ) : results.length === 0 ? (
        <EmptyState
          icon={<FileSearch className="h-5 w-5" />}
          title="No matching files found"
          description="Try broadening your search query, changing extensions, or checking the folder path."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-2.5 text-xs text-zinc-400">
            <span>{results.length} results</span>
            <span className="truncate font-mono text-[11px] text-zinc-500">
              {rootDir}
            </span>
          </div>
          <div className="max-h-[440px] divide-y divide-white/[0.06] overflow-y-auto">
            {results.map((item) => (
              <div
                key={item.path}
                className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs hover:bg-white/[0.03]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {item.isDir ? (
                    <Folder className="h-4 w-4 shrink-0 text-[var(--fd-accent)]" />
                  ) : (
                    <File className="h-4 w-4 shrink-0 text-zinc-400" />
                  )}
                  <div className="min-w-0">
                    <div className="truncate font-medium text-zinc-100">
                      {item.name}
                    </div>
                    <div
                      className="truncate font-mono text-[10px] text-zinc-500"
                      title={item.parent}
                    >
                      {item.parent}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {!item.isDir && (
                    <Badge variant="muted">{formatBytes(item.sizeBytes)}</Badge>
                  )}
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() =>
                      void api.openTarget(
                        item.isDir ? "folder" : "file",
                        item.path
                      )
                    }
                    title="Open"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => void api.revealInExplorer(item.path)}
                    title="Reveal in Explorer"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => void handleCopy(item.path)}
                    title="Copy Path"
                  >
                    {copiedPath === item.path ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => void handlePinToLauncher(item)}
                    title="Pin to Launcher"
                  >
                    <Rocket className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

export const fileSearchModule: FlowDeckModule = {
  manifest: {
    id: "builtin.file-search",
    name: "File Search",
    version: "1.0.0",
    description:
      "Fast native Rust local file search with extension filters, Explorer reveal, and launcher pinning.",
    author: "FlowDeck",
    category: "File Tools",
    source: "builtin",
    icon: "file-search",
    permissions: ["file_read", "app_launch", "clipboard"],
    defaultEnabled: true,
    defaultPinned: true,
    settingsSchema: [
      {
        key: "defaultRootDir",
        label: "Default Search Folder",
        description: "Leave empty to use your Windows user home folder.",
        type: "string",
        defaultValue: "",
        placeholder: "e.g. D:\\MyDEV",
      },
      {
        key: "maxResults",
        label: "Maximum Results",
        description: "Cap results per search (1–300).",
        type: "number",
        defaultValue: 100,
        min: 10,
        max: 300,
      },
      {
        key: "ignoreCommonDirs",
        label: "Skip Build & VCS Folders",
        description: "Skip node_modules, .git, target, dist, and __pycache__.",
        type: "boolean",
        defaultValue: true,
      },
    ],
    commands: [],
  },
  Component: FileSearchView,
};
