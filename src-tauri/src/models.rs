use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct AppInfo {
    pub name: &'static str,
    pub version: &'static str,
    pub os: &'static str,
    pub arch: &'static str,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageInfo {
    pub db_path: String,
    pub db_size_bytes: u64,
    pub workspace_count: usize,
    pub idea_count: usize,
    pub activity_count: usize,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub accent_color: String,
    pub compact_mode: bool,
    pub sidebar_collapsed: bool,
    pub clock_24h: bool,
    pub confirm_destructive: bool,
    pub active_workspace_id: String,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            accent_color: "sky".to_string(),
            compact_mode: false,
            sidebar_collapsed: false,
            clock_24h: true,
            confirm_destructive: true,
            active_workspace_id: "ws-personal".to_string(),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Workspace {
    pub id: String,
    pub name: String,
    pub description: String,
    pub color: String,
    pub is_default: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateWorkspaceInput {
    pub name: String,
    pub description: String,
    pub color: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateWorkspaceInput {
    pub id: String,
    pub name: String,
    pub description: String,
    pub color: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DashboardWidgetConfig {
    pub id: String,
    pub visible: bool,
    pub span: u8,
}

pub fn default_dashboard_widgets() -> Vec<DashboardWidgetConfig> {
    vec![
        DashboardWidgetConfig {
            id: "clock_focus".to_string(),
            visible: true,
            span: 1,
        },
        DashboardWidgetConfig {
            id: "quick_actions".to_string(),
            visible: true,
            span: 1,
        },
        DashboardWidgetConfig {
            id: "ideas_summary".to_string(),
            visible: true,
            span: 2,
        },
        DashboardWidgetConfig {
            id: "recent_activity".to_string(),
            visible: true,
            span: 1,
        },
        DashboardWidgetConfig {
            id: "system_status".to_string(),
            visible: true,
            span: 1,
        },
    ]
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Idea {
    pub id: String,
    pub title: String,
    pub description: String,
    pub category: String,
    pub status: String,
    pub is_dev_task: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateIdeaInput {
    pub title: String,
    pub description: String,
    pub category: String,
    pub status: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateIdeaInput {
    pub id: String,
    pub title: String,
    pub description: String,
    pub category: String,
    pub status: String,
    pub is_dev_task: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityEntry {
    pub id: String,
    pub action: String,
    pub category: String,
    pub details: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalDataExport {
    pub exported_at: String,
    pub app_version: &'static str,
    pub settings: AppSettings,
    pub workspaces: Vec<Workspace>,
    pub ideas: Vec<Idea>,
    pub activity: Vec<ActivityEntry>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModuleState {
    pub id: String,
    pub enabled: bool,
    pub pinned_sidebar: bool,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemSnapshot {
    pub os: &'static str,
    pub arch: &'static str,
    pub family: &'static str,
    pub cpu_threads: usize,
    pub app_version: &'static str,
    pub db_path: String,
    pub db_size_bytes: u64,
    pub captured_at: String,
}

