//! P6：xlsx 导出 30 列严格对齐 + calamine 回读断言 + 存款行 / Cancelled 行 / 排序 / 文件名 / 校验。

mod common;

use calamine::{open_workbook_auto, Data, Reader};
use chrono::{Local, TimeZone};
use common::*;
use review_core::db::Database;
use review_core::export::{
    export_file_name, export_orders, export_schema, ExportDirs, EXPORT_COLUMNS,
};
use review_core::model::*;

const NOW: &str = "2026-12-26 10:00:00";

fn fixed_now() -> chrono::DateTime<Local> {
    Local.with_ymd_and_hms(2026, 12, 26, 13, 40, 0).unwrap()
}

fn header_index(key: &str) -> usize {
    EXPORT_COLUMNS.iter().position(|c| c.key == key).unwrap()
}

struct Sheet {
    rows: Vec<Vec<Data>>,
}

impl Sheet {
    fn read(path: &std::path::Path) -> Sheet {
        let mut wb = open_workbook_auto(path).unwrap();
        assert_eq!(wb.sheet_names(), vec!["Trade History".to_string()]);
        let range = wb.worksheet_range("Trade History").unwrap();
        let rows: Vec<Vec<Data>> = range.rows().map(|r| r.to_vec()).collect();
        Sheet { rows }
    }

    fn cell(&self, row: usize, key: &str) -> &Data {
        &self.rows[row][header_index(key)]
    }

    fn text(&self, row: usize, key: &str) -> String {
        match self.cell(row, key) {
            Data::String(s) => s.clone(),
            other => panic!("{key} 应为字符串，实际 {other:?}"),
        }
    }

    fn num(&self, row: usize, key: &str) -> f64 {
        match self.cell(row, key) {
            Data::Float(f) => *f,
            Data::Int(i) => *i as f64,
            other => panic!("{key} 应为数值，实际 {other:?}"),
        }
    }

    fn boolean(&self, row: usize, key: &str) -> bool {
        match self.cell(row, key) {
            Data::Bool(b) => *b,
            other => panic!("{key} 应为布尔，实际 {other:?}"),
        }
    }

    fn is_empty(&self, row: usize, key: &str) -> bool {
        matches!(self.cell(row, key), Data::Empty)
    }
}

/// 构造与设计文档 §2.8 / 样例一致的 3 笔订单
fn seed_orders(db: &mut Database) -> (i64, i64, i64) {
    let cancelled = db.save_order(&sample_cancelled_input(), NOW).unwrap().order.id;

    let mut filled = sample_filled_input();
    filled.screenshots = vec![new_shot("es-h2.png"), new_shot("es-exit.png")];
    let filled_id = db.save_order(&filled, NOW).unwrap().order.id;

    let none_id = db.save_order(&sample_none_input(), NOW).unwrap().order.id;
    (cancelled, filled_id, none_id)
}

