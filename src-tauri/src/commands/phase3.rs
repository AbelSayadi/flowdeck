use std::path::Path;
use std::process::Command;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

use chrono::{DateTime, Utc};
use rusqlite::{params, Connection, OptionalExtension};
use tauri::State;
use uuid::Uuid;
use walkdir::WalkDir;

use crate::db::{log_activity, now_iso, Database};
use crate::models::{
    CreateLauncherItemInput, CreateNoteInput, CreateSessionInput, FileSearchInput,
    FileSearchResult, LauncherItem, Note, SessionSnapshot, SessionTarget, UpdateLauncherItemInput,
    UpdateNoteInput, UpdateSessionInput,
};

const VALID_KINDS: &[&str] = &["app", "folder", "file", "url"];
const IGNORED_DIRS: &[&str] = &[
    "node_modules",
    ".git",
    "target",
    "dist",
    ".next",
    ".venv",
    "__pycache__",
    "$RECYCLE.BIN",
    "System Volume Information",
];

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

fn validate_kind(kind: &str) -> Result<(), String> {
    if VALID_KINDS.contains(&kind) {
        Ok(())
    } else {
        Err(format!("Unsupported launcher target kind: {kind}"))
    }
}

fn validate_target(kind: &str, target: &str) -> Result<String, String> {
    let trimmed = target.trim();
    if trimmed.is_empty() || trimmed.len() > 1000 {
        return Err("Target path or URL cannot be empty.".to_string());
    }
    if trimmed.contains('\0') || trimmed.contains('\n') || trimmed.contains('\r') {
        return Err("Target contains invalid control characters.".to_string());
    }
    if kind == "url" {
        if !trimmed.starts_with("http://") && !trimmed.starts_with("https://") {
            return Err("URLs must start with http:// or https://.".to_string());
        }
    }
    Ok(trimmed.to_string())
}

pub fn open_target_os(kind: &str, target: &str) -> Result<(), String> {
    validate_kind(kind)?;
    let clean = validate_target(kind, target)?;

    if kind == "folder" || kind == "file" {
        if !Path::new(&clean).exists() {
            return Err(format!("Path does not exist: {clean}"));
        }
    }

    #[cfg(target_os = "windows")]
    {
        if kind == "folder" {
            Command::new("explorer.exe")
                .arg(&clean)
                .spawn()
                .map_err(|e| format!("Failed to open folder: {e}"))?;
        } else {
            Command::new("cmd")
                .creation_flags(CREATE_NO_WINDOW)
                .args(["/C", "start", "", &clean])
                .spawn()
                .map_err(|e| format!("Failed to launch target: {e}"))?;
        }
        return Ok(());
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = clean;
        Err("Native launch is currently configured for Windows.".to_string())
    }
}

pub fn list_launcher_items_inner(conn: &Connection) -> Result<Vec<LauncherItem>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, workspace_id, name, kind, target, category, pinned, launch_count, last_launched_at, created_at
             FROM launcher_items ORDER BY pinned DESC, launch_count DESC, name ASC",
        )
        .map_err(|e| format!("Failed to prepare launcher query: {e}"))?;

    let rows = stmt
        .query_map([], |row| {
            Ok(LauncherItem {
                id: row.get(0)?,
                workspace_id: row.get(1)?,
                name: row.get(2)?,
                kind: row.get(3)?,
                target: row.get(4)?,
                category: row.get(5)?,
                pinned: row.get::<_, i64>(6)? != 0,
                launch_count: row.get(7)?,
                last_launched_at: row.get(8)?,
                created_at: row.get(9)?,
            })
        })
        .map_err(|e| format!("Failed to query launcher items: {e}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Failed to read launcher row: {e}"))
}

