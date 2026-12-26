//! P3：订单规范化、校验、CRUD、查询汇总、截图生命周期。

mod common;

use common::*;
use review_core::model::*;
use review_core::normalize_order;

const NOW: &str = "2026-12-26 10:00:00";

fn list(db: &review_core::db::Database, query: OrderQuery) -> OrderPage {
    db.list_orders(&query).unwrap()
}

#[test]
fn save_order_normalizes_and_returns_persisted_values() {
    let tmp = TempDir::new("orders_save");
    let mut db = tmp.open_db();

    let mut input = sample_cancelled_input();
    input.symbol = "  es ".to_string();
    input.tags = vec![
        " SELL STOP ".to_string(),
        "未触发".to_string(),
        "SELL STOP".to_string(),
        "".to_string(),
    ];
    let saved = db.save_order(&input, NOW).unwrap();
    assert_eq!(saved.order.id, 1);
    assert_eq!(saved.order.symbol, "ES");
    // 规范化：marketPrice 强制等于 closePrice；sl/tp 负值归一为 0；Cancelled profit=0，points 保留
    assert_eq!(saved.order.market_price, 7504.25);
    assert_eq!(saved.order.close_price, 7504.25);
    assert_eq!(saved.order.sl, 0.0);
    assert_eq!(saved.order.tp, 0.0);
    assert_eq!(saved.order.profit, 0.0);
    assert_eq!(saved.order.points, 139.0);
    assert_eq!(saved.order.tags, vec!["SELL STOP", "未触发"]);
    assert_eq!(saved.order.order_type, OrderType::SellStop);
    assert_eq!(saved.order.order_status, OrderStatus::Cancelled);
    assert_eq!(saved.order.confidence_level, ConfidenceLevel::Low);
    assert!(saved.order.opened_by_ea);
    assert_eq!(saved.order.ea, "MomentumEA");
    assert!(saved.linked_review.is_none());

    // 落库后与返回值一致
    let fetched = db.get_order(1).unwrap();
    assert_eq!(serde_json::to_value(&fetched.order).unwrap(), serde_json::to_value(&saved.order).unwrap());

    // Filled 订单：marketPrice 也同步为 closePrice
    let mut filled = sample_filled_input();
    filled.market_price = 123.0;
    let saved2 = db.save_order(&filled, NOW).unwrap();
    assert_eq!(saved2.order.id, 2);
    assert_eq!(saved2.order.market_price, 7468.75);
    assert_eq!(saved2.order.profit, -175.0);
    assert_eq!(saved2.order.checklist, vec!["趋势方向已确认", "止损在信号 K 线外"]);
}

#[test]
fn normalize_order_is_idempotent_and_handles_edge_values() {
    let tmp = TempDir::new("orders_norm");
    let mut db = tmp.open_db();
    let mut input = sample_filled_input();
    input.sl = f64::NAN;
    input.tp = -3.0;
    input.profit = -0.0;
    input.points = -0.0;
    let saved = db.save_order(&input, NOW).unwrap().order;
    assert_eq!(saved.sl, 0.0);
    assert_eq!(saved.tp, 0.0);
    assert!(saved.profit.is_sign_positive());
    assert!(saved.points.is_sign_positive());

    // 纯函数再跑一次应保持不变
    let mut again = saved.clone();
    normalize_order(&mut again);
    assert_eq!(serde_json::to_value(&again).unwrap(), serde_json::to_value(&saved).unwrap());

    // Cancelled：profit 归零但 points 保留
    let mut cancelled = saved.clone();
    cancelled.order_status = OrderStatus::Cancelled;
    cancelled.profit = 88.0;
    cancelled.points = 139.0;
    normalize_order(&mut cancelled);
    assert_eq!(cancelled.profit, 0.0);
    assert_eq!(cancelled.points, 139.0);
}

