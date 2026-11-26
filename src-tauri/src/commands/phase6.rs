use std::fs;
use std::io::{Read, Write};
use std::path::{Component, Path, PathBuf};

use rusqlite::{params, Connection, OptionalExtension};
use serde_json::{json, Value};
use tauri::{AppHandle, Manager, State};
use walkdir::WalkDir;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

use crate::db::{log_activity, now_iso, Database};
use crate::models::{
    CreateModuleTemplateInput, ImportedModuleRecord, ModuleInspectionResult,
    TemplateCreationResult,
};

const ALLOWED_PERMISSIONS: &[&str] = &[
    "local_storage",
    "clipboard",
    "system_info",
    "file_read",
    "file_write",
    "shell",
    "network",
    "app_launch",
];

const SENSITIVE_PERMISSIONS: &[&str] = &[
    "file_read",
    "file_write",
    "shell",
    "network",
    "app_launch",
];

fn is_safe_relative_path(rel: &str) -> bool {
    let trimmed = rel.trim();
    if trimmed.is_empty() || trimmed.contains('\0') || trimmed.contains(':') {
        return false;
    }
    let path = Path::new(trimmed);
    if path.is_absolute() {
        return false;
    }
    for comp in path.components() {
        match comp {
            Component::Normal(_) | Component::CurDir => {}
            _ => return false,
        }
    }
    true
}

pub fn validate_manifest_value(raw: &Value) -> Result<(String, String, Value, Vec<String>), String> {
    let obj = raw
        .as_object()
        .ok_or_else(|| "manifest.json must be a JSON object.".to_string())?;

    let id = obj
        .get("id")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "manifest.json is missing required string field 'id'.".to_string())?;

    if id.starts_with("builtin.") {
        return Err("Imported/custom module IDs cannot start with 'builtin.'.".to_string());
    }
    if !id.contains('.')
        || id.len() > 64
        || !id
            .chars()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '.' || c == '-')
    {
        return Err(
            "Module ID must be lowercase namespaced (e.g. 'custom.my-tool').".to_string(),
        );
    }

    let name = obj
        .get("name")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "manifest.json is missing required field 'name'.".to_string())?;

    let version = obj
        .get("version")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "manifest.json is missing required field 'version'.".to_string())?;

    let description = obj
        .get("description")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "manifest.json is missing required field 'description'.".to_string())?;

    let entry = obj
        .get("entry")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .unwrap_or("index.html");

    if !is_safe_relative_path(entry) {
        return Err(format!("Unsafe module entry path: {entry}"));
    }

    let author = obj
        .get("author")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("Custom Author");

    let category = obj
        .get("category")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("Custom");

    let icon = obj
        .get("icon")
        .and_then(|v| v.as_str())
        .unwrap_or("puzzle");

    let source = match obj.get("source").and_then(|v| v.as_str()) {
        Some("custom") => "custom",
        _ => "imported",
    };

    let mut permissions: Vec<String> = Vec::new();
    let mut warnings: Vec<String> = Vec::new();
    if let Some(arr) = obj.get("permissions").and_then(|v| v.as_array()) {
        for p in arr {
            let perm = p
                .as_str()
                .ok_or_else(|| "Each permission must be a string.".to_string())?;
            if !ALLOWED_PERMISSIONS.contains(&perm) {
                return Err(format!("Unknown permission in manifest: {perm}"));
            }
            if SENSITIVE_PERMISSIONS.contains(&perm) {
                warnings.push(format!("Requests sensitive permission: {perm}"));
            }
            if !permissions.iter().any(|x| x == perm) {
                permissions.push(perm.to_string());
            }
        }
    }

    let settings_schema = obj
        .get("settingsSchema")
        .cloned()
        .filter(|v| v.is_array())
        .unwrap_or_else(|| json!([]));
    let commands = obj
        .get("commands")
        .cloned()
        .filter(|v| v.is_array())
        .unwrap_or_else(|| json!([]));

    let normalized = json!({
        "id": id,
        "name": name,
        "version": version,
        "description": description,
        "author": author,
        "category": category,
        "source": source,
        "icon": icon,
        "entry": entry,
        "permissions": permissions,
        "settingsSchema": settings_schema,
        "commands": commands,
        "defaultEnabled": true,
        "defaultPinned": false
    });

    Ok((id.to_string(), entry.to_string(), normalized, warnings))
}

