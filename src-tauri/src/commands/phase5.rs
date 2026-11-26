use std::time::Duration;

use rusqlite::{params, Connection};
use serde_json::{json, Value};
use tauri::State;
use uuid::Uuid;

use crate::db::{log_activity, now_iso, Database};
use crate::models::{
    AiConversation, AiMessage, AiOrchestratorInput, AiOrchestratorResponse, AiProviderView,
    AiTaskEntry, AiToolCall, RecordAiTaskInput, SaveAiMessageInput, UpdateAiProviderInput,
};

#[derive(Debug, Clone)]
struct AiProviderSecret {
    name: String,
    kind: String,
    base_url: String,
    model: String,
    api_key: String,
}

pub fn mask_api_key(key: &str) -> String {
    let trimmed = key.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    let chars: Vec<char> = trimmed.chars().collect();
    if chars.len() <= 8 {
        return "••••••••".to_string();
    }
    let prefix: String = chars[..4].iter().collect();
    let suffix: String = chars[chars.len() - 4..].iter().collect();
    format!("{prefix}••••{suffix}")
}

pub fn list_ai_providers_inner(conn: &Connection) -> Result<Vec<AiProviderView>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, name, kind, base_url, model, api_key, is_active, updated_at
             FROM ai_providers ORDER BY is_active DESC, name ASC",
        )
        .map_err(|e| format!("Failed to prepare AI providers query: {e}"))?;

    let rows = stmt
        .query_map([], |row| {
            let api_key: String = row.get(5)?;
            Ok(AiProviderView {
                id: row.get(0)?,
                name: row.get(1)?,
                kind: row.get(2)?,
                base_url: row.get(3)?,
                model: row.get(4)?,
                has_api_key: !api_key.trim().is_empty(),
                api_key_masked: mask_api_key(&api_key),
                is_active: row.get::<_, i64>(6)? != 0,
                updated_at: row.get(7)?,
            })
        })
        .map_err(|e| format!("Failed to query AI providers: {e}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Failed to read AI provider row: {e}"))
}

fn get_active_provider_secret(conn: &Connection) -> Result<AiProviderSecret, String> {
    conn.query_row(
        "SELECT name, kind, base_url, model, api_key FROM ai_providers WHERE is_active = 1 LIMIT 1",
        [],
        |row| {
            Ok(AiProviderSecret {
                name: row.get(0)?,
                kind: row.get(1)?,
                base_url: row.get(2)?,
                model: row.get(3)?,
                api_key: row.get(4)?,
            })
        },
    )
    .map_err(|_| "No active AI provider configured. Configure one in Settings -> AI Providers.".to_string())
}

fn get_provider_secret_by_id(conn: &Connection, id: &str) -> Result<AiProviderSecret, String> {
    conn.query_row(
        "SELECT name, kind, base_url, model, api_key FROM ai_providers WHERE id = ?1",
        params![id],
        |row| {
            Ok(AiProviderSecret {
                name: row.get(0)?,
                kind: row.get(1)?,
                base_url: row.get(2)?,
                model: row.get(3)?,
                api_key: row.get(4)?,
            })
        },
    )
    .map_err(|_| "AI provider not found.".to_string())
}