pub fn create_launcher_item_inner(
    conn: &Connection,
    input: CreateLauncherItemInput,
) -> Result<LauncherItem, String> {
    let name = input.name.trim().to_string();
    if name.is_empty() || name.len() > 80 {
        return Err("Shortcut name must be between 1 and 80 characters.".to_string());
    }
    validate_kind(&input.kind)?;
    let target = validate_target(&input.kind, &input.target)?;
    let category = {
        let t = input.category.trim();
        if t.is_empty() {
            "General".to_string()
        } else {
            t.to_string()
        }
    };
    let id = format!("lnk-{}", Uuid::new_v4());
    let now = now_iso();
    let pinned_i = if input.pinned { 1 } else { 0 };

    conn.execute(
        "INSERT INTO launcher_items (id, workspace_id, name, kind, target, category, pinned, launch_count, last_launched_at, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 0, NULL, ?8)",
        params![&id, &input.workspace_id, &name, &input.kind, &target, &category, pinned_i, &now],
    )
    .map_err(|e| format!("Failed to create launcher item: {e}"))?;

    log_activity(conn, "Added launcher shortcut", "launcher", &name)?;

    Ok(LauncherItem {
        id,
        workspace_id: input.workspace_id,
        name,
        kind: input.kind,
        target,
        category,
        pinned: input.pinned,
        launch_count: 0,
        last_launched_at: None,
        created_at: now,
    })
}

pub fn update_launcher_item_inner(
    conn: &Connection,
    input: UpdateLauncherItemInput,
) -> Result<LauncherItem, String> {
    let name = input.name.trim().to_string();
    if name.is_empty() || name.len() > 80 {
        return Err("Shortcut name must be between 1 and 80 characters.".to_string());
    }
    validate_kind(&input.kind)?;
    let target = validate_target(&input.kind, &input.target)?;
    let category = {
        let t = input.category.trim();
        if t.is_empty() {
            "General".to_string()
        } else {
            t.to_string()
        }
    };
    let pinned_i = if input.pinned { 1 } else { 0 };

    let changed = conn
        .execute(
            "UPDATE launcher_items SET workspace_id = ?1, name = ?2, kind = ?3, target = ?4, category = ?5, pinned = ?6
             WHERE id = ?7",
            params![&input.workspace_id, &name, &input.kind, &target, &category, pinned_i, &input.id],
        )
        .map_err(|e| format!("Failed to update launcher item: {e}"))?;

    if changed == 0 {
        return Err("Launcher item not found.".to_string());
    }

    conn.query_row(
        "SELECT id, workspace_id, name, kind, target, category, pinned, launch_count, last_launched_at, created_at
         FROM launcher_items WHERE id = ?1",
        params![&input.id],
        |row| {
            Ok(LauncherItem {
                id: row.get(0)?,
                workspace_id: row.get(1)?,
                name: row.get(2)?,
                kind: row.get(3)?,
                target: row.get(4)?,
                category: row.get(5)?,
                pinned: row.get::<_, i64>(6)? != 0,
                launch_count: row.get(7)?,
                last_launched_at: row.get(8)?,
                created_at: row.get(9)?,
            })
        },
    )
    .map_err(|e| format!("Failed to load updated launcher item: {e}"))
}

pub fn delete_launcher_item_inner(conn: &Connection, id: &str) -> Result<(), String> {
    let name: Option<String> = conn
        .query_row(
            "SELECT name FROM launcher_items WHERE id = ?1",
            params![id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| format!("Failed to find launcher item: {e}"))?;
    let Some(item_name) = name else {
        return Err("Launcher item not found.".to_string());
    };
    conn.execute("DELETE FROM launcher_items WHERE id = ?1", params![id])
        .map_err(|e| format!("Failed to delete launcher item: {e}"))?;
    log_activity(conn, "Deleted launcher shortcut", "launcher", &item_name)?;
    Ok(())
}

pub fn list_notes_inner(conn: &Connection) -> Result<Vec<Note>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, workspace_id, title, content, tags_json, pinned, linked_idea_id, created_at, updated_at
             FROM notes ORDER BY pinned DESC, updated_at DESC",
        )
        .map_err(|e| format!("Failed to prepare notes query: {e}"))?;

    let rows = stmt
        .query_map([], |row| {
            let tags_json: String = row.get(4)?;
            let tags: Vec<String> = serde_json::from_str(&tags_json).unwrap_or_default();
            Ok(Note {
                id: row.get(0)?,
                workspace_id: row.get(1)?,
                title: row.get(2)?,
                content: row.get(3)?,
                tags,
                pinned: row.get::<_, i64>(5)? != 0,
                linked_idea_id: row.get(6)?,
                created_at: row.get(7)?,
                updated_at: row.get(8)?,
            })
        })
        .map_err(|e| format!("Failed to query notes: {e}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Failed to read note row: {e}"))
}