#[test]
fn xlsx_roundtrip_matches_template() {
    let tmp = TempDir::new("export_roundtrip");
    let mut db = tmp.open_db();
    db.update_settings(
        &SettingsInput {
            account_name: "测试".into(),
            initial_deposit: 10000.0,
            currency: Some("USD".into()),
        },
        NOW,
    )
    .unwrap();
    let (id1, id2, id3) = seed_orders(&mut db);
    let shot_names: Vec<String> = db
        .get_order(id2)
        .unwrap()
        .order
        .screenshots
        .iter()
        .map(|s| s.file_name.clone())
        .collect();
    assert_eq!(shot_names.len(), 2);

    let download = tmp.path.join("Downloads");
    let dirs = export_dirs(&tmp, Some(download.clone()));
    let result = export_orders(&db, &ExportRequest::default(), &dirs, fixed_now()).unwrap();

    assert_eq!(result.file_name, "Terminal_测试_26-12-2026_13-40.xlsx");
    assert_eq!(result.order_count, 3);
    assert_eq!(result.row_count, 5);
    assert!(result.warnings.is_empty(), "warnings = {:?}", result.warnings);
    let out_path = download.join("Terminal_测试_26-12-2026_13-40.xlsx");
    assert_eq!(std::path::PathBuf::from(&result.path), out_path);
    assert!(out_path.is_file());

    let sheet = Sheet::read(&out_path);
    // 表头 + 存款行 + 3 笔；30 列
    assert_eq!(sheet.rows.len(), 5);
    for row in &sheet.rows {
        assert_eq!(row.len(), 30);
    }
    for (i, def) in EXPORT_COLUMNS.iter().enumerate() {
        assert!(
            matches!(&sheet.rows[0][i], Data::String(s) if s == def.key),
            "表头第 {} 列 = {:?}",
            i + 1,
            sheet.rows[0][i]
        );
    }

    // ---- 第 2 行：存款行（固定首条数据行）----
    assert_eq!(sheet.num(1, "id"), 0.0);
    assert!(sheet.is_empty(1, "symbol"));
    assert_eq!(sheet.text(1, "type"), "DEPOSIT");
    assert!(sheet.is_empty(1, "displayUnitLabel"));
    assert_eq!(sheet.num(1, "lots"), 0.0);
    assert_eq!(sheet.num(1, "lotSize"), 10000.0);
    assert_eq!(sheet.num(1, "minDistanceToPrice"), 0.0);
    assert_eq!(sheet.text(1, "openTime"), "2003-01-02 00:00:00");
    assert!(matches!(sheet.cell(1, "openTime"), Data::String(_)));
    assert_eq!(sheet.num(1, "openPrice"), 0.0);
    assert_eq!(sheet.num(1, "marketPrice"), 0.0);
    assert_eq!(sheet.num(1, "swap"), 0.0);
    assert_eq!(sheet.num(1, "commision"), 0.0);
    assert_eq!(sheet.num(1, "points"), 0.0);
    assert_eq!(sheet.num(1, "profit"), 10000.0); // = initial_deposit
    assert_eq!(sheet.num(1, "sl"), 0.0);
    assert_eq!(sheet.num(1, "tp"), 0.0);
    assert_eq!(sheet.num(1, "decimals"), 5.0);
    assert_eq!(sheet.text(1, "comment"), "初始存款");
    assert_eq!(sheet.num(1, "magicNumber"), 0.0);
    assert_eq!(sheet.num(1, "closePrice"), 0.0);
    assert_eq!(sheet.text(1, "closeTime"), "2003-01-02 00:00:00");
    assert!(matches!(sheet.cell(1, "closeTime"), Data::String(_)));
    assert_eq!(sheet.text(1, "orderStatus"), "None");
    assert!(!sheet.boolean(1, "openedByEA"));
    assert!(sheet.is_empty(1, "ea"));
    assert!(sheet.is_empty(1, "tags"));
    assert!(!sheet.boolean(1, "isGhost"));
    assert!(sheet.is_empty(1, "confidenceLevel"));
    assert!(sheet.is_empty(1, "screenshots"));
    assert!(!sheet.boolean(1, "backadjustment"));
    assert!(sheet.is_empty(1, "checklist"));

    // ---- 第 3 行：Cancelled（openTime 最早）----
    assert_eq!(sheet.num(2, "id"), id1 as f64);
    assert_eq!(sheet.text(2, "symbol"), "ES");
    assert_eq!(sheet.text(2, "type"), "SELL STOP");
    assert_eq!(sheet.text(2, "displayUnitLabel"), "ticks");
    assert_eq!(sheet.num(2, "lots"), 1.0);
    assert_eq!(sheet.num(2, "lotSize"), 50.0);
    assert_eq!(sheet.num(2, "minDistanceToPrice"), 0.0);
    assert_eq!(sheet.text(2, "openTime"), "2026-12-22 04:14:57");
    assert!(matches!(sheet.cell(2, "openTime"), Data::String(_)));
    assert_eq!(sheet.num(2, "openPrice"), 7469.5);
    assert_eq!(sheet.num(2, "marketPrice"), 7504.25);
    assert_eq!(sheet.num(2, "closePrice"), 7504.25);
    assert_eq!(sheet.num(2, "swap"), 0.0);
    assert_eq!(sheet.num(2, "commision"), 0.0);
    assert_eq!(sheet.num(2, "points"), 139.0); // Cancelled 保留 points
    assert_eq!(sheet.num(2, "profit"), 0.0); // Cancelled 强制 profit=0
    assert_eq!(sheet.num(2, "sl"), 0.0); // 负值已归一为 0
    assert_eq!(sheet.num(2, "tp"), 0.0);
    assert_eq!(sheet.num(2, "decimals"), 2.0);
    assert!(sheet.is_empty(2, "comment"));
    assert_eq!(sheet.num(2, "magicNumber"), 0.0);
    assert_eq!(sheet.text(2, "closeTime"), "2026-12-22 06:44:57");
    assert_eq!(sheet.text(2, "orderStatus"), "Cancelled");
    assert!(sheet.boolean(2, "openedByEA"));
    assert_eq!(sheet.text(2, "ea"), "MomentumEA");
    assert_eq!(sheet.text(2, "tags"), "SELL STOP,未触发");
    assert!(!sheet.boolean(2, "isGhost"));
    assert_eq!(sheet.text(2, "confidenceLevel"), "Low");
    assert!(sheet.is_empty(2, "screenshots"));
    assert!(!sheet.boolean(2, "backadjustment"));
    assert!(sheet.is_empty(2, "checklist"));

    // ---- 第 4 行：Filled（带截图 / 标签 / 清单）----
    assert_eq!(sheet.num(3, "id"), id2 as f64);
    assert_eq!(sheet.text(3, "symbol"), "ES");
    assert_eq!(sheet.text(3, "type"), "BUY");
    assert_eq!(sheet.text(3, "openTime"), "2026-12-22 05:07:29");
    assert_eq!(sheet.num(3, "openPrice"), 7471.25);
    assert_eq!(sheet.num(3, "closePrice"), 7468.75);
    assert_eq!(sheet.num(3, "marketPrice"), 7468.75); // marketPrice = closePrice
    assert_eq!(sheet.num(3, "swap"), -0.35);
    assert_eq!(sheet.num(3, "commision"), 4.2);
    assert_eq!(sheet.num(3, "points"), -14.0);
    assert_eq!(sheet.num(3, "profit"), -175.0);
    assert_eq!(sheet.num(3, "sl"), 7468.0);
    assert_eq!(sheet.num(3, "tp"), 0.0);
    assert_eq!(sheet.num(3, "decimals"), 2.0);
    assert_eq!(sheet.text(3, "comment"), "止损离场");
    assert_eq!(sheet.num(3, "magicNumber"), 0.0);
    assert_eq!(sheet.text(3, "closeTime"), "2026-12-22 05:14:53");
    assert_eq!(sheet.text(3, "orderStatus"), "Filled");
    assert!(!sheet.boolean(3, "openedByEA"));
    assert!(sheet.is_empty(3, "ea"));
    assert_eq!(sheet.text(3, "tags"), "止损,回调失败");
    assert!(!sheet.boolean(3, "isGhost"));
    assert_eq!(sheet.text(3, "confidenceLevel"), "Medium");
    assert_eq!(sheet.text(3, "screenshots"), shot_names.join(","));
    assert!(!sheet.boolean(3, "backadjustment"));
    assert_eq!(sheet.text(3, "checklist"), "趋势方向已确认|止损在信号 K 线外");

    // ---- 第 5 行：None（挂单未成交）----
    assert_eq!(sheet.num(4, "id"), id3 as f64);
    assert_eq!(sheet.text(4, "symbol"), "NQ");
    assert_eq!(sheet.text(4, "type"), "BUY LIMIT");
    assert_eq!(sheet.text(4, "openTime"), "2026-12-23 10:00:00");
    assert_eq!(sheet.num(4, "points"), -2.0);
    assert_eq!(sheet.num(4, "profit"), 50.0);
    assert!(sheet.is_empty(4, "closeTime"));
    assert_eq!(sheet.num(4, "closePrice"), 0.0);
    assert_eq!(sheet.num(4, "marketPrice"), 0.0);
    assert_eq!(sheet.text(4, "orderStatus"), "None");
    assert!(sheet.is_empty(4, "tags"));
    assert!(sheet.is_empty(4, "screenshots"));
    assert!(sheet.is_empty(4, "checklist"));
    assert_eq!(sheet.text(4, "comment"), "挂单未成交");
}