pub fn update_ai_provider_inner(
    conn: &Connection,
    input: UpdateAiProviderInput,
) -> Result<AiProviderView, String> {
    let base_url = input.base_url.trim().trim_end_matches('/').to_string();
    let model = input.model.trim().to_string();
    if base_url.is_empty() || (!base_url.starts_with("http://") && !base_url.starts_with("https://"))
    {
        return Err("Base URL must start with http:// or https://.".to_string());
    }
    if model.is_empty() {
        return Err("Model name cannot be empty.".to_string());
    }
    let now = now_iso();

    let changed = if input.clear_api_key {
        conn.execute(
            "UPDATE ai_providers SET base_url = ?1, model = ?2, api_key = '', updated_at = ?3 WHERE id = ?4",
            params![&base_url, &model, &now, &input.id],
        )
    } else if let Some(new_key) = input.api_key.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        conn.execute(
            "UPDATE ai_providers SET base_url = ?1, model = ?2, api_key = ?3, updated_at = ?4 WHERE id = ?5",
            params![&base_url, &model, new_key, &now, &input.id],
        )
    } else {
        conn.execute(
            "UPDATE ai_providers SET base_url = ?1, model = ?2, updated_at = ?3 WHERE id = ?4",
            params![&base_url, &model, &now, &input.id],
        )
    }
    .map_err(|e| format!("Failed to update AI provider: {e}"))?;

    if changed == 0 {
        return Err("AI provider not found.".to_string());
    }

    log_activity(conn, "Updated AI provider settings", "ai", &input.id)?;

    conn.query_row(
        "SELECT id, name, kind, base_url, model, api_key, is_active, updated_at FROM ai_providers WHERE id = ?1",
        params![&input.id],
        |row| {
            let api_key: String = row.get(5)?;
            Ok(AiProviderView {
                id: row.get(0)?,
                name: row.get(1)?,
                kind: row.get(2)?,
                base_url: row.get(3)?,
                model: row.get(4)?,
                has_api_key: !api_key.trim().is_empty(),
                api_key_masked: mask_api_key(&api_key),
                is_active: row.get::<_, i64>(6)? != 0,
                updated_at: row.get(7)?,
            })
        },
    )
    .map_err(|e| format!("Failed to reload AI provider: {e}"))
}

pub fn set_active_ai_provider_inner(
    conn: &Connection,
    id: &str,
) -> Result<Vec<AiProviderView>, String> {
    let exists: bool = conn
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM ai_providers WHERE id = ?1)",
            params![id],
            |row| row.get(0),
        )
        .map_err(|e| format!("Failed to verify AI provider: {e}"))?;
    if !exists {
        return Err("AI provider not found.".to_string());
    }
    let now = now_iso();
    conn.execute("UPDATE ai_providers SET is_active = 0", [])
        .map_err(|e| format!("Failed to deactivate providers: {e}"))?;
    conn.execute(
        "UPDATE ai_providers SET is_active = 1, updated_at = ?1 WHERE id = ?2",
        params![&now, id],
    )
    .map_err(|e| format!("Failed to activate provider: {e}"))?;
    log_activity(conn, "Switched active AI provider", "ai", id)?;
    list_ai_providers_inner(conn)
}

pub fn list_ai_conversations_inner(conn: &Connection) -> Result<Vec<AiConversation>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, title, created_at, updated_at FROM ai_conversations ORDER BY updated_at DESC",
        )
        .map_err(|e| format!("Failed to prepare conversations query: {e}"))?;
    let rows = stmt
        .query_map([], |row| {
            Ok(AiConversation {
                id: row.get(0)?,
                title: row.get(1)?,
                created_at: row.get(2)?,
                updated_at: row.get(3)?,
            })
        })
        .map_err(|e| format!("Failed to query conversations: {e}"))?;
    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Failed to read conversation row: {e}"))
}

pub fn create_ai_conversation_inner(
    conn: &Connection,
    title: &str,
) -> Result<AiConversation, String> {
    let clean = {
        let t = title.trim();
        if t.is_empty() {
            "New Conversation".to_string()
        } else {
            t.chars().take(100).collect()
        }
    };
    let id = format!("conv-{}", Uuid::new_v4());
    let now = now_iso();
    conn.execute(
        "INSERT INTO ai_conversations (id, title, created_at, updated_at) VALUES (?1, ?2, ?3, ?4)",
        params![&id, &clean, &now, &now],
    )
    .map_err(|e| format!("Failed to create conversation: {e}"))?;
    Ok(AiConversation {
        id,
        title: clean,
        created_at: now.clone(),
        updated_at: now,
    })
}

