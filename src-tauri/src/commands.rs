//! 18 个 Tauri 命令薄封装：取 State → 加锁 → 调用 review-core → `CoreError` 转字符串。

use crate::state::AppState;
use review_core::export::{self, ExportColumn, ExportDirs};
use review_core::model::*;
use review_core::CoreError;
use tauri::{AppHandle, Manager, State};

fn err_string(e: CoreError) -> String {
    e.to_string()
}

fn lock_err<T>(_: T) -> String {
    "数据库锁异常，请重启应用".to_string()
}

// ---------------------------------------------------------------------------
// 术语（4）
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn get_glossary(state: State<'_, AppState>) -> Result<Glossary, String> {
    let db = state.db.lock().map_err(lock_err)?;
    db.get_glossary().map_err(err_string)
}

#[tauri::command]
pub fn add_term(state: State<'_, AppState>, input: TermInput) -> Result<Term, String> {
    let mut db = state.db.lock().map_err(lock_err)?;
    db.add_term(&input, &review_core::now_local_string())
        .map_err(err_string)
}

#[tauri::command]
pub fn update_term_color(state: State<'_, AppState>, id: String, color: String) -> Result<Term, String> {
    let mut db = state.db.lock().map_err(lock_err)?;
    db.update_term_color(&id, &color, &review_core::now_local_string())
        .map_err(err_string)
}

#[tauri::command]
pub fn delete_term(state: State<'_, AppState>, id: String) -> Result<(), String> {
    let mut db = state.db.lock().map_err(lock_err)?;
    db.delete_term(&id).map_err(err_string)
}

// ---------------------------------------------------------------------------
// 订单（4）
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn list_orders(state: State<'_, AppState>, query: OrderQuery) -> Result<OrderPage, String> {
    let db = state.db.lock().map_err(lock_err)?;
    db.list_orders(&query).map_err(err_string)
}

#[tauri::command]
pub fn get_order(state: State<'_, AppState>, id: i64) -> Result<OrderDetail, String> {
    let db = state.db.lock().map_err(lock_err)?;
    db.get_order(id).map_err(err_string)
}

#[tauri::command]
pub fn save_order(state: State<'_, AppState>, input: OrderInput) -> Result<OrderDetail, String> {
    let mut db = state.db.lock().map_err(lock_err)?;
    db.save_order(&input, &review_core::now_local_string())
        .map_err(err_string)
}

#[tauri::command]
pub fn delete_order(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    let mut db = state.db.lock().map_err(lock_err)?;
    db.delete_order(id).map_err(err_string)
}

// ---------------------------------------------------------------------------
// 复盘（5）
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn list_reviews(state: State<'_, AppState>, query: ReviewQuery) -> Result<ReviewListResult, String> {
    let db = state.db.lock().map_err(lock_err)?;
    db.list_reviews(&query, &review_core::today_local_date())
        .map_err(err_string)
}

#[tauri::command]
pub fn get_review(state: State<'_, AppState>, id: String) -> Result<ReviewDetail, String> {
    let db = state.db.lock().map_err(lock_err)?;
    db.get_review(&id).map_err(err_string)
}

#[tauri::command]
pub fn get_review_by_date(state: State<'_, AppState>, date: String) -> Result<Option<Review>, String> {
    let db = state.db.lock().map_err(lock_err)?;
    db.get_review_by_date(&date).map_err(err_string)
}

#[tauri::command]
pub fn save_review(state: State<'_, AppState>, input: ReviewInput) -> Result<Review, String> {
    let mut db = state.db.lock().map_err(lock_err)?;
    db.save_review(&input, &review_core::now_local_string())
        .map_err(err_string)
}

#[tauri::command]
pub fn delete_review(state: State<'_, AppState>, id: String) -> Result<(), String> {
    let mut db = state.db.lock().map_err(lock_err)?;
    db.delete_review(&id).map_err(err_string)
}

// ---------------------------------------------------------------------------
// 截图 / 设置 / 导出（5）
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn get_screenshot_data(state: State<'_, AppState>, id: i64) -> Result<ScreenshotData, String> {
    let db = state.db.lock().map_err(lock_err)?;
    db.get_screenshot_data(id).map_err(err_string)
}

#[tauri::command]
pub fn get_settings(state: State<'_, AppState>) -> Result<AppSettings, String> {
    let db = state.db.lock().map_err(lock_err)?;
    db.get_settings().map_err(err_string)
}

#[tauri::command]
pub fn update_settings(state: State<'_, AppState>, input: SettingsInput) -> Result<AppSettings, String> {
    let mut db = state.db.lock().map_err(lock_err)?;
    db.update_settings(&input, &review_core::now_local_string())
        .map_err(err_string)
}

#[tauri::command]
pub fn get_export_schema() -> Vec<ExportColumn> {
    export::export_schema()
}

#[tauri::command]
pub fn export_orders(
    app: AppHandle,
    state: State<'_, AppState>,
    request: ExportRequest,
) -> Result<ExportResult, String> {
    let db = state.db.lock().map_err(lock_err)?;
    let dirs = ExportDirs {
        download_dir: app.path().download_dir().ok(),
        document_dir: app.path().document_dir().ok(),
        app_data_dir: state.data_dir.clone(),
    };
    export::export_orders_now(&db, &request, &dirs).map_err(err_string)
}
