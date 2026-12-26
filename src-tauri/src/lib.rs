//! 复盘 Review Desk —— Tauri 壳层。
//!
//! 业务规则（模型、SQLite、种子词库、xlsx 导出）全部在纯 Rust 的 `review-core` crate；
//! 这里只负责：启动时准备数据目录、打开数据库、注入状态，并注册 18 个薄封装命令。

mod commands;
mod state;

use state::AppState;
use std::sync::Mutex;
use tauri::Manager;

fn boxed_err(msg: impl Into<String>) -> Box<dyn std::error::Error> {
    Box::new(std::io::Error::other(msg.into()))
}

/// 启动 Tauri 应用并注册命令。
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let data_dir = app
                .path()
                .app_data_dir()
                .map_err(|e| boxed_err(format!("无法获取应用数据目录：{e}")))?;
            std::fs::create_dir_all(&data_dir)
                .map_err(|e| boxed_err(format!("无法创建应用数据目录：{e}")))?;
            let shots_dir = data_dir.join("shots");
            std::fs::create_dir_all(&shots_dir)
                .map_err(|e| boxed_err(format!("无法创建截图目录：{e}")))?;

            let db_path = data_dir.join("review-desk.db");
            let db = review_core::db::Database::open(&db_path, &shots_dir)
                .map_err(|e| boxed_err(format!("初始化数据库失败：{e}")))?;

            app.manage(AppState {
                db: Mutex::new(db),
                data_dir,
                shots_dir,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_glossary,
            commands::add_term,
            commands::update_term_color,
            commands::delete_term,
            commands::list_orders,
            commands::get_order,
            commands::save_order,
            commands::delete_order,
            commands::list_reviews,
            commands::get_review,
            commands::get_review_by_date,
            commands::save_review,
            commands::delete_review,
            commands::get_screenshot_data,
            commands::get_settings,
            commands::update_settings,
            commands::get_export_schema,
            commands::export_orders,
        ])
        .run(tauri::generate_context!())
        .expect("启动 Tauri 应用失败");
}
