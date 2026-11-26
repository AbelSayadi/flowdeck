mod commands;
mod db;
mod models;

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Emitter, Manager, WindowEvent};

use crate::db::Database;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .map_err(|e| format!("Could not resolve app data directory: {e}"))?;
            let db_path = app_data_dir.join("flowdeck.db");
            let database = Database::open(db_path)?;

            let initial_hotkey = database
                .conn
                .lock()
                .ok()
                .and_then(|c| commands::read_settings_inner(&c).ok())
                .map(|s| s.global_hotkey)
                .unwrap_or_else(|| "Alt+Space".to_string());

            app.manage(database);

            let _ = commands::desktop::register_summon_shortcut(app.handle(), &initial_hotkey);
            commands::desktop::start_clipboard_watcher(app.handle().clone());

            #[cfg(target_os = "windows")]
            if let Some(window) = app.get_webview_window("main") {
                if window_vibrancy::apply_acrylic(&window, Some((10, 12, 18, 165))).is_err() {
                    let _ = window_vibrancy::apply_mica(&window, Some(true));
                }
            }

            let show_i = MenuItem::with_id(app, "show", "Show FlowDeck", true, None::<&str>)?;
            let clip_i = MenuItem::with_id(app, "clipboard", "Open Clipboard History", true, None::<&str>)?;
            let notes_i = MenuItem::with_id(app, "notes", "Open Quick Notes", true, None::<&str>)?;
            let hide_i = MenuItem::with_id(app, "hide", "Hide to Tray", true, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "Quit FlowDeck", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_i, &clip_i, &notes_i, &hide_i, &quit_i])?;

            let mut tray_builder = TrayIconBuilder::with_id("flowdeck-tray")
                .tooltip("FlowDeck — Running in Background")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.unminimize();
                            let _ = w.set_focus();
                        }
                    }
                    "clipboard" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.unminimize();
                            let _ = w.set_focus();
                            let _ = w.emit("flowdeck:tray-navigate", "builtin.clipboard-history");
                        }
                    }
                    "notes" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.unminimize();
                            let _ = w.set_focus();
                            let _ = w.emit("flowdeck:tray-navigate", "builtin.quick-notes");
                        }
                    }
                    "hide" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.hide();
                        }
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(w) = app.get_webview_window("main") {
                            if w.is_visible().unwrap_or(false) {
                                let _ = w.hide();
                            } else {
                                let _ = w.show();
                                let _ = w.unminimize();
                                let _ = w.set_focus();
                            }
                        }
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }
            let _ = tray_builder.build(app)?;

            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                // Only intercept close for the main window; floating widgets should actually close
                if window.label() != "main" {
                    return;
                }
                let minimize_to_tray = window
                    .app_handle()
                    .try_state::<Database>()
                    .and_then(|db| db.conn.lock().ok().and_then(|c| commands::read_settings_inner(&c).ok()))
                    .map(|s| s.minimize_to_tray)
                    .unwrap_or(true);

                if minimize_to_tray {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_app_info,
            commands::get_storage_info,
            commands::get_settings,
            commands::update_settings,
            commands::reset_settings,
            commands::list_workspaces,
            commands::create_workspace,
            commands::update_workspace,
            commands::delete_workspace,
            commands::get_workspace_layout,
            commands::save_workspace_layout,
            commands::list_ideas,
            commands::create_idea,
            commands::update_idea,
            commands::delete_idea,
            commands::list_activity,
            commands::clear_activity,
            commands::export_local_data,
            commands::list_module_states,
            commands::save_module_state,
            commands::get_module_settings,
            commands::save_module_settings,
            commands::get_system_snapshot,
            commands::phase3::get_user_home_dir,
            commands::phase3::list_launcher_items,
            commands::phase3::create_launcher_item,
            commands::phase3::update_launcher_item,
            commands::phase3::delete_launcher_item,
            commands::phase3::launch_item,
            commands::phase3::open_target,
            commands::phase3::reveal_in_explorer,
            commands::phase3::list_notes,
            commands::phase3::create_note,
            commands::phase3::update_note,
            commands::phase3::delete_note,
            commands::phase3::search_files,
            commands::phase3::list_sessions,
            commands::phase3::create_session,
            commands::phase3::update_session,
            commands::phase3::delete_session,
            commands::phase3::restore_session,
            commands::phase4::list_workflows,
            commands::phase4::create_workflow,
            commands::phase4::update_workflow,
            commands::phase4::duplicate_workflow,
            commands::phase4::delete_workflow,
            commands::phase4::record_workflow_run,
            commands::phase4::list_workflow_runs,
            commands::phase4::run_approved_command,
            commands::phase5::list_ai_providers,
            commands::phase5::update_ai_provider,
            commands::phase5::set_active_ai_provider,
            commands::phase5::test_ai_provider,
            commands::phase5::list_ai_conversations,
            commands::phase5::create_ai_conversation,
            commands::phase5::delete_ai_conversation,
            commands::phase5::list_ai_messages,
            commands::phase5::save_ai_message,
            commands::phase5::update_ai_message_tools,
            commands::phase5::list_ai_tasks,
            commands::phase5::record_ai_task,
            commands::phase5::ai_orchestrator_turn,
            commands::phase6::inspect_module_source,
            commands::phase6::install_imported_module,
            commands::phase6::list_imported_modules,
            commands::phase6::get_imported_module_entry,
            commands::phase6::remove_imported_module,
            commands::phase6::export_module_zip,
            commands::phase6::create_custom_module_template,
            commands::phase7::list_workflow_triggers,
            commands::phase7::create_workflow_trigger,
            commands::phase7::toggle_workflow_trigger,
            commands::phase7::delete_workflow_trigger,
            commands::phase7::mark_trigger_fired,
            commands::phase7::poll_directory_changes,
            commands::phase7::list_local_ollama_models,
            commands::phase7::list_agent_profiles,
            commands::phase7::create_agent_profile,
            commands::phase7::set_active_agent_profile,
            commands::phase7::delete_agent_profile,
            commands::phase7::list_mcp_servers,
            commands::phase7::create_mcp_server,
            commands::phase7::toggle_mcp_server,
            commands::phase7::delete_mcp_server,
            commands::phase7::probe_mcp_server,
            commands::phase8::backup_database,
            commands::phase8::restore_database,
            commands::widgets::list_widget_instances,
            commands::widgets::create_widget_instance,
            commands::widgets::update_widget_instance,
            commands::widgets::reorder_widget_instances,
            commands::widgets::delete_widget_instance,
            commands::widgets::reset_workspace_widgets,
            commands::widgets::list_custom_widgets,
            commands::widgets::create_custom_widget,
            commands::widgets::update_custom_widget,
            commands::widgets::delete_custom_widget,
            commands::widgets::hide_to_tray,
            commands::widgets::quit_app,
            commands::desktop::update_global_hotkey,
            commands::desktop::list_clipboard_history,
            commands::desktop::toggle_clipboard_pin,
            commands::desktop::copy_clipboard_entry,
            commands::desktop::delete_clipboard_entry,
            commands::desktop::clear_clipboard_history,
            commands::desktop::get_widget_instance,
            commands::desktop::open_floating_widget,
            commands::desktop::set_floating_always_on_top,
            commands::desktop::get_launch_on_startup,
            commands::desktop::set_launch_on_startup,
            commands::desktop::list_listening_ports,
            commands::desktop::kill_process_by_pid,
            commands::desktop::get_live_system_metrics,
        ])
        .run(tauri::generate_context!())
        .expect("error while running FlowDeck");
}

