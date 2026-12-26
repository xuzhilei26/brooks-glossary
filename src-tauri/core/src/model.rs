//! 数据模型与前后端 DTO 契约。
//!
//! 约定：数据库列用 snake_case；对前端的 DTO 用 camelCase（`#[serde(rename_all = "camelCase")]`），
//! 字段名与原型 `MOCK.*` 保持一致。注意 `openedByEA` 必须显式 `rename`（`rename_all` 会生成错误的 `openedByEa`）。

use serde::{Deserialize, Serialize};

pub const DEFAULT_ACCOUNT_NAME: &str = "复盘账户";
pub const DEFAULT_INITIAL_DEPOSIT: f64 = 10000.0;
pub const DEFAULT_CURRENCY: &str = "USD";

/// 复盘正向标签（统计「最常见错误」时排除；前后端各保留一处常量）
pub const POSITIVE_REVIEW_TAGS: [&str; 5] = ["按计划", "耐心", "空仓", "H2", "趋势恢复"];

/// 预设错误标签（供前端参考；不强制限制自定义标签）
pub const PRESET_REVIEW_TAGS: [&str; 11] = [
    "追单",
    "过度交易",
    "提前止盈",
    "止损过近",
    "情绪化",
    "错过入场",
    "逆势",
    "复盘不具体",
    "空仓",
    "按计划",
    "耐心",
];

// ---------------------------------------------------------------------------
// 枚举
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum OrderType {
    #[serde(rename = "BUY")]
    Buy,
    #[serde(rename = "SELL")]
    Sell,
    #[serde(rename = "BUY LIMIT")]
    BuyLimit,
    #[serde(rename = "SELL LIMIT")]
    SellLimit,
    #[serde(rename = "SELL STOP")]
    SellStop,
}

impl OrderType {
    pub const ALL: [OrderType; 5] = [
        OrderType::Buy,
        OrderType::Sell,
        OrderType::BuyLimit,
        OrderType::SellLimit,
        OrderType::SellStop,
    ];

    pub fn as_str(self) -> &'static str {
        match self {
            OrderType::Buy => "BUY",
            OrderType::Sell => "SELL",
            OrderType::BuyLimit => "BUY LIMIT",
            OrderType::SellLimit => "SELL LIMIT",
            OrderType::SellStop => "SELL STOP",
        }
    }

    pub fn parse(s: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|v| v.as_str() == s)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum OrderStatus {
    Filled,
    Cancelled,
    None,
}

impl Default for OrderStatus {
    fn default() -> Self {
        OrderStatus::Filled
    }
}

impl OrderStatus {
    pub const ALL: [OrderStatus; 3] = [OrderStatus::Filled, OrderStatus::Cancelled, OrderStatus::None];

    pub fn as_str(self) -> &'static str {
        match self {
            OrderStatus::Filled => "Filled",
            OrderStatus::Cancelled => "Cancelled",
            OrderStatus::None => "None",
        }
    }

    pub fn parse(s: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|v| v.as_str() == s)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum DisplayUnit {
    Ticks,
    Points,
}

impl Default for DisplayUnit {
    fn default() -> Self {
        DisplayUnit::Ticks
    }
}

impl DisplayUnit {
    pub const ALL: [DisplayUnit; 2] = [DisplayUnit::Ticks, DisplayUnit::Points];

    pub fn as_str(self) -> &'static str {
        match self {
            DisplayUnit::Ticks => "ticks",
            DisplayUnit::Points => "points",
        }
    }

    pub fn parse(s: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|v| v.as_str() == s)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ConfidenceLevel {
    High,
    Medium,
    Low,
    NotSet,
}

impl Default for ConfidenceLevel {
    fn default() -> Self {
        ConfidenceLevel::Medium
    }
}

impl ConfidenceLevel {
    pub const ALL: [ConfidenceLevel; 4] = [
        ConfidenceLevel::High,
        ConfidenceLevel::Medium,
        ConfidenceLevel::Low,
        ConfidenceLevel::NotSet,
    ];

    pub fn as_str(self) -> &'static str {
        match self {
            ConfidenceLevel::High => "High",
            ConfidenceLevel::Medium => "Medium",
            ConfidenceLevel::Low => "Low",
            ConfidenceLevel::NotSet => "NotSet",
        }
    }

    pub fn parse(s: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|v| v.as_str() == s)
    }
}

// ---------------------------------------------------------------------------
// 订单
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Screenshot {
    pub id: i64,
    pub file_name: String,
    pub original_name: String,
    pub mime: String,
    pub byte_size: i64,
    pub width: Option<i64>,
    pub height: Option<i64>,
    pub sort_order: i64,
}