pub fn create_note_inner(conn: &Connection, input: CreateNoteInput) -> Result<Note, String> {
    let title = input.title.trim().to_string();
    if title.is_empty() || title.len() > 140 {
        return Err("Note title must be between 1 and 140 characters.".to_string());
    }
    let id = format!("note-{}", Uuid::new_v4());
    let now = now_iso();
    let clean_tags: Vec<String> = input
        .tags
        .into_iter()
        .map(|t| t.trim().to_string())
        .filter(|t| !t.is_empty())
        .collect();
    let tags_json = serde_json::to_string(&clean_tags)
        .map_err(|e| format!("Failed to serialize note tags: {e}"))?;
    let pinned_i = if input.pinned { 1 } else { 0 };

    conn.execute(
        "INSERT INTO notes (id, workspace_id, title, content, tags_json, pinned, linked_idea_id, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        params![
            &id,
            &input.workspace_id,
            &title,
            &input.content,
            &tags_json,
            pinned_i,
            &input.linked_idea_id,
            &now,
            &now
        ],
    )
    .map_err(|e| format!("Failed to create note: {e}"))?;

    log_activity(conn, "Created quick note", "notes", &title)?;

    Ok(Note {
        id,
        workspace_id: input.workspace_id,
        title,
        content: input.content,
        tags: clean_tags,
        pinned: input.pinned,
        linked_idea_id: input.linked_idea_id,
        created_at: now.clone(),
        updated_at: now,
    })
}

pub fn update_note_inner(conn: &Connection, input: UpdateNoteInput) -> Result<Note, String> {
    let title = input.title.trim().to_string();
    if title.is_empty() || title.len() > 140 {
        return Err("Note title must be between 1 and 140 characters.".to_string());
    }
    let clean_tags: Vec<String> = input
        .tags
        .into_iter()
        .map(|t| t.trim().to_string())
        .filter(|t| !t.is_empty())
        .collect();
    let tags_json = serde_json::to_string(&clean_tags)
        .map_err(|e| format!("Failed to serialize note tags: {e}"))?;
    let pinned_i = if input.pinned { 1 } else { 0 };
    let now = now_iso();

    let changed = conn
        .execute(
            "UPDATE notes SET title = ?1, content = ?2, tags_json = ?3, pinned = ?4, linked_idea_id = ?5, updated_at = ?6
             WHERE id = ?7",
            params![&title, &input.content, &tags_json, pinned_i, &input.linked_idea_id, &now, &input.id],
        )
        .map_err(|e| format!("Failed to update note: {e}"))?;

    if changed == 0 {
        return Err("Note not found.".to_string());
    }

    conn.query_row(
        "SELECT id, workspace_id, title, content, tags_json, pinned, linked_idea_id, created_at, updated_at
         FROM notes WHERE id = ?1",
        params![&input.id],
        |row| {
            let tj: String = row.get(4)?;
            let tags: Vec<String> = serde_json::from_str(&tj).unwrap_or_default();
            Ok(Note {
                id: row.get(0)?,
                workspace_id: row.get(1)?,
                title: row.get(2)?,
                content: row.get(3)?,
                tags,
                pinned: row.get::<_, i64>(5)? != 0,
                linked_idea_id: row.get(6)?,
                created_at: row.get(7)?,
                updated_at: row.get(8)?,
            })
        },
    )
    .map_err(|e| format!("Failed to load updated note: {e}"))
}

pub fn delete_note_inner(conn: &Connection, id: &str) -> Result<(), String> {
    let title: Option<String> = conn
        .query_row("SELECT title FROM notes WHERE id = ?1", params![id], |row| {
            row.get(0)
        })
        .optional()
        .map_err(|e| format!("Failed to find note: {e}"))?;
    let Some(note_title) = title else {
        return Err("Note not found.".to_string());
    };
    conn.execute("DELETE FROM notes WHERE id = ?1", params![id])
        .map_err(|e| format!("Failed to delete note: {e}"))?;
    log_activity(conn, "Deleted quick note", "notes", &note_title)?;
    Ok(())
}

