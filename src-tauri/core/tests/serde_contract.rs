//! 前后端 DTO 契约：字段名 camelCase、`openedByEA` 显式 rename、前端入参反序列化。

mod common;

use common::*;
use review_core::model::*;

const NOW: &str = "2026-12-26 10:00:00";

#[test]
fn order_dto_field_names_match_frontend_contract() {
    let tmp = TempDir::new("serde_order");
    let mut db = tmp.open_db();
    let mut input = sample_filled_input();
    input.screenshots = vec![new_shot("es-h2.png")];
    let saved = db.save_order(&input, NOW).unwrap();
    let v = serde_json::to_value(&saved).unwrap();

    // openedByEA 必须精确为 openedByEA（rename_all 会生成错误的 openedByEa）
    assert!(v.get("openedByEA").is_some());
    assert!(v.get("openedByEa").is_none());
    assert_eq!(v["type"], "BUY");
    assert_eq!(v["displayUnitLabel"], "ticks");
    assert_eq!(v["minDistanceToPrice"], 0.0);
    assert_eq!(v["openTime"], "2026-12-22 05:07:29");
    assert_eq!(v["marketPrice"], 7468.75);
    assert_eq!(v["commision"], 4.2);
    assert_eq!(v["magicNumber"], 0);
    assert_eq!(v["closePrice"], 7468.75);
    assert_eq!(v["closeTime"], "2026-12-22 05:14:53");
    assert_eq!(v["orderStatus"], "Filled");
    assert_eq!(v["isGhost"], false);
    assert_eq!(v["confidenceLevel"], "Medium");
    assert_eq!(v["backadjustment"], false);
    assert_eq!(v["tags"][0], "止损");
    assert_eq!(v["checklist"][0], "趋势方向已确认");
    assert_eq!(v["linkedReview"], serde_json::Value::Null);

    let shot = &v["screenshots"][0];
    assert!(shot["id"].is_i64());
    assert!(shot["fileName"].as_str().unwrap().starts_with("s-"));
    assert_eq!(shot["originalName"], "es-h2.png");
    assert_eq!(shot["mime"], "image/jpeg");
    assert_eq!(shot["byteSize"], fake_jpeg().len() as i64);
    assert_eq!(shot["width"], 1400);
    assert_eq!(shot["height"], 900);
    assert_eq!(shot["sortOrder"], 0);
}

#[test]
fn review_term_settings_export_dto_field_names() {
    let tmp = TempDir::new("serde_other");
    let mut db = tmp.open_db();

    let mut r = ReviewInput {
        date: "2026-12-22".into(),
        title: "标题".into(),
        score: 4,
        tags: vec!["追单".into()],
        ..Default::default()
    };
    r.sections[0].body = "正文".into();
    let saved = db.save_review(&r, NOW).unwrap();
    let v = serde_json::to_value(&saved).unwrap();
    assert_eq!(v["id"], "r-2026-12-22");
    assert_eq!(v["orderIds"], serde_json::json!([]));
    assert_eq!(v["updatedAt"], NOW);
    assert_eq!(v["sections"][0]["key"], "market");
    assert_eq!(v["sections"][0]["title"], "市场背景");
    assert_eq!(v["sections"][0]["body"], "正文");
    assert_eq!(v["sections"][3]["key"], "improve");

    let detail = db.get_review("r-2026-12-22").unwrap();
    let v = serde_json::to_value(&detail).unwrap();
    assert_eq!(v["id"], "r-2026-12-22");
    assert_eq!(v["linkedOrders"], serde_json::json!([]));
    assert!(v["prev"].is_null());
    assert!(v["next"].is_null());

    let g = db.get_glossary().unwrap();
    let v = serde_json::to_value(&g).unwrap();
    assert_eq!(v["total"], 156);
    assert_eq!(v["sections"].as_array().unwrap().len(), 5);
    assert_eq!(v["categories"][0]["id"], "trend");
    assert_eq!(v["categories"][0]["count"].as_u64().unwrap() > 0, true);
    let entry = &v["entries"][0];
    assert_eq!(entry["id"], "t-0");
    assert_eq!(entry["custom"], false);
    assert!(entry.get("isCustom").is_none());
    assert!(entry["color"].as_str().unwrap().starts_with('#'));

    let s = serde_json::to_value(db.get_settings().unwrap()).unwrap();
    assert_eq!(s["accountName"], "复盘账户");
    assert_eq!(s["initialDeposit"], 10000.0);
    assert_eq!(s["currency"], "USD");

    let res = ExportResult {
        path: "/tmp/x.xlsx".into(),
        file_name: "Terminal_x.xlsx".into(),
        order_count: 1,
        row_count: 3,
        warnings: vec!["w".into()],
    };
    let v = serde_json::to_value(&res).unwrap();
    assert_eq!(v["fileName"], "Terminal_x.xlsx");
    assert_eq!(v["orderCount"], 1);
    assert_eq!(v["rowCount"], 3);
    assert_eq!(v["warnings"][0], "w");

    let linked = db.get_order(1).map(|_| ()).err();
    assert!(linked.is_some());
}