/// 截图保存入参：已存在的截图只带 `id`（更新顺序），新截图带 `dataUrl`。
#[derive(Debug, Clone, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenshotInput {
    #[serde(default)]
    pub id: Option<i64>,
    #[serde(default)]
    pub data_url: Option<String>,
    #[serde(default)]
    pub original_name: String,
    #[serde(default)]
    pub width: Option<i64>,
    #[serde(default)]
    pub height: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Order {
    pub id: i64,
    pub symbol: String,
    #[serde(rename = "type")]
    pub order_type: OrderType,
    pub display_unit_label: DisplayUnit,
    pub lots: f64,
    pub lot_size: f64,
    pub min_distance_to_price: f64,
    pub open_time: String,
    pub open_price: f64,
    pub market_price: f64,
    pub swap: f64,
    pub commision: f64,
    pub points: f64,
    pub profit: f64,
    pub sl: f64,
    pub tp: f64,
    pub decimals: u32,
    pub comment: String,
    pub magic_number: i64,
    pub close_price: f64,
    pub close_time: String,
    pub order_status: OrderStatus,
    #[serde(rename = "openedByEA")]
    pub opened_by_ea: bool,
    pub ea: String,
    pub tags: Vec<String>,
    pub is_ghost: bool,
    pub confidence_level: ConfidenceLevel,
    pub screenshots: Vec<Screenshot>,
    pub backadjustment: bool,
    pub checklist: Vec<String>,
}

fn default_lot_size() -> f64 {
    50.0
}

fn default_decimals() -> u32 {
    2
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OrderInput {
    #[serde(default)]
    pub id: Option<i64>,
    pub symbol: String,
    #[serde(rename = "type")]
    pub order_type: OrderType,
    #[serde(default)]
    pub display_unit_label: DisplayUnit,
    pub lots: f64,
    #[serde(default = "default_lot_size")]
    pub lot_size: f64,
    #[serde(default)]
    pub min_distance_to_price: f64,
    pub open_time: String,
    pub open_price: f64,
    #[serde(default)]
    pub market_price: f64,
    #[serde(default)]
    pub swap: f64,
    #[serde(default)]
    pub commision: f64,
    #[serde(default)]
    pub points: f64,
    #[serde(default)]
    pub profit: f64,
    #[serde(default)]
    pub sl: f64,
    #[serde(default)]
    pub tp: f64,
    #[serde(default = "default_decimals")]
    pub decimals: u32,
    #[serde(default)]
    pub comment: String,
    #[serde(default)]
    pub magic_number: i64,
    #[serde(default)]
    pub close_price: f64,
    #[serde(default)]
    pub close_time: String,
    #[serde(default)]
    pub order_status: OrderStatus,
    #[serde(rename = "openedByEA", default)]
    pub opened_by_ea: bool,
    #[serde(default)]
    pub ea: String,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub is_ghost: bool,
    #[serde(default)]
    pub confidence_level: ConfidenceLevel,
    #[serde(default)]
    pub backadjustment: bool,
    #[serde(default)]
    pub checklist: Vec<String>,
    #[serde(default)]
    pub screenshots: Vec<ScreenshotInput>,
}

impl Default for OrderInput {
    fn default() -> Self {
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
            swap: 0.0,
            commision: 0.0,
            points: 0.0,
            profit: 0.0,
            sl: 0.0,
            tp: 0.0,
            decimals: 2,
            comment: String::new(),
            magic_number: 0,
            close_price: 0.0,
            close_time: String::new(),
            order_status: OrderStatus::Filled,
            opened_by_ea: false,
            ea: String::new(),
            tags: Vec::new(),
            is_ghost: false,
            confidence_level: ConfidenceLevel::Medium,
            backadjustment: false,
            checklist: Vec::new(),
            screenshots: Vec::new(),
        }
    }
}

/// 订单列表 / 导出共用的筛选条件
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OrderFilter {
    #[serde(default)]
    pub q: Option<String>,
    #[serde(rename = "type", default)]
    pub order_type: Option<String>,
    #[serde(default)]
    pub status: Option<String>,
    #[serde(default)]
    pub confidence: Option<String>,
    #[serde(default)]
    pub date_from: Option<String>,
    #[serde(default)]
    pub date_to: Option<String>,
}

