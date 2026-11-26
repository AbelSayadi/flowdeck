import { z } from "zod";
import { api } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";

export interface AiToolDefinition {
  name: string;
  description: string;
  sensitive: boolean;
  argsDescription: string;
  execute: (args: Record<string, unknown>) => Promise<string>;
}

export const AI_TOOL_REGISTRY: AiToolDefinition[] = [
  {
    name: "list_ideas",
    description: "List all ideas currently stored in FlowDeck's Ideas Vault.",
    sensitive: false,
    argsDescription: "{}",
    execute: async () => {
      const ideas = await api.listIdeas();
      if (ideas.length === 0) return "Ideas Vault is currently empty.";
      return ideas
        .slice(0, 20)
        .map((i) => `- [${i.status}] ${i.title} (${i.category})`)
        .join("\n");
    },
  },
  {
    name: "create_idea",
    description: "Add a new idea to FlowDeck's Ideas Vault.",
    sensitive: true,
    argsDescription:
      '{ "title": string, "description": string, "category": string, "status": "idea" | "planned" }',
    execute: async (raw) => {
      const parsed = z
        .object({
          title: z.string().trim().min(1),
          description: z.string().default(""),
          category: z.string().default("General"),
          status: z
            .enum(["idea", "planned", "in_progress", "completed"])
            .default("idea"),
        })
        .parse(raw);
      const created = await useAppStore.getState().createIdea(parsed);
      return `Created idea "${created.title}" (${created.status}).`;
    },
  },
  {
    name: "list_notes",
    description: "List recent notes from FlowDeck's Quick Notes module.",
    sensitive: false,
    argsDescription: "{}",
    execute: async () => {
      const notes = await api.listNotes();
      if (notes.length === 0) return "No Quick Notes found.";
      return notes
        .slice(0, 15)
        .map((n) => `- ${n.title} (${n.tags.join(", ") || "no tags"})`)
        .join("\n");
    },
  },
  {
    name: "create_note",
    description: "Create a new note in FlowDeck's Quick Notes module.",
    sensitive: true,
    argsDescription:
      '{ "title": string, "content": string, "tags": string[] }',
    execute: async (raw) => {
      const parsed = z
        .object({
          title: z.string().trim().min(1),
          content: z.string().default(""),
          tags: z.array(z.string()).default(["ai"]),
        })
        .parse(raw);
      const workspaceId = useAppStore.getState().settings.activeWorkspaceId;
      const created = await api.createNote({
        workspaceId,
        title: parsed.title,
        content: parsed.content,
        tags: parsed.tags,
        pinned: false,
        linkedIdeaId: null,
      });
      return `Created Quick Note "${created.title}".`;
    },
  },
  {
    name: "search_files",
    description: "Search local files in a specified directory using Rust.",
    sensitive: false,
    argsDescription:
      '{ "rootDir": string, "query": string, "extensions": string[] }',
    execute: async (raw) => {
      const home = await api.getUserHomeDir();
      const parsed = z
        .object({
          rootDir: z.string().trim().default(home),
          query: z.string().default(""),
          extensions: z.array(z.string()).default([]),
        })
        .parse(raw);
      const results = await api.searchFiles({
        rootDir: parsed.rootDir || home,
        query: parsed.query,
        extensions: parsed.extensions,
        maxResults: 20,
        ignoreCommonDirs: true,
      });
      if (results.length === 0) return "No matching files found.";
      return results.map((r) => `- ${r.path}`).join("\n");
    },
  },
  {
    name: "list_workflows",
    description: "List saved personal workflows in FlowDeck.",
    sensitive: false,
    argsDescription: "{}",
    execute: async () => {
      const workflows = await api.listWorkflows();
      if (workflows.length === 0) return "No workflows saved yet.";
      return workflows
        .map((w) => `- ${w.name} (${w.steps.length} steps)`)
        .join("\n");
    },
  },
  {
    name: "open_target",
    description: "Open a local folder, file, app, or https URL on Windows.",
    sensitive: true,
    argsDescription:
      '{ "kind": "app" | "folder" | "file" | "url", "target": string }',
    execute: async (raw) => {
      const parsed = z
        .object({
          kind: z.enum(["app", "folder", "file", "url"]),
          target: z.string().trim().min(1),
        })
        .parse(raw);
      await api.openTarget(parsed.kind, parsed.target);
      return `Opened ${parsed.kind}: ${parsed.target}`;
    },
  },
  {
    name: "get_system_info",
    description: "Read local OS, CPU thread count, and FlowDeck SQLite stats.",
    sensitive: false,
    argsDescription: "{}",
    execute: async () => {
      const snap = await api.getSystemSnapshot();
      return `FlowDeck v${snap.appVersion} on ${snap.os}/${snap.arch} (${snap.cpuThreads} threads). DB size: ${snap.dbSizeBytes} bytes.`;
    },
  },
];

export function getAiTool(name: string): AiToolDefinition | undefined {
  return AI_TOOL_REGISTRY.find((t) => t.name === name);
}

export function buildToolsPrompt(): string {
  return AI_TOOL_REGISTRY.map(
    (t) =>
      `- ${t.name}: ${t.description} | args: ${t.argsDescription}${
        t.sensitive ? " [requires user approval]" : ""
      }`
  ).join("\n");
}
