//! P5：复盘日期 upsert、同日唯一、跨天关联校验、统计口径、详情、截图与删除。

mod common;

use common::*;
use review_core::db::Database;
use review_core::model::*;

const NOW: &str = "2026-12-26 10:00:00";

fn make_order(db: &mut Database, date: &str, symbol: &str, status: OrderStatus, points: f64, profit: f64) -> i64 {
    let mut input = sample_filled_input();
    input.symbol = symbol.to_string();
    input.open_time = format!("{date} 05:00:00");
    input.close_time = format!("{date} 05:10:00");
    input.order_status = status;
    input.points = points;
    input.profit = profit;
    db.save_order(&input, NOW).unwrap().order.id
}

fn make_review(db: &mut Database, date: &str, title: &str, score: u8, tags: &[&str], order_ids: Vec<i64>) -> Review {
    let mut input = ReviewInput {
        date: date.to_string(),
        title: title.to_string(),
        score,
        tags: tags.iter().map(|s| s.to_string()).collect(),
        order_ids,
        ..Default::default()
    };
    input.sections[0].body = format!("{date} 复盘正文：{title}");
    db.save_review(&input, NOW).unwrap()
}

#[test]
fn save_review_upserts_by_date_and_keeps_one_review_per_day() {
    let tmp = TempDir::new("reviews_upsert");
    let mut db = tmp.open_db();
    let oid = make_order(&mut db, "2026-12-22", "ES", OrderStatus::Filled, 10.0, 100.0);

    // 新建：无 id → id = r-<date>
    let first = make_review(&mut db, "2026-12-22", "第一篇", 3, &["追单"], vec![oid]);
    assert_eq!(first.id, "r-2026-12-22");
    assert_eq!(first.order_ids, vec![oid]);
    assert_eq!(first.sections.len(), 4);
    assert_eq!(first.sections[0].key, "market");
    assert_eq!(first.sections[0].title, "市场背景");
    assert_eq!(first.sections[1].title, "今日执行");
    assert_eq!(first.sections[2].title, "主要错误");
    assert_eq!(first.sections[3].title, "明日改进");
    assert_eq!(first.sections[0].body, "2026-12-22 复盘正文：第一篇");
    assert_eq!(first.sections[1].body, "");
    assert_eq!(first.updated_at, NOW);

    // 同日期再次「新建」（无 id）→ upsert 更新已有，不产生第二条
    let mut again = ReviewInput {
        date: "2026-12-22".into(),
        title: "改写后的标题".into(),
        score: 4,
        tags: vec!["过度交易".into(), "追单".into(), "过度交易".into()],
        order_ids: vec![oid],
        ..Default::default()
    };
    again.sections = vec![
        ReviewSectionInput { key: "market".into(), title: None, body: "  新背景  ".into() },
        ReviewSectionInput { key: "improve".into(), title: None, body: "明日只做 H2".into() },
    ];
    let second = db.save_review(&again, NOW).unwrap();
    assert_eq!(second.id, "r-2026-12-22");
    assert_eq!(second.title, "改写后的标题");
    assert_eq!(second.score, 4);
    assert_eq!(second.tags, vec!["过度交易", "追单"]);
    assert_eq!(second.sections[0].body, "新背景");
    assert_eq!(second.sections[3].body, "明日只做 H2");

    let list = db.list_reviews(&ReviewQuery::default(), "2026-12-26").unwrap();
    assert_eq!(list.summary.total, 1);
    assert_eq!(list.items.len(), 1);

    // 编辑（有 id）且日期不变 → 原地更新
    let mut edit = again.clone();
    edit.id = Some("r-2026-12-22".into());
    edit.title = "原地编辑".into();
    let third = db.save_review(&edit, NOW).unwrap();
    assert_eq!(third.id, "r-2026-12-22");
    assert_eq!(third.title, "原地编辑");

    // 不存在的 id → NotFound
    let mut missing = again.clone();
    missing.id = Some("r-1999-01-01".into());
    missing.date = "1999-01-01".into();
    missing.order_ids = vec![];
    let err = db.save_review(&missing, NOW).unwrap_err().to_string();
    assert!(err.contains("不存在"), "err = {err}");

    // get_review_by_date
    assert_eq!(db.get_review_by_date("2026-12-22").unwrap().unwrap().id, "r-2026-12-22");
    assert!(db.get_review_by_date("2026-12-23").unwrap().is_none());
}