#[cfg(test)]
mod tests {
    use super::commands::desktop::*;
    use super::commands::phase3::*;
    use super::commands::phase4::*;
    use super::commands::phase5::*;
    use super::commands::phase6::*;
    use super::commands::phase7::*;
    use super::commands::phase8::*;
    use super::commands::widgets::*;
    use super::commands::*;
    use super::db::Database;
    use super::models::*;

    #[test]
    fn builds_valid_app_info() {
        let info = build_app_info();
        assert_eq!(info.name, "FlowDeck");
        assert_eq!(info.version, env!("CARGO_PKG_VERSION"));
        assert!(!info.os.is_empty());
        assert!(!info.arch.is_empty());
    }

    #[test]
    fn migrations_seed_default_workspaces_and_settings() {
        let db = Database::open_in_memory().expect("open in-memory db");
        let conn = db.conn.lock().unwrap();

        let workspaces = list_workspaces_inner(&conn).expect("list workspaces");
        assert_eq!(workspaces.len(), 2);
        assert_eq!(workspaces[0].id, "ws-personal");

        let settings = read_settings_inner(&conn).expect("read settings");
        assert_eq!(settings.active_workspace_id, "ws-personal");
        assert_eq!(settings.accent_color, "sky");
    }

    #[test]
    fn ideas_crud_and_validation_work() {
        let db = Database::open_in_memory().expect("open in-memory db");
        let conn = db.conn.lock().unwrap();

        let bad = create_idea_inner(
            &conn,
            CreateIdeaInput {
                title: "   ".to_string(),
                description: "".to_string(),
                category: "General".to_string(),
                status: "idea".to_string(),
            },
        );
        assert!(bad.is_err());

        let created = create_idea_inner(
            &conn,
            CreateIdeaInput {
                title: "Clipboard History Module".to_string(),
                description: "Track recent text snippets locally".to_string(),
                category: "Productivity".to_string(),
                status: "planned".to_string(),
            },
        )
        .expect("create idea");
        assert_eq!(created.title, "Clipboard History Module");
        assert!(!created.is_dev_task);

        let updated = update_idea_inner(
            &conn,
            UpdateIdeaInput {
                id: created.id.clone(),
                title: created.title.clone(),
                description: created.description.clone(),
                category: created.category.clone(),
                status: "in_progress".to_string(),
                is_dev_task: true,
            },
        )
        .expect("update idea");
        assert!(updated.is_dev_task);
        assert_eq!(updated.status, "in_progress");

        delete_idea_inner(&conn, &created.id).expect("delete idea");
        assert!(list_ideas_inner(&conn).unwrap().is_empty());
    }

