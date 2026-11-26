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
    x: Option<f64>,
    y: Option<f64>,
    width: Option<f64>,
    height: Option<f64>,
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
    let mut builder = WebviewWindowBuilder::new(&app, &label, url)
        .title(format!("FlowDeck — {title}"))
        .inner_size(width.unwrap_or(380.0).clamp(280.0, 900.0), height.unwrap_or(380.0).clamp(220.0, 900.0))
        .min_inner_size(280.0, 220.0)
        .always_on_top(true)
        .transparent(true)
        .decorations(false)
        .shadow(true)
        .resizable(true)
        .disable_drag_drop_handler();

    if let (Some(px), Some(py)) = (x, y) {
        builder = builder.position(px, py);
    } else {
        builder = builder.center();
    }

    let win = builder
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

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ListeningPort {
    pub port: u16,
    pub address: String,
    pub pid: u32,
    pub process_name: String,
}

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LiveSystemMetrics {
    pub memory_load_percent: u32,
    pub memory_used_mb: u64,
    pub memory_total_mb: u64,
    pub cpu_percent: u32,
}

#[tauri::command]
pub fn get_launch_on_startup() -> Result<bool, String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let out = std::process::Command::new("reg")
            .args([
                "query",
                r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
                "/v",
                "FlowDeck",
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map_err(|e| format!("Failed querying startup registry: {e}"))?;
        Ok(out.status.success())
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(false)
    }
}

#[tauri::command]
pub fn set_launch_on_startup(enabled: bool) -> Result<bool, String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let key = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
        if enabled {
            let exe = std::env::current_exe()
                .map_err(|e| format!("Could not resolve executable path: {e}"))?;
            let val = format!("\"{}\"", exe.display());
            let out = std::process::Command::new("reg")
                .args(["add", key, "/v", "FlowDeck", "/t", "REG_SZ", "/d", &val, "/f"])
                .creation_flags(CREATE_NO_WINDOW)
                .output()
                .map_err(|e| format!("Failed updating startup registry: {e}"))?;
            if !out.status.success() {
                return Err("Could not enable launch on startup.".to_string());
            }
            Ok(true)
        } else {
            let _ = std::process::Command::new("reg")
                .args(["delete", key, "/v", "FlowDeck", "/f"])
                .creation_flags(CREATE_NO_WINDOW)
                .output();
            Ok(false)
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = enabled;
        Ok(false)
    }
}

#[tauri::command]
pub fn list_listening_ports() -> Result<Vec<ListeningPort>, String> {
    #[cfg(target_os = "windows")]
    {
        use std::collections::{HashMap, HashSet};
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;

        let mut pid_names: HashMap<u32, String> = HashMap::new();
        if let Ok(tl) = std::process::Command::new("tasklist")
            .args(["/FO", "CSV", "/NH"])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
        {
            let text = String::from_utf8_lossy(&tl.stdout);
            for line in text.lines() {
                let parts: Vec<&str> = line.split("\",\"").collect();
                if parts.len() >= 2 {
                    let name = parts[0].trim_matches('"').to_string();
                    if let Ok(pid) = parts[1].trim_matches('"').parse::<u32>() {
                        pid_names.insert(pid, name);
                    }
                }
            }
        }

        let out = std::process::Command::new("netstat")
            .args(["-ano", "-p", "tcp"])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map_err(|e| format!("Failed running netstat: {e}"))?;
        let text = String::from_utf8_lossy(&out.stdout);
        let mut seen: HashSet<(u16, u32)> = HashSet::new();
        let mut items = Vec::new();

        for line in text.lines() {
            let cols: Vec<&str> = line.split_whitespace().collect();
            if cols.len() >= 5 && cols[0].eq_ignore_ascii_case("TCP") && cols[3].eq_ignore_ascii_case("LISTENING") {
                let addr = cols[1];
                let Some(colon_idx) = addr.rfind(':') else { continue };
                let Ok(port) = addr[colon_idx + 1..].parse::<u16>() else { continue };
                let Ok(pid) = cols[4].parse::<u32>() else { continue };
                if pid == 0 || !seen.insert((port, pid)) {
                    continue;
                }
                items.push(ListeningPort {
                    port,
                    address: addr[..colon_idx].to_string(),
                    pid,
                    process_name: pid_names
                        .get(&pid)
                        .cloned()
                        .unwrap_or_else(|| "Unknown".to_string()),
                });
            }
        }
        items.sort_by_key(|p| p.port);
        Ok(items)
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(Vec::new())
    }
}

