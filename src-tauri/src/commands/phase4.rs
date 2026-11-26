use std::path::Path;
use std::process::Command;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

use rusqlite::{params, Connection, OptionalExtension};
use tauri::State;
use uuid::Uuid;

use crate::db::{log_activity, now_iso, Database};
use crate::models::{
    CommandOutput, CreateWorkflowInput, RecordWorkflowRunInput, UpdateWorkflowInput, Workflow,
    WorkflowRun, WorkflowStep, WorkflowStepLog,
};

const VALID_RUN_STATUSES: &[&str] = &["completed", "failed", "cancelled"];

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

fn validate_steps(steps: &[WorkflowStep]) -> Result<(), String> {
    if steps.is_empty() {
        return Err("A workflow must contain at least one step.".to_string());
    }
    for step in steps {
        if step.action_type.trim().is_empty() {
            return Err("Each workflow step must specify an action type.".to_string());
        }
        if !step.params.is_object() {
            return Err("Each workflow step params must be an object.".to_string());
        }
    }
    Ok(())
}

pub fn list_workflows_inner(conn: &Connection) -> Result<Vec<Workflow>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, workspace_id, name, description, favorite, steps_json, run_count, last_run_at, created_at, updated_at
             FROM workflows ORDER BY favorite DESC, updated_at DESC",
        )
        .map_err(|e| format!("Failed to prepare workflows query: {e}"))?;

    let rows = stmt
        .query_map([], |row| {
            let steps_json: String = row.get(5)?;
            let steps: Vec<WorkflowStep> = serde_json::from_str(&steps_json).unwrap_or_default();
            Ok(Workflow {
                id: row.get(0)?,
                workspace_id: row.get(1)?,
                name: row.get(2)?,
                description: row.get(3)?,
                favorite: row.get::<_, i64>(4)? != 0,
                steps,
                run_count: row.get(6)?,
                last_run_at: row.get(7)?,
                created_at: row.get(8)?,
                updated_at: row.get(9)?,
            })
        })
        .map_err(|e| format!("Failed to query workflows: {e}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Failed to read workflow row: {e}"))
}

pub fn create_workflow_inner(
    conn: &Connection,
    input: CreateWorkflowInput,
) -> Result<Workflow, String> {
    let name = input.name.trim().to_string();
    if name.is_empty() || name.len() > 100 {
        return Err("Workflow name must be between 1 and 100 characters.".to_string());
    }
    validate_steps(&input.steps)?;

    let id = format!("wf-{}", Uuid::new_v4());
    let now = now_iso();
    let description = input.description.trim().to_string();
    let fav_i = if input.favorite { 1 } else { 0 };
    let steps_json = serde_json::to_string(&input.steps)
        .map_err(|e| format!("Failed to serialize workflow steps: {e}"))?;

    conn.execute(
        "INSERT INTO workflows (id, workspace_id, name, description, favorite, steps_json, run_count, last_run_at, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0, NULL, ?7, ?8)",
        params![
            &id,
            &input.workspace_id,
            &name,
            &description,
            fav_i,
            &steps_json,
            &now,
            &now
        ],
    )
    .map_err(|e| format!("Failed to create workflow: {e}"))?;

    log_activity(conn, "Created workflow", "workflows", &name)?;

    Ok(Workflow {
        id,
        workspace_id: input.workspace_id,
        name,
        description,
        favorite: input.favorite,
        steps: input.steps,
        run_count: 0,
        last_run_at: None,
        created_at: now.clone(),
        updated_at: now,
    })
}

pub fn update_workflow_inner(
    conn: &Connection,
    input: UpdateWorkflowInput,
) -> Result<Workflow, String> {
    let name = input.name.trim().to_string();
    if name.is_empty() || name.len() > 100 {
        return Err("Workflow name must be between 1 and 100 characters.".to_string());
    }
    validate_steps(&input.steps)?;

    let now = now_iso();
    let description = input.description.trim().to_string();
    let fav_i = if input.favorite { 1 } else { 0 };
    let steps_json = serde_json::to_string(&input.steps)
        .map_err(|e| format!("Failed to serialize workflow steps: {e}"))?;

    let changed = conn
        .execute(
            "UPDATE workflows SET workspace_id = ?1, name = ?2, description = ?3, favorite = ?4, steps_json = ?5, updated_at = ?6
             WHERE id = ?7",
            params![
                &input.workspace_id,
                &name,
                &description,
                fav_i,
                &steps_json,
                &now,
                &input.id
            ],
        )
        .map_err(|e| format!("Failed to update workflow: {e}"))?;

    if changed == 0 {
        return Err("Workflow not found.".to_string());
    }

    conn.query_row(
        "SELECT id, workspace_id, name, description, favorite, steps_json, run_count, last_run_at, created_at, updated_at
         FROM workflows WHERE id = ?1",
        params![&input.id],
        |row| {
            let sj: String = row.get(5)?;
            let steps: Vec<WorkflowStep> = serde_json::from_str(&sj).unwrap_or_default();
            Ok(Workflow {
                id: row.get(0)?,
                workspace_id: row.get(1)?,
                name: row.get(2)?,
                description: row.get(3)?,
                favorite: row.get::<_, i64>(4)? != 0,
                steps,
                run_count: row.get(6)?,
                last_run_at: row.get(7)?,
                created_at: row.get(8)?,
                updated_at: row.get(9)?,
            })
        },
    )
    .map_err(|e| format!("Failed to load updated workflow: {e}"))
}

