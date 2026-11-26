use std::path::Path;
use std::time::Duration;

use chrono::{DateTime, Utc};
use rusqlite::{params, Connection};
use serde_json::{json, Value};
use tauri::State;
use uuid::Uuid;
use walkdir::WalkDir;

use crate::db::{log_activity, now_iso, Database};
use crate::models::{
    AgentProfile, CreateAgentProfileInput, CreateMcpServerInput, CreateTriggerInput, McpServer,
    WorkflowTrigger,
};

const VALID_TRIGGER_KINDS: &[&str] = &["interval", "daily", "file_watch"];

pub fn list_workflow_triggers_inner(conn: &Connection) -> Result<Vec<WorkflowTrigger>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, workflow_id, name, kind, config_json, enabled, last_fired_at, created_at
             FROM workflow_triggers ORDER BY created_at DESC",
        )
        .map_err(|e| format!("Failed to prepare triggers query: {e}"))?;

    let rows = stmt
        .query_map([], |row| {
            let cfg: String = row.get(4)?;
            let config: Value = serde_json::from_str(&cfg).unwrap_or_else(|_| json!({}));
            Ok(WorkflowTrigger {
                id: row.get(0)?,
                workflow_id: row.get(1)?,
                name: row.get(2)?,
                kind: row.get(3)?,
                config,
                enabled: row.get::<_, i64>(5)? != 0,
                last_fired_at: row.get(6)?,
                created_at: row.get(7)?,
            })
        })
        .map_err(|e| format!("Failed to query triggers: {e}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Failed to read trigger row: {e}"))
}

pub fn create_workflow_trigger_inner(
    conn: &Connection,
    input: CreateTriggerInput,
) -> Result<WorkflowTrigger, String> {
    let name = input.name.trim().to_string();
    if name.is_empty() || name.len() > 80 {
        return Err("Trigger name must be between 1 and 80 characters.".to_string());
    }
    if !VALID_TRIGGER_KINDS.contains(&input.kind.as_str()) {
        return Err(format!("Unsupported trigger kind: {}", input.kind));
    }
    let id = format!("trg-{}", Uuid::new_v4());
    let now = now_iso();
    let cfg_json = serde_json::to_string(&input.config)
        .map_err(|e| format!("Failed to serialize trigger config: {e}"))?;
    let enabled_i = if input.enabled { 1 } else { 0 };

    conn.execute(
        "INSERT INTO workflow_triggers (id, workflow_id, name, kind, config_json, enabled, last_fired_at, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, NULL, ?7)",
        params![
            &id,
            &input.workflow_id,
            &name,
            &input.kind,
            &cfg_json,
            enabled_i,
            &now
        ],
    )
    .map_err(|e| format!("Failed to create workflow trigger: {e}"))?;

    log_activity(conn, "Created workflow trigger", "workflows", &name)?;

    Ok(WorkflowTrigger {
        id,
        workflow_id: input.workflow_id,
        name,
        kind: input.kind,
        config: input.config,
        enabled: input.enabled,
        last_fired_at: None,
        created_at: now,
    })
}

pub fn list_agent_profiles_inner(conn: &Connection) -> Result<Vec<AgentProfile>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, name, description, system_prompt, allowed_tools_json, is_active, created_at
             FROM agent_profiles ORDER BY is_active DESC, created_at ASC",
        )
        .map_err(|e| format!("Failed to prepare agent profiles query: {e}"))?;

    let rows = stmt
        .query_map([], |row| {
            let tj: String = row.get(4)?;
            let allowed_tools: Vec<String> = serde_json::from_str(&tj).unwrap_or_default();
            Ok(AgentProfile {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                system_prompt: row.get(3)?,
                allowed_tools,
                is_active: row.get::<_, i64>(5)? != 0,
                created_at: row.get(6)?,
            })
        })
        .map_err(|e| format!("Failed to query agent profiles: {e}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Failed to read agent profile row: {e}"))
}