#[test]
fn export_by_ids_filter_and_ordering_rules() {
    let tmp = TempDir::new("export_scope");
    let mut db = tmp.open_db();
    let (id1, id2, id3) = seed_orders(&mut db);
    let download = tmp.path.join("Downloads");
    let dirs = export_dirs(&tmp, Some(download.clone()));

    // 单笔导出（含存款行）
    let one = export_orders(
        &db,
        &ExportRequest { ids: Some(vec![id2]), filter: None },
        &dirs,
        fixed_now(),
    )
    .unwrap();
    assert_eq!(one.order_count, 1);
    assert_eq!(one.row_count, 3);
    let sheet = Sheet::read(std::path::Path::new(&one.path));
    assert_eq!(sheet.rows.len(), 3);
    assert_eq!(sheet.text(1, "type"), "DEPOSIT");
    assert_eq!(sheet.num(2, "id"), id2 as f64);

    // 多笔按 openTime 升序（传入顺序相反也按时间排）
    let many = export_orders(
        &db,
        &ExportRequest { ids: Some(vec![id3, id1]), filter: None },
        &dirs,
        fixed_now(),
    )
    .unwrap();
    assert_eq!(many.order_count, 2);
    assert_eq!(many.row_count, 4);
    let sheet = Sheet::read(std::path::Path::new(&many.path));
    assert_eq!(sheet.text(1, "type"), "DEPOSIT");
    assert_eq!(sheet.num(2, "id"), id1 as f64);
    assert_eq!(sheet.num(3, "id"), id3 as f64);

    // ids 为空数组 → 视为未指定，导出全部
    let all = export_orders(
        &db,
        &ExportRequest { ids: Some(vec![]), filter: None },
        &dirs,
        fixed_now(),
    )
    .unwrap();
    assert_eq!(all.order_count, 3);

    // 按 filter：状态 Filled
    let filled = export_orders(
        &db,
        &ExportRequest {
            ids: None,
            filter: Some(OrderFilter { status: Some("Filled".into()), ..Default::default() }),
        },
        &dirs,
        fixed_now(),
    )
    .unwrap();
    assert_eq!(filled.order_count, 1);
    let sheet = Sheet::read(std::path::Path::new(&filled.path));
    assert_eq!(sheet.num(2, "id"), id2 as f64);

    // 按 filter：关键词 + 日期
    let by_q = export_orders(
        &db,
        &ExportRequest {
            ids: None,
            filter: Some(OrderFilter { q: Some("nq".into()), ..Default::default() }),
        },
        &dirs,
        fixed_now(),
    )
    .unwrap();
    assert_eq!(by_q.order_count, 1);
    let by_date = export_orders(
        &db,
        &ExportRequest {
            ids: None,
            filter: Some(OrderFilter {
                date_from: Some("2026-12-23".into()),
                date_to: Some("2026-12-23".into()),
                ..Default::default()
            }),
        },
        &dirs,
        fixed_now(),
    )
    .unwrap();
    assert_eq!(by_date.order_count, 1);

    // ids 优先于 filter
    let ids_win = export_orders(
        &db,
        &ExportRequest {
            ids: Some(vec![id1]),
            filter: Some(OrderFilter { status: Some("Filled".into()), ..Default::default() }),
        },
        &dirs,
        fixed_now(),
    )
    .unwrap();
    assert_eq!(ids_win.order_count, 1);
    assert_eq!(Sheet::read(std::path::Path::new(&ids_win.path)).num(2, "id"), id1 as f64);

    // 同名覆盖：同一分钟重复导出得到同一路径
    let again = export_orders(&db, &ExportRequest::default(), &dirs, fixed_now()).unwrap();
    assert_eq!(again.path, all.path);
    assert_eq!(again.file_name, all.file_name);

    // 空范围 / 重复 id / 非法 id / 不存在的 id
    let err = export_orders(
        &db,
        &ExportRequest {
            ids: None,
            filter: Some(OrderFilter { q: Some("不存在的关键词".into()), ..Default::default() }),
        },
        &dirs,
        fixed_now(),
    )
    .unwrap_err()
    .to_string();
    assert!(err.contains("没有可导出的订单"), "err = {err}");

    let dup = export_orders(
        &db,
        &ExportRequest { ids: Some(vec![id1, id1]), filter: None },
        &dirs,
        fixed_now(),
    )
    .unwrap_err()
    .to_string();
    assert!(dup.contains("重复"), "err = {dup}");

    let zero = export_orders(
        &db,
        &ExportRequest { ids: Some(vec![0]), filter: None },
        &dirs,
        fixed_now(),
    )
    .unwrap_err()
    .to_string();
    assert!(zero.contains("非法"), "err = {zero}");

    let missing = export_orders(
        &db,
        &ExportRequest { ids: Some(vec![9999]), filter: None },
        &dirs,
        fixed_now(),
    )
    .unwrap_err()
    .to_string();
    assert!(missing.contains("不存在"), "err = {missing}");
}

