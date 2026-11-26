# FlowDeck Custom Module Guide

FlowDeck supports importing personal and custom modules from a local folder or a `.zip` package.

## Package Layout

```text
my-module/
├── manifest.json   # Required module metadata, permissions, and settings schema
├── index.html      # Entry HTML rendered inside FlowDeck's sandboxed module host
└── README.md       # Optional notes
```

## `manifest.json` Schema

```json
{
  "id": "custom.my-tool",
  "name": "My Custom Tool",
  "version": "1.0.0",
  "description": "Short summary of what this module does.",
  "author": "Your Name",
  "category": "Custom",
  "source": "custom",
  "icon": "puzzle",
  "entry": "index.html",
  "permissions": ["local_storage", "clipboard"],
  "settingsSchema": [
    {
      "key": "greeting",
      "label": "Greeting",
      "type": "string",
      "defaultValue": "Hello!"
    }
  ],
  "commands": []
}
```

### Validation Rules
- `id` must be lowercase namespaced (e.g. `custom.my-tool`) and cannot start with `builtin.`.
- `entry` must be a safe relative path inside the module folder (no `..` or absolute paths).
- Only recognized permissions are accepted: `local_storage`, `clipboard`, `system_info`, `file_read`, `file_write`, `shell`, `network`, `app_launch`.

## Security & Sandboxed `postMessage` Bridge

Imported and custom modules run inside a sandboxed `<iframe sandbox="allow-scripts">` and do **not** have direct access to Tauri IPC, SQLite, or the host filesystem.

FlowDeck communicates with your module via `window.postMessage`:

- **Host → Module (`flowdeck:init`)**: Sends `{ type: "flowdeck:init", manifest, settings }` when loaded or when settings change.
- **Module → Host (`flowdeck:save-settings`)**: Requires `local_storage` permission.
  ```js
  window.parent.postMessage({ type: "flowdeck:save-settings", patch: { key: "value" } }, "*");
  ```
- **Module → Host (`flowdeck:copy`)**: Requires `clipboard` permission.
  ```js
  window.parent.postMessage({ type: "flowdeck:copy", text: "copied text" }, "*");
  ```

## Importing, Scaffolding & Exporting

1. Open **Modules** in FlowDeck.
2. Click **Create Custom Module** to scaffold a starter module folder and install it automatically.
3. Click **Import Module** to inspect a local folder or `.zip`, review its manifest and declared permissions, and approve installation.
4. Click **Export ZIP** on any custom/imported module card to package it as a portable `.zip`.
