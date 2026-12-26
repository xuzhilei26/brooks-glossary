//! rust_xlsxwriter 写入：单 sheet `Trade History`，第 1 行 30 列表头，第 2 行存款行，其后订单按传入顺序。
//!
//! 已知边界（实测）：
//! - `write_string(..., "")` 会被 rust_xlsxwriter 忽略，不产生单元格（读回为空白）；
//! - 文本日期保持文本，不会转成日期序列号；
//! - 布尔用 `write_boolean` 写真布尔；
//! - 先写 `<目标>.tmp` 再改名，避免留下半成品。

use crate::error::CoreError;
use crate::export::{ExportRow, EXPORT_COLUMNS, EXPORT_SHEET_NAME};
use rust_xlsxwriter::{Format, Workbook, Worksheet};
use std::path::Path;

pub(crate) fn write_workbook(
    path: &Path,
    deposit: &ExportRow,
    rows: &[ExportRow],
) -> Result<(), CoreError> {
    let mut workbook = Workbook::new();
    let sheet = workbook.add_worksheet();
    sheet.set_name(EXPORT_SHEET_NAME)?;

    let bold = Format::new().set_bold();
    for (col, def) in EXPORT_COLUMNS.iter().enumerate() {
        sheet.write_string_with_format(0, col as u16, def.key, &bold)?;
    }

    write_row(sheet, 1, deposit)?;
    for (index, row) in rows.iter().enumerate() {
        write_row(sheet, (index + 2) as u32, row)?;
    }

    // openTime / closeTime 列宽 20
    sheet.set_column_width(7, 20)?;
    sheet.set_column_width(20, 20)?;

    let file_name = path
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| "export.xlsx".to_string());
    let tmp_path = path.with_file_name(format!("{file_name}.tmp"));
    workbook.save(&tmp_path)?;

    if let Err(e) = std::fs::rename(&tmp_path, path) {
        // Windows 下目标已存在且被占用等情况：先删除旧文件再重试（同名覆盖）
        if path.exists() {
            std::fs::remove_file(path)?;
            std::fs::rename(&tmp_path, path)?;
        } else {
            let _ = std::fs::remove_file(&tmp_path);
            return Err(CoreError::export(format!("保存导出文件失败：{e}")));
        }
    }
    Ok(())
}

fn write_row(sheet: &mut Worksheet, row: u32, r: &ExportRow) -> Result<(), CoreError> {
    // 文本列（12）：空字符串会被 rust_xlsxwriter 忽略 → 空白单元格
    let texts: [(u16, &str); 12] = [
        (1, &r.symbol),
        (2, &r.order_type),
        (3, &r.display_unit_label),
        (7, &r.open_time),
        (17, &r.comment),
        (20, &r.close_time),
        (21, &r.order_status),
        (23, &r.ea),
        (24, &r.tags),
        (26, &r.confidence_level),
        (27, &r.screenshots),
        (29, &r.checklist),
    ];
    for (col, value) in texts {
        sheet.write_string(row, col, value)?;
    }

    // 数值列（15）：整型列也以 f64 写入；-0.0 归一为 0.0
    let nums: [(u16, f64); 15] = [
        (0, r.id),
        (4, r.lots),
        (5, r.lot_size),
        (6, r.min_distance_to_price),
        (8, r.open_price),
        (9, r.market_price),
        (10, r.swap),
        (11, r.commision),
        (12, r.points),
        (13, r.profit),
        (14, r.sl),
        (15, r.tp),
        (16, r.decimals),
        (18, r.magic_number),
        (19, r.close_price),
    ];
    for (col, value) in nums {
        sheet.write_number(row, col, if value == 0.0 { 0.0 } else { value })?;
    }

    // 布尔列（3）：真布尔
    sheet.write_boolean(row, 22, r.opened_by_ea)?;
    sheet.write_boolean(row, 25, r.is_ghost)?;
    sheet.write_boolean(row, 28, r.backadjustment)?;
    Ok(())
}