    #[test]
    fn cannot_delete_last_workspace() {
        let db = Database::open_in_memory().expect("open in-memory db");
        let conn = db.conn.lock().unwrap();

        delete_workspace_inner(&conn, "ws-development").expect("delete second workspace");
        let err = delete_workspace_inner(&conn, "ws-personal");
        assert!(err.is_err());
    }

    #[test]
    fn module_state_and_settings_persist() {
        let db = Database::open_in_memory().expect("open in-memory db");
        let conn = db.conn.lock().unwrap();

        let state = upsert_module_state_inner(&conn, "builtin.scratchpad", true, true)
            .expect("save module state");
        assert!(state.enabled);
        assert!(state.pinned_sidebar);

        let all = list_module_states_inner(&conn).expect("list module states");
        assert_eq!(all.len(), 1);
        assert_eq!(all[0].id, "builtin.scratchpad");

        let saved = save_module_settings_inner(
            &conn,
            "builtin.scratchpad",
            serde_json::json!({ "fontStyle": "mono", "content": "Hello FlowDeck" }),
        )
        .expect("save module settings");
        assert_eq!(saved["fontStyle"], "mono");

        let loaded = get_module_settings_inner(&conn, "builtin.scratchpad")
            .expect("get module settings");
        assert_eq!(loaded["content"], "Hello FlowDeck");
    }