#[test]
fn edit_review_date_change_checks_conflict_and_moves_id_links_and_screenshots() {
    let tmp = TempDir::new("reviews_date_change");
    let mut db = tmp.open_db();
    let o22 = make_order(&mut db, "2026-12-22", "ES", OrderStatus::Filled, 10.0, 100.0);
    let o23 = make_order(&mut db, "2026-12-23", "ES", OrderStatus::Filled, 5.0, 50.0);
    let o25 = make_order(&mut db, "2026-12-25", "ES", OrderStatus::Filled, 8.0, 80.0);

    let mut input22 = ReviewInput {
        date: "2026-12-22".into(),
        title: "22 日复盘".into(),
        score: 3,
        order_ids: vec![o22],
        screenshots: vec![new_shot("22.jpg")],
        ..Default::default()
    };
    input22.sections[0].body = "22 日正文".into();
    let r22 = db.save_review(&input22, NOW).unwrap();
    let shot = r22.screenshots[0].clone();
    let shot_file = tmp.shots_dir().join(&shot.file_name);
    assert!(shot_file.is_file());
    make_review(&mut db, "2026-12-23", "23 日复盘", 4, &[], vec![o23]);

    // 改到已被占用的日期 → 报错「该日期已有复盘」
    let mut conflict = ReviewInput {
        id: Some("r-2026-12-22".into()),
        date: "2026-12-23".into(),
        title: "冲突".into(),
        score: 3,
        order_ids: vec![o23],
        ..Default::default()
    };
    conflict.sections[0].body = "冲突".into();
    let err = db.save_review(&conflict, NOW).unwrap_err().to_string();
    assert!(err.contains("该日期已有复盘"), "err = {err}");
    assert_eq!(db.get_review_by_date("2026-12-22").unwrap().unwrap().title, "22 日复盘");

    // 改到空闲日期 → 同一事务内更新 id 与 date，关联与截图一起迁移
    let mut moved = ReviewInput {
        id: Some("r-2026-12-22".into()),
        date: "2026-12-25".into(),
        title: "25 日复盘".into(),
        score: 5,
        order_ids: vec![o25],
        screenshots: vec![ScreenshotInput {
            id: Some(shot.id),
            data_url: None,
            original_name: "22.jpg".into(),
            width: None,
            height: None,
        }],
        ..Default::default()
    };
    moved.sections[0].body = "25 日正文".into();
    let saved = db.save_review(&moved, NOW).unwrap();
    assert_eq!(saved.id, "r-2026-12-25");
    assert_eq!(saved.date, "2026-12-25");
    assert_eq!(saved.order_ids, vec![o25]);
    assert_eq!(saved.screenshots.len(), 1);
    assert_eq!(saved.screenshots[0].id, shot.id);
    assert_eq!(saved.screenshots[0].file_name, shot.file_name);

    assert!(db.get_review("r-2026-12-22").unwrap_err().to_string().contains("不存在"));
    assert!(db.get_review_by_date("2026-12-22").unwrap().is_none());
    let detail = db.get_review("r-2026-12-25").unwrap();
    assert_eq!(detail.review.order_ids, vec![o25]);
    assert_eq!(detail.linked_orders.len(), 1);
    assert_eq!(detail.linked_orders[0].id, o25);
    assert_eq!(db.get_screenshot_data(shot.id).unwrap().id, shot.id);
    assert!(shot_file.is_file());

    // 23 日的复盘不受影响
    assert_eq!(db.get_review("r-2026-12-23").unwrap().review.order_ids, vec![o23]);
}