pub fn save_ai_message_inner(
    conn: &Connection,
    input: SaveAiMessageInput,
) -> Result<AiMessage, String> {
    let id = format!("msg-{}", Uuid::new_v4());
    let now = now_iso();
    let plan_json = serde_json::to_string(&input.plan)
        .map_err(|e| format!("Failed to serialize plan: {e}"))?;
    let tools_json = serde_json::to_string(&input.tool_calls)
        .map_err(|e| format!("Failed to serialize tool calls: {e}"))?;

    conn.execute(
        "INSERT INTO ai_messages (id, conversation_id, role, content, plan_json, tool_calls_json, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![
            &id,
            &input.conversation_id,
            &input.role,
            &input.content,
            &plan_json,
            &tools_json,
            &now
        ],
    )
    .map_err(|e| format!("Failed to save AI message: {e}"))?;

    let _ = conn.execute(
        "UPDATE ai_conversations SET updated_at = ?1 WHERE id = ?2",
        params![&now, &input.conversation_id],
    );

    Ok(AiMessage {
        id,
        conversation_id: input.conversation_id,
        role: input.role,
        content: input.content,
        plan: input.plan,
        tool_calls: input.tool_calls,
        created_at: now,
    })
}

pub fn list_ai_messages_inner(
    conn: &Connection,
    conversation_id: &str,
) -> Result<Vec<AiMessage>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, conversation_id, role, content, plan_json, tool_calls_json, created_at
             FROM ai_messages WHERE conversation_id = ?1 ORDER BY created_at ASC",
        )
        .map_err(|e| format!("Failed to prepare messages query: {e}"))?;

    let rows = stmt
        .query_map(params![conversation_id], |row| {
            let plan_json: String = row.get(4)?;
            let tools_json: String = row.get(5)?;
            Ok(AiMessage {
                id: row.get(0)?,
                conversation_id: row.get(1)?,
                role: row.get(2)?,
                content: row.get(3)?,
                plan: serde_json::from_str(&plan_json).unwrap_or_default(),
                tool_calls: serde_json::from_str(&tools_json).unwrap_or_default(),
                created_at: row.get(6)?,
            })
        })
        .map_err(|e| format!("Failed to query messages: {e}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Failed to read message row: {e}"))
}

pub fn parse_orchestrator_output(raw: &str) -> (String, Vec<String>, Vec<AiToolCall>) {
    let trimmed = raw.trim();
    let json_candidate = if let Some(start) = trimmed.find('{') {
        if let Some(end) = trimmed.rfind('}') {
            if end > start {
                &trimmed[start..=end]
            } else {
                trimmed
            }
        } else {
            trimmed
        }
    } else {
        trimmed
    };

    if let Ok(val) = serde_json::from_str::<Value>(json_candidate) {
        if val.is_object() {
            let reply = val
                .get("reply")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .to_string();

            let plan: Vec<String> = val
                .get("plan")
                .and_then(|v| v.as_array())
                .map(|arr| {
                    arr.iter()
                        .filter_map(|x| x.as_str().map(|s| s.trim().to_string()))
                        .filter(|s| !s.is_empty())
                        .collect()
                })
                .unwrap_or_default();

            let tool_calls: Vec<AiToolCall> = val
                .get("toolCalls")
                .and_then(|v| v.as_array())
                .map(|arr| {
                    arr.iter()
                        .filter_map(|item| {
                            let tool_name = item.get("toolName")?.as_str()?.trim().to_string();
                            if tool_name.is_empty() {
                                return None;
                            }
                            let args = item
                                .get("args")
                                .cloned()
                                .filter(|v| v.is_object())
                                .unwrap_or_else(|| json!({}));
                            let reason = item
                                .get("reason")
                                .and_then(|v| v.as_str())
                                .unwrap_or("Requested by orchestrator")
                                .to_string();
                            Some(AiToolCall {
                                id: format!("tc-{}", Uuid::new_v4()),
                                tool_name,
                                args,
                                reason,
                                status: "pending_approval".to_string(),
                                result_summary: None,
                            })
                        })
                        .collect()
                })
                .unwrap_or_default();

            if !reply.is_empty() || !plan.is_empty() || !tool_calls.is_empty() {
                return (
                    if reply.is_empty() {
                        "I've prepared a plan and tool request for your review.".to_string()
                    } else {
                        reply
                    },
                    plan,
                    tool_calls,
                );
            }
        }
    }

    (trimmed.to_string(), Vec::new(), Vec::new())
}