pub fn create_agent_profile_inner(
    conn: &Connection,
    input: CreateAgentProfileInput,
) -> Result<AgentProfile, String> {
    let name = input.name.trim().to_string();
    let prompt = input.system_prompt.trim().to_string();
    if name.is_empty() || name.len() > 60 {
        return Err("Profile name must be between 1 and 60 characters.".to_string());
    }
    if prompt.is_empty() {
        return Err("Profile instructions cannot be empty.".to_string());
    }
    let id = format!("profile-{}", Uuid::new_v4());
    let now = now_iso();
    let desc = input.description.trim().to_string();
    let tools_json = serde_json::to_string(&input.allowed_tools)
        .map_err(|e| format!("Failed to serialize allowed tools: {e}"))?;

    conn.execute(
        "INSERT INTO agent_profiles (id, name, description, system_prompt, allowed_tools_json, is_active, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6)",
        params![&id, &name, &desc, &prompt, &tools_json, &now],
    )
    .map_err(|e| format!("Failed to create agent profile: {e}"))?;

    log_activity(conn, "Created agent profile", "ai", &name)?;

    Ok(AgentProfile {
        id,
        name,
        description: desc,
        system_prompt: prompt,
        allowed_tools: input.allowed_tools,
        is_active: false,
        created_at: now,
    })
}

pub fn set_active_agent_profile_inner(
    conn: &Connection,
    id: &str,
) -> Result<Vec<AgentProfile>, String> {
    conn.execute("UPDATE agent_profiles SET is_active = 0", [])
        .map_err(|e| format!("Failed to reset active profile: {e}"))?;
    let changed = conn
        .execute(
            "UPDATE agent_profiles SET is_active = 1 WHERE id = ?1",
            params![id],
        )
        .map_err(|e| format!("Failed to activate profile: {e}"))?;
    if changed == 0 {
        return Err("Agent profile not found.".to_string());
    }
    list_agent_profiles_inner(conn)
}

pub fn list_mcp_servers_inner(conn: &Connection) -> Result<Vec<McpServer>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, name, endpoint_url, enabled, last_status, tools_json, created_at
             FROM mcp_servers ORDER BY created_at DESC",
        )
        .map_err(|e| format!("Failed to prepare MCP servers query: {e}"))?;
    let rows = stmt
        .query_map([], |row| {
            let tj: String = row.get(5)?;
            let tools: Vec<String> = serde_json::from_str(&tj).unwrap_or_default();
            Ok(McpServer {
                id: row.get(0)?,
                name: row.get(1)?,
                endpoint_url: row.get(2)?,
                enabled: row.get::<_, i64>(3)? != 0,
                last_status: row.get(4)?,
                tools,
                created_at: row.get(6)?,
            })
        })
        .map_err(|e| format!("Failed to query MCP servers: {e}"))?;
    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Failed to read MCP server row: {e}"))
}

pub fn create_mcp_server_inner(
    conn: &Connection,
    input: CreateMcpServerInput,
) -> Result<McpServer, String> {
    let name = input.name.trim().to_string();
    let url = input.endpoint_url.trim().to_string();
    if name.is_empty() || name.len() > 60 {
        return Err("MCP server name must be between 1 and 60 characters.".to_string());
    }
    if !url.starts_with("http://") && !url.starts_with("https://") {
        return Err("MCP endpoint URL must start with http:// or https://.".to_string());
    }
    let id = format!("mcp-{}", Uuid::new_v4());
    let now = now_iso();
    conn.execute(
        "INSERT INTO mcp_servers (id, name, endpoint_url, enabled, last_status, tools_json, created_at)
         VALUES (?1, ?2, ?3, 1, 'Not probed yet', '[]', ?4)",
        params![&id, &name, &url, &now],
    )
    .map_err(|e| format!("Failed to create MCP server: {e}"))?;

    log_activity(conn, "Added optional MCP server", "ai", &name)?;

    Ok(McpServer {
        id,
        name,
        endpoint_url: url,
        enabled: true,
        last_status: "Not probed yet".to_string(),
        tools: Vec::new(),
        created_at: now,
    })
}

#[tauri::command]
pub fn list_workflow_triggers(db: State<'_, Database>) -> Result<Vec<WorkflowTrigger>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    list_workflow_triggers_inner(&conn)
}