fn find_zip_manifest_prefix(archive: &mut ZipArchive<fs::File>) -> Result<(String, Value), String> {
    let mut manifest_path: Option<String> = None;
    for i in 0..archive.len() {
        let entry = archive
            .by_index(i)
            .map_err(|e| format!("Failed reading ZIP entry: {e}"))?;
        let name = entry.name().replace('\\', "/");
        if name == "manifest.json" || name.ends_with("/manifest.json") {
            if name.matches('/').count() <= 1 {
                manifest_path = Some(name);
                break;
            }
        }
    }

    let Some(mpath) = manifest_path else {
        return Err("ZIP package does not contain a top-level manifest.json.".to_string());
    };

    let prefix = mpath
        .strip_suffix("manifest.json")
        .unwrap_or("")
        .to_string();

    let mut file = archive
        .by_name(&mpath)
        .map_err(|e| format!("Failed to open manifest.json in ZIP: {e}"))?;
    let mut text = String::new();
    file.read_to_string(&mut text)
        .map_err(|e| format!("Failed to read manifest.json: {e}"))?;
    let parsed: Value =
        serde_json::from_str(&text).map_err(|e| format!("Invalid JSON in manifest.json: {e}"))?;

    Ok((prefix, parsed))
}

pub fn inspect_module_source_inner(source_path: &str) -> Result<ModuleInspectionResult, String> {
    let path = Path::new(source_path.trim());
    if !path.exists() {
        return Err(format!("Path does not exist: {source_path}"));
    }

    if path.is_dir() {
        let manifest_file = path.join("manifest.json");
        if !manifest_file.is_file() {
            return Err("Selected folder does not contain manifest.json.".to_string());
        }
        let text = fs::read_to_string(&manifest_file)
            .map_err(|e| format!("Failed to read manifest.json: {e}"))?;
        let parsed: Value = serde_json::from_str(&text)
            .map_err(|e| format!("Invalid JSON in manifest.json: {e}"))?;
        let (_id, entry, normalized, warnings) = validate_manifest_value(&parsed)?;

        if !path.join(&entry).is_file() {
            return Err(format!("Module entry file not found: {entry}"));
        }

        let file_count = WalkDir::new(path)
            .into_iter()
            .filter_map(|e| e.ok())
            .filter(|e| e.file_type().is_file())
            .count();

        Ok(ModuleInspectionResult {
            source_kind: "folder".to_string(),
            manifest: normalized,
            entry_file: entry,
            file_count,
            warnings,
        })
    } else if path
        .extension()
        .and_then(|s| s.to_str())
        .map(|s| s.eq_ignore_ascii_case("zip"))
        .unwrap_or(false)
    {
        let file = fs::File::open(path).map_err(|e| format!("Failed to open ZIP: {e}"))?;
        let mut archive =
            ZipArchive::new(file).map_err(|e| format!("Invalid ZIP archive: {e}"))?;
        let (prefix, parsed) = find_zip_manifest_prefix(&mut archive)?;
        let (_id, entry, normalized, warnings) = validate_manifest_value(&parsed)?;

        let expected_entry = format!("{prefix}{entry}");
        let mut has_entry = false;
        let mut file_count = 0usize;
        for i in 0..archive.len() {
            let item = archive
                .by_index(i)
                .map_err(|e| format!("Failed reading ZIP entry: {e}"))?;
            if item.is_file() {
                file_count += 1;
                if item.name().replace('\\', "/") == expected_entry {
                    has_entry = true;
                }
            }
        }
        if !has_entry {
            return Err(format!("ZIP package is missing entry file: {entry}"));
        }

        Ok(ModuleInspectionResult {
            source_kind: "zip".to_string(),
            manifest: normalized,
            entry_file: entry,
            file_count,
            warnings,
        })
    } else {
        Err("Please select a local module folder or a .zip package.".to_string())
    }
}