    #[test]
    fn phase3_launcher_notes_and_sessions_persist() {
        let db = Database::open_in_memory().expect("open in-memory db");
        let conn = db.conn.lock().unwrap();

        let item = create_launcher_item_inner(
            &conn,
            CreateLauncherItemInput {
                workspace_id: "ws-development".to_string(),
                name: "FlowDeck Docs".to_string(),
                kind: "url".to_string(),
                target: "https://tauri.app".to_string(),
                category: "Docs".to_string(),
                pinned: true,
            },
        )
        .expect("create launcher item");
        assert_eq!(item.name, "FlowDeck Docs");
        assert_eq!(list_launcher_items_inner(&conn).unwrap().len(), 1);

        let bad_url = create_launcher_item_inner(
            &conn,
            CreateLauncherItemInput {
                workspace_id: "ws-personal".to_string(),
                name: "Bad".to_string(),
                kind: "url".to_string(),
                target: "javascript:alert(1)".to_string(),
                category: "Docs".to_string(),
                pinned: false,
            },
        );
        assert!(bad_url.is_err());

        let note = create_note_inner(
            &conn,
            CreateNoteInput {
                workspace_id: "ws-personal".to_string(),
                title: "Phase 3 Notes".to_string(),
                content: "Remember to link ideas.".to_string(),
                tags: vec!["dev".to_string(), "flowdeck".to_string()],
                pinned: true,
                linked_idea_id: None,
            },
        )
        .expect("create note");
        assert_eq!(note.tags.len(), 2);

        let session = create_session_inner(
            &conn,
            CreateSessionInput {
                workspace_id: "ws-development".to_string(),
                name: "Morning Dev".to_string(),
                description: "Start coding".to_string(),
                targets: vec![SessionTarget {
                    label: "Tauri Docs".to_string(),
                    kind: "url".to_string(),
                    target: "https://tauri.app".to_string(),
                }],
            },
        )
        .expect("create session");
        assert_eq!(session.targets.len(), 1);
        assert_eq!(list_sessions_inner(&conn).unwrap().len(), 1);
    }

    #[test]
    fn phase3_file_search_finds_project_files() {
        let results = search_files_inner(FileSearchInput {
            root_dir: env!("CARGO_MANIFEST_DIR").to_string(),
            query: "Cargo".to_string(),
            extensions: vec!["toml".to_string()],
            max_results: 10,
            ignore_common_dirs: true,
        })
        .expect("search files");
        assert!(results.iter().any(|r| r.name == "Cargo.toml"));
    }

    #[test]
    fn phase4_workflows_crud_duplicate_and_runs_persist() {
        let db = Database::open_in_memory().expect("open in-memory db");
        let conn = db.conn.lock().unwrap();

        let wf = create_workflow_inner(
            &conn,
            CreateWorkflowInput {
                workspace_id: "ws-development".to_string(),
                name: "Morning Dev Routine".to_string(),
                description: "Open project and copy greeting".to_string(),
                favorite: true,
                steps: vec![WorkflowStep {
                    id: "step-1".to_string(),
                    action_type: "notify".to_string(),
                    label: "Notify start".to_string(),
                    params: serde_json::json!({ "message": "Starting dev session" }),
                    continue_on_error: false,
                }],
            },
        )
        .expect("create workflow");
        assert_eq!(wf.name, "Morning Dev Routine");

        let copy = duplicate_workflow_inner(&conn, &wf.id).expect("duplicate workflow");
        assert_eq!(copy.name, "Morning Dev Routine (Copy)");
        assert_eq!(list_workflows_inner(&conn).unwrap().len(), 2);

        let run = record_workflow_run_inner(
            &conn,
            RecordWorkflowRunInput {
                workflow_id: wf.id.clone(),
                workflow_name: wf.name.clone(),
                status: "completed".to_string(),
                started_at: "2026-11-26T00:00:00Z".to_string(),
                finished_at: "2026-11-26T00:00:01Z".to_string(),
                duration_ms: 1000,
                error: None,
                step_logs: vec![WorkflowStepLog {
                    step_id: "step-1".to_string(),
                    label: "Notify start".to_string(),
                    action_type: "notify".to_string(),
                    status: "completed".to_string(),
                    message: "Starting dev session".to_string(),
                    duration_ms: 12,
                }],
            },
        )
        .expect("record run");
        assert_eq!(run.status, "completed");

        let runs = list_workflow_runs_inner(&conn, Some(&wf.id), 10).expect("list runs");
        assert_eq!(runs.len(), 1);
    }

