use std::path::PathBuf;
use std::sync::Mutex;

use chrono::Utc;
use rusqlite::{params, Connection};
use uuid::Uuid;

use crate::models::{default_dashboard_widgets, AppSettings};

pub struct Database {
    pub conn: Mutex<Connection>,
    pub path: Option<PathBuf>,
}

impl Database {
    pub fn open(path: PathBuf) -> Result<Self, String> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create app data directory: {e}"))?;
        }
        let conn = Connection::open(&path)
            .map_err(|e| format!("Failed to open SQLite database: {e}"))?;
        conn.execute_batch("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;")
            .map_err(|e| format!("Failed to configure SQLite pragmas: {e}"))?;
        run_migrations(&conn)?;
        Ok(Self {
            conn: Mutex::new(conn),
            path: Some(path),
        })
    }

    #[cfg(test)]
    pub fn open_in_memory() -> Result<Self, String> {
        let conn = Connection::open_in_memory()
            .map_err(|e| format!("Failed to open in-memory SQLite database: {e}"))?;
        conn.execute_batch("PRAGMA foreign_keys = ON;")
            .map_err(|e| format!("Failed to configure SQLite pragmas: {e}"))?;
        run_migrations(&conn)?;
        Ok(Self {
            conn: Mutex::new(conn),
            path: None,
        })
    }
}

pub fn now_iso() -> String {
    Utc::now().to_rfc3339()
}

pub fn log_activity(
    conn: &Connection,
    action: &str,
    category: &str,
    details: &str,
) -> Result<(), String> {
    let id = Uuid::new_v4().to_string();
    let now = now_iso();
    conn.execute(
        "INSERT INTO activity_history (id, action, category, details, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5)",
        params![id, action, category, details, now],
    )
    .map_err(|e| format!("Failed to record activity: {e}"))?;
    Ok(())
}