#[tauri::command]
pub fn kill_process_by_pid(pid: u32) -> Result<(), String> {
    if pid <= 4 {
        return Err("Refusing to terminate system process.".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let out = std::process::Command::new("taskkill")
            .args(["/PID", &pid.to_string(), "/F"])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map_err(|e| format!("Failed invoking taskkill: {e}"))?;
        if !out.status.success() {
            let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
            return Err(if err.is_empty() {
                format!("Could not terminate PID {pid}.")
            } else {
                err
            });
        }
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = pid;
        Err("Only supported on Windows.".to_string())
    }
}

#[cfg(target_os = "windows")]
#[repr(C)]
struct MemoryStatusEx {
    dw_length: u32,
    dw_memory_load: u32,
    ull_total_phys: u64,
    ull_avail_phys: u64,
    ull_total_page_file: u64,
    ull_avail_page_file: u64,
    ull_total_virtual: u64,
    ull_avail_virtual: u64,
    ull_avail_extended_virtual: u64,
}

#[cfg(target_os = "windows")]
#[repr(C)]
#[derive(Clone, Copy, Default)]
struct FileTime {
    dw_low_date_time: u32,
    dw_high_date_time: u32,
}

#[cfg(target_os = "windows")]
impl FileTime {
    fn to_u64(self) -> u64 {
        ((self.dw_high_date_time as u64) << 32) | (self.dw_low_date_time as u64)
    }
}

#[cfg(target_os = "windows")]
extern "system" {
    fn GlobalMemoryStatusEx(lp_buffer: *mut MemoryStatusEx) -> i32;
    fn GetSystemTimes(
        lp_idle_time: *mut FileTime,
        lp_kernel_time: *mut FileTime,
        lp_user_time: *mut FileTime,
    ) -> i32;
}

#[cfg(target_os = "windows")]
static PREV_CPU_TIMES: std::sync::Mutex<(u64, u64)> = std::sync::Mutex::new((0, 0));

#[tauri::command]
pub fn get_live_system_metrics() -> Result<LiveSystemMetrics, String> {
    #[cfg(target_os = "windows")]
    {
        let mut mem = MemoryStatusEx {
            dw_length: std::mem::size_of::<MemoryStatusEx>() as u32,
            dw_memory_load: 0,
            ull_total_phys: 0,
            ull_avail_phys: 0,
            ull_total_page_file: 0,
            ull_avail_page_file: 0,
            ull_total_virtual: 0,
            ull_avail_virtual: 0,
            ull_avail_extended_virtual: 0,
        };
        let ok = unsafe { GlobalMemoryStatusEx(&mut mem) };
        if ok == 0 {
            return Err("Failed reading Windows memory status".to_string());
        }
        let total_mb = mem.ull_total_phys / (1024 * 1024);
        let avail_mb = mem.ull_avail_phys / (1024 * 1024);
        let used_mb = total_mb.saturating_sub(avail_mb);

        let mut idle = FileTime::default();
        let mut kernel = FileTime::default();
        let mut user = FileTime::default();
        let mut cpu_percent = 0u32;
        if unsafe { GetSystemTimes(&mut idle, &mut kernel, &mut user) } != 0 {
            let idle_now = idle.to_u64();
            let total_now = kernel.to_u64().saturating_add(user.to_u64());
            if let Ok(mut prev) = PREV_CPU_TIMES.lock() {
                let (prev_idle, prev_total) = *prev;
                if prev_total > 0 && total_now > prev_total {
                    let d_idle = idle_now.saturating_sub(prev_idle);
                    let d_total = total_now.saturating_sub(prev_total);
                    let busy = d_total.saturating_sub(d_idle);
                    cpu_percent = ((busy.saturating_mul(100)) / d_total).min(100) as u32;
                }
                *prev = (idle_now, total_now);
            }
        }

        Ok(LiveSystemMetrics {
            memory_load_percent: mem.dw_memory_load,
            memory_used_mb: used_mb,
            memory_total_mb: total_mb,
            cpu_percent,
        })
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(LiveSystemMetrics {
            memory_load_percent: 0,
            memory_used_mb: 0,
            memory_total_mb: 0,
            cpu_percent: 0,
        })
    }
}