#[test]
fn save_order_rejects_invalid_input() {
    let tmp = TempDir::new("orders_invalid");
    let mut db = tmp.open_db();

    let err = |db: &mut review_core::db::Database, input: OrderInput| -> String {
        db.save_order(&input, NOW).unwrap_err().to_string()
    };

    let mut i = sample_filled_input();
    i.symbol = "   ".into();
    assert!(err(&mut db, i).contains("品种代码不能为空"));

    let mut i = sample_filled_input();
    i.symbol = "ABCDEFGHIJKLMNOPQ".into(); // 17 chars
    assert!(err(&mut db, i).contains("16"));

    let mut i = sample_filled_input();
    i.open_time = "2026-12-22 5:07:29".into();
    assert!(err(&mut db, i).contains("开仓时间格式应为 YYYY-MM-DD HH:MM:SS"));

    let mut i = sample_filled_input();
    i.open_time = "2026-02-30 05:07:29".into();
    assert!(err(&mut db, i).contains("开仓时间格式"));

    let mut i = sample_filled_input();
    i.close_time = "2026-12-22 05:00:00".into();
    assert!(err(&mut db, i).contains("平仓时间不能早于开仓时间"));

    let mut i = sample_filled_input();
    i.close_time = "not a time".into();
    assert!(err(&mut db, i).contains("平仓时间格式"));

    let mut i = sample_filled_input();
    i.lots = 0.0;
    assert!(err(&mut db, i).contains("手数必须大于 0"));

    let mut i = sample_filled_input();
    i.lot_size = -1.0;
    assert!(err(&mut db, i).contains("合约乘数必须大于 0"));

    let mut i = sample_filled_input();
    i.decimals = 7;
    assert!(err(&mut db, i).contains("小数位"));

    let mut i = sample_filled_input();
    i.magic_number = -1;
    assert!(err(&mut db, i).contains("魔术编号"));

    let mut i = sample_filled_input();
    i.min_distance_to_price = -2.0;
    assert!(err(&mut db, i).contains("最小挂单距离"));

    let mut i = sample_filled_input();
    i.tags = vec!["a".repeat(31)];
    assert!(err(&mut db, i).contains("标签"));

    let mut i = sample_filled_input();
    i.id = Some(999);
    assert!(err(&mut db, i).contains("订单 #999 不存在"));

    let mut i = sample_filled_input();
    i.id = Some(0);
    assert!(err(&mut db, i).contains("订单编号非法"));

    // 校验失败不落库
    assert_eq!(list(&db, OrderQuery::default()).summary.count, 0);
    assert!(db.get_order(1).unwrap_err().to_string().contains("不存在"));
}

