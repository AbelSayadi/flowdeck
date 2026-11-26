import type { ComponentType } from "react";
import { z } from "zod";

export const ModulePermissionSchema = z.enum([
  "local_storage",
  "clipboard",
  "system_info",
  "file_read",
  "file_write",
  "shell",
  "network",
  "app_launch",
]);
export type ModulePermission = z.infer<typeof ModulePermissionSchema>;

export const PERMISSION_DESCRIPTIONS: Record<
  ModulePermission,
  { label: string; description: string; sensitive: boolean }
> = {
  local_storage: {
    label: "Local Storage",
    description: "Store settings and state in FlowDeck's local SQLite database.",
    sensitive: false,
  },
  clipboard: {
    label: "Clipboard",
    description: "Copy output to the system clipboard when triggered by you.",
    sensitive: false,
  },
  system_info: {
    label: "System Info",
    description: "Read basic OS, CPU, and local FlowDeck runtime diagnostics.",
    sensitive: false,
  },
  file_read: {
    label: "File Read",
    description: "Read local files from approved directories.",
    sensitive: true,
  },
  file_write: {
    label: "File Write",
    description: "Create, modify, or move local files.",
    sensitive: true,
  },
  shell: {
    label: "Shell Commands",
    description: "Execute approved local shell commands.",
    sensitive: true,
  },
  network: {
    label: "Network Access",
    description: "Send or receive external network requests.",
    sensitive: true,
  },
  app_launch: {
    label: "Application Launch",
    description: "Launch external desktop applications or files.",
    sensitive: true,
  },
};

export const ModuleSourceSchema = z.enum(["builtin", "custom", "imported"]);
export type ModuleSource = z.infer<typeof ModuleSourceSchema>;

export const ModuleIconNameSchema = z.enum([
  "sticky-note",
  "type",
  "cpu",
  "puzzle",
  "terminal",
  "folder",
  "rocket",
  "notebook",
  "file-search",
  "layers",
  "clipboard",
]);
export type ModuleIconName = z.infer<typeof ModuleIconNameSchema>;

export const ModuleSettingFieldSchema = z.discriminatedUnion("type", [
  z.object({
    key: z.string().min(1),
    label: z.string().min(1),
    description: z.string().optional(),
    type: z.literal("boolean"),
    defaultValue: z.boolean(),
  }),
  z.object({
    key: z.string().min(1),
    label: z.string().min(1),
    description: z.string().optional(),
    type: z.literal("string"),
    defaultValue: z.string(),
    placeholder: z.string().optional(),
  }),
  z.object({
    key: z.string().min(1),
    label: z.string().min(1),
    description: z.string().optional(),
    type: z.literal("number"),
    defaultValue: z.number(),
    min: z.number().optional(),
    max: z.number().optional(),
  }),
  z.object({
    key: z.string().min(1),
    label: z.string().min(1),
    description: z.string().optional(),
    type: z.literal("select"),
    defaultValue: z.string(),
    options: z.array(z.object({ value: z.string(), label: z.string() })).min(1),
  }),
]);
export type ModuleSettingField = z.infer<typeof ModuleSettingFieldSchema>;

export const ModuleCommandSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
});
export type ModuleCommand = z.infer<typeof ModuleCommandSchema>;

export const ModuleManifestSchema = z.object({
  id: z
    .string()
    .regex(/^[a-z0-9]+(\.[a-z0-9-]+)+$/, "Module ID must be namespaced (e.g. builtin.scratchpad)"),
  name: z.string().min(1).max(60),
  version: z.string().min(1).max(20),
  description: z.string().min(1).max(240),
  author: z.string().min(1).max(60),
  category: z.string().min(1).max(40),
  source: ModuleSourceSchema,
  icon: ModuleIconNameSchema,
  permissions: z.array(ModulePermissionSchema),
  settingsSchema: z.array(ModuleSettingFieldSchema),
  commands: z.array(ModuleCommandSchema).default([]),
  defaultEnabled: z.boolean().default(true),
  defaultPinned: z.boolean().default(false),
});
export type ModuleManifest = z.infer<typeof ModuleManifestSchema>;

export interface ModuleComponentProps {
  manifest: ModuleManifest;
  settings: Record<string, unknown>;
  updateSettings: (patch: Record<string, unknown>) => Promise<void>;
  activeCommand: string | null;
  onCommandHandled: () => void;
}

export interface FlowDeckModule {
  manifest: ModuleManifest;
  Component: ComponentType<ModuleComponentProps>;
}