pub fn install_imported_module_inner(
    conn: &Connection,
    modules_root: &Path,
    source_path: &str,
) -> Result<ImportedModuleRecord, String> {
    let inspected = inspect_module_source_inner(source_path)?;
    let id = inspected.manifest["id"]
        .as_str()
        .ok_or_else(|| "Invalid manifest ID.".to_string())?
        .to_string();

    let target_dir = modules_root.join(&id);
    if target_dir.exists() {
        fs::remove_dir_all(&target_dir)
            .map_err(|e| format!("Failed to clean previous module install: {e}"))?;
    }
    fs::create_dir_all(&target_dir)
        .map_err(|e| format!("Failed to create module directory: {e}"))?;

    let src = Path::new(source_path.trim());
    if src.is_dir() {
        for entry in WalkDir::new(src).into_iter().filter_map(|e| e.ok()) {
            let rel = entry
                .path()
                .strip_prefix(src)
                .map_err(|e| format!("Path error: {e}"))?;
            if rel.as_os_str().is_empty() {
                continue;
            }
            let dest = target_dir.join(rel);
            if entry.file_type().is_dir() {
                fs::create_dir_all(&dest)
                    .map_err(|e| format!("Failed creating dir: {e}"))?;
            } else if entry.file_type().is_file() {
                if let Some(p) = dest.parent() {
                    fs::create_dir_all(p)
                        .map_err(|e| format!("Failed creating parent dir: {e}"))?;
                }
                fs::copy(entry.path(), &dest)
                    .map_err(|e| format!("Failed copying module file: {e}"))?;
            }
        }
    } else {
        let file = fs::File::open(src).map_err(|e| format!("Failed opening ZIP: {e}"))?;
        let mut archive =
            ZipArchive::new(file).map_err(|e| format!("Invalid ZIP archive: {e}"))?;
        let (prefix, _) = find_zip_manifest_prefix(&mut archive)?;

        for i in 0..archive.len() {
            let mut item = archive
                .by_index(i)
                .map_err(|e| format!("Failed reading ZIP entry: {e}"))?;
            let Some(enclosed) = item.enclosed_name() else {
                return Err("ZIP contains unsafe path traversal entry.".to_string());
            };
            let normalized_name = enclosed.to_string_lossy().replace('\\', "/");
            let rel_str = normalized_name
                .strip_prefix(&prefix)
                .unwrap_or(&normalized_name);
            if rel_str.is_empty() {
                continue;
            }
            if !is_safe_relative_path(rel_str) {
                return Err(format!("ZIP contains unsafe file path: {rel_str}"));
            }
            let dest = target_dir.join(rel_str);
            if item.is_dir() {
                fs::create_dir_all(&dest)
                    .map_err(|e| format!("Failed creating dir from ZIP: {e}"))?;
            } else {
                if let Some(p) = dest.parent() {
                    fs::create_dir_all(p)
                        .map_err(|e| format!("Failed creating parent dir from ZIP: {e}"))?;
                }
                let mut out = fs::File::create(&dest)
                    .map_err(|e| format!("Failed creating file from ZIP: {e}"))?;
                std::io::copy(&mut item, &mut out)
                    .map_err(|e| format!("Failed extracting ZIP file: {e}"))?;
            }
        }
    }

    let now = now_iso();
    let manifest_json = serde_json::to_string(&inspected.manifest)
        .map_err(|e| format!("Failed to serialize manifest: {e}"))?;
    let install_dir = target_dir.display().to_string();

    conn.execute(
        "INSERT INTO imported_modules (id, manifest_json, install_dir, entry_file, installed_at)
         VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT(id) DO UPDATE SET
           manifest_json = excluded.manifest_json,
           install_dir = excluded.install_dir,
           entry_file = excluded.entry_file,
           installed_at = excluded.installed_at",
        params![&id, &manifest_json, &install_dir, &inspected.entry_file, &now],
    )
    .map_err(|e| format!("Failed to save imported module record: {e}"))?;

    conn.execute(
        "INSERT INTO modules (id, enabled, pinned_sidebar, updated_at)
         VALUES (?1, 1, 0, ?2)
         ON CONFLICT(id) DO UPDATE SET enabled = 1, updated_at = excluded.updated_at",
        params![&id, &now],
    )
    .map_err(|e| format!("Failed to enable imported module: {e}"))?;

    log_activity(conn, "Installed custom/imported module", "modules", &id)?;

    Ok(ImportedModuleRecord {
        id,
        manifest: inspected.manifest,
        install_dir,
        entry_file: inspected.entry_file,
        installed_at: now,
    })
}

