//! xlsx 导出：30 列固定映射、存款行、导出前校验、文件名与目录选择。
//!
//! 列顺序、类型与「复盘大师 Online」导出模板严格对齐：
//! - 文本列（含 openTime / closeTime）写字符串，日期天然为文本；
//! - 数值列写 f64；布尔列写真布尔；
//! - 空文本不产生单元格（rust_xlsxwriter 忽略空字符串），读回为空白；
//! - `commision` 保留模板原始拼写（单 m）。

pub mod xlsx;

use crate::db::orders::normalize_order;
use crate::db::Database;
use crate::error::CoreError;
use crate::model::{
    ExportRequest, ExportResult, Order, OrderStatus,
};
use chrono::{DateTime, Local};
use serde::Serialize;
use std::path::{Path, PathBuf};

pub const EXPORT_SHEET_NAME: &str = "Trade History";
pub const EXPORT_COLUMN_COUNT: usize = 30;
/// Excel 单工作表行数上限
pub const EXCEL_MAX_ROWS: usize = 1_048_576;
/// Excel 单元格字符数上限
pub const EXCEL_MAX_CELL_CHARS: usize = 32_767;

/// 导出列说明（供导出弹窗与订单详情「全部导出字段」使用，与写 xlsx 共用同一份定义）
#[derive(Debug, Clone, Serialize)]
pub struct ExportColumn {
    pub key: &'static str,
    pub label: &'static str,
    #[serde(rename = "type")]
    pub kind: &'static str,
    pub note: &'static str,
}

const fn col(key: &'static str, label: &'static str, kind: &'static str, note: &'static str) -> ExportColumn {
    ExportColumn {
        key,
        label,
        kind,
        note,
    }
}

/// 30 列固定定义（顺序即 xlsx 第 1 行表头顺序）
pub const EXPORT_COLUMNS: [ExportColumn; EXPORT_COLUMN_COUNT] = [
    col("id", "订单编号", "number", "整数，按记录顺序递增"),
    col("symbol", "品种代码", "text", "如 ES / NQ"),
    col("type", "订单类型", "text", "BUY / SELL / BUY LIMIT / SELL LIMIT / SELL STOP"),
    col("displayUnitLabel", "点数单位", "text", "ticks 或 points"),
    col("lots", "手数", "number", "按实际手数"),
    col("lotSize", "合约乘数", "number", "ES 为 50"),
    col("minDistanceToPrice", "最小挂单距离", "number", "未使用时写 0"),
    col("openTime", "开仓时间", "datetime", "YYYY-MM-DD HH:MM:SS"),
    col("openPrice", "开仓价", "number", "保留 decimals 位小数"),
    col("marketPrice", "平仓市价", "number", "成交/取消时的市价"),
    col("swap", "库存费", "number", "无则 0"),
    col("commision", "佣金", "number", "模板原始拼写，保留单 m"),
    col("points", "点数", "number", "可为负数"),
    col("profit", "盈亏", "number", "账户货币金额"),
    col("sl", "止损价", "number", "未设置写 0"),
    col("tp", "止盈价", "number", "未设置写 0"),
    col("decimals", "小数位", "number", "如 2"),
    col("comment", "备注", "text", "可空"),
    col("magicNumber", "魔术编号", "number", "无则 0"),
    col("closePrice", "平仓价", "number", "未平仓写 0"),
    col("closeTime", "平仓时间", "datetime", "YYYY-MM-DD HH:MM:SS"),
    col("orderStatus", "订单状态", "text", "Filled / Cancelled / None"),
    col("openedByEA", "是否 EA 开仓", "boolean", "true / false"),
    col("ea", "EA 名称", "text", "无则空字符串"),
    col("tags", "标签", "text", "多个标签用英文逗号分隔"),
    col("isGhost", "是否模拟单", "boolean", "true / false"),
    col("confidenceLevel", "信心等级", "text", "High / Medium / Low / NotSet"),
    col("screenshots", "截图", "text", "多个文件名用英文逗号分隔"),
    col("backadjustment", "是否复权", "boolean", "true / false"),
    col("checklist", "检查清单", "text", "完成项用 | 分隔"),
];

/// 返回 30 列定义（`get_export_schema` 命令）
pub fn export_schema() -> Vec<ExportColumn> {
    EXPORT_COLUMNS.to_vec()
}