#[test]
fn frontend_style_json_inputs_deserialize() {
    // 订单编辑页提交的形状（camelCase + openedByEA + screenshots）
    let input: OrderInput = serde_json::from_value(serde_json::json!({
        "id": null,
        "symbol": "es",
        "type": "SELL LIMIT",
        "displayUnitLabel": "points",
        "lots": 2,
        "lotSize": 50,
        "minDistanceToPrice": 0,
        "openTime": "2026-12-22 05:07:29",
        "openPrice": 7471.25,
        "marketPrice": 0,
        "swap": 0,
        "commision": 0,
        "points": 10,
        "profit": 500,
        "sl": 0,
        "tp": 0,
        "decimals": 2,
        "comment": "",
        "magicNumber": 0,
        "closePrice": 7470.25,
        "closeTime": "2026-12-22 05:14:53",
        "orderStatus": "Filled",
        "openedByEA": true,
        "ea": "EA1",
        "tags": ["H2"],
        "isGhost": false,
        "confidenceLevel": "High",
        "screenshots": [
            { "id": 7, "dataUrl": null, "originalName": "a.png" },
            { "id": null, "dataUrl": "data:image/jpeg;base64,AAAA", "originalName": "b.png", "width": 100, "height": 80 }
        ],
        "backadjustment": false,
        "checklist": ["趋势方向已确认"]
    }))
    .unwrap();
    assert_eq!(input.order_type, OrderType::SellLimit);
    assert_eq!(input.display_unit_label, DisplayUnit::Points);
    assert!(input.opened_by_ea);
    assert_eq!(input.confidence_level, ConfidenceLevel::High);
    assert_eq!(input.screenshots.len(), 2);
    assert_eq!(input.screenshots[0].id, Some(7));
    assert!(input.screenshots[0].data_url.is_none());
    assert_eq!(input.screenshots[1].width, Some(100));

    // 列表查询参数
    let q: OrderQuery = serde_json::from_value(serde_json::json!({
        "q": "H2",
        "type": "BUY",
        "status": "Filled",
        "confidence": "High",
        "dateFrom": "2026-12-01",
        "dateTo": "2026-12-31",
        "sortBy": "profit",
        "sortDir": "asc",
        "page": 2,
        "pageSize": 20
    }))
    .unwrap();
    assert_eq!(q.order_type.as_deref(), Some("BUY"));
    assert_eq!(q.date_from.as_deref(), Some("2026-12-01"));
    assert_eq!(q.sort_by.as_deref(), Some("profit"));
    assert_eq!(q.page, Some(2));
    assert_eq!(q.page_size, Some(20));

    // 导出请求（ids / filter）
    let req: ExportRequest = serde_json::from_value(serde_json::json!({
        "filter": { "q": "ES", "status": "Filled" }
    }))
    .unwrap();
    assert!(req.ids.is_none());
    assert_eq!(req.filter.unwrap().status.as_deref(), Some("Filled"));

    // 复盘入参（sections 数组 + orderIds + screenshots）
    let r: ReviewInput = serde_json::from_value(serde_json::json!({
        "id": null,
        "date": "2026-12-22",
        "title": "标题",
        "score": 4,
        "tags": ["追单"],
        "orderIds": [1, 2],
        "sections": [
            { "key": "market", "title": "市场背景", "body": "a" },
            { "key": "execution", "title": "今日执行", "body": "b" },
            { "key": "mistakes", "title": "主要错误", "body": "" },
            { "key": "improve", "title": "明日改进", "body": "" }
        ],
        "screenshots": []
    }))
    .unwrap();
    assert_eq!(r.order_ids, vec![1, 2]);
    assert_eq!(r.sections.len(), 4);

    // 术语入参
    let t: TermInput = serde_json::from_value(serde_json::json!({
        "abbr": "X1", "zh": "测试", "cat": "trend", "sec": 0
    }))
    .unwrap();
    assert!(t.en.is_empty());
    assert!(t.color.is_none());

    // 设置入参
    let s: SettingsInput = serde_json::from_value(serde_json::json!({
        "accountName": "测试", "initialDeposit": 10000, "currency": "USD"
    }))
    .unwrap();
    assert_eq!(s.account_name, "测试");
}
