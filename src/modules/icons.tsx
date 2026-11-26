import {
  Cpu,
  Folder,
  Puzzle,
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
};

export function getModuleIcon(name: ModuleIconName): LucideIcon {
  return ICON_MAP[name] ?? Puzzle;
}
