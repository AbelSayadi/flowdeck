import { describe, expect, it } from "vitest";
import { moduleRegistry } from "@/modules/registry";
import type { FlowDeckModule } from "@/modules/types";

const DummyComponent = () => null;

function makeModule(id: string): FlowDeckModule {
  return {
    manifest: {
      id,
      name: "Test Module",
      version: "1.0.0",
      description: "Unit test module",
      author: "Tester",
      category: "Custom",
      source: "custom",
      icon: "puzzle",
      permissions: ["local_storage"],
      settingsSchema: [
        {
          key: "greeting",
          label: "Greeting",
          type: "string",
          defaultValue: "Hi",
        },
      ],
      commands: [],
      defaultEnabled: true,
      defaultPinned: false,
    },
    Component: DummyComponent,
  };
}

describe("moduleRegistry", () => {
  it("registers, extracts default settings, replaces, and unregisters modules", () => {
    const id = "custom.vitest-sample";
    moduleRegistry.unregister(id);

    const mod = makeModule(id);
    moduleRegistry.register(mod);
    expect(moduleRegistry.getById(id)?.manifest.name).toBe("Test Module");
    expect(moduleRegistry.getDefaultSettings(mod.manifest)).toEqual({
      greeting: "Hi",
    });

    expect(() => moduleRegistry.register(mod)).toThrow(/already registered/i);

    const updated = makeModule(id);
    updated.manifest.name = "Updated Module";
    moduleRegistry.registerOrReplace(updated);
    expect(moduleRegistry.getById(id)?.manifest.name).toBe("Updated Module");

    moduleRegistry.unregister(id);
    expect(moduleRegistry.getById(id)).toBeUndefined();
  });

  it("rejects invalid non-namespaced module IDs", () => {
    const bad = makeModule("invalid_id_without_dot");
    expect(() => moduleRegistry.register(bad)).toThrow();
  });
});