#[test]
fn list_orders_filters_sorts_paginates_and_summarizes() {
    let tmp = TempDir::new("orders_list");
    let mut db = tmp.open_db();

    let id1 = db.save_order(&sample_cancelled_input(), NOW).unwrap().order.id; // 04:14:57, Cancelled, points 139, profit 0
    let id2 = db.save_order(&sample_filled_input(), NOW).unwrap().order.id; // 05:07:29, Filled, points -14, profit -175
    let mut third = sample_filled_input();
    third.symbol = "NQ".into();
    third.order_type = OrderType::BuyLimit;
    third.open_time = "2026-12-23 10:00:00".into();
    third.close_time = "2026-12-23 10:30:00".into();
    third.points = 16.0;
    third.profit = 200.0;
    third.comment = "H2 强趋势".into();
    third.tags = vec!["强趋势".into(), "H2".into()];
    let id3 = db.save_order(&third, NOW).unwrap().order.id;
    let id4 = db.save_order(&sample_none_input(), NOW).unwrap().order.id; // 2026-12-23 10:00:00, None, points -2, profit 50

    // 全量汇总口径：净盈亏 = 全状态 profit 之和；总点数 = 仅 Filled
    let page = list(&db, OrderQuery { page: Some(1), page_size: Some(12), ..Default::default() });
    assert_eq!(page.total, 4);
    assert_eq!(page.summary.count, 4);
    assert_eq!(page.summary.filled, 2);
    assert_eq!(page.summary.cancelled, 1);
    assert_eq!(page.summary.net_profit, 75.0); // 0 - 175 + 200 + 50
    assert_eq!(page.summary.total_points, 2.0); // -14 + 16（Cancelled 139 与 None -2 不计）
    assert_eq!(page.page, 1);
    assert_eq!(page.page_size, 12);
    // 默认按 openTime desc
    let ids: Vec<i64> = page.items.iter().map(|o| o.id).collect();
    assert_eq!(ids[0], id4); // 与 id3 同时间：id desc
    assert_eq!(ids[1], id3);
    assert_eq!(ids[2], id2);
    assert_eq!(ids[3], id1);

    // 关键词：symbol / comment / order_type / tags / #id（忽略大小写）
    let q = |kw: &str| list(&db, OrderQuery { q: Some(kw.into()), ..Default::default() });
    assert_eq!(q("强趋势").items.iter().map(|o| o.id).collect::<Vec<_>>(), vec![id3]);
    assert_eq!(q("h2").items.iter().map(|o| o.id).collect::<Vec<_>>(), vec![id3]); // tags 与 comment
    assert_eq!(q("nq").items.iter().map(|o| o.id).collect::<Vec<_>>(), vec![id4, id3]);
    assert_eq!(q("sell stop").items.iter().map(|o| o.id).collect::<Vec<_>>(), vec![id1]);
    assert_eq!(q(&format!("#{id2}")).items.iter().map(|o| o.id).collect::<Vec<_>>(), vec![id2]);
    assert_eq!(q("%").total, 0); // LIKE 通配符被转义
    assert_eq!(q("_").total, 0);

    // 类型 / 状态 / 信心 / 日期范围
    let by_type = list(&db, OrderQuery { order_type: Some("BUY LIMIT".into()), ..Default::default() });
    assert_eq!(by_type.items.iter().map(|o| o.id).collect::<Vec<_>>(), vec![id4, id3]);
    let by_status = list(&db, OrderQuery { status: Some("Cancelled".into()), ..Default::default() });
    assert_eq!(by_status.items.iter().map(|o| o.id).collect::<Vec<_>>(), vec![id1]);
    assert_eq!(by_status.summary.net_profit, 0.0);
    assert_eq!(by_status.summary.total_points, 0.0);
    let by_conf = list(&db, OrderQuery { confidence: Some("Low".into()), ..Default::default() });
    assert_eq!(by_conf.items.iter().map(|o| o.id).collect::<Vec<_>>(), vec![id1]);
    let by_date = list(
        &db,
        OrderQuery {
            date_from: Some("2026-12-23".into()),
            date_to: Some("2026-12-23".into()),
            ..Default::default()
        },
    );
    assert_eq!(by_date.total, 2);
    assert_eq!(by_date.summary.net_profit, 250.0);
    assert_eq!(by_date.summary.total_points, 16.0); // None 的 -2 不计

    // 排序：points / profit / openTime，asc / desc
    let by_points_desc = list(&db, OrderQuery { sort_by: Some("points".into()), sort_dir: Some("desc".into()), ..Default::default() });
    assert_eq!(by_points_desc.items[0].id, id1); // 139
    assert_eq!(by_points_desc.items[3].id, id2); // -14
    let by_profit_asc = list(&db, OrderQuery { sort_by: Some("profit".into()), sort_dir: Some("asc".into()), ..Default::default() });
    assert_eq!(by_profit_asc.items[0].id, id2); // -175
    let by_time_asc = list(&db, OrderQuery { sort_by: Some("openTime".into()), sort_dir: Some("asc".into()), ..Default::default() });
    assert_eq!(by_time_asc.items.iter().map(|o| o.id).collect::<Vec<_>>(), vec![id1, id2, id3, id4]);

    // 分页：summary 为过滤后全量，不受分页影响
    let p1 = list(&db, OrderQuery { sort_by: Some("openTime".into()), sort_dir: Some("asc".into()), page: Some(1), page_size: Some(2), ..Default::default() });
    let p2 = list(&db, OrderQuery { sort_by: Some("openTime".into()), sort_dir: Some("asc".into()), page: Some(2), page_size: Some(2), ..Default::default() });
    let p3 = list(&db, OrderQuery { sort_by: Some("openTime".into()), sort_dir: Some("asc".into()), page: Some(3), page_size: Some(2), ..Default::default() });
    assert_eq!(p1.items.iter().map(|o| o.id).collect::<Vec<_>>(), vec![id1, id2]);
    assert_eq!(p2.items.iter().map(|o| o.id).collect::<Vec<_>>(), vec![id3, id4]);
    assert!(p3.items.is_empty());
    assert_eq!(p1.total, 4);
    assert_eq!(p2.summary.count, 4);
    assert_eq!(p3.summary.net_profit, 75.0);

    // pageSize 上限 200、缺省 12
    let clamped = list(&db, OrderQuery { page_size: Some(9999), ..Default::default() });
    assert_eq!(clamped.page_size, 200);
    let default_page = list(&db, OrderQuery::default());
    assert_eq!(default_page.page_size, 12);
}

