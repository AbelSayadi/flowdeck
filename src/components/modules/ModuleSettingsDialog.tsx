import { RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input, Select } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { moduleRegistry } from "@/modules/registry";
import type { ModuleManifest } from "@/modules/types";
import { useModulesStore } from "@/stores/useModulesStore";

interface ModuleSettingsDialogProps {
  manifest: ModuleManifest | null;
  onClose: () => void;
}

export function ModuleSettingsDialog({
  manifest,
  onClose,
}: ModuleSettingsDialogProps) {
  const settingsByModule = useModulesStore((s) => s.settingsByModule);
  const loadModuleSettings = useModulesStore((s) => s.loadModuleSettings);
  const updateModuleSettings = useModulesStore((s) => s.updateModuleSettings);
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!manifest) return;
    let active = true;
    void loadModuleSettings(manifest.id).then((loaded) => {
      if (active) setDraft(loaded);
    });
    return () => {
      active = false;
    };
  }, [manifest, loadModuleSettings]);

  if (!manifest) return null;

  const current = {
    ...moduleRegistry.getDefaultSettings(manifest),
    ...(settingsByModule[manifest.id] ?? {}),
    ...draft,
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateModuleSettings(manifest.id, draft);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    const defaults = moduleRegistry.getDefaultSettings(manifest);
    setDraft(defaults);
  };

  return (
    <Dialog
      open={Boolean(manifest)}
      onClose={onClose}
      title={`${manifest.name} Settings`}
      description={`Configure options for ${manifest.id} (v${manifest.version}).`}
    >
      {manifest.settingsSchema.length === 0 ? (
        <p className="text-xs text-zinc-400">
          This module has no configurable settings.
        </p>
      ) : (
        <div className="space-y-4">
          {manifest.settingsSchema.map((field) => {
            const val = current[field.key];
            return (
              <div
                key={field.key}
                className="flex flex-col gap-1.5 border-b border-zinc-800/70 pb-3 last:border-b-0 last:pb-0"
              >
                {field.type === "boolean" ? (
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-zinc-200">
                        {field.label}
                      </div>
                      {field.description && (
                        <div className="text-xs text-zinc-500">
                          {field.description}
                        </div>
                      )}
                    </div>
                    <Switch
                      checked={Boolean(val)}
                      onCheckedChange={(checked) =>
                        setDraft((d) => ({ ...d, [field.key]: checked }))
                      }
                      ariaLabel={field.label}
                    />
                  </div>
                ) : (
                  <>
                    <label className="text-xs font-medium text-zinc-200">
                      {field.label}
                    </label>
                    {field.description && (
                      <p className="text-[11px] text-zinc-500">
                        {field.description}
                      </p>
                    )}
                    {field.type === "select" && (
                      <Select
                        value={String(val ?? field.defaultValue)}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, [field.key]: e.target.value }))
                        }
                      >
                        {field.options.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </Select>
                    )}
                    {field.type === "string" && (
                      <Input
                        value={String(val ?? "")}
                        placeholder={field.placeholder}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, [field.key]: e.target.value }))
                        }
                      />
                    )}
                    {field.type === "number" && (
                      <Input
                        type="number"
                        min={field.min}
                        max={field.max}
                        value={Number(val ?? field.defaultValue)}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            [field.key]: Number(e.target.value),
                          }))
                        }
                      />
                    )}
                  </>
                )}
              </div>
            );
          })}

          <div className="flex items-center justify-between pt-2">
            <Button size="sm" variant="ghost" onClick={handleReset}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Defaults
            </Button>
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={onClose} disabled={saving}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => void handleSave()}
                disabled={saving}
              >
                {saving ? "Saving..." : "Save Settings"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}