    #[test]
    fn phase5_ai_providers_mask_keys_and_parse_orchestrator_json() {
        let db = Database::open_in_memory().expect("open in-memory db");
        let conn = db.conn.lock().unwrap();

        let providers = list_ai_providers_inner(&conn).expect("list providers");
        assert_eq!(providers.len(), 4);

        let updated = update_ai_provider_inner(
            &conn,
            UpdateAiProviderInput {
                id: "provider-gemini".to_string(),
                base_url: "https://generativelanguage.googleapis.com/v1beta".to_string(),
                model: "gemini-2.5-flash".to_string(),
                api_key: Some("AIzaSySuperSecretKey12345".to_string()),
                clear_api_key: false,
            },
        )
        .expect("update provider");
        assert!(updated.has_api_key);
        assert!(!updated.api_key_masked.contains("SuperSecret"));

        let conv = create_ai_conversation_inner(&conn, "Test Session").expect("create conv");
        save_ai_message_inner(
            &conn,
            SaveAiMessageInput {
                conversation_id: conv.id.clone(),
                role: "user".to_string(),
                content: "List my ideas".to_string(),
                plan: vec![],
                tool_calls: vec![],
            },
        )
        .expect("save msg");
        assert_eq!(list_ai_messages_inner(&conn, &conv.id).unwrap().len(), 1);

        let (reply, plan, tools) = parse_orchestrator_output(
            "```json\n{\"reply\":\"Checking ideas\",\"plan\":[\"List ideas\"],\"toolCalls\":[{\"toolName\":\"list_ideas\",\"args\":{},\"reason\":\"Fetch ideas\"}]}\n```",
        );
        assert_eq!(reply, "Checking ideas");
        assert_eq!(plan, vec!["List ideas"]);
        assert_eq!(tools.len(), 1);
        assert_eq!(tools[0].tool_name, "list_ideas");
    }

    #[test]
    fn phase6_manifest_validation_template_zip_export_and_import() {
        let bad = validate_manifest_value(&serde_json::json!({
            "id": "builtin.hack",
            "name": "Bad",
            "version": "1.0.0",
            "description": "Invalid prefix"
        }));
        assert!(bad.is_err());

        let traversal = validate_manifest_value(&serde_json::json!({
            "id": "custom.bad",
            "name": "Bad",
            "version": "1.0.0",
            "description": "Traversal",
            "entry": "../secret.html"
        }));
        assert!(traversal.is_err());

        let db = Database::open_in_memory().expect("open db");
        let conn = db.conn.lock().unwrap();
        let tmp = std::env::temp_dir().join(format!("flowdeck-p6-{}", uuid::Uuid::new_v4()));
        let modules_root = tmp.join("installed");
        let scaffold_root = tmp.join("scaffold");
        std::fs::create_dir_all(&scaffold_root).unwrap();

        let created = create_custom_module_template_inner(
            &conn,
            &modules_root,
            CreateModuleTemplateInput {
                destination_dir: scaffold_root.display().to_string(),
                id: "custom.counter".to_string(),
                name: "Counter Tool".to_string(),
                description: "Simple custom counter".to_string(),
                category: "Custom".to_string(),
                auto_install: true,
            },
        )
        .expect("create & install template");
        assert!(created.installed.is_some());
        assert_eq!(list_imported_modules_inner(&conn).unwrap().len(), 1);

        let zip_path = tmp.join("counter.zip");
        export_module_zip_inner(&conn, "custom.counter", &zip_path.display().to_string())
            .expect("export zip");
        assert!(zip_path.is_file());

        let inspected =
            inspect_module_source_inner(&zip_path.display().to_string()).expect("inspect zip");
        assert_eq!(inspected.source_kind, "zip");
        assert_eq!(inspected.manifest["id"], "custom.counter");

        remove_imported_module_inner(&conn, "custom.counter").expect("remove module");
        assert!(list_imported_modules_inner(&conn).unwrap().is_empty());

        let _ = std::fs::remove_dir_all(&tmp);
    }