async fn invoke_provider_completion(
    provider: &AiProviderSecret,
    system_prompt: &str,
    history: &[crate::models::AiHistoryMessage],
) -> Result<String, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(45))
        .build()
        .map_err(|e| format!("Failed to build HTTP client: {e}"))?;

    match provider.kind.as_str() {
        "ollama" => {
            let mut messages = vec![json!({ "role": "system", "content": system_prompt })];
            for msg in history {
                messages.push(json!({ "role": msg.role, "content": msg.content }));
            }
            let url = format!("{}/api/chat", provider.base_url.trim_end_matches('/'));
            let res = client
                .post(&url)
                .json(&json!({
                    "model": provider.model,
                    "messages": messages,
                    "stream": false
                }))
                .send()
                .await
                .map_err(|e| format!("Could not reach Ollama at {}: {e}", provider.base_url))?;
            if !res.status().is_success() {
                let status = res.status();
                let body = res.text().await.unwrap_or_default();
                return Err(format!("Ollama error ({status}): {body}"));
            }
            let body: Value = res
                .json()
                .await
                .map_err(|e| format!("Invalid JSON from Ollama: {e}"))?;
            body["message"]["content"]
                .as_str()
                .map(|s| s.to_string())
                .ok_or_else(|| "Unexpected Ollama response format.".to_string())
        }
        "gemini" => {
            if provider.api_key.trim().is_empty() {
                return Err(
                    "Gemini API key is not configured. Add it in Settings -> AI Providers."
                        .to_string(),
                );
            }
            let url = format!(
                "{}/models/{}:generateContent?key={}",
                provider.base_url.trim_end_matches('/'),
                provider.model,
                provider.api_key.trim()
            );
            let contents: Vec<Value> = history
                .iter()
                .map(|m| {
                    let role = if m.role == "assistant" { "model" } else { "user" };
                    json!({ "role": role, "parts": [{ "text": m.content }] })
                })
                .collect();
            let res = client
                .post(&url)
                .json(&json!({
                    "system_instruction": { "parts": [{ "text": system_prompt }] },
                    "contents": contents
                }))
                .send()
                .await
                .map_err(|e| format!("Gemini request failed: {e}"))?;
            if !res.status().is_success() {
                let status = res.status();
                let body = res.text().await.unwrap_or_default();
                return Err(format!("Gemini API error ({status}): {body}"));
            }
            let body: Value = res
                .json()
                .await
                .map_err(|e| format!("Invalid JSON from Gemini: {e}"))?;
            body["candidates"][0]["content"]["parts"][0]["text"]
                .as_str()
                .map(|s| s.to_string())
                .ok_or_else(|| "Unexpected Gemini response format.".to_string())
        }
        "openai" => {
            if provider.api_key.trim().is_empty() {
                return Err(
                    "OpenAI-compatible API key is not configured. Add it in Settings -> AI Providers."
                        .to_string(),
                );
            }
            let mut messages = vec![json!({ "role": "system", "content": system_prompt })];
            for msg in history {
                messages.push(json!({ "role": msg.role, "content": msg.content }));
            }
            let url = format!("{}/chat/completions", provider.base_url.trim_end_matches('/'));
            let res = client
                .post(&url)
                .bearer_auth(provider.api_key.trim())
                .json(&json!({
                    "model": provider.model,
                    "messages": messages
                }))
                .send()
                .await
                .map_err(|e| format!("OpenAI-compatible request failed: {e}"))?;
            if !res.status().is_success() {
                let status = res.status();
                let body = res.text().await.unwrap_or_default();
                return Err(format!("OpenAI-compatible API error ({status}): {body}"));
            }
            let body: Value = res
                .json()
                .await
                .map_err(|e| format!("Invalid JSON from OpenAI-compatible API: {e}"))?;
            body["choices"][0]["message"]["content"]
                .as_str()
                .map(|s| s.to_string())
                .ok_or_else(|| "Unexpected OpenAI-compatible response format.".to_string())
        }
        "anthropic" => {
            if provider.api_key.trim().is_empty() {
                return Err(
                    "Anthropic API key is not configured. Add it in Settings -> AI Providers."
                        .to_string(),
                );
            }
            let messages: Vec<Value> = history
                .iter()
                .map(|m| {
                    let role = if m.role == "assistant" {
                        "assistant"
                    } else {
                        "user"
                    };
                    json!({ "role": role, "content": m.content })
                })
                .collect();
            let url = format!("{}/messages", provider.base_url.trim_end_matches('/'));
            let res = client
                .post(&url)
                .header("x-api-key", provider.api_key.trim())
                .header("anthropic-version", "2023-06-01")
                .json(&json!({
                    "model": provider.model,
                    "max_tokens": 1024,
                    "system": system_prompt,
                    "messages": messages
                }))
                .send()
                .await
                .map_err(|e| format!("Anthropic request failed: {e}"))?;
            if !res.status().is_success() {
                let status = res.status();
                let body = res.text().await.unwrap_or_default();
                return Err(format!("Anthropic API error ({status}): {body}"));
            }
            let body: Value = res
                .json()
                .await
                .map_err(|e| format!("Invalid JSON from Anthropic: {e}"))?;
            body["content"][0]["text"]
                .as_str()
                .map(|s| s.to_string())
                .ok_or_else(|| "Unexpected Anthropic response format.".to_string())
        }
        other => Err(format!("Unsupported AI provider kind: {other}")),
    }
}