pub fn list_imported_modules_inner(conn: &Connection) -> Result<Vec<ImportedModuleRecord>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, manifest_json, install_dir, entry_file, installed_at
             FROM imported_modules ORDER BY installed_at DESC",
        )
        .map_err(|e| format!("Failed to prepare imported modules query: {e}"))?;

    let rows = stmt
        .query_map([], |row| {
            let mj: String = row.get(1)?;
            let manifest: Value = serde_json::from_str(&mj).unwrap_or_else(|_| json!({}));
            Ok(ImportedModuleRecord {
                id: row.get(0)?,
                manifest,
                install_dir: row.get(2)?,
                entry_file: row.get(3)?,
                installed_at: row.get(4)?,
            })
        })
        .map_err(|e| format!("Failed to query imported modules: {e}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Failed to read imported module row: {e}"))
}

pub fn remove_imported_module_inner(conn: &Connection, module_id: &str) -> Result<(), String> {
    let install_dir: Option<String> = conn
        .query_row(
            "SELECT install_dir FROM imported_modules WHERE id = ?1",
            params![module_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| format!("Failed to find imported module: {e}"))?;

    let Some(dir) = install_dir else {
        return Err("Imported module not found.".to_string());
    };

    let path = Path::new(&dir);
    if path.exists() {
        let _ = fs::remove_dir_all(path);
    }

    conn.execute("DELETE FROM imported_modules WHERE id = ?1", params![module_id])
        .map_err(|e| format!("Failed to remove imported module record: {e}"))?;
    let _ = conn.execute("DELETE FROM modules WHERE id = ?1", params![module_id]);
    let _ = conn.execute(
        "DELETE FROM module_settings WHERE module_id = ?1",
        params![module_id],
    );

    log_activity(conn, "Removed imported module", "modules", module_id)?;
    Ok(())
}

pub fn export_module_zip_inner(
    conn: &Connection,
    module_id: &str,
    destination_path: &str,
) -> Result<String, String> {
    let install_dir: String = conn
        .query_row(
            "SELECT install_dir FROM imported_modules WHERE id = ?1",
            params![module_id],
            |row| row.get(0),
        )
        .map_err(|_| "Only installed custom/imported modules can be exported as ZIP.".to_string())?;

    let src_dir = Path::new(&install_dir);
    if !src_dir.is_dir() {
        return Err("Module install directory is missing on disk.".to_string());
    }

    let dest = PathBuf::from(destination_path.trim());
    if let Some(parent) = dest.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create export destination folder: {e}"))?;
        }
    }

    let file = fs::File::create(&dest).map_err(|e| format!("Failed to create ZIP file: {e}"))?;
    let mut zip = ZipWriter::new(file);
    let options = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

    for entry in WalkDir::new(src_dir).into_iter().filter_map(|e| e.ok()) {
        if !entry.file_type().is_file() {
            continue;
        }
        let rel = entry
            .path()
            .strip_prefix(src_dir)
            .map_err(|e| format!("Path error: {e}"))?;
        let name = rel.to_string_lossy().replace('\\', "/");
        zip.start_file(name, options)
            .map_err(|e| format!("Failed to write ZIP entry: {e}"))?;
        let bytes = fs::read(entry.path())
            .map_err(|e| format!("Failed to read module file for export: {e}"))?;
        zip.write_all(&bytes)
            .map_err(|e| format!("Failed writing ZIP bytes: {e}"))?;
    }

    zip.finish()
        .map_err(|e| format!("Failed finalizing ZIP archive: {e}"))?;

    log_activity(
        conn,
        "Exported module ZIP",
        "modules",
        &format!("{module_id} -> {}", dest.display()),
    )?;

    Ok(dest.display().to_string())
}