#[tauri::command]
pub fn create_workflow_trigger(
    db: State<'_, Database>,
    input: CreateTriggerInput,
) -> Result<WorkflowTrigger, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    create_workflow_trigger_inner(&conn, input)
}

#[tauri::command]
pub fn toggle_workflow_trigger(
    db: State<'_, Database>,
    id: String,
    enabled: bool,
) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    conn.execute(
        "UPDATE workflow_triggers SET enabled = ?1 WHERE id = ?2",
        params![if enabled { 1 } else { 0 }, &id],
    )
    .map_err(|e| format!("Failed to update trigger: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn delete_workflow_trigger(db: State<'_, Database>, id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    conn.execute("DELETE FROM workflow_triggers WHERE id = ?1", params![&id])
        .map_err(|e| format!("Failed to delete trigger: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn mark_trigger_fired(db: State<'_, Database>, id: String) -> Result<String, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let now = now_iso();
    conn.execute(
        "UPDATE workflow_triggers SET last_fired_at = ?1 WHERE id = ?2",
        params![&now, &id],
    )
    .map_err(|e| format!("Failed to mark trigger fired: {e}"))?;
    Ok(now)
}

#[tauri::command]
pub fn poll_directory_changes(
    watch_dir: String,
    since_iso: String,
    extension_filter: Option<String>,
) -> Result<Option<String>, String> {
    let root = Path::new(watch_dir.trim());
    if !root.is_dir() {
        return Err(format!("Watch directory does not exist: {watch_dir}"));
    }
    let since = DateTime::parse_from_rfc3339(&since_iso)
        .map(|dt| dt.with_timezone(&Utc))
        .unwrap_or_else(|_| Utc::now());

    let ext_clean = extension_filter
        .as_deref()
        .map(|s| s.trim().trim_start_matches('.').to_lowercase())
        .filter(|s| !s.is_empty());

    for entry in WalkDir::new(root)
        .max_depth(2)
        .into_iter()
        .filter_map(|e| e.ok())
    {
        if !entry.file_type().is_file() {
            continue;
        }
        if let Some(ref ext) = ext_clean {
            let file_ext = entry
                .path()
                .extension()
                .and_then(|s| s.to_str())
                .map(|s| s.to_lowercase())
                .unwrap_or_default();
            if &file_ext != ext {
                continue;
            }
        }
        if let Ok(meta) = entry.metadata() {
            if let Ok(modified) = meta.modified() {
                let mod_dt: DateTime<Utc> = modified.into();
                if mod_dt > since {
                    return Ok(Some(entry.path().display().to_string()));
                }
            }
        }
    }
    Ok(None)
}

#[tauri::command]
pub async fn list_local_ollama_models(base_url: String) -> Result<Vec<String>, String> {
    let clean = base_url.trim().trim_end_matches('/');
    let url = format!("{clean}/api/tags");
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(8))
        .build()
        .map_err(|e| format!("HTTP client error: {e}"))?;

    let res = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Could not reach local Ollama at {clean}: {e}"))?;
    if !res.status().is_success() {
        return Err(format!("Ollama returned status {}", res.status()));
    }
    let body: Value = res
        .json()
        .await
        .map_err(|e| format!("Invalid Ollama tags JSON: {e}"))?;

    let models = body["models"]
        .as_array()
        .map(|arr| {
            arr.iter()
                .filter_map(|m| m.get("name").and_then(|n| n.as_str()).map(|s| s.to_string()))
                .collect::<Vec<_>>()
        })
        .unwrap_or_default();

    Ok(models)
}

#[tauri::command]
pub fn list_agent_profiles(db: State<'_, Database>) -> Result<Vec<AgentProfile>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    list_agent_profiles_inner(&conn)
}

#[tauri::command]
pub fn create_agent_profile(
    db: State<'_, Database>,
    input: CreateAgentProfileInput,
) -> Result<AgentProfile, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    create_agent_profile_inner(&conn, input)
}

#[tauri::command]
pub fn set_active_agent_profile(
    db: State<'_, Database>,
    id: String,
) -> Result<Vec<AgentProfile>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    set_active_agent_profile_inner(&conn, &id)
}

