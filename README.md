# FlowDeck

Personal, local-first, modular Windows desktop platform built with **Tauri 2 + React + TypeScript + Vite + Tailwind CSS + Rust + SQLite**.

## Core Capabilities

- **Desktop Shell & Frosted Glass UI**: Native Windows Acrylic translucency (`window-vibrancy`) with iOS-style frosted-glass panels, collapsible sidebar (`Ctrl+B`), workspace switcher, and global Command Palette (`Ctrl+K`).
- **Local-First SQLite Storage**: Versioned migrations (`v1`–`v7`) stored in `%APPDATA%\com.flowdeck.desktop\flowdeck.db`, with JSON snapshot export and consistent WAL `.db` backup & restore.
- **Modular Architecture**: Central Zod-validated module registry, dynamic settings schemas, declared permissions, sidebar pinning, and 7 built-in modules:
  - **App & Folder Launcher** (apps, folders, files, URLs + Dashboard Quick Launch)
  - **Quick Notes** (tags, pinning, auto-save, and direct Ideas Vault linking/promotion)
  - **File Search** (fast native Rust `walkdir` search, Open, Reveal in Explorer, Pin to Launcher)
  - **Session Snapshot** (multi-target workspace sessions with one-click restore)
  - **Quick Scratchpad**, **Text Utilities**, and **System Info**
- **Custom & Imported Modules**: Import validated local folders or `.zip` packages with pre-install permission review, run them in a sandboxed iframe host with a permission-checked `postMessage` bridge, export `.zip` packages, or scaffold starter templates. See [docs/MODULES.md](docs/MODULES.md).
- **Workflow Engine & Triggers**: Sequential Action Registry (apps, paths, URLs, approved PowerShell commands, clipboard, wait, notifications, user input prompts, notes, modules, `set_var` variables, and `condition` branching), live Pause/Resume/Cancel, execution history, and automatic `interval`, `daily`, and `file_watch` triggers.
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
