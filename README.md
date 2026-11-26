# FlowDeck

> **Status: Work in Progress (WIP)** — FlowDeck is actively under development. Core desktop features, widgets, modules, workflows, and local storage are working, while UI polish, edge-case hardening, and additional modules are still evolving.

Personal, local-first, modular Windows desktop platform built with **Tauri 2 + React 19 + TypeScript + Vite + Tailwind CSS + Rust + SQLite**.

## Core Capabilities

- **Frameless Frosted Glass Desktop Shell**: Native Windows Acrylic translucency (`window-vibrancy`) with custom frameless glass titlebar, 5 glass theme presets, collapsible sidebar (`Ctrl+B`), global summon hotkey (`Alt+Space`), Windows System Tray background mode, optional Windows startup launch, and Command Palette (`Ctrl+K`).
- **Customizable Board & Detachable Floating Widgets**: Pointer drag-and-drop board reordering, Focus Mode, **Focus / Daily / Developer** starter presets, inline rename & duplicate, custom sandboxed HTML/JS widgets, and **always-on-top floating desktop widget windows** with opacity control and saved position/size:
  - **Hourglass Sand Timer** (60fps falling sand animation, 180° flip & refill, offline completion chime)
  - **Clock & Pomodoro Focus**, **Ambient Focus Mixer**, **Live System Monitor** (real Windows CPU & RAM), **Tasks & Checklist**, **Daily Habit Streaks**, **Frosted Sticky Note**, **Daily #1 Intention**, **Quick Calc & Converters**, **World Clock Strip**, **Countdown & Deadline**, **Quick Launch**, **Ideas Vault Pulse**, and **Recent Activity**
- **Local-First SQLite Storage**: Forward-only migrations (`v1`–`v9`) stored in `%APPDATA%\com.flowdeck.desktop\flowdeck.db`, with JSON snapshot export and atomic, failure-safe WAL `.db` backup & restore.
- **Modular Architecture**: Central Zod-validated module registry, dynamic settings schemas, declared permissions, sidebar pinning, and 10 built-in modules:
  - **App & Folder Launcher**, **Quick Notes**, **Clipboard History** (background Windows watcher), **Dev Port Manager** (inspect & kill listening localhost ports), **Snippet & Prompt Vault** (`{{variable}}` templates), **File Search**, **Session Snapshot**, **Quick Scratchpad**, **Text Utilities**, and **System Info**
- **Custom & Imported Modules**: Import validated local folders or `.zip` packages with pre-install permission review, run them in a sandboxed iframe host with a permission-checked `postMessage` bridge, export `.zip` packages, or scaffold starter templates. See [docs/MODULES.md](docs/MODULES.md).
- **Workflow Engine & Triggers**: Sequential Action Registry (apps, paths, URLs, approved PowerShell commands, clipboard, wait, notifications, user input prompts, notes, modules, `set_var` variables, and `condition` branching), live Pause/Resume/Cancel, execution history, and single-flight `interval`, local-date `daily`, and `file_watch` triggers.
- **Optional AI Assistant**: Backend-only Rust provider adapters (**Ollama Local** with one-click model discovery, **Google Gemini**, **OpenAI-Compatible**, **Anthropic Claude**), specialized **Agent Profiles**, explicit approval cards for FlowDeck tool calls, execution history, and optional HTTP MCP server probing.

## Development Commands

```powershell
# Frontend dev server only
pnpm dev

# Full native desktop app in dev mode
pnpm tauri dev

# Frontend typecheck + code-split production build
pnpm build

# Frontend unit tests (Vitest)
pnpm test

# Rust backend unit tests (SQLite migrations, CRUD, backup/restore, ZIP import)
cargo test --manifest-path src-tauri/Cargo.toml
```

## Keyboard Shortcuts

- `Ctrl+K` — Open Command Palette (navigate pages, switch workspaces, open modules, run workflows)
- `Ctrl+B` — Toggle Sidebar collapse
- `Esc` — Close dialogs and Command Palette