#[test]
fn save_review_validates_fields_and_same_day_links() {
    let tmp = TempDir::new("reviews_invalid");
    let mut db = tmp.open_db();
    let o22 = make_order(&mut db, "2026-12-22", "ES", OrderStatus::Filled, 10.0, 100.0);
    let o23 = make_order(&mut db, "2026-12-23", "ES", OrderStatus::Filled, 5.0, 50.0);

    let err = |db: &mut Database, input: ReviewInput| -> String {
        db.save_review(&input, NOW).unwrap_err().to_string()
    };
    let base = || ReviewInput {
        date: "2026-12-22".into(),
        title: "标题".into(),
        score: 3,
        ..Default::default()
    };

    // 跨天关联被拒绝
    let mut i = base();
    i.order_ids = vec![o23];
    let e = err(&mut db, i);
    assert!(e.contains(&format!("关联订单 #{o23} 不在 2026-12-22 当天")), "err = {e}");

    // 不存在的订单
    let mut i = base();
    i.order_ids = vec![9999];
    assert!(err(&mut db, i).contains("关联订单 #9999 不存在"));

    // 日期非法
    let mut i = base();
    i.date = "2026-02-30".into();
    assert!(err(&mut db, i).contains("复盘日期"));
    let mut i = base();
    i.date = "2026-1-2".into();
    assert!(err(&mut db, i).contains("复盘日期"));

    // 标题
    let mut i = base();
    i.title = "  ".into();
    assert!(err(&mut db, i).contains("标题不能为空"));
    let mut i = base();
    i.title = "字".repeat(121);
    assert!(err(&mut db, i).contains("120"));

    // 评分 1..=5
    let mut i = base();
    i.score = 0;
    assert!(err(&mut db, i).contains("评分"));
    let mut i = base();
    i.score = 6;
    assert!(err(&mut db, i).contains("评分"));

    // 四节至少一节非空
    let mut i = base();
    i.sections = vec![];
    assert!(err(&mut db, i).contains("至少填写一节"));
    let mut i = base();
    i.sections = vec![
        ReviewSectionInput { key: "market".into(), title: None, body: "  ".into() },
        ReviewSectionInput { key: "improve".into(), title: None, body: "\n".into() },
    ];
    assert!(err(&mut db, i).contains("至少填写一节"));

    // 未知小节 key
    let mut i = base();
    i.sections = vec![ReviewSectionInput { key: "unknown".into(), title: None, body: "x".into() }];
    assert!(err(&mut db, i).contains("未知的复盘小节"));

    // 校验失败没有落库
    assert_eq!(db.list_reviews(&ReviewQuery::default(), "2026-12-26").unwrap().summary.total, 0);

    // 正常保存：同日订单可关联，orderIds 去重
    let mut ok = base();
    ok.order_ids = vec![o22, o22];
    let saved = db.save_review(&ok, NOW).unwrap();
    assert_eq!(saved.order_ids, vec![o22]);
}

#[test]
fn list_reviews_summary_filters_sort_and_streak() {
    let tmp = TempDir::new("reviews_list");
    let mut db = tmp.open_db();
    let o1 = make_order(&mut db, "2026-12-22", "ES", OrderStatus::Filled, -14.0, -175.0);
    let o2 = make_order(&mut db, "2026-12-22", "ES", OrderStatus::Cancelled, 139.0, 99.0);
    let o3 = make_order(&mut db, "2026-12-22", "ES", OrderStatus::Filled, 16.0, 200.0);
    let o4 = make_order(&mut db, "2026-12-23", "NQ", OrderStatus::Filled, 5.0, 50.0);

    let mut r22 = make_review(&mut db, "2026-12-22", "先手太多", 3, &["追单", "过度交易", "H2"], vec![o1, o2, o3]);
    // 给 22 日复盘附一张截图
    let mut r22_edit = ReviewInput {
        id: Some(r22.id.clone()),
        date: r22.date.clone(),
        title: r22.title.clone(),
        score: r22.score,
        tags: r22.tags.clone(),
        order_ids: r22.order_ids.clone(),
        screenshots: vec![new_shot("r22.jpg")],
        ..Default::default()
    };
    r22_edit.sections[0].body = "区间震荡，先手太多".into();
    r22 = db.save_review(&r22_edit, NOW).unwrap();
    assert_eq!(r22.screenshots.len(), 1);

    make_review(&mut db, "2026-12-23", "趋势恢复", 4, &["追单", "按计划"], vec![o4]);
    make_review(&mut db, "2026-12-24", "空仓等待", 5, &["耐心", "空仓"], vec![]);
    make_review(&mut db, "2026-12-25", "清淡日", 4, &["复盘不具体"], vec![]);

    // 全量口径
    let res = db.list_reviews(&ReviewQuery::default(), "2026-12-26").unwrap();
    assert_eq!(res.summary.total, 4);
    assert_eq!(res.summary.avg_score, Some(4.0)); // (3+4+5+4)/4
    assert_eq!(res.summary.top_error_tag.as_deref(), Some("追单"));
    assert_eq!(res.summary.top_error_tag_count, 2);
    assert_eq!(res.summary.streak_days, 4); // 今天(26)未写 → 从 25 数到 22
    assert_eq!(res.summary.linked_order_count, 4);
    assert_eq!(res.summary.screenshot_count, 1);
    // 默认 date desc
    let dates: Vec<&str> = res.items.iter().map(|r| r.date.as_str()).collect();
    assert_eq!(dates, vec!["2026-12-25", "2026-12-24", "2026-12-23", "2026-12-22"]);
    let first = &res.items[3];
    assert_eq!(first.order_ids, vec![o1, o2, o3]);
    assert_eq!(first.screenshots.len(), 1);

    // 今天已写 → streak 从今天开始
    make_review(&mut db, "2026-12-26", "今天", 2, &[], vec![]);
    let res_today = db.list_reviews(&ReviewQuery::default(), "2026-12-26").unwrap();
    assert_eq!(res_today.summary.streak_days, 5);
    assert_eq!(res_today.summary.total, 5);
    assert_eq!(res_today.summary.avg_score, Some(3.6)); // (3+4+5+4+2)/5 = 3.6

    // 今天与昨天都没写 → 0
    let res_break = db.list_reviews(&ReviewQuery::default(), "2026-12-28").unwrap();
    assert_eq!(res_break.summary.streak_days, 0);

    // 筛选：q 匹配标题 / 标签 / 正文；score 过滤；summary 仍为全量口径
    let by_q = db.list_reviews(&ReviewQuery { q: Some("区间".into()), ..Default::default() }, "2026-12-26").unwrap();
    assert_eq!(by_q.items.len(), 1);
    assert_eq!(by_q.items[0].date, "2026-12-22");
    assert_eq!(by_q.summary.total, 5);

    let by_tag = db.list_reviews(&ReviewQuery { q: Some("追单".into()), ..Default::default() }, "2026-12-26").unwrap();
    assert_eq!(by_tag.items.len(), 2);

    let by_score = db.list_reviews(&ReviewQuery { score: Some(4), ..Default::default() }, "2026-12-26").unwrap();
    let dates: Vec<&str> = by_score.items.iter().map(|r| r.date.as_str()).collect();
    assert_eq!(dates, vec!["2026-12-25", "2026-12-23"]);
    assert_eq!(by_score.summary.total, 5);

    // 排序
    let asc = db.list_reviews(&ReviewQuery { sort: Some("dateAsc".into()), ..Default::default() }, "2026-12-26").unwrap();
    let dates: Vec<&str> = asc.items.iter().map(|r| r.date.as_str()).collect();
    assert_eq!(dates, vec!["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26"]);
    let score_desc = db.list_reviews(&ReviewQuery { sort: Some("scoreDesc".into()), ..Default::default() }, "2026-12-26").unwrap();
    let scores: Vec<u8> = score_desc.items.iter().map(|r| r.score).collect();
    assert_eq!(scores, vec![5, 4, 4, 3, 2]);
    assert_eq!(score_desc.items[1].date, "2026-12-25"); // 同分按日期倒序
}

