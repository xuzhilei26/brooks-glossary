//! 复盘 Review Desk 核心 crate：模型、SQLite 持久化、内置词库种子与 xlsx 导出。
//! 不依赖 Tauri / GTK / WebKit，可脱离桌面环境 `cargo test -p review-core`。

pub mod db;
pub mod error;
pub mod export;
pub mod model;
pub mod seed;

pub use db::orders::normalize_order;
pub use error::CoreError;

use chrono::{Local, NaiveDate, NaiveDateTime};

/// 当前本地时间文本：`YYYY-MM-DD HH:MM:SS`
pub fn now_local_string() -> String {
    Local::now().format("%Y-%m-%d %H:%M:%S").to_string()
}

/// 当前本地日期：`YYYY-MM-DD`
pub fn today_local_date() -> String {
    Local::now().format("%Y-%m-%d").to_string()
}

/// 严格校验 `YYYY-MM-DD`：形状 + 合法日期
pub fn is_valid_date(s: &str) -> bool {
    let b = s.as_bytes();
    if b.len() != 10 {
        return false;
    }
    for (i, ch) in b.iter().enumerate() {
        let ok = match i {
            4 | 7 => *ch == b'-',
            _ => ch.is_ascii_digit(),
        };
        if !ok {
            return false;
        }
    }
    NaiveDate::parse_from_str(s, "%Y-%m-%d").is_ok()
}

/// 严格校验 `YYYY-MM-DD HH:MM:SS`：形状 + 合法时间
pub fn is_valid_datetime(s: &str) -> bool {
    let b = s.as_bytes();
    if b.len() != 19 {
        return false;
    }
    for (i, ch) in b.iter().enumerate() {
        let ok = match i {
            4 | 7 => *ch == b'-',
            10 => *ch == b' ',
            13 | 16 => *ch == b':',
            _ => ch.is_ascii_digit(),
        };
        if !ok {
            return false;
        }
    }
    NaiveDateTime::parse_from_str(s, "%Y-%m-%d %H:%M:%S").is_ok()
}

/// `#RRGGBB`（6 位十六进制）
pub fn is_hex_color(s: &str) -> bool {
    let b = s.as_bytes();
    b.len() == 7 && b[0] == b'#' && b[1..].iter().all(|c| c.is_ascii_hexdigit())
}

pub use export::sanitize_account_name;
