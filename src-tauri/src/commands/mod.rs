pub mod desktop;
pub mod phase3;
pub mod phase4;
pub mod phase5;
pub mod phase6;
pub mod phase7;
pub mod phase8;
pub mod widgets;

use rusqlite::{params, Connection, OptionalExtension};
use tauri::State;
use uuid::Uuid;

use crate::db::{log_activity, now_iso, Database};
use crate::models::{
    default_dashboard_widgets, ActivityEntry, AppInfo, AppSettings, CreateIdeaInput,
    CreateWorkspaceInput, DashboardWidgetConfig, Idea, LocalDataExport, ModuleState, StorageInfo,
    SystemSnapshot, UpdateIdeaInput, UpdateWorkspaceInput, Workspace,
};

const VALID_ACCENTS: &[&str] = &["sky", "emerald", "amber", "violet"];
const VALID_IDEA_STATUSES: &[&str] = &["idea", "planned", "in_progress", "completed"];

pub fn build_app_info() -> AppInfo {
    AppInfo {
        name: "FlowDeck",
        version: env!("CARGO_PKG_VERSION"),
        os: std::env::consts::OS,
        arch: std::env::consts::ARCH,
    }
}

fn validate_accent(accent: &str) -> Result<(), String> {
    if VALID_ACCENTS.contains(&accent) {
        Ok(())
    } else {
        Err(format!("Unsupported accent color: {accent}"))
    }
}

fn validate_idea_status(status: &str) -> Result<(), String> {
    if VALID_IDEA_STATUSES.contains(&status) {
        Ok(())
    } else {
        Err(format!("Unsupported idea status: {status}"))
    }
}

pub fn read_settings_inner(conn: &Connection) -> Result<AppSettings, String> {
    let raw: Option<String> = conn
        .query_row(
            "SELECT value FROM settings WHERE key = 'app_settings'",
            [],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| format!("Failed to read settings: {e}"))?;

    match raw {
        Some(json) => serde_json::from_str(&json)
            .map_err(|e| format!("Failed to parse stored settings: {e}")),
        None => Ok(AppSettings::default()),
    }
}

pub fn save_settings_inner(conn: &Connection, settings: &AppSettings) -> Result<AppSettings, String> {
    validate_accent(&settings.accent_color)?;
    let json = serde_json::to_string(settings)
        .map_err(|e| format!("Failed to serialize settings: {e}"))?;
    let now = now_iso();
    conn.execute(
        "INSERT INTO settings (key, value, updated_at) VALUES ('app_settings', ?1, ?2)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
        params![json, now],
    )
    .map_err(|e| format!("Failed to save settings: {e}"))?;
    Ok(settings.clone())
}

pub fn list_workspaces_inner(conn: &Connection) -> Result<Vec<Workspace>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, name, description, color, is_default, created_at, updated_at
             FROM workspaces ORDER BY is_default DESC, created_at ASC",
        )
        .map_err(|e| format!("Failed to prepare workspaces query: {e}"))?;

    let rows = stmt
        .query_map([], |row| {
            Ok(Workspace {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                color: row.get(3)?,
                is_default: row.get::<_, i64>(4)? != 0,
                created_at: row.get(5)?,
                updated_at: row.get(6)?,
            })
        })
        .map_err(|e| format!("Failed to query workspaces: {e}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Failed to read workspace row: {e}"))
}

