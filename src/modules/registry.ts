import {
  ModuleManifestSchema,
  type FlowDeckModule,
  type ModuleManifest,
  type ModuleSource,
} from "@/modules/types";

class ModuleRegistry {
  private readonly modules = new Map<string, FlowDeckModule>();

  register(mod: FlowDeckModule): void {
    const validated = ModuleManifestSchema.parse(mod.manifest);
    if (this.modules.has(validated.id)) {
      throw new Error(`Module "${validated.id}" is already registered.`);
    }
    this.modules.set(validated.id, {
      manifest: validated,
      Component: mod.Component,
    });
  }

  registerOrReplace(mod: FlowDeckModule): void {
    const validated = ModuleManifestSchema.parse(mod.manifest);
    this.modules.set(validated.id, {
      manifest: validated,
      Component: mod.Component,
    });
  }

  unregister(id: string): void {
    this.modules.delete(id);
  }

  getAll(): FlowDeckModule[] {
    return Array.from(this.modules.values());
  }

  getById(id: string): FlowDeckModule | undefined {
    return this.modules.get(id);
  }

  getBySource(source: ModuleSource): FlowDeckModule[] {
    return this.getAll().filter((m) => m.manifest.source === source);
  }

  getDefaultSettings(manifest: ModuleManifest): Record<string, unknown> {
    const defaults: Record<string, unknown> = {};
    for (const field of manifest.settingsSchema) {
      defaults[field.key] = field.defaultValue;
    }
    return defaults;
  }
}

export const moduleRegistry = new ModuleRegistry();