pub fn create_custom_module_template_inner(
    conn: &Connection,
    modules_root: &Path,
    input: CreateModuleTemplateInput,
) -> Result<TemplateCreationResult, String> {
    let id = input.id.trim().to_lowercase();
    let name = input.name.trim().to_string();
    let description = input.description.trim().to_string();
    let category = {
        let c = input.category.trim();
        if c.is_empty() {
            "Custom".to_string()
        } else {
            c.to_string()
        }
    };

    let manifest = json!({
        "id": id,
        "name": name,
        "version": "1.0.0",
        "description": if description.is_empty() { "Custom FlowDeck module" } else { &description },
        "author": "FlowDeck Owner",
        "category": category,
        "source": "custom",
        "icon": "puzzle",
        "entry": "index.html",
        "permissions": ["local_storage", "clipboard"],
        "settingsSchema": [
            {
                "key": "greeting",
                "label": "Header Greeting",
                "description": "Custom message shown inside this module.",
                "type": "string",
                "defaultValue": "Ready to work."
            }
        ],
        "commands": []
    });

    let (valid_id, _, normalized, _) = validate_manifest_value(&manifest)?;

    let folder_name = valid_id.replace('.', "-");
    let module_dir = Path::new(input.destination_dir.trim()).join(&folder_name);
    fs::create_dir_all(&module_dir)
        .map_err(|e| format!("Failed to create template folder: {e}"))?;

    fs::write(
        module_dir.join("manifest.json"),
        serde_json::to_string_pretty(&normalized).unwrap(),
    )
    .map_err(|e| format!("Failed to write manifest.json: {e}"))?;

    let html = format!(
        r#"<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    :root {{ color-scheme: dark; }}
    body {{
      margin: 0; padding: 20px; background: transparent; color: #f4f4f5;
      font-family: "Inter", "Segoe UI", system-ui, sans-serif;
    }}
    .card {{
      background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
      border-radius: 14px; padding: 18px;
    }}
    h2 {{ margin: 0 0 6px; font-size: 16px; }}
    p {{ margin: 0 0 14px; font-size: 12px; color: #a1a1aa; }}
    textarea {{
      width: 100%; min-height: 120px; box-sizing: border-box; border-radius: 10px;
      border: 1px solid rgba(255,255,255,0.1); background: rgba(0,0,0,0.3);
      color: #f4f4f5; padding: 10px; font-family: monospace; font-size: 12px;
    }}
    .row {{ display: flex; gap: 8px; margin-top: 10px; }}
    button {{
      border: 1px solid rgba(56,189,248,0.4); background: rgba(56,189,248,0.18);
      color: #f4f4f5; border-radius: 8px; padding: 6px 12px; font-size: 12px; cursor: pointer;
    }}
  </style>
</head>
<body>
  <div class="card">
    <h2 id="title">{name}</h2>
    <p id="greeting">Loading module settings...</p>
    <textarea id="pad" placeholder="Custom module workspace (saved via FlowDeck local_storage bridge)..."></textarea>
    <div class="row">
      <button id="saveBtn">Save State</button>
      <button id="copyBtn">Copy Text</button>
    </div>
  </div>
  <script>
    const pad = document.getElementById("pad");
    const greeting = document.getElementById("greeting");
    window.addEventListener("message", (event) => {{
      const msg = event.data;
      if (msg && msg.type === "flowdeck:init") {{
        greeting.textContent = msg.settings?.greeting || "Ready to work.";
        if (typeof msg.settings?.savedText === "string") pad.value = msg.settings.savedText;
      }}
    }});
    document.getElementById("saveBtn").addEventListener("click", () => {{
      window.parent.postMessage({{ type: "flowdeck:save-settings", patch: {{ savedText: pad.value }} }}, "*");
    }});
    document.getElementById("copyBtn").addEventListener("click", () => {{
      window.parent.postMessage({{ type: "flowdeck:copy", text: pad.value }}, "*");
    }});
  </script>
</body>
</html>
"#
    );

    fs::write(module_dir.join("index.html"), html)
        .map_err(|e| format!("Failed to write index.html: {e}"))?;

    let readme = format!(
        "# {name}\n\nCustom FlowDeck module (`{valid_id}`).\n\nEdit `manifest.json` and `index.html`, then re-import or ZIP this folder in FlowDeck's Module Manager.\n"
    );
    fs::write(module_dir.join("README.md"), readme)
        .map_err(|e| format!("Failed to write README.md: {e}"))?;

    let installed = if input.auto_install {
        Some(install_imported_module_inner(
            conn,
            modules_root,
            &module_dir.display().to_string(),
        )?)
    } else {
        None
    };

    Ok(TemplateCreationResult {
        module_dir: module_dir.display().to_string(),
        installed,
    })
}

fn resolve_modules_root(app: &AppHandle) -> Result<PathBuf, String> {
    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Could not resolve app data dir: {e}"))?;
    Ok(base.join("modules"))
}

#[tauri::command]
pub fn inspect_module_source(source_path: String) -> Result<ModuleInspectionResult, String> {
    inspect_module_source_inner(&source_path)
}

#[tauri::command]
pub fn install_imported_module(
    app: AppHandle,
    db: State<'_, Database>,
    source_path: String,
) -> Result<ImportedModuleRecord, String> {
    let root = resolve_modules_root(&app)?;
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    install_imported_module_inner(&conn, &root, &source_path)
}

#[tauri::command]
pub fn list_imported_modules(db: State<'_, Database>) -> Result<Vec<ImportedModuleRecord>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    list_imported_modules_inner(&conn)
}

#[tauri::command]
pub fn get_imported_module_entry(
    db: State<'_, Database>,
    module_id: String,
) -> Result<String, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let (install_dir, entry_file): (String, String) = conn
        .query_row(
            "SELECT install_dir, entry_file FROM imported_modules WHERE id = ?1",
            params![&module_id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .map_err(|_| "Imported module not found.".to_string())?;
    if !is_safe_relative_path(&entry_file) {
        return Err("Unsafe entry file path.".to_string());
    }
    let full = Path::new(&install_dir).join(&entry_file);
    fs::read_to_string(&full).map_err(|e| format!("Failed to read module entry HTML: {e}"))
}

#[tauri::command]
pub fn remove_imported_module(db: State<'_, Database>, module_id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    remove_imported_module_inner(&conn, &module_id)
}

#[tauri::command]
pub fn export_module_zip(
    db: State<'_, Database>,
    module_id: String,
    destination_path: String,
) -> Result<String, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    export_module_zip_inner(&conn, &module_id, &destination_path)
}

#[tauri::command]
pub fn create_custom_module_template(
    app: AppHandle,
    db: State<'_, Database>,
    input: CreateModuleTemplateInput,
) -> Result<TemplateCreationResult, String> {
    let root = resolve_modules_root(&app)?;
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    create_custom_module_template_inner(&conn, &root, input)
}