pub fn create_workspace_inner(
    conn: &Connection,
    input: CreateWorkspaceInput,
) -> Result<Workspace, String> {
    let name = input.name.trim().to_string();
    if name.is_empty() || name.len() > 60 {
        return Err("Workspace name must be between 1 and 60 characters.".to_string());
    }
    validate_accent(&input.color)?;

    let id = format!("ws-{}", Uuid::new_v4());
    let now = now_iso();
    let description = input.description.trim().to_string();

    conn.execute(
        "INSERT INTO workspaces (id, name, description, color, is_default, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, 0, ?5, ?6)",
        params![&id, &name, &description, &input.color, &now, &now],
    )
    .map_err(|e| format!("Failed to create workspace: {e}"))?;

    let layout_json = serde_json::to_string(&default_dashboard_widgets())
        .map_err(|e| format!("Failed to serialize default layout: {e}"))?;
    conn.execute(
        "INSERT INTO workspace_layouts (workspace_id, widgets_json, updated_at) VALUES (?1, ?2, ?3)",
        params![&id, layout_json, &now],
    )
    .map_err(|e| format!("Failed to initialize workspace layout: {e}"))?;

    log_activity(conn, "Created workspace", "workspace", &name)?;

    Ok(Workspace {
        id,
        name,
        description,
        color: input.color,
        is_default: false,
        created_at: now.clone(),
        updated_at: now,
    })
}

pub fn update_workspace_inner(
    conn: &Connection,
    input: UpdateWorkspaceInput,
) -> Result<Workspace, String> {
    let name = input.name.trim().to_string();
    if name.is_empty() || name.len() > 60 {
        return Err("Workspace name must be between 1 and 60 characters.".to_string());
    }
    validate_accent(&input.color)?;

    let now = now_iso();
    let description = input.description.trim().to_string();
    let updated = conn
        .execute(
            "UPDATE workspaces SET name = ?1, description = ?2, color = ?3, updated_at = ?4 WHERE id = ?5",
            params![&name, &description, &input.color, &now, &input.id],
        )
        .map_err(|e| format!("Failed to update workspace: {e}"))?;

    if updated == 0 {
        return Err("Workspace not found.".to_string());
    }

    log_activity(conn, "Updated workspace", "workspace", &name)?;

    conn.query_row(
        "SELECT id, name, description, color, is_default, created_at, updated_at FROM workspaces WHERE id = ?1",
        params![&input.id],
        |row| {
            Ok(Workspace {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                color: row.get(3)?,
                is_default: row.get::<_, i64>(4)? != 0,
                created_at: row.get(5)?,
                updated_at: row.get(6)?,
            })
        },
    )
    .map_err(|e| format!("Failed to load updated workspace: {e}"))
}

pub fn delete_workspace_inner(conn: &Connection, id: &str) -> Result<(), String> {
    let count: i64 = conn
        .query_row("SELECT COUNT(*) FROM workspaces", [], |row| row.get(0))
        .map_err(|e| format!("Failed to count workspaces: {e}"))?;
    if count <= 1 {
        return Err("Cannot delete the last remaining workspace.".to_string());
    }

    let name: Option<String> = conn
        .query_row(
            "SELECT name FROM workspaces WHERE id = ?1",
            params![id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| format!("Failed to find workspace: {e}"))?;

    let Some(workspace_name) = name else {
        return Err("Workspace not found.".to_string());
    };

    conn.execute("DELETE FROM workspaces WHERE id = ?1", params![id])
        .map_err(|e| format!("Failed to delete workspace: {e}"))?;

    let mut settings = read_settings_inner(conn)?;
    if settings.active_workspace_id == id {
        let fallback_id: String = conn
            .query_row(
                "SELECT id FROM workspaces ORDER BY is_default DESC, created_at ASC LIMIT 1",
                [],
                |row| row.get(0),
            )
            .map_err(|e| format!("Failed to resolve fallback workspace: {e}"))?;
        settings.active_workspace_id = fallback_id;
        save_settings_inner(conn, &settings)?;
    }

    log_activity(conn, "Deleted workspace", "workspace", &workspace_name)?;
    Ok(())
}

pub fn get_workspace_layout_inner(
    conn: &Connection,
    workspace_id: &str,
) -> Result<Vec<DashboardWidgetConfig>, String> {
    let raw: Option<String> = conn
        .query_row(
            "SELECT widgets_json FROM workspace_layouts WHERE workspace_id = ?1",
            params![workspace_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| format!("Failed to load workspace layout: {e}"))?;

    match raw {
        Some(json) => serde_json::from_str(&json)
            .map_err(|e| format!("Failed to parse workspace layout: {e}")),
        None => Ok(default_dashboard_widgets()),
    }
}

pub fn save_workspace_layout_inner(
    conn: &Connection,
    workspace_id: &str,
    widgets: Vec<DashboardWidgetConfig>,
) -> Result<Vec<DashboardWidgetConfig>, String> {
    let json = serde_json::to_string(&widgets)
        .map_err(|e| format!("Failed to serialize workspace layout: {e}"))?;
    let now = now_iso();
    conn.execute(
        "INSERT INTO workspace_layouts (workspace_id, widgets_json, updated_at)
         VALUES (?1, ?2, ?3)
         ON CONFLICT(workspace_id) DO UPDATE SET widgets_json = excluded.widgets_json, updated_at = excluded.updated_at",
        params![workspace_id, json, now],
    )
    .map_err(|e| format!("Failed to save workspace layout: {e}"))?;
    Ok(widgets)
}

pub fn list_ideas_inner(conn: &Connection) -> Result<Vec<Idea>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, title, description, category, status, is_dev_task, created_at, updated_at
             FROM ideas ORDER BY updated_at DESC",
        )
        .map_err(|e| format!("Failed to prepare ideas query: {e}"))?;

    let rows = stmt
        .query_map([], |row| {
            Ok(Idea {
                id: row.get(0)?,
                title: row.get(1)?,
                description: row.get(2)?,
                category: row.get(3)?,
                status: row.get(4)?,
                is_dev_task: row.get::<_, i64>(5)? != 0,
                created_at: row.get(6)?,
                updated_at: row.get(7)?,
            })
        })
        .map_err(|e| format!("Failed to query ideas: {e}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Failed to read idea row: {e}"))
}

