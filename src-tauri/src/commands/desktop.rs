use std::time::Duration;

use rusqlite::{params, Connection, OptionalExtension};
use serde_json::json;
use tauri::{AppHandle, Manager, State, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
use uuid::Uuid;

use crate::commands::{read_settings_inner, save_settings_inner};
use crate::db::{now_iso, Database};
use crate::models::{ClipboardEntry, WidgetInstance};

pub fn record_clipboard_text_inner(
    conn: &Connection,
    raw_text: &str,
) -> Result<Option<ClipboardEntry>, String> {
    if raw_text.trim().is_empty() || raw_text.len() > 200_000 {
        return Ok(None);
    }

    let latest: Option<String> = conn
        .query_row(
            "SELECT content FROM clipboard_history ORDER BY created_at DESC LIMIT 1",
            [],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| format!("Failed checking latest clipboard entry: {e}"))?;

    if latest.as_deref() == Some(raw_text) {
        return Ok(None);
    }

    let id = format!("clip-{}", Uuid::new_v4());
    let now = now_iso();
    conn.execute(
        "INSERT INTO clipboard_history (id, content, pinned, created_at) VALUES (?1, ?2, 0, ?3)",
        params![&id, raw_text, &now],
    )
    .map_err(|e| format!("Failed saving clipboard entry: {e}"))?;

    // Keep at most 200 unpinned history items
    let _ = conn.execute(
        "DELETE FROM clipboard_history
         WHERE pinned = 0 AND id NOT IN (
           SELECT id FROM clipboard_history WHERE pinned = 0 ORDER BY created_at DESC LIMIT 200
         )",
        [],
    );

    Ok(Some(ClipboardEntry {
        id,
        content: raw_text.to_string(),
        pinned: false,
        created_at: now,
    }))
}

pub fn list_clipboard_history_inner(
    conn: &Connection,
    limit: usize,
) -> Result<Vec<ClipboardEntry>, String> {
    let capped = limit.clamp(1, 200) as i64;
    let mut stmt = conn
        .prepare(
            "SELECT id, content, pinned, created_at
             FROM clipboard_history ORDER BY pinned DESC, created_at DESC LIMIT ?1",
        )
        .map_err(|e| format!("Failed preparing clipboard query: {e}"))?;

    let rows = stmt
        .query_map(params![capped], |row| {
            Ok(ClipboardEntry {
                id: row.get(0)?,
                content: row.get(1)?,
                pinned: row.get::<_, i64>(2)? != 0,
                created_at: row.get(3)?,
            })
        })
        .map_err(|e| format!("Failed querying clipboard history: {e}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Failed reading clipboard row: {e}"))
}

pub fn start_clipboard_watcher(app: AppHandle) {
    std::thread::spawn(move || {
        let mut last_seen = String::new();
        loop {
            std::thread::sleep(Duration::from_millis(1200));
            let Ok(mut cb) = arboard::Clipboard::new() else {
                continue;
            };
            let Ok(text) = cb.get_text() else {
                continue;
            };
            if text == last_seen || text.trim().is_empty() {
                continue;
            }
            last_seen = text.clone();
            if let Some(db) = app.try_state::<Database>() {
                if let Ok(conn) = db.conn.lock() {
                    let _ = record_clipboard_text_inner(&conn, &text);
                }
            }
        }
    });
}

pub fn register_summon_shortcut(app: &AppHandle, hotkey: &str) -> Result<(), String> {
    let trimmed = hotkey.trim();
    let gs = app.global_shortcut();
    let _ = gs.unregister_all();
    if trimmed.is_empty() || trimmed.eq_ignore_ascii_case("none") {
        return Ok(());
    }
    gs.on_shortcut(trimmed, |app_handle, _shortcut, event| {
        if event.state() == ShortcutState::Pressed {
            if let Some(w) = app_handle.get_webview_window("main") {
                let visible = w.is_visible().unwrap_or(false);
                let focused = w.is_focused().unwrap_or(false);
                if visible && focused {
                    let _ = w.hide();
                } else {
                    let _ = w.show();
                    let _ = w.unminimize();
                    let _ = w.set_focus();
                }
            }
        }
    })
    .map_err(|e| format!("Failed to register global hotkey '{trimmed}': {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn update_global_hotkey(
    app: AppHandle,
    db: State<'_, Database>,
    hotkey: String,
) -> Result<String, String> {
    register_summon_shortcut(&app, &hotkey)?;
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let mut settings = read_settings_inner(&conn)?;
    settings.global_hotkey = hotkey.trim().to_string();
    save_settings_inner(&conn, &settings)?;
    Ok(settings.global_hotkey)
}

#[tauri::command]
pub fn list_clipboard_history(
    db: State<'_, Database>,
    limit: Option<usize>,
) -> Result<Vec<ClipboardEntry>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    list_clipboard_history_inner(&conn, limit.unwrap_or(100))
}

#[tauri::command]
pub fn toggle_clipboard_pin(
    db: State<'_, Database>,
    id: String,
    pinned: bool,
) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    conn.execute(
        "UPDATE clipboard_history SET pinned = ?1 WHERE id = ?2",
        params![if pinned { 1 } else { 0 }, &id],
    )
    .map_err(|e| format!("Failed updating clipboard pin: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn copy_clipboard_entry(db: State<'_, Database>, id: String) -> Result<(), String> {
    let content: String = {
        let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        conn.query_row(
            "SELECT content FROM clipboard_history WHERE id = ?1",
            params![&id],
            |row| row.get(0),
        )
        .map_err(|_| "Clipboard entry not found.".to_string())?
    };
    let mut cb = arboard::Clipboard::new().map_err(|e| format!("Clipboard unavailable: {e}"))?;
    cb.set_text(content)
        .map_err(|e| format!("Failed writing clipboard: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn delete_clipboard_entry(db: State<'_, Database>, id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    conn.execute("DELETE FROM clipboard_history WHERE id = ?1", params![&id])
        .map_err(|e| format!("Failed deleting clipboard entry: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn clear_clipboard_history(
    db: State<'_, Database>,
    keep_pinned: bool,
) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    if keep_pinned {
        conn.execute("DELETE FROM clipboard_history WHERE pinned = 0", [])
    } else {
        conn.execute("DELETE FROM clipboard_history", [])
    }
    .map_err(|e| format!("Failed clearing clipboard history: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn get_widget_instance(
    db: State<'_, Database>,
    id: String,
) -> Result<WidgetInstance, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    conn.query_row(
        "SELECT id, workspace_id, widget_type, title, span, order_index, accent, config_json, created_at, updated_at
         FROM widget_instances WHERE id = ?1",
        params![&id],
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
    .map_err(|_| "Widget instance not found.".to_string())
}

#[tauri::command]
pub async fn open_floating_widget(
    app: AppHandle,
    widget_id: String,
    title: String,
) -> Result<(), String> {
    let safe_suffix: String = widget_id
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    let label = format!("widget-{safe_suffix}");

    if let Some(existing) = app.get_webview_window(&label) {
        let _ = existing.show();
        let _ = existing.unminimize();
        let _ = existing.set_focus();
        return Ok(());
    }

    let url = WebviewUrl::App(format!("index.html?widget={widget_id}").into());
    let win = WebviewWindowBuilder::new(&app, &label, url)
        .title(format!("FlowDeck — {title}"))
        .inner_size(380.0, 380.0)
        .min_inner_size(280.0, 220.0)
        .center()
        .always_on_top(true)
        .transparent(true)
        .decorations(false)
        .shadow(true)
        .resizable(true)
        .disable_drag_drop_handler()
        .build()
        .map_err(|e| format!("Failed opening floating widget window: {e}"))?;

    #[cfg(target_os = "windows")]
    if window_vibrancy::apply_acrylic(&win, Some((10, 12, 18, 175))).is_err() {
        let _ = window_vibrancy::apply_mica(&win, Some(true));
    }

    Ok(())
}

#[tauri::command]
pub fn set_floating_always_on_top(
    app: AppHandle,
    label: String,
    always_on_top: bool,
) -> Result<(), String> {
    if let Some(win) = app.get_webview_window(&label) {
        win.set_always_on_top(always_on_top)
            .map_err(|e| format!("Failed updating always-on-top: {e}"))?;
    }
    Ok(())
}
