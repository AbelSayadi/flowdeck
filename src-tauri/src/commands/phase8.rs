use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};

use rusqlite::{Connection, OpenFlags};
use tauri::State;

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

pub fn restore_database_inner(db: &Database, backup_path: &str) -> Result<(), String> {
    let Some(ref target_path) = db.path else {
        return Err("Cannot restore into an in-memory database.".to_string());
    };
    let src = Path::new(backup_path.trim());
    if !src.is_file() {
        return Err(format!("Backup file does not exist: {backup_path}"));
    }

    let mut header = [0u8; 16];
    let mut f = fs::File::open(src).map_err(|e| format!("Failed to open backup file: {e}"))?;
    f.read_exact(&mut header)
        .map_err(|_| "Selected file is not a valid SQLite database.".to_string())?;
    if &header != SQLITE_HEADER {
        return Err("Selected file is not a valid SQLite database.".to_string());
    }

    {
        let probe = Connection::open_with_flags(src, OpenFlags::SQLITE_OPEN_READ_ONLY)
            .map_err(|e| format!("Backup database could not be opened: {e}"))?;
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
    }

    let mut conn_guard = db
        .conn
        .lock()
        .map_err(|_| "Database lock poisoned".to_string())?;

    // Replace active connection temporarily with in-memory so Windows releases the file handle
    let temp_conn = Connection::open_in_memory()
        .map_err(|e| format!("Failed to prepare restore swap: {e}"))?;
    let old_conn = std::mem::replace(&mut *conn_guard, temp_conn);
    drop(old_conn);

    // Clean WAL/SHM sidecar files before replacing the main DB file
    let wal_path = PathBuf::from(format!("{}-wal", target_path.display()));
    let shm_path = PathBuf::from(format!("{}-shm", target_path.display()));
    let _ = fs::remove_file(&wal_path);
    let _ = fs::remove_file(&shm_path);

    fs::copy(src, target_path).map_err(|e| format!("Failed restoring database file: {e}"))?;

    let reopened = Connection::open(target_path)
        .map_err(|e| format!("Failed reopening restored database: {e}"))?;
    reopened
        .execute_batch("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;")
        .map_err(|e| format!("Failed configuring restored database: {e}"))?;
    let _ = log_activity(
        &reopened,
        "Restored SQLite database",
        "system",
        &src.display().to_string(),
    );

    *conn_guard = reopened;
    Ok(())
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
