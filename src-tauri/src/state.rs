//! 应用状态：由 `tauri::Builder::manage` 注入，命令通过 `State<AppState>` 取用。

use review_core::db::Database;
use std::path::PathBuf;
use std::sync::Mutex;

pub struct AppState {
    /// SQLite 连接由 Mutex 串行化（个人桌面应用命令均为毫秒级）
    pub db: Mutex<Database>,
    /// `<app_data_dir>`：导出兜底目录为 `<data_dir>/exports/`
    pub data_dir: PathBuf,
    /// `<app_data_dir>/shots`（Database 内部已持有同一路径，这里保留供壳层备用）
    #[allow(dead_code)]
    pub shots_dir: PathBuf,
}