fn run_migrations(conn: &Connection) -> Result<(), String> {
    conn.execute(
        "CREATE TABLE IF NOT EXISTS schema_migrations (
            version INTEGER PRIMARY KEY,
            applied_at TEXT NOT NULL
        )",
        [],
    )
    .map_err(|e| format!("Failed to create schema_migrations table: {e}"))?;

    let applied: bool = conn
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version = 1)",
            [],
            |row| row.get(0),
        )
        .map_err(|e| format!("Failed to check migration 1: {e}"))?;

    if !applied {
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS workspaces (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                color TEXT NOT NULL DEFAULT 'sky',
                is_default INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS workspace_layouts (
                workspace_id TEXT PRIMARY KEY,
                widgets_json TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS ideas (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                category TEXT NOT NULL DEFAULT 'General',
                status TEXT NOT NULL DEFAULT 'idea',
                is_dev_task INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS activity_history (
                id TEXT PRIMARY KEY,
                action TEXT NOT NULL,
                category TEXT NOT NULL,
                details TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_ideas_status ON ideas(status);
            CREATE INDEX IF NOT EXISTS idx_activity_created_at ON activity_history(created_at DESC);",
        )
        .map_err(|e| format!("Failed to apply migration 1: {e}"))?;

        let now = now_iso();
        conn.execute(
            "INSERT OR IGNORE INTO workspaces (id, name, description, color, is_default, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                "ws-personal",
                "Personal",
                "Everyday personal tools, quick notes, and ideas.",
                "sky",
                1,
                &now,
                &now
            ],
        )
        .map_err(|e| format!("Failed to seed Personal workspace: {e}"))?;

        conn.execute(
            "INSERT OR IGNORE INTO workspaces (id, name, description, color, is_default, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                "ws-development",
                "Development",
                "Coding projects, utilities, and module experiments.",
                "emerald",
                0,
                &now,
                &now
            ],
        )
        .map_err(|e| format!("Failed to seed Development workspace: {e}"))?;

        let default_widgets_json = serde_json::to_string(&default_dashboard_widgets())
            .map_err(|e| format!("Failed to serialize default layout: {e}"))?;

        for ws_id in ["ws-personal", "ws-development"] {
            conn.execute(
                "INSERT OR IGNORE INTO workspace_layouts (workspace_id, widgets_json, updated_at)
                 VALUES (?1, ?2, ?3)",
                params![ws_id, &default_widgets_json, &now],
            )
            .map_err(|e| format!("Failed to seed workspace layout: {e}"))?;
        }

        let default_settings_json = serde_json::to_string(&AppSettings::default())
            .map_err(|e| format!("Failed to serialize default settings: {e}"))?;
        conn.execute(
            "INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES ('app_settings', ?1, ?2)",
            params![default_settings_json, &now],
        )
        .map_err(|e| format!("Failed to seed default settings: {e}"))?;

        log_activity(
            conn,
            "Initialized local database",
            "system",
            "Created FlowDeck SQLite schema (migration v1).",
        )?;

        conn.execute(
            "INSERT INTO schema_migrations (version, applied_at) VALUES (1, ?1)",
            params![now],
        )
        .map_err(|e| format!("Failed to record migration 1: {e}"))?;
    }

    let applied_v2: bool = conn
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version = 2)",
            [],
            |row| row.get(0),
        )
        .map_err(|e| format!("Failed to check migration 2: {e}"))?;

    if !applied_v2 {
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS modules (
                id TEXT PRIMARY KEY,
                enabled INTEGER NOT NULL DEFAULT 1,
                pinned_sidebar INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS module_settings (
                module_id TEXT PRIMARY KEY,
                settings_json TEXT NOT NULL DEFAULT '{}',
                updated_at TEXT NOT NULL
            );",
        )
        .map_err(|e| format!("Failed to apply migration 2: {e}"))?;

        let now = now_iso();
        log_activity(
            conn,
            "Applied database migration v2",
            "system",
            "Added modules and module_settings tables.",
        )?;

        conn.execute(
            "INSERT INTO schema_migrations (version, applied_at) VALUES (2, ?1)",
            params![now],
        )
        .map_err(|e| format!("Failed to record migration 2: {e}"))?;
    }

    let applied_v3: bool = conn
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version = 3)",
            [],
            |row| row.get(0),
        )
        .map_err(|e| format!("Failed to check migration 3: {e}"))?;

    if !applied_v3 {
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS launcher_items (
                id TEXT PRIMARY KEY,
                workspace_id TEXT NOT NULL DEFAULT 'all',
                name TEXT NOT NULL,
                kind TEXT NOT NULL,
                target TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'General',
                pinned INTEGER NOT NULL DEFAULT 0,
                launch_count INTEGER NOT NULL DEFAULT 0,
                last_launched_at TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS notes (
                id TEXT PRIMARY KEY,
                workspace_id TEXT NOT NULL DEFAULT 'ws-personal',
                title TEXT NOT NULL,
                content TEXT NOT NULL DEFAULT '',
                tags_json TEXT NOT NULL DEFAULT '[]',
                pinned INTEGER NOT NULL DEFAULT 0,
                linked_idea_id TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS session_snapshots (
                id TEXT PRIMARY KEY,
                workspace_id TEXT NOT NULL DEFAULT 'ws-personal',
                name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                targets_json TEXT NOT NULL DEFAULT '[]',
                created_at TEXT NOT NULL,
                last_restored_at TEXT
            );

            CREATE INDEX IF NOT EXISTS idx_launcher_pinned ON launcher_items(pinned DESC, launch_count DESC);
            CREATE INDEX IF NOT EXISTS idx_notes_updated ON notes(pinned DESC, updated_at DESC);",
        )
        .map_err(|e| format!("Failed to apply migration 3: {e}"))?;

        let now = now_iso();
        log_activity(
            conn,
            "Applied database migration v3",
            "system",
            "Added launcher_items, notes, and session_snapshots tables.",
        )?;

        conn.execute(
            "INSERT INTO schema_migrations (version, applied_at) VALUES (3, ?1)",
            params![now],
        )
        .map_err(|e| format!("Failed to record migration 3: {e}"))?;
    }

    let applied_v4: bool = conn
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version = 4)",
            [],
            |row| row.get(0),
        )
        .map_err(|e| format!("Failed to check migration 4: {e}"))?;

    if !applied_v4 {
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS workflows (
                id TEXT PRIMARY KEY,
                workspace_id TEXT NOT NULL DEFAULT 'all',
                name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                favorite INTEGER NOT NULL DEFAULT 0,
                steps_json TEXT NOT NULL DEFAULT '[]',
                run_count INTEGER NOT NULL DEFAULT 0,
                last_run_at TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS workflow_runs (
                id TEXT PRIMARY KEY,
                workflow_id TEXT NOT NULL,
                workflow_name TEXT NOT NULL,
                status TEXT NOT NULL,
                started_at TEXT NOT NULL,
                finished_at TEXT NOT NULL,
                duration_ms INTEGER NOT NULL DEFAULT 0,
                error TEXT,
                step_logs_json TEXT NOT NULL DEFAULT '[]'
            );

            CREATE INDEX IF NOT EXISTS idx_workflows_fav ON workflows(favorite DESC, updated_at DESC);
            CREATE INDEX IF NOT EXISTS idx_workflow_runs_started ON workflow_runs(started_at DESC);",
        )
        .map_err(|e| format!("Failed to apply migration 4: {e}"))?;

        let now = now_iso();
        log_activity(
            conn,
            "Applied database migration v4",
            "system",
            "Added workflows and workflow_runs tables.",
        )?;

        conn.execute(
            "INSERT INTO schema_migrations (version, applied_at) VALUES (4, ?1)",
            params![now],
        )
        .map_err(|e| format!("Failed to record migration 4: {e}"))?;
    }

    let applied_v5: bool = conn
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version = 5)",
            [],
            |row| row.get(0),
        )
        .map_err(|e| format!("Failed to check migration 5: {e}"))?;

    if !applied_v5 {
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS ai_providers (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                kind TEXT NOT NULL,
                base_url TEXT NOT NULL,
                model TEXT NOT NULL,
                api_key TEXT NOT NULL DEFAULT '',
                is_active INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS ai_conversations (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS ai_messages (
                id TEXT PRIMARY KEY,
                conversation_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                plan_json TEXT NOT NULL DEFAULT '[]',
                tool_calls_json TEXT NOT NULL DEFAULT '[]',
                created_at TEXT NOT NULL,
                FOREIGN KEY (conversation_id) REFERENCES ai_conversations(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS ai_tasks (
                id TEXT PRIMARY KEY,
                conversation_id TEXT NOT NULL,
                tool_name TEXT NOT NULL,
                args_json TEXT NOT NULL DEFAULT '{}',
                status TEXT NOT NULL,
                result_summary TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_ai_messages_conv ON ai_messages(conversation_id, created_at ASC);
            CREATE INDEX IF NOT EXISTS idx_ai_tasks_created ON ai_tasks(created_at DESC);",
        )
        .map_err(|e| format!("Failed to apply migration 5: {e}"))?;

        let now = now_iso();
        let seed_providers = [
            (
                "provider-ollama",
                "Ollama (Local)",
                "ollama",
                "http://localhost:11434",
                "llama3.2",
                1,
            ),
            (
                "provider-gemini",
                "Google Gemini",
                "gemini",
                "https://generativelanguage.googleapis.com/v1beta",
                "gemini-2.5-flash",
                0,
            ),
            (
                "provider-openai",
                "OpenAI-Compatible",
                "openai",
                "https://api.openai.com/v1",
                "gpt-4o-mini",
                0,
            ),
            (
                "provider-anthropic",
                "Anthropic Claude",
                "anthropic",
                "https://api.anthropic.com/v1",
                "claude-sonnet-4-20250514",
                0,
            ),
        ];

        for (id, name, kind, base_url, model, is_active) in seed_providers {
            conn.execute(
                "INSERT OR IGNORE INTO ai_providers (id, name, kind, base_url, model, api_key, is_active, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, '', ?6, ?7)",
                params![id, name, kind, base_url, model, is_active, &now],
            )
            .map_err(|e| format!("Failed to seed AI provider {id}: {e}"))?;
        }

        log_activity(
            conn,
            "Applied database migration v5",
            "system",
            "Added AI provider, conversation, message, and task history tables.",
        )?;

        conn.execute(
            "INSERT INTO schema_migrations (version, applied_at) VALUES (5, ?1)",
            params![now],
        )
        .map_err(|e| format!("Failed to record migration 5: {e}"))?;
    }

    let applied_v6: bool = conn
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version = 6)",
            [],
            |row| row.get(0),
        )
        .map_err(|e| format!("Failed to check migration 6: {e}"))?;

    if !applied_v6 {
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS imported_modules (
                id TEXT PRIMARY KEY,
                manifest_json TEXT NOT NULL,
                install_dir TEXT NOT NULL,
                entry_file TEXT NOT NULL,
                installed_at TEXT NOT NULL
            );",
        )
        .map_err(|e| format!("Failed to apply migration 6: {e}"))?;

        let now = now_iso();
        log_activity(
            conn,
            "Applied database migration v6",
            "system",
            "Added imported_modules table for custom and imported modules.",
        )?;

        conn.execute(
            "INSERT INTO schema_migrations (version, applied_at) VALUES (6, ?1)",
            params![now],
        )
        .map_err(|e| format!("Failed to record migration 6: {e}"))?;
    }

    let applied_v7: bool = conn
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version = 7)",
            [],
            |row| row.get(0),
        )
        .map_err(|e| format!("Failed to check migration 7: {e}"))?;

    if !applied_v7 {
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS workflow_triggers (
                id TEXT PRIMARY KEY,
                workflow_id TEXT NOT NULL,
                name TEXT NOT NULL,
                kind TEXT NOT NULL,
                config_json TEXT NOT NULL DEFAULT '{}',
                enabled INTEGER NOT NULL DEFAULT 1,
                last_fired_at TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS agent_profiles (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                system_prompt TEXT NOT NULL,
                allowed_tools_json TEXT NOT NULL DEFAULT '[]',
                is_active INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS mcp_servers (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                endpoint_url TEXT NOT NULL,
                enabled INTEGER NOT NULL DEFAULT 1,
                last_status TEXT NOT NULL DEFAULT 'Not probed yet',
                tools_json TEXT NOT NULL DEFAULT '[]',
                created_at TEXT NOT NULL
            );",
        )
        .map_err(|e| format!("Failed to apply migration 7: {e}"))?;

        let now = now_iso();
        let profiles = [
            (
                "profile-general",
                "General Orchestrator",
                "Balanced personal assistant across all approved FlowDeck tools.",
                "Be concise, practical, and action-oriented. Create clear step-by-step plans.",
                "[]",
                1,
            ),
            (
                "profile-organizer",
                "File & Workspace Organizer",
                "Focused on finding local files, organizing notes, and keeping workspaces tidy.",
                "Prioritize safe read-only discovery before proposing any desktop or note actions.",
                "[\"search_files\",\"list_notes\",\"create_note\",\"open_target\"]",
                0,
            ),
            (
                "profile-developer",
                "Developer & Workflow Architect",
                "Focused on Ideas Vault tasks, repeatable workflows, and local diagnostics.",
                "Think like a senior desktop engineer. Suggest clean workflows, dev tasks, and minimal steps.",
                "[\"list_ideas\",\"create_idea\",\"list_workflows\",\"get_system_info\",\"create_note\"]",
                0,
            ),
        ];

        for (id, name, desc, prompt, tools, active) in profiles {
            conn.execute(
                "INSERT OR IGNORE INTO agent_profiles (id, name, description, system_prompt, allowed_tools_json, is_active, created_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
                params![id, name, desc, prompt, tools, active, &now],
            )
            .map_err(|e| format!("Failed to seed agent profile {id}: {e}"))?;
        }

        log_activity(
            conn,
            "Applied database migration v7",
            "system",
            "Added workflow_triggers, agent_profiles, and mcp_servers tables.",
        )?;

        conn.execute(
            "INSERT INTO schema_migrations (version, applied_at) VALUES (7, ?1)",
            params![now],
        )
        .map_err(|e| format!("Failed to record migration 7: {e}"))?;
    }

    let applied_v8: bool = conn
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version = 8)",
            [],
            |row| row.get(0),
        )
        .map_err(|e| format!("Failed to check migration 8: {e}"))?;

    if !applied_v8 {
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS widget_instances (
                id TEXT PRIMARY KEY,
                workspace_id TEXT NOT NULL,
                widget_type TEXT NOT NULL,
                title TEXT NOT NULL,
                span INTEGER NOT NULL DEFAULT 1,
                order_index INTEGER NOT NULL DEFAULT 0,
                accent TEXT NOT NULL DEFAULT 'default',
                config_json TEXT NOT NULL DEFAULT '{}',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS custom_widgets (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                category TEXT NOT NULL DEFAULT 'Custom',
                html TEXT NOT NULL,
                default_span INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_widget_instances_ws
              ON widget_instances(workspace_id, order_index ASC);",
        )
        .map_err(|e| format!("Failed to apply migration 8: {e}"))?;

        let now = now_iso();
        let starter_widgets = [
            (
                "wi-personal-clock",
                "ws-personal",
                "clock_focus",
                "Clock & Focus",
                1,
                0,
                "sky",
                "{}",
            ),
            (
                "wi-personal-todo",
                "ws-personal",
                "todo_list",
                "Today's Tasks",
                1,
                1,
                "emerald",
                r#"{"items":[{"id":"t1","text":"Explore FlowDeck Widgets","done":false}]}"#,
            ),
            (
                "wi-personal-launch",
                "ws-personal",
                "quick_launch",
                "Quick Launch",
                1,
                2,
                "default",
                "{}",
            ),
            (
                "wi-personal-sticky",
                "ws-personal",
                "sticky_note",
                "Scratch Note",
                1,
                3,
                "amber",
                r#"{"text":"Double-click any widget header to enter Focus Mode."}"#,
            ),
            (
                "wi-personal-ideas",
                "ws-personal",
                "ideas_vault",
                "Ideas Vault",
                2,
                4,
                "default",
                "{}",
            ),
            (
                "wi-dev-clock",
                "ws-development",
                "clock_focus",
                "Deep Work Timer",
                1,
                0,
                "emerald",
                "{}",
            ),
            (
                "wi-dev-habits",
                "ws-development",
                "habit_tracker",
                "Daily Streaks",
                1,
                1,
                "violet",
                r#"{"habits":[{"id":"h1","name":"Code 1h","days":[false,false,false,false,false,false,false]}]}"#,
            ),
            (
                "wi-dev-launch",
                "ws-development",
                "quick_launch",
                "Dev Launchpad",
                1,
                2,
                "sky",
                "{}",
            ),
            (
                "wi-dev-sys",
                "ws-development",
                "system_monitor",
                "System & Storage",
                1,
                3,
                "default",
                "{}",
            ),
        ];

        for (id, ws, wtype, title, span, idx, accent, cfg) in starter_widgets {
            conn.execute(
                "INSERT OR IGNORE INTO widget_instances (id, workspace_id, widget_type, title, span, order_index, accent, config_json, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
                params![id, ws, wtype, title, span, idx, accent, cfg, &now, &now],
            )
            .map_err(|e| format!("Failed seeding starter widget {id}: {e}"))?;
        }

        log_activity(
            conn,
            "Applied database migration v8",
            "system",
            "Added widget_instances and custom_widgets tables.",
        )?;

        conn.execute(
            "INSERT INTO schema_migrations (version, applied_at) VALUES (8, ?1)",
            params![now],
        )
        .map_err(|e| format!("Failed to record migration 8: {e}"))?;
    }

    let applied_v9: bool = conn
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version = 9)",
            [],
            |row| row.get(0),
        )
        .map_err(|e| format!("Failed to check migration 9: {e}"))?;

    if !applied_v9 {
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS clipboard_history (
                id TEXT PRIMARY KEY,
                content TEXT NOT NULL,
                pinned INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_clipboard_created
              ON clipboard_history(pinned DESC, created_at DESC);",
        )
        .map_err(|e| format!("Failed to apply migration 9: {e}"))?;

        let now = now_iso();
        log_activity(
            conn,
            "Applied database migration v9",
            "system",
            "Added clipboard_history table for background clipboard tracking.",
        )?;

        conn.execute(
            "INSERT INTO schema_migrations (version, applied_at) VALUES (9, ?1)",
            params![now],
        )
        .map_err(|e| format!("Failed to record migration 9: {e}"))?;
    }

    Ok(())
}