pub fn search_files_inner(input: FileSearchInput) -> Result<Vec<FileSearchResult>, String> {
    let root = Path::new(input.root_dir.trim());
    if !root.exists() || !root.is_dir() {
        return Err(format!(
            "Search directory does not exist: {}",
            input.root_dir
        ));
    }
    let query_lower = input.query.trim().to_lowercase();
    let exts: Vec<String> = input
        .extensions
        .into_iter()
        .map(|e| e.trim().trim_start_matches('.').to_lowercase())
        .filter(|e| !e.is_empty())
        .collect();
    let max_results = input.max_results.clamp(1, 300);

    let mut results = Vec::new();
    let walker = WalkDir::new(root).follow_links(false).into_iter();

    for entry in walker.filter_entry(|e| {
        if !input.ignore_common_dirs || e.depth() == 0 {
            return true;
        }
        if e.file_type().is_dir() {
            if let Some(name) = e.file_name().to_str() {
                return !IGNORED_DIRS.iter().any(|ignored| ignored.eq_ignore_ascii_case(name));
            }
        }
        true
    }) {
        let Ok(entry) = entry else { continue };
        if entry.depth() == 0 {
            continue;
        }
        let name = entry.file_name().to_string_lossy().to_string();
        if !query_lower.is_empty() && !name.to_lowercase().contains(&query_lower) {
            continue;
        }
        let is_dir = entry.file_type().is_dir();
        if !exts.is_empty() {
            if is_dir {
                continue;
            }
            let ext = entry
                .path()
                .extension()
                .and_then(|s| s.to_str())
                .map(|s| s.to_lowercase())
                .unwrap_or_default();
            if !exts.contains(&ext) {
                continue;
            }
        }
        let meta = entry.metadata().ok();
        let size_bytes = if is_dir {
            0
        } else {
            meta.as_ref().map(|m| m.len()).unwrap_or(0)
        };
        let modified_at = meta
            .and_then(|m| m.modified().ok())
            .map(|t| DateTime::<Utc>::from(t).to_rfc3339());
        let parent = entry
            .path()
            .parent()
            .map(|p| p.display().to_string())
            .unwrap_or_default();

        results.push(FileSearchResult {
            name,
            path: entry.path().display().to_string(),
            parent,
            is_dir,
            size_bytes,
            modified_at,
        });

        if results.len() >= max_results {
            break;
        }
    }

    Ok(results)
}

pub fn list_sessions_inner(conn: &Connection) -> Result<Vec<SessionSnapshot>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, workspace_id, name, description, targets_json, created_at, last_restored_at
             FROM session_snapshots ORDER BY created_at DESC",
        )
        .map_err(|e| format!("Failed to prepare sessions query: {e}"))?;

    let rows = stmt
        .query_map([], |row| {
            let targets_json: String = row.get(4)?;
            let targets: Vec<SessionTarget> =
                serde_json::from_str(&targets_json).unwrap_or_default();
            Ok(SessionSnapshot {
                id: row.get(0)?,
                workspace_id: row.get(1)?,
                name: row.get(2)?,
                description: row.get(3)?,
                targets,
                created_at: row.get(5)?,
                last_restored_at: row.get(6)?,
            })
        })
        .map_err(|e| format!("Failed to query sessions: {e}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Failed to read session row: {e}"))
}

pub fn create_session_inner(
    conn: &Connection,
    input: CreateSessionInput,
) -> Result<SessionSnapshot, String> {
    let name = input.name.trim().to_string();
    if name.is_empty() || name.len() > 80 {
        return Err("Session name must be between 1 and 80 characters.".to_string());
    }
    if input.targets.is_empty() {
        return Err("Add at least one target to the session snapshot.".to_string());
    }
    for t in &input.targets {
        validate_kind(&t.kind)?;
        validate_target(&t.kind, &t.target)?;
    }

    let id = format!("sess-{}", Uuid::new_v4());
    let now = now_iso();
    let description = input.description.trim().to_string();
    let targets_json = serde_json::to_string(&input.targets)
        .map_err(|e| format!("Failed to serialize session targets: {e}"))?;

    conn.execute(
        "INSERT INTO session_snapshots (id, workspace_id, name, description, targets_json, created_at, last_restored_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, NULL)",
        params![&id, &input.workspace_id, &name, &description, &targets_json, &now],
    )
    .map_err(|e| format!("Failed to create session snapshot: {e}"))?;

    log_activity(conn, "Saved session snapshot", "sessions", &name)?;

    Ok(SessionSnapshot {
        id,
        workspace_id: input.workspace_id,
        name,
        description,
        targets: input.targets,
        created_at: now,
        last_restored_at: None,
    })
}