/// 导出时的一行（30 列与 `EXPORT_COLUMNS` 顺序一致；存款行也用它表示）
#[derive(Debug, Clone)]
pub struct ExportRow {
    pub id: f64,
    pub symbol: String,
    pub order_type: String,
    pub display_unit_label: String,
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
    pub decimals: f64,
    pub comment: String,
    pub magic_number: f64,
    pub close_price: f64,
    pub close_time: String,
    pub order_status: String,
    pub opened_by_ea: bool,
    pub ea: String,
    pub tags: String,
    pub is_ghost: bool,
    pub confidence_level: String,
    pub screenshots: String,
    pub backadjustment: bool,
    pub checklist: String,
}

/// 虚拟存款行（id = 0，固定首条数据行；不入库，仅在导出时生成）。
/// `profit = initial_deposit`（默认 10000）；其余空列按「文本留空、数值 0、布尔 false」补齐。
pub fn deposit_row(initial_deposit: f64) -> ExportRow {
    ExportRow {
        id: 0.0,
        symbol: String::new(),
        order_type: "DEPOSIT".to_string(),
        display_unit_label: String::new(),
        lots: 0.0,
        lot_size: 10000.0,
        min_distance_to_price: 0.0,
        open_time: "2003-01-02 00:00:00".to_string(),
        open_price: 0.0,
        market_price: 0.0,
        swap: 0.0,
        commision: 0.0,
        points: 0.0,
        profit: clean_zero(initial_deposit),
        sl: 0.0,
        tp: 0.0,
        decimals: 5.0,
        comment: "初始存款".to_string(),
        magic_number: 0.0,
        close_price: 0.0,
        close_time: "2003-01-02 00:00:00".to_string(),
        order_status: "None".to_string(),
        opened_by_ea: false,
        ea: String::new(),
        tags: String::new(),
        is_ghost: false,
        confidence_level: String::new(),
        screenshots: String::new(),
        backadjustment: false,
        checklist: String::new(),
    }
}

fn clean_zero(v: f64) -> f64 {
    if v == 0.0 {
        0.0
    } else {
        v
    }
}

fn clean(v: f64) -> f64 {
    clean_zero(v)
}

/// 订单 → 导出行（自动列：marketPrice = closePrice、tags 逗号拼接、checklist 竖线拼接、screenshots 文件名逗号拼接）
pub fn row_from_order(o: &Order) -> ExportRow {
    ExportRow {
        id: o.id as f64,
        symbol: o.symbol.clone(),
        order_type: o.order_type.as_str().to_string(),
        display_unit_label: o.display_unit_label.as_str().to_string(),
        lots: clean(o.lots),
        lot_size: clean(o.lot_size),
        min_distance_to_price: clean(o.min_distance_to_price),
        open_time: o.open_time.clone(),
        open_price: clean(o.open_price),
        market_price: clean(o.market_price),
        swap: clean(o.swap),
        commision: clean(o.commision),
        points: clean(o.points),
        profit: clean(o.profit),
        sl: clean(o.sl),
        tp: clean(o.tp),
        decimals: o.decimals as f64,
        comment: o.comment.clone(),
        magic_number: o.magic_number as f64,
        close_price: clean(o.close_price),
        close_time: o.close_time.clone(),
        order_status: o.order_status.as_str().to_string(),
        opened_by_ea: o.opened_by_ea,
        ea: o.ea.clone(),
        tags: o.tags.join(","),
        is_ghost: o.is_ghost,
        confidence_level: o.confidence_level.as_str().to_string(),
        screenshots: o
            .screenshots
            .iter()
            .map(|s| s.file_name.as_str())
            .collect::<Vec<_>>()
            .join(","),
        backadjustment: o.backadjustment,
        checklist: o.checklist.join("|"),
    }
}

/// 账户名合法化：`\ / : * ? " < > |`、换行、制表符替换为 `_` 并 trim；空则 `Account`。
pub fn sanitize_account_name(account_name: &str) -> String {
    let cleaned: String = account_name
        .trim()
        .chars()
        .map(|c| {
            if "\\/:*?\"<>|\r\n\t".contains(c) {
                '_'
            } else {
                c
            }
        })
        .collect();
    let trimmed = cleaned.trim().to_string();
    if trimmed.is_empty() {
        "Account".to_string()
    } else {
        trimmed
    }
}

/// 导出文件名：`Terminal_<名称>_DD-MM-YYYY_HH-mm.xlsx`（时间取导出瞬间本地时间）
pub fn export_file_name(account_name: &str, now: DateTime<Local>) -> String {
    format!(
        "Terminal_{}_{}.xlsx",
        sanitize_account_name(account_name),
        now.format("%d-%m-%Y_%H-%M")
    )
}

/// 导出前校验结果
#[derive(Debug, Default)]
pub struct ExportValidation {
    pub errors: Vec<String>,
    pub warnings: Vec<String>,
}