impl OrderFilter {
    pub fn is_empty(&self) -> bool {
        let blank = |v: &Option<String>| v.as_deref().map(str::trim).unwrap_or("").is_empty();
        blank(&self.q)
            && blank(&self.order_type)
            && blank(&self.status)
            && blank(&self.confidence)
            && blank(&self.date_from)
            && blank(&self.date_to)
    }
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OrderQuery {
    #[serde(default)]
    pub q: Option<String>,
    #[serde(rename = "type", default)]
    pub order_type: Option<String>,
    #[serde(default)]
    pub status: Option<String>,
    #[serde(default)]
    pub confidence: Option<String>,
    #[serde(default)]
    pub date_from: Option<String>,
    #[serde(default)]
    pub date_to: Option<String>,
    #[serde(default)]
    pub sort_by: Option<String>,
    #[serde(default)]
    pub sort_dir: Option<String>,
    #[serde(default)]
    pub page: Option<u32>,
    #[serde(default)]
    pub page_size: Option<u32>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OrderSummary {
    pub count: i64,
    pub filled: i64,
    pub cancelled: i64,
    pub net_profit: f64,
    pub total_points: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OrderPage {
    pub items: Vec<Order>,
    pub total: i64,
    pub page: u32,
    pub page_size: u32,
    pub summary: OrderSummary,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LinkedReview {
    pub id: String,
    pub date: String,
    pub title: String,
    pub score: u8,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OrderDetail {
    #[serde(flatten)]
    pub order: Order,
    pub linked_review: Option<LinkedReview>,
}

// ---------------------------------------------------------------------------
// 复盘
// ---------------------------------------------------------------------------

pub const SECTION_MARKET: &str = "market";
pub const SECTION_EXECUTION: &str = "execution";
pub const SECTION_MISTAKES: &str = "mistakes";
pub const SECTION_IMPROVE: &str = "improve";

/// 固定四节：(key, 标题)
pub const SECTION_DEFS: [(&str, &str); 4] = [
    (SECTION_MARKET, "市场背景"),
    (SECTION_EXECUTION, "今日执行"),
    (SECTION_MISTAKES, "主要错误"),
    (SECTION_IMPROVE, "明日改进"),
];

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReviewSection {
    pub key: String,
    pub title: String,
    pub body: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ReviewSectionInput {
    pub key: String,
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub body: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Review {
    pub id: String,
    pub date: String,
    pub title: String,
    pub score: u8,
    pub tags: Vec<String>,
    pub order_ids: Vec<i64>,
    pub sections: Vec<ReviewSection>,
    pub screenshots: Vec<Screenshot>,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewInput {
    #[serde(default)]
    pub id: Option<String>,
    pub date: String,
    pub title: String,
    pub score: u8,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub order_ids: Vec<i64>,
    #[serde(default)]
    pub sections: Vec<ReviewSectionInput>,
    #[serde(default)]
    pub screenshots: Vec<ScreenshotInput>,
}

impl Default for ReviewInput {
    fn default() -> Self {
        ReviewInput {
            id: None,
            date: "2026-12-22".to_string(),
            title: "复盘标题".to_string(),
            score: 3,
            tags: Vec::new(),
            order_ids: Vec::new(),
            sections: vec![ReviewSectionInput {
                key: SECTION_MARKET.to_string(),
                title: None,
                body: "市场背景正文".to_string(),
            }],
            screenshots: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewQuery {
    #[serde(default)]
    pub q: Option<String>,
    #[serde(default)]
    pub score: Option<u8>,
    #[serde(default)]
    pub sort: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewSummary {
    pub total: i64,
    pub avg_score: Option<f64>,
    pub top_error_tag: Option<String>,
    pub top_error_tag_count: i64,
    pub streak_days: i64,
    pub linked_order_count: i64,
    pub screenshot_count: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewListResult {
    pub items: Vec<Review>,
    pub summary: ReviewSummary,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewRef {
    pub id: String,
    pub date: String,
    pub title: String,
    pub score: u8,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewDetail {
    #[serde(flatten)]
    pub review: Review,
    pub linked_orders: Vec<Order>,
    pub prev: Option<ReviewRef>,
    pub next: Option<ReviewRef>,
}

// ---------------------------------------------------------------------------
// 术语
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Term {
    pub id: String,
    pub abbr: String,
    pub zh: String,
    pub en: String,
    pub cat: String,
    pub sec: u8,
    pub color: String,
    /// DTO 字段名与原型一致：`custom`
    #[serde(rename = "custom")]
    pub is_custom: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TermInput {
    pub abbr: String,
    pub zh: String,
    #[serde(default)]
    pub en: String,
    pub cat: String,
    pub sec: u8,
    #[serde(default)]
    pub color: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Category {
    pub id: String,
    pub zh: String,
    pub en: String,
    pub color: String,
    pub desc: String,
    #[serde(default)]
    pub count: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct Glossary {
    pub sections: Vec<String>,
    pub categories: Vec<Category>,
    pub entries: Vec<Term>,
    pub total: usize,
}

// ---------------------------------------------------------------------------
// 设置
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub account_name: String,
    pub initial_deposit: f64,
    pub currency: String,
}

impl Default for AppSettings {
    fn default() -> Self {
        AppSettings {
            account_name: DEFAULT_ACCOUNT_NAME.to_string(),
            initial_deposit: DEFAULT_INITIAL_DEPOSIT,
            currency: DEFAULT_CURRENCY.to_string(),
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SettingsInput {
    pub account_name: String,
    pub initial_deposit: f64,
    #[serde(default)]
    pub currency: Option<String>,
}

// ---------------------------------------------------------------------------
// 截图数据 / 导出
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenshotData {
    pub id: i64,
    pub mime: String,
    pub data_url: String,
}

#[derive(Debug, Clone, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportRequest {
    #[serde(default)]
    pub ids: Option<Vec<i64>>,
    #[serde(default)]
    pub filter: Option<OrderFilter>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportResult {
    pub path: String,
    pub file_name: String,
    pub order_count: usize,
    pub row_count: usize,
    pub warnings: Vec<String>,
}