#[test]
fn deposit_uses_initial_deposit_and_filename_uses_account_name() {
    let tmp = TempDir::new("export_settings");
    let mut db = tmp.open_db();
    seed_orders(&mut db);
    db.update_settings(
        &SettingsInput {
            account_name: " A/B:C ".into(),
            initial_deposit: 25000.0,
            currency: Some("USD".into()),
        },
        NOW,
    )
    .unwrap();
    let dirs = export_dirs(&tmp, Some(tmp.path.join("Downloads")));
    let result = export_orders(&db, &ExportRequest::default(), &dirs, fixed_now()).unwrap();
    assert_eq!(result.file_name, "Terminal_A_B_C_26-12-2026_13-40.xlsx");
    let sheet = Sheet::read(std::path::Path::new(&result.path));
    assert_eq!(sheet.num(1, "profit"), 25000.0);
}

#[test]
fn export_falls_back_to_document_dir_then_app_data_exports() {
    let tmp = TempDir::new("export_dirs");
    let mut db = tmp.open_db();
    seed_orders(&mut db);

    let doc = tmp.path.join("Documents");
    let dirs = ExportDirs {
        download_dir: None,
        document_dir: Some(doc.clone()),
        app_data_dir: tmp.path.clone(),
    };
    let res = export_orders(&db, &ExportRequest::default(), &dirs, fixed_now()).unwrap();
    assert!(std::path::Path::new(&res.path).starts_with(&doc));

    let dirs = ExportDirs {
        download_dir: None,
        document_dir: None,
        app_data_dir: tmp.path.clone(),
    };
    let res = export_orders(&db, &ExportRequest::default(), &dirs, fixed_now()).unwrap();
    assert!(std::path::Path::new(&res.path).starts_with(tmp.path.join("exports")));
}