    #[test]
    fn phase7_triggers_profiles_and_mcp_persist() {
        let db = Database::open_in_memory().expect("open db");
        let conn = db.conn.lock().unwrap();

        let profiles = list_agent_profiles_inner(&conn).expect("list profiles");
        assert_eq!(profiles.len(), 3);

        let custom = create_agent_profile_inner(
            &conn,
            CreateAgentProfileInput {
                name: "VFX Helper".to_string(),
                description: "GameVFXDB pipeline assistant".to_string(),
                system_prompt: "Help organize VFX assets.".to_string(),
                allowed_tools: vec!["search_files".to_string()],
            },
        )
        .expect("create profile");
        let switched = set_active_agent_profile_inner(&conn, &custom.id).expect("switch profile");
        assert!(switched.iter().any(|p| p.id == custom.id && p.is_active));

        let trg = create_workflow_trigger_inner(
            &conn,
            CreateTriggerInput {
                workflow_id: "wf-demo".to_string(),
                name: "Every 30m".to_string(),
                kind: "interval".to_string(),
                config: serde_json::json!({ "intervalMinutes": 30 }),
                enabled: true,
            },
        )
        .expect("create trigger");
        assert_eq!(list_workflow_triggers_inner(&conn).unwrap().len(), 1);
        assert_eq!(trg.kind, "interval");

        let mcp = create_mcp_server_inner(
            &conn,
            CreateMcpServerInput {
                name: "Local MCP".to_string(),
                endpoint_url: "http://localhost:3333/mcp".to_string(),
            },
        )
        .expect("create mcp");
        assert_eq!(list_mcp_servers_inner(&conn).unwrap().len(), 1);
        assert_eq!(mcp.name, "Local MCP");
    }

    #[test]
    fn phase8_sqlite_backup_and_restore_validate_files() {
        let tmp = std::env::temp_dir().join(format!("flowdeck-p8-{}", uuid::Uuid::new_v4()));
        let db_path = tmp.join("flowdeck.db");
        let backup_path = tmp.join("backup.db");
        let bad_file = tmp.join("not-sqlite.db");

        let db = Database::open(db_path.clone()).expect("open file db");
        {
            let conn = db.conn.lock().unwrap();
            create_idea_inner(
                &conn,
                CreateIdeaInput {
                    title: "Before Backup".to_string(),
                    description: "".to_string(),
                    category: "General".to_string(),
                    status: "idea".to_string(),
                },
            )
            .expect("seed idea");
        }

        backup_database_inner(&db, &backup_path.display().to_string()).expect("backup db");
        assert!(backup_path.is_file());

        std::fs::write(&bad_file, b"hello world not a db").unwrap();
        assert!(restore_database_inner(&db, &bad_file.display().to_string()).is_err());

        {
            let conn = db.conn.lock().unwrap();
            create_idea_inner(
                &conn,
                CreateIdeaInput {
                    title: "After Backup".to_string(),
                    description: "".to_string(),
                    category: "General".to_string(),
                    status: "idea".to_string(),
                },
            )
            .expect("second idea");
            assert_eq!(list_ideas_inner(&conn).unwrap().len(), 2);
        }

        restore_database_inner(&db, &backup_path.display().to_string()).expect("restore db");
        {
            let conn = db.conn.lock().unwrap();
            assert_eq!(list_ideas_inner(&conn).unwrap().len(), 1);
        }

        drop(db);
        let _ = std::fs::remove_dir_all(&tmp);
    }

