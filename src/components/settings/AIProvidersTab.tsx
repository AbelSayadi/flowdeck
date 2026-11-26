import { Check, PlugZap, ShieldCheck, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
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
  const loadProviders = useAIStore((s) => s.loadProviders);

  useEffect(() => {
    void loadProviders();
  }, [loadProviders]);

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
    </div>
  );
}