pub fn duplicate_workflow_inner(conn: &Connection, id: &str) -> Result<Workflow, String> {
    let original: Workflow = conn
        .query_row(
            "SELECT id, workspace_id, name, description, favorite, steps_json, run_count, last_run_at, created_at, updated_at
             FROM workflows WHERE id = ?1",
            params![id],
            |row| {
                let sj: String = row.get(5)?;
                let steps: Vec<WorkflowStep> = serde_json::from_str(&sj).unwrap_or_default();
                Ok(Workflow {
                    id: row.get(0)?,
                    workspace_id: row.get(1)?,
                    name: row.get(2)?,
                    description: row.get(3)?,
                    favorite: row.get::<_, i64>(4)? != 0,
                    steps,
                    run_count: row.get(6)?,
                    last_run_at: row.get(7)?,
                    created_at: row.get(8)?,
                    updated_at: row.get(9)?,
                })
            },
        )
        .map_err(|_| "Workflow not found.".to_string())?;

    create_workflow_inner(
        conn,
        CreateWorkflowInput {
            workspace_id: original.workspace_id,
            name: format!("{} (Copy)", original.name),
            description: original.description,
            favorite: false,
            steps: original.steps,
        },
    )
}

pub fn delete_workflow_inner(conn: &Connection, id: &str) -> Result<(), String> {
    let name: Option<String> = conn
        .query_row(
            "SELECT name FROM workflows WHERE id = ?1",
            params![id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| format!("Failed to find workflow: {e}"))?;
    let Some(wf_name) = name else {
        return Err("Workflow not found.".to_string());
    };
    conn.execute("DELETE FROM workflows WHERE id = ?1", params![id])
        .map_err(|e| format!("Failed to delete workflow: {e}"))?;
    log_activity(conn, "Deleted workflow", "workflows", &wf_name)?;
    Ok(())
}

pub fn record_workflow_run_inner(
    conn: &Connection,
    input: RecordWorkflowRunInput,
) -> Result<WorkflowRun, String> {
    if !VALID_RUN_STATUSES.contains(&input.status.as_str()) {
        return Err(format!("Unsupported run status: {}", input.status));
    }
    let id = format!("wfr-{}", Uuid::new_v4());
    let step_logs_json = serde_json::to_string(&input.step_logs)
        .map_err(|e| format!("Failed to serialize workflow step logs: {e}"))?;

    conn.execute(
        "INSERT INTO workflow_runs (id, workflow_id, workflow_name, status, started_at, finished_at, duration_ms, error, step_logs_json)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        params![
            &id,
            &input.workflow_id,
            &input.workflow_name,
            &input.status,
            &input.started_at,
            &input.finished_at,
            input.duration_ms,
            &input.error,
            &step_logs_json
        ],
    )
    .map_err(|e| format!("Failed to record workflow run: {e}"))?;

    let _ = conn.execute(
        "UPDATE workflows SET run_count = run_count + 1, last_run_at = ?1 WHERE id = ?2",
        params![&input.finished_at, &input.workflow_id],
    );

    log_activity(
        conn,
        &format!("Workflow {}", input.status),
        "workflows",
        &format!("{} ({} ms)", input.workflow_name, input.duration_ms),
    )?;

    Ok(WorkflowRun {
        id,
        workflow_id: input.workflow_id,
        workflow_name: input.workflow_name,
        status: input.status,
        started_at: input.started_at,
        finished_at: input.finished_at,
        duration_ms: input.duration_ms,
        error: input.error,
        step_logs: input.step_logs,
    })
}