#[test]
fn export_returns_warnings_without_blocking() {
    let tmp = TempDir::new("export_warnings");
    let mut db = tmp.open_db();

    // Filled 但缺平仓时间与平仓价
    let mut filled_missing = sample_filled_input();
    filled_missing.close_time = String::new();
    filled_missing.close_price = 0.0;
    let id1 = db.save_order(&filled_missing, NOW).unwrap().order.id;

    // None 但填了平仓时间
    let mut none_with_close = sample_none_input();
    none_with_close.close_time = "2026-12-23 10:30:00".into();
    let id2 = db.save_order(&none_with_close, NOW).unwrap().order.id;

    // 截图文件在保存后被删除
    let mut with_shot = sample_filled_input();
    with_shot.open_time = "2026-12-24 05:00:00".into();
    with_shot.close_time = "2026-12-24 05:10:00".into();
    with_shot.screenshots = vec![new_shot("gone.jpg")];
    let saved = db.save_order(&with_shot, NOW).unwrap();
    let id3 = saved.order.id;
    let shot_file = saved.order.screenshots[0].file_name.clone();
    std::fs::remove_file(tmp.shots_dir().join(&shot_file)).unwrap();

    let dirs = export_dirs(&tmp, Some(tmp.path.join("Downloads")));
    let res = export_orders(&db, &ExportRequest::default(), &dirs, fixed_now()).unwrap();
    assert_eq!(res.order_count, 3);
    let joined = res.warnings.join("\n");
    assert!(joined.contains(&format!("订单 #{id1}：状态为 Filled 但未填写平仓时间")), "warnings = {joined}");
    assert!(joined.contains(&format!("订单 #{id1}：状态为 Filled 但平仓价为 0")), "warnings = {joined}");
    assert!(joined.contains(&format!("订单 #{id2}：状态为 None 但填写了平仓时间")), "warnings = {joined}");
    assert!(joined.contains(&format!("订单 #{id3}：截图文件缺失（{shot_file}）")), "warnings = {joined}");

    // 警告不阻止导出，文件仍生成，截图列仍写文件名
    let sheet = Sheet::read(std::path::Path::new(&res.path));
    assert_eq!(sheet.rows.len(), 5);
    let shot_row = sheet
        .rows
        .iter()
        .position(|r| matches!(&r[0], Data::Float(f) if *f == id3 as f64))
        .unwrap();
    assert_eq!(sheet.text(shot_row, "screenshots"), shot_file);
}

#[test]
fn export_schema_has_30_columns_with_types() {
    let schema = export_schema();
    assert_eq!(schema.len(), 30);
    let keys: Vec<&str> = schema.iter().map(|c| c.key).collect();
    assert_eq!(keys[0], "id");
    assert_eq!(keys[11], "commision");
    assert_eq!(keys[22], "openedByEA");
    assert_eq!(keys[29], "checklist");
    let count = |kind: &str| schema.iter().filter(|c| c.kind == kind).count();
    assert_eq!(count("number"), 15);
    assert_eq!(count("boolean"), 3);
    assert_eq!(count("datetime"), 2);
    assert_eq!(count("text"), 10);
    // JSON 中字段名为 type
    let v = serde_json::to_value(&schema[0]).unwrap();
    assert_eq!(v["key"], "id");
    assert_eq!(v["type"], "number");
    assert!(v.get("kind").is_none());

    // 文件名纯函数
    assert_eq!(
        export_file_name("测试", fixed_now()),
        "Terminal_测试_26-12-2026_13-40.xlsx"
    );
}