/// 导出前校验（`orders` 应已执行 `normalize_order`）。
/// Errors 阻止导出；Warnings 不阻止，随 `ExportResult.warnings` 返回。
pub fn validate_for_export(orders: &[Order], shots_dir: &Path) -> ExportValidation {
    let mut out = ExportValidation::default();
    if orders.is_empty() {
        out.errors.push("没有可导出的订单".to_string());
        return out;
    }
    if orders.len() + 2 > EXCEL_MAX_ROWS {
        out.errors.push(format!(
            "订单数量超过 Excel 单工作表上限（{EXCEL_MAX_ROWS} 行）"
        ));
    }

    let mut seen: std::collections::HashSet<i64> = std::collections::HashSet::new();
    for o in orders {
        let tag = format!("订单 #{}", o.id);
        if o.id <= 0 {
            out.errors.push(format!("订单编号非法：{}", o.id));
        } else if !seen.insert(o.id) {
            out.errors.push(format!("订单编号重复：{}", o.id));
        }

        // 文本列长度 ≤ 32767
        let tags = o.tags.join(",");
        let checklist = o.checklist.join("|");
        let screenshots = o
            .screenshots
            .iter()
            .map(|s| s.file_name.as_str())
            .collect::<Vec<_>>()
            .join(",");
        let texts: [(&str, &str); 12] = [
            ("symbol", &o.symbol),
            ("type", o.order_type.as_str()),
            ("displayUnitLabel", o.display_unit_label.as_str()),
            ("openTime", &o.open_time),
            ("comment", &o.comment),
            ("closeTime", &o.close_time),
            ("orderStatus", o.order_status.as_str()),
            ("ea", &o.ea),
            ("tags", &tags),
            ("confidenceLevel", o.confidence_level.as_str()),
            ("screenshots", &screenshots),
            ("checklist", &checklist),
        ];
        for (name, value) in texts {
            if value.chars().count() > EXCEL_MAX_CELL_CHARS {
                out.errors.push(format!(
                    "{tag}：{name} 超过 Excel 单元格上限（{EXCEL_MAX_CELL_CHARS} 字符）"
                ));
            }
        }

        // 数值有限性与范围
        let numbers: [(&str, f64); 12] = [
            ("lots", o.lots),
            ("lotSize", o.lot_size),
            ("minDistanceToPrice", o.min_distance_to_price),
            ("openPrice", o.open_price),
            ("marketPrice", o.market_price),
            ("swap", o.swap),
            ("commision", o.commision),
            ("points", o.points),
            ("profit", o.profit),
            ("sl", o.sl),
            ("tp", o.tp),
            ("closePrice", o.close_price),
        ];
        for (name, v) in numbers {
            if !v.is_finite() {
                out.errors.push(format!("{tag}：{name} 不是有限数字"));
            }
        }
        if !o.lots.is_finite() || o.lots <= 0.0 {
            out.errors.push(format!("{tag}：手数必须大于 0"));
        }
        if !o.lot_size.is_finite() || o.lot_size <= 0.0 {
            out.errors.push(format!("{tag}：合约乘数必须大于 0"));
        }
        if o.decimals > 6 {
            out.errors.push(format!("{tag}：小数位应在 0–6 之间"));
        }
        if !o.min_distance_to_price.is_finite() || o.min_distance_to_price < 0.0 {
            out.errors.push(format!("{tag}：最小挂单距离不能为负数"));
        }
        if o.magic_number < 0 {
            out.errors.push(format!("{tag}：魔术编号不能为负数"));
        }
        if o.symbol.trim().is_empty() {
            out.errors.push(format!("{tag}：品种代码不能为空"));
        }

        // 时间格式与先后
        let open_ok = crate::is_valid_datetime(&o.open_time);
        if !open_ok {
            out.errors.push(format!("{tag}：开仓时间格式应为 YYYY-MM-DD HH:MM:SS"));
        }
        if !o.close_time.is_empty() {
            if !crate::is_valid_datetime(&o.close_time) {
                out.errors.push(format!("{tag}：平仓时间格式应为 YYYY-MM-DD HH:MM:SS"));
            } else if open_ok && o.close_time < o.open_time {
                out.errors.push(format!("{tag}：平仓时间不能早于开仓时间"));
            }
        }

        // Warnings（不阻止导出）
        if o.order_status == OrderStatus::Filled {
            if o.close_time.is_empty() {
                out.warnings.push(format!("{tag}：状态为 Filled 但未填写平仓时间"));
            }
            if o.close_price == 0.0 {
                out.warnings.push(format!("{tag}：状态为 Filled 但平仓价为 0"));
            }
        }
        if o.order_status == OrderStatus::None && !o.close_time.is_empty() {
            out.warnings.push(format!("{tag}：状态为 None 但填写了平仓时间"));
        }
        for s in &o.screenshots {
            if !shots_dir.join(&s.file_name).exists() {
                out.warnings.push(format!("{tag}：截图文件缺失（{}）", s.file_name));
            }
        }
    }
    out
}