pub fn list_workflow_runs_inner(
    conn: &Connection,
    workflow_id: Option<&str>,
    limit: usize,
) -> Result<Vec<WorkflowRun>, String> {
    let capped = limit.clamp(1, 200) as i64;
    let map_row = |row: &rusqlite::Row<'_>| {
        let logs_json: String = row.get(8)?;
        let step_logs: Vec<WorkflowStepLog> = serde_json::from_str(&logs_json).unwrap_or_default();
        Ok(WorkflowRun {
            id: row.get(0)?,
            workflow_id: row.get(1)?,
            workflow_name: row.get(2)?,
            status: row.get(3)?,
            started_at: row.get(4)?,
            finished_at: row.get(5)?,
            duration_ms: row.get(6)?,
            error: row.get(7)?,
            step_logs,
        })
    };

    if let Some(wf_id) = workflow_id {
        let mut stmt = conn
            .prepare(
                "SELECT id, workflow_id, workflow_name, status, started_at, finished_at, duration_ms, error, step_logs_json
                 FROM workflow_runs WHERE workflow_id = ?1 ORDER BY started_at DESC LIMIT ?2",
            )
            .map_err(|e| format!("Failed to prepare workflow runs query: {e}"))?;
        let rows = stmt
            .query_map(params![wf_id, capped], map_row)
            .map_err(|e| format!("Failed to query workflow runs: {e}"))?;
        rows.collect::<Result<Vec<_>, _>>()
            .map_err(|e| format!("Failed to read workflow run row: {e}"))
    } else {
        let mut stmt = conn
            .prepare(
                "SELECT id, workflow_id, workflow_name, status, started_at, finished_at, duration_ms, error, step_logs_json
                 FROM workflow_runs ORDER BY started_at DESC LIMIT ?1",
            )
            .map_err(|e| format!("Failed to prepare workflow runs query: {e}"))?;
        let rows = stmt
            .query_map(params![capped], map_row)
            .map_err(|e| format!("Failed to query workflow runs: {e}"))?;
        rows.collect::<Result<Vec<_>, _>>()
            .map_err(|e| format!("Failed to read workflow run row: {e}"))
    }
}

#[tauri::command]
pub fn list_workflows(db: State<'_, Database>) -> Result<Vec<Workflow>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    list_workflows_inner(&conn)
}

#[tauri::command]
pub fn create_workflow(
    db: State<'_, Database>,
    input: CreateWorkflowInput,
) -> Result<Workflow, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    create_workflow_inner(&conn, input)
}

#[tauri::command]
pub fn update_workflow(
    db: State<'_, Database>,
    input: UpdateWorkflowInput,
) -> Result<Workflow, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    update_workflow_inner(&conn, input)
}

#[tauri::command]
pub fn duplicate_workflow(db: State<'_, Database>, id: String) -> Result<Workflow, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    duplicate_workflow_inner(&conn, &id)
}

#[tauri::command]
pub fn delete_workflow(db: State<'_, Database>, id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    delete_workflow_inner(&conn, &id)
}

#[tauri::command]
pub fn record_workflow_run(
    db: State<'_, Database>,
    input: RecordWorkflowRunInput,
) -> Result<WorkflowRun, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    record_workflow_run_inner(&conn, input)
}

#[tauri::command]
pub fn list_workflow_runs(
    db: State<'_, Database>,
    workflow_id: Option<String>,
    limit: Option<usize>,
) -> Result<Vec<WorkflowRun>, String> {
    let conn = db.conn.lock().map_err(|_| "Database lock poisoned".to_string())?;
    list_workflow_runs_inner(&conn, workflow_id.as_deref(), limit.unwrap_or(50))
}

#[tauri::command]
pub fn run_approved_command(
    db: State<'_, Database>,
    command: String,
    working_dir: Option<String>,
) -> Result<CommandOutput, String> {
    let trimmed = command.trim();
    if trimmed.is_empty() {
        return Err("Command cannot be empty.".to_string());
    }

    let mut cmd = Command::new("powershell");
    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW);
    cmd.args(["-NoProfile", "-Command", trimmed]);

    if let Some(dir) = working_dir.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        if !Path::new(dir).is_dir() {
            return Err(format!("Working directory does not exist: {dir}"));
        }
        cmd.current_dir(dir);
    }

    let output = cmd
        .output()
        .map_err(|e| format!("Failed to execute command: {e}"))?;

    let exit_code = output.status.code().unwrap_or(-1);
    let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();

    if let Ok(conn) = db.conn.lock() {
        let _ = log_activity(
            &conn,
            "Executed workflow command",
            "workflows",
            &format!("exit={exit_code}: {trimmed}"),
        );
    }

    Ok(CommandOutput {
        exit_code,
        stdout,
        stderr,
    })
}
