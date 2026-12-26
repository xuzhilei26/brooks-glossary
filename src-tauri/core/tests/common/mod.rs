#![allow(dead_code)]

use base64::engine::general_purpose::STANDARD;
use base64::Engine as _;
use review_core::db::Database;
use review_core::model::*;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

static COUNTER: AtomicU64 = AtomicU64::new(0);

/// 临时目录（Drop 时清理），每个测试独立
pub struct TempDir {
    pub path: PathBuf,
}

impl TempDir {
    pub fn new(name: &str) -> Self {
        let n = COUNTER.fetch_add(1, Ordering::SeqCst);
        let path = std::env::temp_dir().join(format!(
            "review-desk-test-{}-{}-{}-{}",
            name,
            std::process::id(),
            n,
            chrono::Local::now().timestamp_millis()
        ));
        std::fs::create_dir_all(&path).unwrap();
        TempDir { path }
    }

    pub fn db_path(&self) -> PathBuf {
        self.path.join("review-desk.db")
    }

    pub fn shots_dir(&self) -> PathBuf {
        self.path.join("shots")
    }

    pub fn open_db(&self) -> Database {
        Database::open(&self.db_path(), &self.shots_dir()).unwrap()
    }
}

impl Drop for TempDir {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.path);
    }
}

/// 合法文件头的极小 JPEG / PNG 字节（仅用于校验文件头魔数）
pub fn fake_jpeg() -> Vec<u8> {
    vec![0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, b'J', b'F', b'I', b'F', 0x00, 0x01]
}

pub fn fake_png() -> Vec<u8> {
    vec![0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D]
}

pub fn data_url(mime: &str, bytes: &[u8]) -> String {
    format!("data:{mime};base64,{}", STANDARD.encode(bytes))
}

pub fn new_shot(name: &str) -> ScreenshotInput {
    ScreenshotInput {
        id: None,
        data_url: Some(data_url("image/jpeg", &fake_jpeg())),
        original_name: name.to_string(),
        width: Some(1400),
        height: Some(900),
    }
}

pub fn sample_filled_input() -> OrderInput {
    OrderInput {
        id: None,
        symbol: "ES".to_string(),
        order_type: OrderType::Buy,
        display_unit_label: DisplayUnit::Ticks,
        lots: 1.0,
        lot_size: 50.0,
        min_distance_to_price: 0.0,
        open_time: "2026-12-22 05:07:29".to_string(),
        open_price: 7471.25,
        market_price: 0.0,
        swap: -0.35,
        commision: 4.2,
        points: -14.0,
        profit: -175.0,
        sl: 7468.0,
        tp: 0.0,
        decimals: 2,
        comment: "止损离场".to_string(),
        magic_number: 0,
        close_price: 7468.75,
        close_time: "2026-12-22 05:14:53".to_string(),
        order_status: OrderStatus::Filled,
        opened_by_ea: false,
        ea: String::new(),
        tags: vec!["止损".to_string(), "回调失败".to_string()],
        is_ghost: false,
        confidence_level: ConfidenceLevel::Medium,
        backadjustment: false,
        checklist: vec!["趋势方向已确认".to_string(), "止损在信号 K 线外".to_string()],
        screenshots: Vec::new(),
    }
}

pub fn sample_cancelled_input() -> OrderInput {
    OrderInput {
        id: None,
        symbol: "ES".to_string(),
        order_type: OrderType::SellStop,
        display_unit_label: DisplayUnit::Ticks,
        lots: 1.0,
        lot_size: 50.0,
        min_distance_to_price: 0.0,
        open_time: "2026-12-22 04:14:57".to_string(),
        open_price: 7469.5,
        market_price: 9999.0, // 保存时应被强制同步为 close_price
        swap: 0.0,
        commision: 0.0,
        points: 139.0,
        profit: 99.0, // Cancelled 保存时应归零
        sl: -5.0,     // 负值应归一为 0
        tp: -1.0,
        decimals: 2,
        comment: String::new(),
        magic_number: 0,
        close_price: 7504.25,
        close_time: "2026-12-22 06:44:57".to_string(),
        order_status: OrderStatus::Cancelled,
        opened_by_ea: true,
        ea: "MomentumEA".to_string(),
        tags: vec!["SELL STOP".to_string(), "未触发".to_string()],
        is_ghost: false,
        confidence_level: ConfidenceLevel::Low,
        backadjustment: false,
        checklist: Vec::new(),
        screenshots: Vec::new(),
    }
}

pub fn sample_none_input() -> OrderInput {
    OrderInput {
        symbol: "NQ".to_string(),
        order_type: OrderType::BuyLimit,
        open_time: "2026-12-23 10:00:00".to_string(),
        open_price: 18000.0,
        points: -2.0,
        profit: 50.0,
        close_time: String::new(),
        order_status: OrderStatus::None,
        comment: "挂单未成交".to_string(),
        ..OrderInput::default()
    }
}

pub fn export_dirs(tmp: &TempDir, download: Option<PathBuf>) -> review_core::export::ExportDirs {
    review_core::export::ExportDirs {
        download_dir: download,
        document_dir: None,
        app_data_dir: tmp.path.clone(),
    }
}

pub fn file_exists(path: &Path) -> bool {
    path.is_file()
}
