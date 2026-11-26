use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};

use rusqlite::{Connection, OpenFlags};
use tauri::State;
use uuid::Uuid;

use crate::db::{log_activity, Database};

const SQLITE_HEADER: &[u8; 16] = b"SQLite format 3\0";

pub fn backup_database_inner(
    db: &Database,
    destination_path: &str,
) -> Result<String, String> {
    let Some(ref src_path) = db.path else {
        return Err("Cannot back up an in-memory database.".to_string());
    };
    let dest = PathBuf::from(destination_path.trim());
    if dest.as_os_str().is_empty() {
        return Err("Backup destination path cannot be empty.".to_string());
    }
    if let Some(parent) = dest.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create backup directory: {e}"))?;
        }
    }

    let conn = db
        .conn
        .lock()
        .map_err(|_| "Database lock poisoned".to_string())?;
    let _ = conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);");
    fs::copy(src_path, &dest).map_err(|e| format!("Failed to copy SQLite backup: {e}"))?;
    let _ = log_activity(
        &conn,
        "Backed up SQLite database",
        "system",
        &dest.display().to_string(),
    );

    Ok(dest.display().to_string())
}

fn validate_sqlite_backup_file(path: &Path) -> Result<(), String> {
    let mut header = [0u8; 16];
    let mut f = fs::File::open(path).map_err(|e| format!("Failed to open backup file: {e}"))?;
    f.read_exact(&mut header)
        .map_err(|_| "Selected file is not a valid SQLite database.".to_string())?;
    if &header != SQLITE_HEADER {
        return Err("Selected file is not a valid SQLite database.".to_string());
    }
    drop(f);

    let probe = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)
        .map_err(|e| format!("Backup database could not be opened: {e}"))?;
    let integrity: String = probe
        .query_row("PRAGMA quick_check(1);", [], |row| row.get(0))
        .map_err(|e| format!("Backup database failed integrity check: {e}"))?;
    if !integrity.eq_ignore_ascii_case("ok") {
        return Err(format!("Backup database integrity check failed: {integrity}"));
    }

    let has_migrations: bool = probe
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='schema_migrations')",
            [],
            |row| row.get(0),
        )
        .map_err(|e| format!("Failed verifying backup schema: {e}"))?;
    if !has_migrations {
        return Err("Backup file does not appear to be a FlowDeck database.".to_string());
    }
    Ok(())
}

fn reopen_configured(path: &Path) -> Result<Connection, String> {
    let conn = Connection::open(path).map_err(|e| format!("Failed opening database: {e}"))?;
    conn.execute_batch("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;")
        .map_err(|e| format!("Failed configuring database: {e}"))?;
    Ok(conn)
}

pub fn restore_database_inner(db: &Database, backup_path: &str) -> Result<(), String> {
    let Some(ref target_path) = db.path else {
        return Err("Cannot restore into an in-memory database.".to_string());
    };
    let src = Path::new(backup_path.trim());
    if !src.is_file() {
        return Err(format!("Backup file does not exist: {backup_path}"));
    }

    // 1. Stage candidate beside target and fully validate BEFORE touching the active DB
    let stage_id = Uuid::new_v4();
    let staged_path = PathBuf::from(format!("{}.restore-stage-{stage_id}.tmp", target_path.display()));
    let rollback_path = PathBuf::from(format!("{}.restore-rollback-{stage_id}.tmp", target_path.display()));

    fs::copy(src, &staged_path)
        .map_err(|e| format!("Failed staging backup file: {e}"))?;

    if let Err(err) = validate_sqlite_backup_file(&staged_path) {
        let _ = fs::remove_file(&staged_path);
        return Err(err);
    }

    let mut conn_guard = db
        .conn
        .lock()
        .map_err(|_| {
            let _ = fs::remove_file(&staged_path);
            "Database lock poisoned".to_string()
        })?;

    // 2. Checkpoint active DB and snapshot a rollback copy while active handle is healthy
    let _ = conn_guard.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);");
    if let Err(e) = fs::copy(target_path, &rollback_path) {
        let _ = fs::remove_file(&staged_path);
        return Err(format!("Failed creating safety rollback snapshot: {e}"));
    }

    // 3. Release Windows file handle on target_path
    let temp_conn = Connection::open_in_memory().map_err(|e| {
        let _ = fs::remove_file(&staged_path);
        let _ = fs::remove_file(&rollback_path);
        format!("Failed to prepare restore swap: {e}")
    })?;
    let old_conn = std::mem::replace(&mut *conn_guard, temp_conn);
    drop(old_conn);

    let wal_path = PathBuf::from(format!("{}-wal", target_path.display()));
    let shm_path = PathBuf::from(format!("{}-shm", target_path.display()));
    let _ = fs::remove_file(&wal_path);
    let _ = fs::remove_file(&shm_path);

    // 4. Atomically replace target_path from staged_path; recover from rollback_path on any error
    let replace_result = fs::copy(&staged_path, target_path)
        .map_err(|e| format!("Failed replacing database file: {e}"))
        .and_then(|_| reopen_configured(target_path));

    match replace_result {
        Ok(reopened) => {
            let _ = log_activity(
                &reopened,
                "Restored SQLite database",
                "system",
                &src.display().to_string(),
            );
            *conn_guard = reopened;
            let _ = fs::remove_file(&staged_path);
            let _ = fs::remove_file(&rollback_path);
            Ok(())
        }
        Err(restore_err) => {
            let _ = fs::remove_file(&wal_path);
            let _ = fs::remove_file(&shm_path);
            let _ = fs::copy(&rollback_path, target_path);
            if let Ok(recovered) = reopen_configured(target_path) {
                *conn_guard = recovered;
            }
            let _ = fs::remove_file(&staged_path);
            let _ = fs::remove_file(&rollback_path);
            Err(restore_err)
        }
    }
}

#[tauri::command]
pub fn backup_database(
    db: State<'_, Database>,
    destination_path: String,
) -> Result<String, String> {
    backup_database_inner(&db, &destination_path)
}

#[tauri::command]
pub fn restore_database(db: State<'_, Database>, backup_path: String) -> Result<(), String> {
    restore_database_inner(&db, &backup_path)
}
