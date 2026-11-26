use rusqlite::{params, Connection};
use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, Manager, State};
use uuid::Uuid;

use crate::db::{log_activity, now_iso, Database};
use crate::models::{
    CreateCustomWidgetInput, CreateWidgetInstanceInput, CustomWidget, UpdateCustomWidgetInput,
    UpdateWidgetInstanceInput, WidgetInstance,
};

pub fn list_widget_instances_inner(
    conn: &Connection,
    workspace_id: &str,
) -> Result<Vec<WidgetInstance>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, workspace_id, widget_type, title, span, order_index, accent, config_json, created_at, updated_at
             FROM widget_instances WHERE workspace_id = ?1 ORDER BY order_index ASC, created_at ASC",
        )
        .map_err(|e| format!("Failed to prepare widget instances query: {e}"))?;

    let rows = stmt
        .query_map(params![workspace_id], |row| {
            let cfg: String = row.get(7)?;
            let config: Value = serde_json::from_str(&cfg).unwrap_or_else(|_| json!({}));
            Ok(WidgetInstance {
                id: row.get(0)?,
                workspace_id: row.get(1)?,
                widget_type: row.get(2)?,
                title: row.get(3)?,
                span: row.get::<_, i64>(4)?.clamp(1, 2) as u8,
                order_index: row.get(5)?,
                accent: row.get(6)?,
                config,
                created_at: row.get(8)?,
                updated_at: row.get(9)?,
            })
        })
        .map_err(|e| format!("Failed to query widget instances: {e}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Failed to read widget instance row: {e}"))
}

pub fn create_widget_instance_inner(
    conn: &Connection,
    input: CreateWidgetInstanceInput,
) -> Result<WidgetInstance, String> {
    let title = input.title.trim().to_string();
    if title.is_empty() || title.len() > 80 {
        return Err("Widget title must be between 1 and 80 characters.".to_string());
    }
    let next_order: i64 = conn
        .query_row(
            "SELECT COALESCE(MAX(order_index) + 1, 0) FROM widget_instances WHERE workspace_id = ?1",
            params![&input.workspace_id],
            |row| row.get(0),
        )
        .unwrap_or(0);

    let id = format!("wi-{}", Uuid::new_v4());
    let now = now_iso();
    let span = input.span.clamp(1, 2);
    let cfg_json = serde_json::to_string(&input.config)
        .map_err(|e| format!("Failed to serialize widget config: {e}"))?;

    conn.execute(
        "INSERT INTO widget_instances (id, workspace_id, widget_type, title, span, order_index, accent, config_json, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        params![
            &id,
            &input.workspace_id,
            &input.widget_type,
            &title,
            span as i64,
            next_order,
            &input.accent,
            &cfg_json,
            &now,
            &now
        ],
    )
    .map_err(|e| format!("Failed to create widget instance: {e}"))?;

    log_activity(conn, "Added board widget", "widgets", &title)?;

    Ok(WidgetInstance {
        id,
        workspace_id: input.workspace_id,
        widget_type: input.widget_type,
        title,
        span,
        order_index: next_order,
        accent: input.accent,
        config: input.config,
        created_at: now.clone(),
        updated_at: now,
    })
}

pub fn update_widget_instance_inner(
    conn: &Connection,
    input: UpdateWidgetInstanceInput,
) -> Result<WidgetInstance, String> {
    let title = input.title.trim().to_string();
    if title.is_empty() || title.len() > 80 {
        return Err("Widget title must be between 1 and 80 characters.".to_string());
    }
    let span = input.span.clamp(1, 2);
    let now = now_iso();
    let cfg_json = serde_json::to_string(&input.config)
        .map_err(|e| format!("Failed to serialize widget config: {e}"))?;

    let changed = conn
        .execute(
            "UPDATE widget_instances SET title = ?1, span = ?2, accent = ?3, config_json = ?4, updated_at = ?5 WHERE id = ?6",
            params![&title, span as i64, &input.accent, &cfg_json, &now, &input.id],
        )
        .map_err(|e| format!("Failed to update widget instance: {e}"))?;

    if changed == 0 {
        return Err("Widget instance not found.".to_string());
    }

    conn.query_row(
        "SELECT id, workspace_id, widget_type, title, span, order_index, accent, config_json, created_at, updated_at
         FROM widget_instances WHERE id = ?1",
        params![&input.id],
        |row| {
            let cfg: String = row.get(7)?;
            Ok(WidgetInstance {
                id: row.get(0)?,
                workspace_id: row.get(1)?,
                widget_type: row.get(2)?,
                title: row.get(3)?,
                span: row.get::<_, i64>(4)?.clamp(1, 2) as u8,
                order_index: row.get(5)?,
                accent: row.get(6)?,
                config: serde_json::from_str(&cfg).unwrap_or_else(|_| json!({})),
                created_at: row.get(8)?,
                updated_at: row.get(9)?,
            })
        },
    )
    .map_err(|e| format!("Failed to reload widget instance: {e}"))
}