pub fn create_idea_inner(conn: &Connection, input: CreateIdeaInput) -> Result<Idea, String> {
    let title = input.title.trim().to_string();
    if title.is_empty() || title.len() > 140 {
        return Err("Idea title must be between 1 and 140 characters.".to_string());
    }
    validate_idea_status(&input.status)?;

    let category = {
        let trimmed = input.category.trim();
        if trimmed.is_empty() {
            "General".to_string()
        } else {
            trimmed.to_string()
        }
    };
    let description = input.description.trim().to_string();
    let id = format!("idea-{}", Uuid::new_v4());
    let now = now_iso();

    conn.execute(
        "INSERT INTO ideas (id, title, description, category, status, is_dev_task, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6, ?7)",
        params![&id, &title, &description, &category, &input.status, &now, &now],
    )
    .map_err(|e| format!("Failed to create idea: {e}"))?;

    log_activity(conn, "Added idea", "ideas", &title)?;

    Ok(Idea {
        id,
        title,
        description,
        category,
        status: input.status,
        is_dev_task: false,
        created_at: now.clone(),
        updated_at: now,
    })
}

pub fn update_idea_inner(conn: &Connection, input: UpdateIdeaInput) -> Result<Idea, String> {
    let title = input.title.trim().to_string();
    if title.is_empty() || title.len() > 140 {
        return Err("Idea title must be between 1 and 140 characters.".to_string());
    }
    validate_idea_status(&input.status)?;

    let category = {
        let trimmed = input.category.trim();
        if trimmed.is_empty() {
            "General".to_string()
        } else {
            trimmed.to_string()
        }
    };
    let description = input.description.trim().to_string();
    let now = now_iso();
    let is_dev_task_int = if input.is_dev_task { 1 } else { 0 };

    let updated = conn
        .execute(
            "UPDATE ideas SET title = ?1, description = ?2, category = ?3, status = ?4, is_dev_task = ?5, updated_at = ?6
             WHERE id = ?7",
            params![&title, &description, &category, &input.status, is_dev_task_int, &now, &input.id],
        )
        .map_err(|e| format!("Failed to update idea: {e}"))?;

    if updated == 0 {
        return Err("Idea not found.".to_string());
    }

    log_activity(conn, "Updated idea", "ideas", &title)?;

    conn.query_row(
        "SELECT id, title, description, category, status, is_dev_task, created_at, updated_at FROM ideas WHERE id = ?1",
        params![&input.id],
        |row| {
            Ok(Idea {
                id: row.get(0)?,
                title: row.get(1)?,
                description: row.get(2)?,
                category: row.get(3)?,
                status: row.get(4)?,
                is_dev_task: row.get::<_, i64>(5)? != 0,
                created_at: row.get(6)?,
                updated_at: row.get(7)?,
            })
        },
    )
    .map_err(|e| format!("Failed to load updated idea: {e}"))
}

