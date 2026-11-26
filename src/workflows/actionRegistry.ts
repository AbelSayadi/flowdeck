export interface ActionFieldDef {
  key: string;
  label: string;
  type: "text" | "textarea" | "number" | "select";
  placeholder?: string;
  required?: boolean;
  defaultValue: string | number;
  options?: { value: string; label: string }[];
}

export interface WorkflowActionDef {
  type: string;
  name: string;
  category: "Desktop" | "Utility" | "Logic" | "Modules";
  description: string;
  sensitive?: boolean;
  fields: ActionFieldDef[];
}

export const ACTION_REGISTRY: WorkflowActionDef[] = [
  {
    type: "open_app",
    name: "Open Application",
    category: "Desktop",
    description: "Launch a Windows executable or command.",
    fields: [
      {
        key: "target",
        label: "Application path or command",
        type: "text",
        placeholder: "notepad.exe or C:\\Path\\App.exe",
        required: true,
        defaultValue: "",
      },
    ],
  },
  {
    type: "open_path",
    name: "Open File or Folder",
    category: "Desktop",
    description: "Open a local folder in Explorer or a file in its default app.",
    fields: [
      {
        key: "kind",
        label: "Target Type",
        type: "select",
        defaultValue: "folder",
        options: [
          { value: "folder", label: "Folder" },
          { value: "file", label: "File" },
        ],
      },
      {
        key: "target",
        label: "Local Path",
        type: "text",
        placeholder: "D:\\MyDEV\\FlowDeck",
        required: true,
        defaultValue: "",
      },
    ],
  },
  {
    type: "open_url",
    name: "Open Web URL",
    category: "Desktop",
    description: "Open an http:// or https:// URL in your default browser.",
    fields: [
      {
        key: "target",
        label: "URL",
        type: "text",
        placeholder: "https://github.com",
        required: true,
        defaultValue: "https://",
      },
    ],
  },
  {
    type: "run_command",
    name: "Run PowerShell Command",
    category: "Desktop",
    description: "Run an approved PowerShell command and capture its output.",
    sensitive: true,
    fields: [
      {
        key: "command",
        label: "PowerShell Command",
        type: "textarea",
        placeholder: "git status --short",
        required: true,
        defaultValue: "",
      },
      {
        key: "workingDir",
        label: "Working Directory (optional)",
        type: "text",
        placeholder: "D:\\MyDEV\\FlowDeck",
        defaultValue: "",
      },
    ],
  },
  {
    type: "copy_text",
    name: "Copy Text to Clipboard",
    category: "Utility",
    description:
      "Copy static text or template variables ({{input}}, {{date}}, {{time}}).",
    fields: [
      {
        key: "text",
        label: "Text to Copy",
        type: "textarea",
        placeholder: "Session started on {{date}} — {{input}}",
        required: true,
        defaultValue: "",
      },
    ],
  },
  {
    type: "wait",
    name: "Wait",
    category: "Utility",
    description: "Pause workflow execution for a number of seconds.",
    fields: [
      {
        key: "seconds",
        label: "Seconds",
        type: "number",
        defaultValue: 2,
      },
    ],
  },
  {
    type: "notify",
    name: "Show Notification",
    category: "Utility",
    description: "Display an in-app notification banner and record it in logs.",
    fields: [
      {
        key: "message",
        label: "Message",
        type: "text",
        placeholder: "Workflow step completed!",
        required: true,
        defaultValue: "",
      },
    ],
  },
  {
    type: "ask_input",
    name: "Ask for User Input",
    category: "Utility",
    description:
      "Pause and prompt for text input. Available to later steps as {{input}}.",
    fields: [
      {
        key: "prompt",
        label: "Prompt Question",
        type: "text",
        placeholder: "What are you working on today?",
        required: true,
        defaultValue: "Enter value:",
      },
    ],
  },
  {
    type: "set_var",
    name: "Set Workflow Variable",
    category: "Logic",
    description: "Store a named variable accessible in later steps as {{name}}.",
    fields: [
      {
        key: "name",
        label: "Variable Name",
        type: "text",
        placeholder: "project",
        required: true,
        defaultValue: "my_var",
      },
      {
        key: "value",
        label: "Value",
        type: "text",
        placeholder: "FlowDeck or {{input}}",
        defaultValue: "",
      },
    ],
  },
  {
    type: "condition",
    name: "Conditional Check",
    category: "Logic",
    description:
      "Evaluate a variable condition; skip the next step or stop workflow when false.",
    fields: [
      {
        key: "variable",
        label: "Variable Name (without braces)",
        type: "text",
        placeholder: "input or trigger_file",
        required: true,
        defaultValue: "input",
      },
      {
        key: "operator",
        label: "Operator",
        type: "select",
        defaultValue: "not_empty",
        options: [
          { value: "not_empty", label: "Is not empty" },
          { value: "equals", label: "Equals" },
          { value: "not_equals", label: "Does not equal" },
          { value: "contains", label: "Contains" },
        ],
      },
      {
        key: "value",
        label: "Comparison Value",
        type: "text",
        placeholder: "Expected text (optional for not_empty)",
        defaultValue: "",
      },
      {
        key: "onFalse",
        label: "When Condition Is False",
        type: "select",
        defaultValue: "skip_next",
        options: [
          { value: "skip_next", label: "Skip next step" },
          { value: "stop", label: "Stop workflow cleanly" },
        ],
      },
    ],
  },
  {
    type: "create_note",
    name: "Create Quick Note",
    category: "Modules",
    description: "Create a new note in Quick Notes (supports {{input}}, {{date}}).",
    fields: [
      {
        key: "title",
        label: "Note Title",
        type: "text",
        placeholder: "Session Log — {{date}}",
        required: true,
        defaultValue: "Session Log — {{date}}",
      },
      {
        key: "content",
        label: "Note Content",
        type: "textarea",
        placeholder: "Focus: {{input}}",
        defaultValue: "",
      },
    ],
  },
  {
    type: "open_module",
    name: "Open FlowDeck Module",
    category: "Modules",
    description: "Navigate directly to an installed FlowDeck module.",
    fields: [
      {
        key: "moduleId",
        label: "Module",
        type: "select",
        defaultValue: "builtin.quick-notes",
        options: [
          { value: "builtin.launcher", label: "App & Folder Launcher" },
          { value: "builtin.quick-notes", label: "Quick Notes" },
          { value: "builtin.file-search", label: "File Search" },
          { value: "builtin.session-snapshot", label: "Session Snapshot" },
          { value: "builtin.scratchpad", label: "Quick Scratchpad" },
          { value: "builtin.text-tools", label: "Text Utilities" },
          { value: "builtin.system-info", label: "System Info" },
        ],
      },
    ],
  },
];

export function getActionDef(type: string): WorkflowActionDef | undefined {
  return ACTION_REGISTRY.find((a) => a.type === type);
}

export function getDefaultParamsForAction(
  type: string
): Record<string, unknown> {
  const def = getActionDef(type);
  const out: Record<string, unknown> = {};
  if (!def) return out;
  for (const field of def.fields) {
    out[field.key] = field.defaultValue;
  }
  return out;
}

import { formatLocalDate } from "@/lib/date";

export function interpolateTemplate(
  raw: string,
  vars: Record<string, string>
): string {
  const now = new Date();
  const builtIns: Record<string, string> = {
    date: formatLocalDate(now),
    time: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    ...vars,
  };
  return raw.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, key: string) =>
    key in builtIns ? builtIns[key] : `{{${key}}}`
  );
}