pub fn list_custom_widgets_inner(conn: &Connection) -> Result<Vec<CustomWidget>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, name, description, category, html, default_span, created_at, updated_at
             FROM custom_widgets ORDER BY updated_at DESC",
        )
        .map_err(|e| format!("Failed to prepare custom widgets query: {e}"))?;

    let rows = stmt
        .query_map([], |row| {
            Ok(CustomWidget {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                category: row.get(3)?,
                html: row.get(4)?,
                default_span: row.get::<_, i64>(5)?.clamp(1, 2) as u8,
                created_at: row.get(6)?,
                updated_at: row.get(7)?,
            })
        })
        .map_err(|e| format!("Failed to query custom widgets: {e}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Failed to read custom widget row: {e}"))
}

pub fn create_custom_widget_inner(
    conn: &Connection,
    input: CreateCustomWidgetInput,
) -> Result<CustomWidget, String> {
    let name = input.name.trim().to_string();
    if name.is_empty() || name.len() > 60 {
        return Err("Custom widget name must be between 1 and 60 characters.".to_string());
    }
    if input.html.trim().is_empty() {
        return Err("Custom widget HTML cannot be empty.".to_string());
    }
    let id = format!("cw-{}", Uuid::new_v4());
    let now = now_iso();
    let desc = input.description.trim().to_string();
    let cat = {
        let c = input.category.trim();
        if c.is_empty() {
            "Custom".to_string()
        } else {
            c.to_string()
        }
    };
    let span = input.default_span.clamp(1, 2);

    conn.execute(
        "INSERT INTO custom_widgets (id, name, description, category, html, default_span, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![&id, &name, &desc, &cat, &input.html, span as i64, &now, &now],
    )
    .map_err(|e| format!("Failed to create custom widget: {e}"))?;

    log_activity(conn, "Created custom widget", "widgets", &name)?;

    Ok(CustomWidget {
        id,
        name,
        description: desc,
        category: cat,
        html: input.html,
        default_span: span,
        created_at: now.clone(),
        updated_at: now,
    })
}

#[tauri::command]
pub fn list_widget_instances(
    db: State<'_, Database>,
    workspace_id: String,
) -> Result<Vec<WidgetInstance>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    list_widget_instances_inner(&conn, &workspace_id)
}

#[tauri::command]
pub fn create_widget_instance(
    db: State<'_, Database>,
    input: CreateWidgetInstanceInput,
) -> Result<WidgetInstance, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    create_widget_instance_inner(&conn, input)
}

#[tauri::command]
pub fn update_widget_instance(
    app: AppHandle,
    db: State<'_, Database>,
    input: UpdateWidgetInstanceInput,
) -> Result<WidgetInstance, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let updated = update_widget_instance_inner(&conn, input)?;
    let _ = app.emit("flowdeck:widget-updated", &updated);
    Ok(updated)
}