pub fn update_session_inner(
    conn: &Connection,
    input: UpdateSessionInput,
) -> Result<SessionSnapshot, String> {
    let name = input.name.trim().to_string();
    if name.is_empty() || name.len() > 80 {
        return Err("Session name must be between 1 and 80 characters.".to_string());
    }
    if input.targets.is_empty() {
        return Err("Add at least one target to the session snapshot.".to_string());
    }
    for t in &input.targets {
        validate_kind(&t.kind)?;
        validate_target(&t.kind, &t.target)?;
    }

    let description = input.description.trim().to_string();
    let targets_json = serde_json::to_string(&input.targets)
        .map_err(|e| format!("Failed to serialize session targets: {e}"))?;

    let changed = conn
        .execute(
            "UPDATE session_snapshots SET name = ?1, description = ?2, targets_json = ?3 WHERE id = ?4",
            params![&name, &description, &targets_json, &input.id],
        )
        .map_err(|e| format!("Failed to update session snapshot: {e}"))?;

    if changed == 0 {
        return Err("Session snapshot not found.".to_string());
    }

    conn.query_row(
        "SELECT id, workspace_id, name, description, targets_json, created_at, last_restored_at
         FROM session_snapshots WHERE id = ?1",
        params![&input.id],
        |row| {
            let tj: String = row.get(4)?;
            let targets: Vec<SessionTarget> = serde_json::from_str(&tj).unwrap_or_default();
            Ok(SessionSnapshot {
                id: row.get(0)?,
                workspace_id: row.get(1)?,
                name: row.get(2)?,
                description: row.get(3)?,
                targets,
                created_at: row.get(5)?,
                last_restored_at: row.get(6)?,
            })
        },
    )
    .map_err(|e| format!("Failed to load updated session snapshot: {e}"))
}

pub fn delete_session_inner(conn: &Connection, id: &str) -> Result<(), String> {
    let name: Option<String> = conn
        .query_row(
            "SELECT name FROM session_snapshots WHERE id = ?1",
            params![id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| format!("Failed to find session snapshot: {e}"))?;
    let Some(session_name) = name else {
        return Err("Session snapshot not found.".to_string());
    };
    conn.execute("DELETE FROM session_snapshots WHERE id = ?1", params![id])
        .map_err(|e| format!("Failed to delete session snapshot: {e}"))?;
    log_activity(conn, "Deleted session snapshot", "sessions", &session_name)?;
    Ok(())
}

#[tauri::command]
pub fn get_user_home_dir() -> String {
    std::env::var("USERPROFILE")
        .or_else(|_| std::env::var("HOME"))
        .unwrap_or_else(|_| "C:\\".to_string())
}

#[tauri::command]
pub fn list_launcher_items(db: State<'_, Database>) -> Result<Vec<LauncherItem>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    list_launcher_items_inner(&conn)
}

#[tauri::command]
pub fn create_launcher_item(
    db: State<'_, Database>,
    input: CreateLauncherItemInput,
) -> Result<LauncherItem, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    create_launcher_item_inner(&conn, input)
}

#[tauri::command]
pub fn update_launcher_item(
    db: State<'_, Database>,
    input: UpdateLauncherItemInput,
) -> Result<LauncherItem, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    update_launcher_item_inner(&conn, input)
}

#[tauri::command]
pub fn delete_launcher_item(db: State<'_, Database>, id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    delete_launcher_item_inner(&conn, &id)
}