#[tauri::command]
pub fn delete_agent_profile(db: State<'_, Database>, id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let count: i64 = conn
        .query_row("SELECT COUNT(*) FROM agent_profiles", [], |row| row.get(0))
        .map_err(|e| format!("Failed to count profiles: {e}"))?;
    if count <= 1 {
        return Err("Cannot delete the last remaining agent profile.".to_string());
    }
    conn.execute("DELETE FROM agent_profiles WHERE id = ?1", params![&id])
        .map_err(|e| format!("Failed to delete profile: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn list_mcp_servers(db: State<'_, Database>) -> Result<Vec<McpServer>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    list_mcp_servers_inner(&conn)
}

#[tauri::command]
pub fn create_mcp_server(
    db: State<'_, Database>,
    input: CreateMcpServerInput,
) -> Result<McpServer, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    create_mcp_server_inner(&conn, input)
}

#[tauri::command]
pub fn toggle_mcp_server(
    db: State<'_, Database>,
    id: String,
    enabled: bool,
) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    conn.execute(
        "UPDATE mcp_servers SET enabled = ?1 WHERE id = ?2",
        params![if enabled { 1 } else { 0 }, &id],
    )
    .map_err(|e| format!("Failed to update MCP server: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn delete_mcp_server(db: State<'_, Database>, id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    conn.execute("DELETE FROM mcp_servers WHERE id = ?1", params![&id])
        .map_err(|e| format!("Failed to delete MCP server: {e}"))?;
    Ok(())
}

#[tauri::command]
pub async fn probe_mcp_server(
    db: State<'_, Database>,
    id: String,
) -> Result<McpServer, String> {
    let endpoint_url: String = {
        let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        conn.query_row(
            "SELECT endpoint_url FROM mcp_servers WHERE id = ?1",
            params![&id],
            |row| row.get(0),
        )
        .map_err(|_| "MCP server not found.".to_string())?
    };

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .build()
        .map_err(|e| format!("HTTP client error: {e}"))?;

    let rpc = json!({
        "jsonrpc": "2.0",
        "id": 1,
        "method": "tools/list",
        "params": {}
    });

    let (status_str, tools): (String, Vec<String>) = match client.post(&endpoint_url).json(&rpc).send().await {
        Ok(res) if res.status().is_success() => {
            let body: Value = res.json().await.unwrap_or_else(|_| json!({}));
            let discovered = body["result"]["tools"]
                .as_array()
                .map(|arr| {
                    arr.iter()
                        .filter_map(|t| t.get("name").and_then(|n| n.as_str()).map(|s| s.to_string()))
                        .collect::<Vec<_>>()
                })
                .unwrap_or_default();
            (format!("Connected ({} tools)", discovered.len()), discovered)
        }
        Ok(res) => (format!("HTTP {}", res.status()), Vec::new()),
        Err(e) => (format!("Unreachable: {e}"), Vec::new()),
    };

    let tools_json = serde_json::to_string(&tools).unwrap_or_else(|_| "[]".to_string());
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    conn.execute(
        "UPDATE mcp_servers SET last_status = ?1, tools_json = ?2 WHERE id = ?3",
        params![&status_str, &tools_json, &id],
    )
    .map_err(|e| format!("Failed updating MCP server status: {e}"))?;

    conn.query_row(
        "SELECT id, name, endpoint_url, enabled, last_status, tools_json, created_at FROM mcp_servers WHERE id = ?1",
        params![&id],
        |row| {
            let tj: String = row.get(5)?;
            Ok(McpServer {
                id: row.get(0)?,
                name: row.get(1)?,
                endpoint_url: row.get(2)?,
                enabled: row.get::<_, i64>(3)? != 0,
                last_status: row.get(4)?,
                tools: serde_json::from_str(&tj).unwrap_or_default(),
                created_at: row.get(6)?,
            })
        },
    )
    .map_err(|e| format!("Failed reloading MCP server: {e}"))
}
