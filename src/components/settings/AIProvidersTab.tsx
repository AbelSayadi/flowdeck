import { Check, PlugZap, Plus, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { api } from "@/lib/tauri";
import { useAIStore } from "@/stores/useAIStore";
import type { AiProviderView } from "@/types/core";

function ProviderCard({ provider }: { provider: AiProviderView }) {
  const updateProvider = useAIStore((s) => s.updateProvider);
  const setActiveProvider = useAIStore((s) => s.setActiveProvider);
  const testProvider = useAIStore((s) => s.testProvider);

  const [baseUrl, setBaseUrl] = useState(provider.baseUrl);
  const [model, setModel] = useState(provider.model);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [localModels, setLocalModels] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setBaseUrl(provider.baseUrl);
    setModel(provider.model);
  }, [provider.baseUrl, provider.model]);

  const handleSave = async (clearKey = false) => {
    setSaving(true);
    setStatus(null);
    setError(null);
    try {
      await updateProvider({
        id: provider.id,
        baseUrl,
        model,
        apiKey: clearKey ? null : apiKeyInput.trim() || null,
        clearApiKey: clearKey,
      });
      setApiKeyInput("");
      setStatus(clearKey ? "API key cleared." : "Provider configuration saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setStatus(null);
    setError(null);
    try {
      const msg = await testProvider(provider.id);
      setStatus(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card
      className={
        provider.isActive ? "border-[var(--fd-accent-border)]" : undefined
      }
    >
      <CardHeader>
        <div>
          <div className="flex items-center gap-2">
            <CardTitle>{provider.name}</CardTitle>
            {provider.isActive && <Badge variant="accent">Active</Badge>}
            {provider.kind === "ollama" && (
              <Badge variant="success">Local · Free</Badge>
            )}
          </div>
          <CardDescription>
            Adapter: <span className="font-mono">{provider.kind}</span>
          </CardDescription>
        </div>

        {!provider.isActive && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void setActiveProvider(provider.id)}
          >
            <Check className="h-3.5 w-3.5" />
            Set Active
          </Button>
        )}
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">
              Base URL
            </label>
            <Input
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              className="h-8 font-mono text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">Model</label>
            <Input
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="h-8 font-mono text-xs"
            />
          </div>
        </div>

        {provider.kind !== "ollama" && (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-zinc-300">
                API Key (stored only in Rust SQLite, never exposed to UI)
              </label>
              {provider.hasApiKey && (
                <span className="font-mono text-[11px] text-emerald-400">
                  Saved: {provider.apiKeyMasked}
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <Input
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder={
                  provider.hasApiKey
                    ? "Enter a new key to replace saved key..."
                    : "Paste API key..."
                }
                className="h-8 text-xs"
              />
              {provider.hasApiKey && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void handleSave(true)}
                  title="Clear saved API key"
                >
                  <Trash2 className="h-3.5 w-3.5 text-zinc-400 hover:text-red-400" />
                </Button>
              )}
            </div>
          </div>
        )}

        {provider.kind === "ollama" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-400">
                Local Ollama Model Discovery
              </span>
              <Button
                size="sm"
                variant="secondary"
                onClick={async () => {
                  setError(null);
                  setStatus(null);
                  try {
                    const models = await api.listLocalOllamaModels(baseUrl);
                    setLocalModels(models);
                    setStatus(
                      models.length > 0
                        ? `Found ${models.length} local model(s).`
                        : "Ollama is running, but no models are pulled yet."
                    );
                  } catch (err) {
                    setError(err instanceof Error ? err.message : String(err));
                  }
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Detect Local Models
              </Button>
            </div>
            {localModels.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {localModels.map((m) => (
                  <Button
                    key={m}
                    size="sm"
                    variant={model === m ? "primary" : "secondary"}
                    onClick={() => setModel(m)}
                  >
                    {m}
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}

        {status && <p className="text-xs text-emerald-300">{status}</p>}
        {error && <p className="text-xs text-red-300">{error}</p>}

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button
            size="sm"
            variant="secondary"
            disabled={testing}
            onClick={() => void handleTest()}
          >
            <PlugZap className="h-3.5 w-3.5" />
            {testing ? "Testing..." : "Test Connection"}
          </Button>
          <Button
            size="sm"
            variant="primary"
            disabled={saving}
            onClick={() => void handleSave(false)}
          >
            {saving ? "Saving..." : "Save"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function AIProvidersTab() {
  const providers = useAIStore((s) => s.providers);
  const mcpServers = useAIStore((s) => s.mcpServers);
  const loadProviders = useAIStore((s) => s.loadProviders);
  const loadMcpServers = useAIStore((s) => s.loadMcpServers);
  const createMcpServer = useAIStore((s) => s.createMcpServer);
  const toggleMcpServer = useAIStore((s) => s.toggleMcpServer);
  const deleteMcpServer = useAIStore((s) => s.deleteMcpServer);
  const probeMcpServer = useAIStore((s) => s.probeMcpServer);

  const [mcpName, setMcpName] = useState("");
  const [mcpUrl, setMcpUrl] = useState("http://localhost:3333/mcp");
  const [mcpError, setMcpError] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([loadProviders(), loadMcpServers()]);
  }, [loadProviders, loadMcpServers]);

  const handleAddMcp = async (e: FormEvent) => {
    e.preventDefault();
    setMcpError(null);
    try {
      await createMcpServer({ name: mcpName, endpointUrl: mcpUrl });
      setMcpName("");
    } catch (err) {
      setMcpError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="space-y-4">
      <div className="fd-glass-well flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs text-zinc-300">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
        <span>
          AI is completely optional. API requests are sent directly from the local Rust backend — keys are never exposed in frontend code or logs.
        </span>
      </div>

      {providers.map((provider) => (
        <ProviderCard key={provider.id} provider={provider} />
      ))}

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Optional MCP Servers</CardTitle>
            <CardDescription>
              Connect local or HTTP JSON-RPC Model Context Protocol servers to inspect available external tools.
            </CardDescription>
          </div>
          <Badge variant="muted">Optional</Badge>
        </CardHeader>
        <CardContent className="space-y-3">
          <form
            onSubmit={(e) => void handleAddMcp(e)}
            className="grid grid-cols-1 gap-2 sm:grid-cols-[180px_1fr_auto]"
          >
            <Input
              value={mcpName}
              onChange={(e) => setMcpName(e.target.value)}
              placeholder="Server name"
              className="h-8 text-xs"
            />
            <Input
              value={mcpUrl}
              onChange={(e) => setMcpUrl(e.target.value)}
              placeholder="http://localhost:3333/mcp"
              className="h-8 font-mono text-xs"
            />
            <Button type="submit" size="sm" variant="secondary">
              <Plus className="h-3.5 w-3.5" />
              Add
            </Button>
          </form>
          {mcpError && <p className="text-xs text-red-300">{mcpError}</p>}

          {mcpServers.length === 0 ? (
            <p className="text-xs text-zinc-500">
              No MCP servers configured.
            </p>
          ) : (
            <div className="space-y-2">
              {mcpServers.map((srv) => (
                <div
                  key={srv.id}
                  className="fd-glass-well flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-zinc-100">{srv.name}</div>
                    <div className="truncate font-mono text-[11px] text-zinc-500">
                      {srv.endpointUrl} · {srv.lastStatus}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void probeMcpServer(srv.id)}
                    >
                      <PlugZap className="h-3.5 w-3.5" />
                      Probe
                    </Button>
                    <Switch
                      checked={srv.enabled}
                      onCheckedChange={(en) => void toggleMcpServer(srv.id, en)}
                      ariaLabel={`Toggle ${srv.name}`}
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => void deleteMcpServer(srv.id)}
                      aria-label="Remove MCP server"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-zinc-500 hover:text-red-400" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