#[tauri::command]
pub fn list_ai_providers(db: State<'_, Database>) -> Result<Vec<AiProviderView>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    list_ai_providers_inner(&conn)
}

#[tauri::command]
pub fn update_ai_provider(
    db: State<'_, Database>,
    input: UpdateAiProviderInput,
) -> Result<AiProviderView, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    update_ai_provider_inner(&conn, input)
}

#[tauri::command]
pub fn set_active_ai_provider(
    db: State<'_, Database>,
    id: String,
) -> Result<Vec<AiProviderView>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    set_active_ai_provider_inner(&conn, &id)
}

#[tauri::command]
pub async fn test_ai_provider(
    db: State<'_, Database>,
    id: String,
) -> Result<String, String> {
    let provider = {
        let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        get_provider_secret_by_id(&conn, &id)?
    };
    let ping = vec![crate::models::AiHistoryMessage {
        role: "user".to_string(),
        content: "Reply with the single word OK.".to_string(),
    }];
    let text = invoke_provider_completion(&provider, "Respond concisely.", &ping).await?;
    Ok(format!(
        "Connected to {} ({}): {}",
        provider.name,
        provider.model,
        text.trim().chars().take(60).collect::<String>()
    ))
}

#[tauri::command]
pub fn list_ai_conversations(db: State<'_, Database>) -> Result<Vec<AiConversation>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    list_ai_conversations_inner(&conn)
}

#[tauri::command]
pub fn create_ai_conversation(
    db: State<'_, Database>,
    title: String,
) -> Result<AiConversation, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    create_ai_conversation_inner(&conn, &title)
}

#[tauri::command]
pub fn delete_ai_conversation(db: State<'_, Database>, id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    conn.execute("DELETE FROM ai_conversations WHERE id = ?1", params![id])
        .map_err(|e| format!("Failed to delete conversation: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn list_ai_messages(
    db: State<'_, Database>,
    conversation_id: String,
) -> Result<Vec<AiMessage>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    list_ai_messages_inner(&conn, &conversation_id)
}

#[tauri::command]
pub fn save_ai_message(
    db: State<'_, Database>,
    input: SaveAiMessageInput,
) -> Result<AiMessage, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    save_ai_message_inner(&conn, input)
}