/// 导出目标目录：`download_dir` → `document_dir` → `<app_data_dir>/exports/`，不存在则创建。
#[derive(Debug, Clone)]
pub struct ExportDirs {
    pub download_dir: Option<PathBuf>,
    pub document_dir: Option<PathBuf>,
    pub app_data_dir: PathBuf,
}

fn pick_export_dir(dirs: &ExportDirs) -> Result<PathBuf, CoreError> {
    let candidates: Vec<PathBuf> = [
        dirs.download_dir.clone(),
        dirs.document_dir.clone(),
        Some(dirs.app_data_dir.join("exports")),
    ]
    .into_iter()
    .flatten()
    .collect();
    for dir in &candidates {
        if std::fs::create_dir_all(dir).is_ok() {
            return Ok(dir.clone());
        }
    }
    Err(CoreError::export(format!(
        "无法创建导出目录（已尝试：{}）",
        candidates
            .iter()
            .map(|p| p.display().to_string())
            .collect::<Vec<_>>()
            .join("、")
    )))
}

/// 以当前本地时间导出（供 Tauri 壳层调用；测试用 `export_orders` 注入固定时间）
pub fn export_orders_now(
    db: &Database,
    request: &ExportRequest,
    dirs: &ExportDirs,
) -> Result<ExportResult, CoreError> {
    export_orders(db, request, dirs, Local::now())
}

/// 导出订单为 xlsx。`now` 由调用方注入（便于测试文件名）。
pub fn export_orders(
    db: &Database,
    request: &ExportRequest,
    dirs: &ExportDirs,
    now: DateTime<Local>,
) -> Result<ExportResult, CoreError> {
    let mut orders = db.load_orders_for_export(request)?;
    for o in orders.iter_mut() {
        normalize_order(o);
    }

    let validation = validate_for_export(&orders, db.shots_dir());
    if !validation.errors.is_empty() {
        return Err(CoreError::validation(validation.errors.join("\n")));
    }

    let settings = db.get_settings()?;
    let file_name = export_file_name(&settings.account_name, now);
    let dir = pick_export_dir(dirs)?;
    let path = dir.join(&file_name);

    let deposit = deposit_row(settings.initial_deposit);
    let rows: Vec<ExportRow> = orders.iter().map(row_from_order).collect();
    xlsx::write_workbook(&path, &deposit, &rows)?;

    Ok(ExportResult {
        path: path.to_string_lossy().into_owned(),
        file_name,
        order_count: rows.len(),
        row_count: rows.len() + 2,
        warnings: validation.warnings,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::TimeZone;

    #[test]
    fn headers_match_template_exactly() {
        let headers: Vec<&str> = EXPORT_COLUMNS.iter().map(|c| c.key).collect();
        assert_eq!(headers.len(), 30);
        let expected = [
            "id", "symbol", "type", "displayUnitLabel", "lots", "lotSize", "minDistanceToPrice",
            "openTime", "openPrice", "marketPrice", "swap", "commision", "points", "profit", "sl",
            "tp", "decimals", "comment", "magicNumber", "closePrice", "closeTime", "orderStatus",
            "openedByEA", "ea", "tags", "isGhost", "confidenceLevel", "screenshots",
            "backadjustment", "checklist",
        ];
        assert_eq!(headers, expected);
    }

    #[test]
    fn filename_sanitizes_account_name() {
        let dt = Local.with_ymd_and_hms(2026, 12, 26, 13, 40, 0).unwrap();
        assert_eq!(export_file_name("测试", dt), "Terminal_测试_26-12-2026_13-40.xlsx");
        assert_eq!(export_file_name(" A/B:C ", dt), "Terminal_A_B_C_26-12-2026_13-40.xlsx");
        let dt2 = Local.with_ymd_and_hms(2026, 12, 26, 13, 40, 59).unwrap();
        assert_eq!(export_file_name("测试", dt2), "Terminal_测试_26-12-2026_13-40.xlsx");
        assert_eq!(export_file_name("   ", dt), "Terminal_Account_26-12-2026_13-40.xlsx");
    }
}