pub fn delete_idea_inner(conn: &Connection, id: &str) -> Result<(), String> {
    let title: Option<String> = conn
        .query_row("SELECT title FROM ideas WHERE id = ?1", params![id], |row| row.get(0))
        .optional()
        .map_err(|e| format!("Failed to find idea: {e}"))?;

    let Some(idea_title) = title else {
        return Err("Idea not found.".to_string());
    };

    conn.execute("DELETE FROM ideas WHERE id = ?1", params![id])
        .map_err(|e| format!("Failed to delete idea: {e}"))?;

    log_activity(conn, "Deleted idea", "ideas", &idea_title)?;
    Ok(())
}

pub fn list_activity_inner(conn: &Connection, limit: usize) -> Result<Vec<ActivityEntry>, String> {
    let capped = limit.clamp(1, 500) as i64;
    let mut stmt = conn
        .prepare(
            "SELECT id, action, category, details, created_at
             FROM activity_history ORDER BY created_at DESC LIMIT ?1",
        )
        .map_err(|e| format!("Failed to prepare activity query: {e}"))?;

    let rows = stmt
        .query_map(params![capped], |row| {
            Ok(ActivityEntry {
                id: row.get(0)?,
                action: row.get(1)?,
                category: row.get(2)?,
                details: row.get(3)?,
                created_at: row.get(4)?,
            })
        })
        .map_err(|e| format!("Failed to query activity: {e}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Failed to read activity row: {e}"))
}

#[tauri::command]
pub fn get_app_info() -> AppInfo {
    build_app_info()
}

#[tauri::command]
pub fn get_storage_info(db: State<'_, Database>) -> Result<StorageInfo, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let workspace_count: usize = conn
        .query_row("SELECT COUNT(*) FROM workspaces", [], |row| row.get::<_, i64>(0))
        .map_err(|e| format!("Failed to count workspaces: {e}"))? as usize;
    let idea_count: usize = conn
        .query_row("SELECT COUNT(*) FROM ideas", [], |row| row.get::<_, i64>(0))
        .map_err(|e| format!("Failed to count ideas: {e}"))? as usize;
    let activity_count: usize = conn
        .query_row("SELECT COUNT(*) FROM activity_history", [], |row| row.get::<_, i64>(0))
        .map_err(|e| format!("Failed to count activity: {e}"))? as usize;

    let (db_path, db_size_bytes) = match &db.path {
        Some(path) => {
            let size = std::fs::metadata(path).map(|m| m.len()).unwrap_or(0);
            (path.display().to_string(), size)
        }
        None => ("in-memory".to_string(), 0),
    };

    Ok(StorageInfo {
        db_path,
        db_size_bytes,
        workspace_count,
        idea_count,
        activity_count,
    })
}

#[tauri::command]
pub fn get_settings(db: State<'_, Database>) -> Result<AppSettings, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    read_settings_inner(&conn)
}

#[tauri::command]
pub fn update_settings(
    db: State<'_, Database>,
    settings: AppSettings,
) -> Result<AppSettings, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    save_settings_inner(&conn, &settings)
}

#[tauri::command]
pub fn reset_settings(db: State<'_, Database>) -> Result<AppSettings, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let defaults = AppSettings::default();
    save_settings_inner(&conn, &defaults)?;
    log_activity(&conn, "Reset settings", "settings", "Restored default application preferences.")?;
    Ok(defaults)
}

#[tauri::command]
pub fn list_workspaces(db: State<'_, Database>) -> Result<Vec<Workspace>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    list_workspaces_inner(&conn)
}

