mod commands;
mod db;
mod models;

use tauri::Manager;

use crate::db::Database;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .map_err(|e| format!("Could not resolve app data directory: {e}"))?;
            let db_path = app_data_dir.join("flowdeck.db");
            let database = Database::open(db_path)?;
            app.manage(database);
            Ok(())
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
        ])
        .run(tauri::generate_context!())
        .expect("error while running FlowDeck");
}

#[cfg(test)]
mod tests {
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
}