#[test]
fn update_order_cleans_cross_day_review_links_and_linked_review_falls_back_to_date() {
    let tmp = TempDir::new("orders_review_link");
    let mut db = tmp.open_db();
    let mut order = sample_filled_input();
    order.open_time = "2026-12-22 05:07:29".into();
    order.close_time = "2026-12-22 05:14:53".into();
    let saved = db.save_order(&order, NOW).unwrap();
    let oid = saved.order.id;

    // 当天复盘（未显式关联时，get_order 按开仓日期回退匹配）
    let mut review = ReviewInput {
        date: "2026-12-22".into(),
        title: "先手太多".into(),
        score: 3,
        order_ids: vec![oid],
        ..Default::default()
    };
    review.sections[0].body = "区间震荡".into();
    let rev = db.save_review(&review, NOW).unwrap();
    assert_eq!(rev.id, "r-2026-12-22");
    assert_eq!(rev.order_ids, vec![oid]);
    let detail = db.get_order(oid).unwrap();
    assert_eq!(detail.linked_review.as_ref().unwrap().id, "r-2026-12-22");
    assert_eq!(detail.linked_review.as_ref().unwrap().score, 3);

    // 编辑订单改了日期：与「新日期不匹配」的复盘关联自动删除，同一天的保留
    let mut edited = sample_filled_input();
    edited.id = Some(oid);
    edited.open_time = "2026-12-23 05:07:29".into();
    edited.close_time = "2026-12-23 05:14:53".into();
    let updated = db.save_order(&edited, NOW).unwrap();
    assert_eq!(updated.order.id, oid);
    assert!(updated.linked_review.is_none());
    assert!(db.get_review("r-2026-12-22").unwrap().review.order_ids.is_empty());

    // 23 日新建复盘并显式关联
    let review23 = ReviewInput {
        date: "2026-12-23".into(),
        title: "趋势日".into(),
        score: 4,
        order_ids: vec![oid],
        ..Default::default()
    };
    db.save_review(&review23, NOW).unwrap();
    assert_eq!(db.get_order(oid).unwrap().linked_review.unwrap().id, "r-2026-12-23");

    // 改回 22 日：23 日关联被清除，22 日复盘按日期回退匹配
    let mut back = sample_filled_input();
    back.id = Some(oid);
    let updated = db.save_order(&back, NOW).unwrap();
    assert_eq!(updated.order.open_time, "2026-12-22 05:07:29");
    assert_eq!(updated.linked_review.as_ref().unwrap().id, "r-2026-12-22");
    assert!(db.get_review("r-2026-12-23").unwrap().review.order_ids.is_empty());

    // 显式关联优先于按日期回退
    let mut r22 = ReviewInput {
        id: Some("r-2026-12-22".into()),
        date: "2026-12-22".into(),
        title: "先手太多".into(),
        score: 3,
        order_ids: vec![oid],
        ..Default::default()
    };
    r22.sections[0].body = "区间震荡".into();
    db.save_review(&r22, NOW).unwrap();
    assert_eq!(db.get_order(oid).unwrap().linked_review.unwrap().id, "r-2026-12-22");
}