#[tauri::command]
pub fn create_workspace(
    db: State<'_, Database>,
    input: CreateWorkspaceInput,
) -> Result<Workspace, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    create_workspace_inner(&conn, input)
}

#[tauri::command]
pub fn update_workspace(
    db: State<'_, Database>,
    input: UpdateWorkspaceInput,
) -> Result<Workspace, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    update_workspace_inner(&conn, input)
}

#[tauri::command]
pub fn delete_workspace(db: State<'_, Database>, id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    delete_workspace_inner(&conn, &id)
}

#[tauri::command]
pub fn get_workspace_layout(
    db: State<'_, Database>,
    workspace_id: String,
) -> Result<Vec<DashboardWidgetConfig>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    get_workspace_layout_inner(&conn, &workspace_id)
}

#[tauri::command]
pub fn save_workspace_layout(
    db: State<'_, Database>,
    workspace_id: String,
    widgets: Vec<DashboardWidgetConfig>,
) -> Result<Vec<DashboardWidgetConfig>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    save_workspace_layout_inner(&conn, &workspace_id, widgets)
}

#[tauri::command]
pub fn list_ideas(db: State<'_, Database>) -> Result<Vec<Idea>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    list_ideas_inner(&conn)
}

#[tauri::command]
pub fn create_idea(db: State<'_, Database>, input: CreateIdeaInput) -> Result<Idea, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    create_idea_inner(&conn, input)
}

#[tauri::command]
pub fn update_idea(db: State<'_, Database>, input: UpdateIdeaInput) -> Result<Idea, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    update_idea_inner(&conn, input)
}

#[tauri::command]
pub fn delete_idea(db: State<'_, Database>, id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    delete_idea_inner(&conn, &id)
}

#[tauri::command]
pub fn list_activity(
    db: State<'_, Database>,
    limit: Option<usize>,
) -> Result<Vec<ActivityEntry>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    list_activity_inner(&conn, limit.unwrap_or(100))
}