#[tauri::command]
pub fn update_ai_message_tools(
    db: State<'_, Database>,
    message_id: String,
    tool_calls: Vec<AiToolCall>,
) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let json = serde_json::to_string(&tool_calls)
        .map_err(|e| format!("Failed to serialize tool calls: {e}"))?;
    conn.execute(
        "UPDATE ai_messages SET tool_calls_json = ?1 WHERE id = ?2",
        params![json, message_id],
    )
    .map_err(|e| format!("Failed to update message tools: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn list_ai_tasks(
    db: State<'_, Database>,
    limit: Option<usize>,
) -> Result<Vec<AiTaskEntry>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let capped = limit.unwrap_or(100).clamp(1, 300) as i64;
    let mut stmt = conn
        .prepare(
            "SELECT id, conversation_id, tool_name, args_json, status, result_summary, created_at
             FROM ai_tasks ORDER BY created_at DESC LIMIT ?1",
        )
        .map_err(|e| format!("Failed to prepare AI tasks query: {e}"))?;
    let rows = stmt
        .query_map(params![capped], |row| {
            Ok(AiTaskEntry {
                id: row.get(0)?,
                conversation_id: row.get(1)?,
                tool_name: row.get(2)?,
                args_json: row.get(3)?,
                status: row.get(4)?,
                result_summary: row.get(5)?,
                created_at: row.get(6)?,
            })
        })
        .map_err(|e| format!("Failed to query AI tasks: {e}"))?;
    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Failed to read AI task row: {e}"))
}

#[tauri::command]
pub fn record_ai_task(
    db: State<'_, Database>,
    input: RecordAiTaskInput,
) -> Result<AiTaskEntry, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    let id = format!("ait-{}", Uuid::new_v4());
    let now = now_iso();
    conn.execute(
        "INSERT INTO ai_tasks (id, conversation_id, tool_name, args_json, status, result_summary, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![
            &id,
            &input.conversation_id,
            &input.tool_name,
            &input.args_json,
            &input.status,
            &input.result_summary,
            &now
        ],
    )
    .map_err(|e| format!("Failed to record AI task: {e}"))?;

    log_activity(
        &conn,
        &format!("AI tool {}", input.status),
        "ai",
        &format!("{}: {}", input.tool_name, input.result_summary),
    )?;

    Ok(AiTaskEntry {
        id,
        conversation_id: input.conversation_id,
        tool_name: input.tool_name,
        args_json: input.args_json,
        status: input.status,
        result_summary: input.result_summary,
        created_at: now,
    })
}

#[tauri::command]
pub async fn ai_orchestrator_turn(
    db: State<'_, Database>,
    input: AiOrchestratorInput,
) -> Result<AiOrchestratorResponse, String> {
    let provider = {
        let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
        get_active_provider_secret(&conn)?
    };

    let profile_block = input
        .profile_prompt
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|p| format!("\nActive Agent Profile Instructions:\n{p}\n"))
        .unwrap_or_default();

    let system_prompt = format!(
        "You are FlowDeck's personal desktop orchestrator agent. You help the user plan tasks and use approved FlowDeck tools.{profile_block}\n\
Always respond ONLY with valid JSON matching this exact schema:\n\
{{\n\
  \"reply\": \"concise explanation for the user\",\n\
  \"plan\": [\"step 1\", \"step 2\"],\n\
  \"toolCalls\": [\n\
    {{ \"toolName\": \"tool_name\", \"args\": {{}}, \"reason\": \"why this tool is needed\" }}\n\
  ]\n\
}}\n\
If no tool is needed, return an empty \"toolCalls\": [] array. Only use tool names listed below:\n\n{}",
        input.tools_prompt
    );

    let raw = invoke_provider_completion(&provider, &system_prompt, &input.history).await?;
    let (reply, plan, tool_calls) = parse_orchestrator_output(&raw);

    Ok(AiOrchestratorResponse {
        reply,
        plan,
        tool_calls,
        provider_name: provider.name,
        model: provider.model,
    })
}