#[test]
fn delete_order_cascades_links_screenshots_and_files() {
    let tmp = TempDir::new("orders_delete");
    let mut db = tmp.open_db();
    let mut input = sample_filled_input();
    input.screenshots = vec![new_shot("a.jpg"), new_shot("b.jpg")];
    let saved = db.save_order(&input, NOW).unwrap();
    let oid = saved.order.id;
    assert_eq!(saved.order.screenshots.len(), 2);
    let files: Vec<String> = saved.order.screenshots.iter().map(|s| s.file_name.clone()).collect();
    for f in &files {
        assert!(tmp.shots_dir().join(f).is_file());
    }

    let review = ReviewInput {
        date: "2026-12-22".into(),
        title: "有截图".into(),
        score: 3,
        order_ids: vec![oid],
        ..Default::default()
    };
    let rev = db.save_review(&review, NOW).unwrap();
    assert_eq!(rev.order_ids, vec![oid]);

    db.delete_order(oid).unwrap();
    assert!(db.get_order(oid).unwrap_err().to_string().contains("不存在"));
    assert!(db.delete_order(oid).unwrap_err().to_string().contains("不存在"));
    // 复盘保留，关联解除
    let detail = db.get_review("r-2026-12-22").unwrap();
    assert!(detail.review.order_ids.is_empty());
    assert!(detail.linked_orders.is_empty());
    // 截图行与文件都删除
    for f in &files {
        assert!(!tmp.shots_dir().join(f).exists(), "文件应被删除：{f}");
    }
    let shot_id = saved.order.screenshots[0].id;
    assert!(db.get_screenshot_data(shot_id).unwrap_err().to_string().contains("不存在"));
}

