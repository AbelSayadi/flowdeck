import {
  Bot,
  FolderKanban,
  GitBranch,
  History,
  LayoutDashboard,
  LayoutGrid,
  Lightbulb,
  Puzzle,
  Settings,
  type LucideIcon,
} from "lucide-react";
import type { NavPage } from "@/types/core";

export interface NavItem {
  id: NavPage;
  label: string;
  icon: LucideIcon;
  section: "core" | "platform" | "system";
  plannedPhase?: string;
}

export const NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, section: "core" },
  { id: "widgets", label: "Widgets", icon: LayoutGrid, section: "core" },
  {
    id: "workspaces",
    label: "Workspaces",
    icon: FolderKanban,
    section: "core",
  },
  {
    id: "modules",
    label: "Modules",
    icon: Puzzle,
    section: "platform",
  },
  {
    id: "workflows",
    label: "Workflows",
    icon: GitBranch,
    section: "platform",
  },
  {
    id: "ai-assistant",
    label: "AI Assistant",
    icon: Bot,
    section: "platform",
  },
  {
    id: "ideas-vault",
    label: "Ideas Vault",
    icon: Lightbulb,
    section: "core",
  },
  {
    id: "activity",
    label: "Activity",
    icon: History,
    section: "system",
  },
  {
    id: "settings",
    label: "Settings",
    icon: Settings,
    section: "system",
  },
];
