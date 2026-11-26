import {
  ClipboardList,
  Cpu,
  FileSearch,
  Folder,
  Layers,
  NotebookPen,
  Puzzle,
  Rocket,
  StickyNote,
  Terminal,
  Type,
  type LucideIcon,
} from "lucide-react";
import type { ModuleIconName } from "@/modules/types";

const ICON_MAP: Record<ModuleIconName, LucideIcon> = {
  "sticky-note": StickyNote,
  type: Type,
  cpu: Cpu,
  puzzle: Puzzle,
  terminal: Terminal,
  folder: Folder,
  rocket: Rocket,
  notebook: NotebookPen,
  "file-search": FileSearch,
  layers: Layers,
  clipboard: ClipboardList,
};

export function getModuleIcon(name: ModuleIconName): LucideIcon {
  return ICON_MAP[name] ?? Puzzle;
}