#[test]
fn top_error_tag_excludes_positive_tags_and_breaks_ties_lexicographically() {
    let tmp = TempDir::new("reviews_top_tag");
    let mut db = tmp.open_db();
    make_review(&mut db, "2026-12-20", "a", 3, &["按计划", "耐心", "空仓", "H2", "趋势恢复"], vec![]);
    make_review(&mut db, "2026-12-21", "b", 3, &["beta", "alpha"], vec![]);
    let res = db.list_reviews(&ReviewQuery::default(), "2026-12-26").unwrap();
    assert_eq!(res.summary.top_error_tag.as_deref(), Some("alpha"));
    assert_eq!(res.summary.top_error_tag_count, 1);

    // 只有正向标签 → 无错误标签
    let tmp2 = TempDir::new("reviews_top_tag2");
    let mut db2 = tmp2.open_db();
    make_review(&mut db2, "2026-12-20", "only positive", 5, &["按计划", "耐心", "趋势恢复"], vec![]);
    let res2 = db2.list_reviews(&ReviewQuery::default(), "2026-12-26").unwrap();
    assert!(res2.summary.top_error_tag.is_none());
    assert_eq!(res2.summary.top_error_tag_count, 0);
    assert_eq!(res2.summary.avg_score, Some(5.0));
}