#[tauri::command]
pub fn clear_activity(db: State<'_, Database>) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    conn.execute("DELETE FROM activity_history", [])
        .map_err(|e| format!("Failed to clear activity history: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn export_local_data(db: State<'_, Database>) -> Result<LocalDataExport, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let settings = read_settings_inner(&conn)?;
    let workspaces = list_workspaces_inner(&conn)?;
    let ideas = list_ideas_inner(&conn)?;
    let activity = list_activity_inner(&conn, 500)?;
    log_activity(&conn, "Exported local data", "system", "Generated local JSON snapshot.")?;

    Ok(LocalDataExport {
        exported_at: now_iso(),
        app_version: env!("CARGO_PKG_VERSION"),
        settings,
        workspaces,
        ideas,
        activity,
    })
}

pub fn list_module_states_inner(conn: &Connection) -> Result<Vec<ModuleState>, String> {
    let mut stmt = conn
        .prepare("SELECT id, enabled, pinned_sidebar, updated_at FROM modules ORDER BY id ASC")
        .map_err(|e| format!("Failed to prepare modules query: {e}"))?;

    let rows = stmt
        .query_map([], |row| {
            Ok(ModuleState {
                id: row.get(0)?,
                enabled: row.get::<_, i64>(1)? != 0,
                pinned_sidebar: row.get::<_, i64>(2)? != 0,
                updated_at: row.get(3)?,
            })
        })
        .map_err(|e| format!("Failed to query modules: {e}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Failed to read module row: {e}"))
}

pub fn upsert_module_state_inner(
    conn: &Connection,
    module_id: &str,
    enabled: bool,
    pinned_sidebar: bool,
) -> Result<ModuleState, String> {
    let trimmed = module_id.trim();
    if trimmed.is_empty() || trimmed.len() > 100 {
        return Err("Invalid module ID.".to_string());
    }
    let now = now_iso();
    let enabled_i = if enabled { 1 } else { 0 };
    let pinned_i = if pinned_sidebar { 1 } else { 0 };

    conn.execute(
        "INSERT INTO modules (id, enabled, pinned_sidebar, updated_at)
         VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(id) DO UPDATE SET
           enabled = excluded.enabled,
           pinned_sidebar = excluded.pinned_sidebar,
           updated_at = excluded.updated_at",
        params![trimmed, enabled_i, pinned_i, &now],
    )
    .map_err(|e| format!("Failed to save module state: {e}"))?;

    Ok(ModuleState {
        id: trimmed.to_string(),
        enabled,
        pinned_sidebar,
        updated_at: now,
    })
}

pub fn get_module_settings_inner(
    conn: &Connection,
    module_id: &str,
) -> Result<serde_json::Value, String> {
    let raw: Option<String> = conn
        .query_row(
            "SELECT settings_json FROM module_settings WHERE module_id = ?1",
            params![module_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| format!("Failed to read module settings: {e}"))?;

    match raw {
        Some(json) => serde_json::from_str(&json)
            .map_err(|e| format!("Failed to parse module settings: {e}")),
        None => Ok(serde_json::json!({})),
    }
}

pub fn save_module_settings_inner(
    conn: &Connection,
    module_id: &str,
    settings: serde_json::Value,
) -> Result<serde_json::Value, String> {
    let trimmed = module_id.trim();
    if trimmed.is_empty() || trimmed.len() > 100 {
        return Err("Invalid module ID.".to_string());
    }
    if !settings.is_object() {
        return Err("Module settings must be a JSON object.".to_string());
    }
    let json = serde_json::to_string(&settings)
        .map_err(|e| format!("Failed to serialize module settings: {e}"))?;
    let now = now_iso();

    conn.execute(
        "INSERT INTO module_settings (module_id, settings_json, updated_at)
         VALUES (?1, ?2, ?3)
         ON CONFLICT(module_id) DO UPDATE SET
           settings_json = excluded.settings_json,
           updated_at = excluded.updated_at",
        params![trimmed, json, now],
    )
    .map_err(|e| format!("Failed to save module settings: {e}"))?;

    Ok(settings)
}

#[tauri::command]
pub fn list_module_states(db: State<'_, Database>) -> Result<Vec<ModuleState>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    list_module_states_inner(&conn)
}

#[tauri::command]
pub fn save_module_state(
    db: State<'_, Database>,
    module_id: String,
    enabled: bool,
    pinned_sidebar: bool,
) -> Result<ModuleState, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let state = upsert_module_state_inner(&conn, &module_id, enabled, pinned_sidebar)?;
    let action = if enabled {
        "Updated module state"
    } else {
        "Disabled module"
    };
    log_activity(&conn, action, "modules", &module_id)?;
    Ok(state)
}

#[tauri::command]
pub fn get_module_settings(
    db: State<'_, Database>,
    module_id: String,
) -> Result<serde_json::Value, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    get_module_settings_inner(&conn, &module_id)
}

#[tauri::command]
pub fn save_module_settings(
    db: State<'_, Database>,
    module_id: String,
    settings: serde_json::Value,
) -> Result<serde_json::Value, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    save_module_settings_inner(&conn, &module_id, settings)
}

#[tauri::command]
pub fn get_system_snapshot(db: State<'_, Database>) -> Result<SystemSnapshot, String> {
    let cpu_threads = std::thread::available_parallelism()
        .map(|n| n.get())
        .unwrap_or(1);

    let (db_path, db_size_bytes) = match &db.path {
        Some(path) => {
            let size = std::fs::metadata(path).map(|m| m.len()).unwrap_or(0);
            (path.display().to_string(), size)
        }
        None => ("in-memory".to_string(), 0),
    };

    Ok(SystemSnapshot {
        os: std::env::consts::OS,
        arch: std::env::consts::ARCH,
        family: std::env::consts::FAMILY,
        cpu_threads,
        app_version: env!("CARGO_PKG_VERSION"),
        db_path,
        db_size_bytes,
        captured_at: now_iso(),
    })
}