    #[test]
    fn widgets_v8_instances_and_custom_widgets_persist() {
        let db = Database::open_in_memory().expect("open db");
        let conn = db.conn.lock().unwrap();

        let personal = list_widget_instances_inner(&conn, "ws-personal").expect("list seeded");
        assert!(personal.len() >= 4);

        let added = create_widget_instance_inner(
            &conn,
            CreateWidgetInstanceInput {
                workspace_id: "ws-personal".to_string(),
                widget_type: "countdown".to_string(),
                title: "Launch Day".to_string(),
                span: 1,
                accent: "violet".to_string(),
                config: serde_json::json!({ "targetDate": "2026-12-31" }),
            },
        )
        .expect("create widget instance");
        assert_eq!(added.title, "Launch Day");

        let custom = create_custom_widget_inner(
            &conn,
            CreateCustomWidgetInput {
                name: "Mini Meter".to_string(),
                description: "Custom HTML widget".to_string(),
                category: "Custom".to_string(),
                html: "<div>Hello Widget</div>".to_string(),
                default_span: 1,
            },
        )
        .expect("create custom widget");
        assert_eq!(list_custom_widgets_inner(&conn).unwrap().len(), 1);
        assert_eq!(custom.name, "Mini Meter");
    }

    #[test]
    fn desktop_v9_clipboard_dedup_works() {
        let db = Database::open_in_memory().expect("open db");
        let conn = db.conn.lock().unwrap();

        let first = record_clipboard_text_inner(&conn, "hello flowdeck").expect("insert 1");
        assert!(first.is_some());
        let dup = record_clipboard_text_inner(&conn, "hello flowdeck").expect("dedup");
        assert!(dup.is_none());
        let second = record_clipboard_text_inner(&conn, "second snippet").expect("insert 2");
        assert!(second.is_some());

        let list = list_clipboard_history_inner(&conn, 10).expect("list clipboard");
        assert_eq!(list.len(), 2);
    }

    #[test]
    fn phase8_restore_rejects_corrupt_and_preserves_active_db() {
        let tmp = std::env::temp_dir().join(format!("flowdeck-p8-safe-{}", uuid::Uuid::new_v4()));
        let db_path = tmp.join("flowdeck.db");
        let foreign_db = tmp.join("foreign.db");
        let truncated_db = tmp.join("truncated.db");

        let db = Database::open(db_path.clone()).expect("open active db");
        {
            let conn = db.conn.lock().unwrap();
            create_idea_inner(
                &conn,
                CreateIdeaInput {
                    title: "Must Survive".to_string(),
                    description: "".to_string(),
                    category: "General".to_string(),
                    status: "idea".to_string(),
                },
            )
            .expect("seed active idea");
        }

        // Valid SQLite file but missing FlowDeck schema_migrations table
        {
            let conn = rusqlite::Connection::open(&foreign_db).expect("create foreign db");
            conn.execute("CREATE TABLE other (id INTEGER)", []).unwrap();
        }
        assert!(restore_database_inner(&db, &foreign_db.display().to_string()).is_err());

        // Truncated file with valid SQLite header prefix
        std::fs::write(&truncated_db, b"SQLite format 3\0corrupted").unwrap();
        assert!(restore_database_inner(&db, &truncated_db.display().to_string()).is_err());

        // Active DB must still be readable and writable with original data intact
        {
            let conn = db.conn.lock().unwrap();
            let ideas = list_ideas_inner(&conn).expect("active db still readable");
            assert_eq!(ideas.len(), 1);
            assert_eq!(ideas[0].title, "Must Survive");
        }

        // No leftover .tmp staging/rollback files in tmp dir
        let leftovers: Vec<_> = std::fs::read_dir(&tmp)
            .unwrap()
            .filter_map(|e| e.ok())
            .filter(|e| e.file_name().to_string_lossy().ends_with(".tmp"))
            .collect();
        assert!(leftovers.is_empty());

        drop(db);
        let _ = std::fs::remove_dir_all(&tmp);
    }
}