#[test]
fn get_review_detail_returns_linked_orders_and_neighbours() {
    let tmp = TempDir::new("reviews_detail");
    let mut db = tmp.open_db();
    let o1 = make_order(&mut db, "2026-12-22", "ES", OrderStatus::Filled, 10.0, 100.0);
    let o2 = make_order(&mut db, "2026-12-22", "NQ", OrderStatus::Cancelled, 20.0, 30.0);
    let mut input = ReviewInput {
        date: "2026-12-22".into(),
        title: "中间".into(),
        score: 3,
        order_ids: vec![o2, o1], // 乱序传入，详情按 open_time ASC, id ASC 返回
        ..Default::default()
    };
    input.sections[0].body = "正文".into();
    db.save_review(&input, NOW).unwrap();
    make_review(&mut db, "2026-12-20", "更早", 2, &[], vec![]);
    make_review(&mut db, "2026-12-25", "更晚", 5, &[], vec![]);

    let detail = db.get_review("r-2026-12-22").unwrap();
    assert_eq!(detail.review.title, "中间");
    assert_eq!(detail.review.order_ids, vec![o1, o2]);
    assert_eq!(detail.linked_orders.len(), 2);
    assert_eq!(detail.linked_orders[0].id, o1);
    assert_eq!(detail.linked_orders[1].id, o2);
    let prev = detail.prev.unwrap();
    assert_eq!(prev.id, "r-2026-12-20");
    assert_eq!(prev.title, "更早");
    let next = detail.next.unwrap();
    assert_eq!(next.id, "r-2026-12-25");
    assert_eq!(next.score, 5);

    let first = db.get_review("r-2026-12-20").unwrap();
    assert!(first.prev.is_none());
    assert_eq!(first.next.unwrap().id, "r-2026-12-22");
    let last = db.get_review("r-2026-12-25").unwrap();
    assert!(last.next.is_none());
    assert_eq!(last.prev.unwrap().id, "r-2026-12-22");

    assert!(db.get_review("r-nope").unwrap_err().to_string().contains("不存在"));
}

#[test]
fn delete_review_removes_links_and_screenshot_files_but_keeps_orders() {
    let tmp = TempDir::new("reviews_delete");
    let mut db = tmp.open_db();
    let oid = make_order(&mut db, "2026-12-22", "ES", OrderStatus::Filled, 10.0, 100.0);
    let mut input = ReviewInput {
        date: "2026-12-22".into(),
        title: "要删除".into(),
        score: 2,
        order_ids: vec![oid],
        screenshots: vec![new_shot("r1.jpg"), new_shot("r2.jpg")],
        ..Default::default()
    };
    input.sections[0].body = "正文".into();
    let saved = db.save_review(&input, NOW).unwrap();
    let files: Vec<String> = saved.screenshots.iter().map(|s| s.file_name.clone()).collect();
    assert_eq!(files.len(), 2);
    for f in &files {
        assert!(tmp.shots_dir().join(f).is_file());
    }

    db.delete_review(&saved.id).unwrap();
    assert!(db.get_review(&saved.id).unwrap_err().to_string().contains("不存在"));
    assert!(db.delete_review(&saved.id).unwrap_err().to_string().contains("不存在"));
    // 订单保留，订单详情不再关联复盘
    let order = db.get_order(oid).unwrap();
    assert!(order.linked_review.is_none());
    assert!(db.get_screenshot_data(saved.screenshots[0].id).unwrap_err().to_string().contains("不存在"));
    for f in &files {
        assert!(!tmp.shots_dir().join(f).exists(), "截图文件应被删除：{f}");
    }
}

#[test]
fn review_screenshots_update_and_cleanup() {
    let tmp = TempDir::new("reviews_shots");
    let mut db = tmp.open_db();
    let mut input = ReviewInput {
        date: "2026-12-22".into(),
        title: "截图测试".into(),
        score: 3,
        screenshots: vec![new_shot("a.jpg"), new_shot("b.jpg")],
        ..Default::default()
    };
    input.sections[0].body = "正文".into();
    let saved = db.save_review(&input, NOW).unwrap();
    let a = saved.screenshots[0].clone();
    let b = saved.screenshots[1].clone();
    assert!(tmp.shots_dir().join(&a.file_name).is_file());

    // 保留 b 并新增一张
    let mut edit = ReviewInput {
        id: Some(saved.id.clone()),
        date: saved.date.clone(),
        title: saved.title.clone(),
        score: 4,
        screenshots: vec![
            ScreenshotInput { id: Some(b.id), data_url: None, original_name: "b.jpg".into(), width: None, height: None },
            new_shot("c.jpg"),
        ],
        ..Default::default()
    };
    edit.sections[0].body = "正文 2".into();
    let updated = db.save_review(&edit, NOW).unwrap();
    assert_eq!(updated.screenshots.len(), 2);
    assert_eq!(updated.screenshots[0].id, b.id);
    assert!(!tmp.shots_dir().join(&a.file_name).exists());
    assert!(tmp.shots_dir().join(&b.file_name).is_file());
    assert_eq!(db.get_screenshot_data(a.id).unwrap_err().to_string().contains("不存在"), true);
}