#[tauri::command]
pub fn reset_workspace_widgets(
    db: State<'_, Database>,
    workspace_id: String,
) -> Result<Vec<WidgetInstance>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    conn.execute(
        "DELETE FROM widget_instances WHERE workspace_id = ?1",
        params![&workspace_id],
    )
    .map_err(|e| format!("Failed clearing board widgets: {e}"))?;

    let defaults = [
        ("hourglass_focus", "Hourglass Sand Timer", 1u8, "amber", json!({ "durationMinutes": 25, "autoLoop": true, "cycles": 0 })),
        ("clock_focus", "Clock & Focus", 1u8, "sky", json!({ "presetMinutes": 25 })),
        ("todo_list", "Today's Tasks", 1u8, "emerald", json!({ "items": [] })),
        ("sticky_note", "Scratch Note", 1u8, "amber", json!({ "text": "Double-click any widget header to enter Focus Mode." })),
        ("quick_launch", "Quick Launch", 1u8, "default", json!({})),
        ("system_monitor", "Live System Monitor", 1u8, "sky", json!({})),
    ];
    for (wtype, title, span, accent, config) in defaults {
        let _ = create_widget_instance_inner(
            &conn,
            CreateWidgetInstanceInput {
                workspace_id: workspace_id.clone(),
                widget_type: wtype.to_string(),
                title: title.to_string(),
                span,
                accent: accent.to_string(),
                config,
            },
        );
    }
    list_widget_instances_inner(&conn, &workspace_id)
}

#[tauri::command]
pub fn reorder_widget_instances(
    db: State<'_, Database>,
    workspace_id: String,
    ordered_ids: Vec<String>,
) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    for (idx, id) in ordered_ids.iter().enumerate() {
        conn.execute(
            "UPDATE widget_instances SET order_index = ?1 WHERE id = ?2 AND workspace_id = ?3",
            params![idx as i64, id, &workspace_id],
        )
        .map_err(|e| format!("Failed to reorder widgets: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
pub fn delete_widget_instance(db: State<'_, Database>, id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    conn.execute("DELETE FROM widget_instances WHERE id = ?1", params![&id])
        .map_err(|e| format!("Failed to remove widget: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn list_custom_widgets(db: State<'_, Database>) -> Result<Vec<CustomWidget>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    list_custom_widgets_inner(&conn)
}

#[tauri::command]
pub fn create_custom_widget(
    db: State<'_, Database>,
    input: CreateCustomWidgetInput,
) -> Result<CustomWidget, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    create_custom_widget_inner(&conn, input)
}

#[tauri::command]
pub fn update_custom_widget(
    db: State<'_, Database>,
    input: UpdateCustomWidgetInput,
) -> Result<CustomWidget, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let name = input.name.trim().to_string();
    if name.is_empty() || name.len() > 60 {
        return Err("Custom widget name must be between 1 and 60 characters.".to_string());
    }
    let span = input.default_span.clamp(1, 2);
    let now = now_iso();
    let changed = conn
        .execute(
            "UPDATE custom_widgets SET name = ?1, description = ?2, category = ?3, html = ?4, default_span = ?5, updated_at = ?6 WHERE id = ?7",
            params![
                &name,
                input.description.trim(),
                input.category.trim(),
                &input.html,
                span as i64,
                &now,
                &input.id
            ],
        )
        .map_err(|e| format!("Failed to update custom widget: {e}"))?;
    if changed == 0 {
        return Err("Custom widget not found.".to_string());
    }
    conn.query_row(
        "SELECT id, name, description, category, html, default_span, created_at, updated_at FROM custom_widgets WHERE id = ?1",
        params![&input.id],
        |row| {
            Ok(CustomWidget {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                category: row.get(3)?,
                html: row.get(4)?,
                default_span: row.get::<_, i64>(5)?.clamp(1, 2) as u8,
                created_at: row.get(6)?,
                updated_at: row.get(7)?,
            })
        },
    )
    .map_err(|e| format!("Failed to reload custom widget: {e}"))
}

#[tauri::command]
pub fn delete_custom_widget(db: State<'_, Database>, id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let widget_type = format!("custom.{id}");
    let _ = conn.execute(
        "DELETE FROM widget_instances WHERE widget_type = ?1",
        params![&widget_type],
    );
    conn.execute("DELETE FROM custom_widgets WHERE id = ?1", params![&id])
        .map_err(|e| format!("Failed to delete custom widget: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn hide_to_tray(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        window
            .hide()
            .map_err(|e| format!("Failed to hide window: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
pub fn quit_app(app: AppHandle) {
    app.exit(0);
}