#[test]
fn screenshot_sync_add_reorder_remove_and_errors() {
    let tmp = TempDir::new("orders_shots");
    let mut db = tmp.open_db();

    let mut input = sample_filled_input();
    input.screenshots = vec![new_shot("first.jpg"), new_shot("second.jpg")];
    let saved = db.save_order(&input, NOW).unwrap();
    let oid = saved.order.id;
    let s0 = saved.order.screenshots[0].clone();
    let s1 = saved.order.screenshots[1].clone();
    assert_eq!(s0.sort_order, 0);
    assert_eq!(s1.sort_order, 1);
    assert_eq!(s0.original_name, "first.jpg");
    assert_eq!(s0.mime, "image/jpeg");
    assert_eq!(s0.width, Some(1400));
    assert!(s0.file_name.starts_with("s-"));
    assert!(s0.file_name.ends_with("-0.jpg"));
    assert!(s1.file_name.ends_with("-1.jpg"));
    assert!(tmp.shots_dir().join(&s0.file_name).is_file());
    assert!(tmp.shots_dir().join(&s1.file_name).is_file());

    // 读取 data URL
    let data = db.get_screenshot_data(s0.id).unwrap();
    assert_eq!(data.id, s0.id);
    assert_eq!(data.mime, "image/jpeg");
    assert_eq!(data.data_url, data_url("image/jpeg", &fake_jpeg()));

    // 更新：保留 s1（排到 0），新增一张 PNG，删除 s0
    let mut png = new_shot("third.png");
    png.data_url = Some(data_url("image/png", &fake_png()));
    let mut update = sample_filled_input();
    update.id = Some(oid);
    update.screenshots = vec![
        ScreenshotInput { id: Some(s1.id), data_url: None, original_name: "second.jpg".into(), width: None, height: None },
        png,
    ];
    let updated = db.save_order(&update, NOW).unwrap();
    assert_eq!(updated.order.screenshots.len(), 2);
    assert_eq!(updated.order.screenshots[0].id, s1.id);
    assert_eq!(updated.order.screenshots[0].sort_order, 0);
    assert!(updated.order.screenshots[1].id > s1.id);
    assert_eq!(updated.order.screenshots[1].mime, "image/png");
    assert!(updated.order.screenshots[1].file_name.ends_with(".png"));
    assert!(!tmp.shots_dir().join(&s0.file_name).exists(), "移除的截图文件应被删除");
    assert!(tmp.shots_dir().join(&s1.file_name).is_file());
    assert!(db.get_screenshot_data(s0.id).unwrap_err().to_string().contains("不存在"));

    // 别人的截图 id 被拒绝
    let mut other = sample_filled_input();
    other.symbol = "NQ".into();
    other.screenshots = vec![new_shot("other.jpg")];
    let other_saved = db.save_order(&other, NOW).unwrap();
    let other_shot_id = other_saved.order.screenshots[0].id;
    let mut steal = sample_filled_input();
    steal.id = Some(oid);
    steal.screenshots = vec![ScreenshotInput { id: Some(other_shot_id), data_url: None, original_name: String::new(), width: None, height: None }];
    let err = db.save_order(&steal, NOW).unwrap_err().to_string();
    assert!(err.contains("不属于当前订单"), "err = {err}");

    // 重复 id 被拒绝
    let mut dup = sample_filled_input();
    dup.id = Some(oid);
    dup.screenshots = vec![
        ScreenshotInput { id: Some(s1.id), data_url: None, original_name: String::new(), width: None, height: None },
        ScreenshotInput { id: Some(s1.id), data_url: None, original_name: String::new(), width: None, height: None },
    ];
    assert!(db.save_order(&dup, NOW).unwrap_err().to_string().contains("重复"));

    // 超过 20 张被拒绝
    let mut too_many = sample_filled_input();
    too_many.screenshots = (0..21).map(|i| new_shot(&format!("{i}.jpg"))).collect();
    assert!(db.save_order(&too_many, NOW).unwrap_err().to_string().contains("20"));

    // 非法 dataUrl：新建订单整体回滚，且不留下孤儿文件
    let before_count = list(&db, OrderQuery::default()).summary.count;
    let before_files = std::fs::read_dir(tmp.shots_dir()).unwrap().count();
    let bad_cases: Vec<(String, &str)> = vec![
        ("data:image/gif;base64,R0lGODlh".to_string(), "不支持"),
        ("data:image/jpeg;base64,!!!notbase64".to_string(), "base64"),
        (data_url("image/png", &fake_jpeg()), "文件头"),
        ("data:image/jpeg;base64,".to_string(), "为空"),
        ("http://example.com/a.jpg".to_string(), "data:"),
    ];
    for (bad_url, keyword) in bad_cases {
        let mut bad = sample_filled_input();
        bad.screenshots = vec![
            new_shot("good-first.jpg"),
            ScreenshotInput { id: None, data_url: Some(bad_url), original_name: "bad".into(), width: None, height: None },
        ];
        let err = db.save_order(&bad, NOW).unwrap_err().to_string();
        assert!(err.contains(keyword), "keyword={keyword} err={err}");
        assert_eq!(list(&db, OrderQuery::default()).summary.count, before_count, "失败后订单不应落库");
        assert_eq!(std::fs::read_dir(tmp.shots_dir()).unwrap().count(), before_files, "失败后不应留下新文件");
    }

    // 截图文件缺失
    let missing = db.save_order(&sample_filled_input(), NOW).unwrap();
    let _ = missing;
    std::fs::remove_file(tmp.shots_dir().join(&s1.file_name)).unwrap();
    let err = db.get_screenshot_data(s1.id).unwrap_err().to_string();
    assert!(err.contains("截图文件缺失"), "err = {err}");
    assert!(db.get_screenshot_data(999999).unwrap_err().to_string().contains("不存在"));
}