#[tauri::command]
pub fn launch_item(db: State<'_, Database>, id: String) -> Result<LauncherItem, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let (name, kind, target): (String, String, String) = conn
        .query_row(
            "SELECT name, kind, target FROM launcher_items WHERE id = ?1",
            params![&id],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )
        .map_err(|_| "Launcher item not found.".to_string())?;

    open_target_os(&kind, &target)?;

    let now = now_iso();
    conn.execute(
        "UPDATE launcher_items SET launch_count = launch_count + 1, last_launched_at = ?1 WHERE id = ?2",
        params![&now, &id],
    )
    .map_err(|e| format!("Failed to update launch count: {e}"))?;

    log_activity(&conn, "Launched shortcut", "launcher", &format!("{name} ({target})"))?;

    conn.query_row(
        "SELECT id, workspace_id, name, kind, target, category, pinned, launch_count, last_launched_at, created_at
         FROM launcher_items WHERE id = ?1",
        params![&id],
        |row| {
            Ok(LauncherItem {
                id: row.get(0)?,
                workspace_id: row.get(1)?,
                name: row.get(2)?,
                kind: row.get(3)?,
                target: row.get(4)?,
                category: row.get(5)?,
                pinned: row.get::<_, i64>(6)? != 0,
                launch_count: row.get(7)?,
                last_launched_at: row.get(8)?,
                created_at: row.get(9)?,
            })
        },
    )
    .map_err(|e| format!("Failed to reload launcher item: {e}"))
}

#[tauri::command]
pub fn open_target(db: State<'_, Database>, kind: String, target: String) -> Result<(), String> {
    open_target_os(&kind, &target)?;
    if let Ok(conn) = db.conn.lock() {
        let _ = log_activity(&conn, "Opened target", "files", &target);
    }
    Ok(())
}

#[tauri::command]
pub fn reveal_in_explorer(path: String) -> Result<(), String> {
    let clean = validate_target("file", &path)?;
    if !Path::new(&clean).exists() {
        return Err(format!("Path does not exist: {clean}"));
    }
    #[cfg(target_os = "windows")]
    {
        Command::new("explorer.exe")
            .arg(format!("/select,{clean}"))
            .spawn()
            .map_err(|e| format!("Failed to reveal in Explorer: {e}"))?;
        return Ok(());
    }
    #[cfg(not(target_os = "windows"))]
    {
        Err("Reveal in Explorer is Windows-only.".to_string())
    }
}

#[tauri::command]
pub fn list_notes(db: State<'_, Database>) -> Result<Vec<Note>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    list_notes_inner(&conn)
}

#[tauri::command]
pub fn create_note(db: State<'_, Database>, input: CreateNoteInput) -> Result<Note, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    create_note_inner(&conn, input)
}

#[tauri::command]
pub fn update_note(db: State<'_, Database>, input: UpdateNoteInput) -> Result<Note, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    update_note_inner(&conn, input)
}

#[tauri::command]
pub fn delete_note(db: State<'_, Database>, id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    delete_note_inner(&conn, &id)
}

#[tauri::command]
pub fn search_files(input: FileSearchInput) -> Result<Vec<FileSearchResult>, String> {
    search_files_inner(input)
}

#[tauri::command]
pub fn list_sessions(db: State<'_, Database>) -> Result<Vec<SessionSnapshot>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    list_sessions_inner(&conn)
}

#[tauri::command]
pub fn create_session(
    db: State<'_, Database>,
    input: CreateSessionInput,
) -> Result<SessionSnapshot, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    create_session_inner(&conn, input)
}

#[tauri::command]
pub fn update_session(
    db: State<'_, Database>,
    input: UpdateSessionInput,
) -> Result<SessionSnapshot, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    update_session_inner(&conn, input)
}

#[tauri::command]
pub fn delete_session(db: State<'_, Database>, id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    delete_session_inner(&conn, &id)
}

#[tauri::command]
pub fn restore_session(db: State<'_, Database>, id: String) -> Result<Vec<String>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let (name, targets_json): (String, String) = conn
        .query_row(
            "SELECT name, targets_json FROM session_snapshots WHERE id = ?1",
            params![&id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .map_err(|_| "Session snapshot not found.".to_string())?;

    let targets: Vec<SessionTarget> = serde_json::from_str(&targets_json)
        .map_err(|e| format!("Failed to parse session targets: {e}"))?;

    let mut errors = Vec::new();
    for t in &targets {
        if let Err(err) = open_target_os(&t.kind, &t.target) {
            errors.push(format!("{}: {err}", t.label));
        }
    }

    let now = now_iso();
    conn.execute(
        "UPDATE session_snapshots SET last_restored_at = ?1 WHERE id = ?2",
        params![&now, &id],
    )
    .map_err(|e| format!("Failed to update session restore timestamp: {e}"))?;

    log_activity(
        &conn,
        "Restored session snapshot",
        "sessions",
        &format!("{name} ({} targets)", targets.len()),
    )?;

    Ok(errors)
}
