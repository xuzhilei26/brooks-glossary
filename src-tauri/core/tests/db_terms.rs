//! P1 / P2：DB 迁移、种子词库、术语增删改色、设置、外键与约束。

mod common;

use common::TempDir;
use review_core::model::{SettingsInput, TermInput};
use rusqlite::Connection;

#[test]
fn fresh_db_seeds_156_terms_11_categories_5_sections() {
    let tmp = TempDir::new("seed");
    let db = tmp.open_db();
    let g = db.get_glossary().unwrap();

    assert_eq!(g.total, 156);
    assert_eq!(g.entries.len(), 156);
    assert_eq!(g.categories.len(), 11);
    assert_eq!(g.sections.len(), 5);
    assert_eq!(g.sections[0], "17t to DT");
    assert_eq!(g.categories.iter().map(|c| c.count).sum::<usize>(), 156);
    // 按 glossary.json 原顺序：id = t-0..t-155，sort_order 递增
    assert_eq!(g.entries[0].id, "t-0");
    assert_eq!(g.entries[0].abbr, "17t");
    assert_eq!(g.entries[155].id, "t-155");
    assert!(g.entries.iter().all(|t| !t.is_custom));
    assert!(g.entries.iter().all(|t| t.color.starts_with('#') && t.color.len() == 7));
    assert!(g.entries.iter().all(|t| t.color == t.color.to_lowercase()));

    // 抽查映射与默认主题色
    let find = |abbr: &str| g.entries.iter().find(|t| t.abbr == abbr).unwrap();
    assert_eq!(find("AIL").cat, "trend");
    assert_eq!(find("H2").cat, "entry");
    assert_eq!(find("H2").color, "#2f5d7c");
    assert_eq!(find("TTR").cat, "range");
    assert_eq!(find("ib").cat, "bar");
    assert_eq!(find("ib").color, "#b0532a");
    assert!(find("H2").zh.contains("两腿回调"));
    assert!(find("ib").zh.contains("内包"));

    // 分类计数与主题色
    let trend = g.categories.iter().find(|c| c.id == "trend").unwrap();
    assert_eq!(trend.zh, "趋势与方向");
    assert_eq!(trend.color, "#1c5d4a");
    assert!(trend.count > 0);
}

#[test]
fn seeding_runs_once_and_deleted_builtin_does_not_revive() {
    let tmp = TempDir::new("reseed");
    {
        let mut db = tmp.open_db();
        // 删除一条内置词条 + 修改另一条颜色
        db.delete_term("t-0").unwrap();
        db.update_term_color("t-1", "#ABCDEF", "2026-12-26 10:00:00").unwrap();
    }
    // 重新打开同一个库：不重新播种
    let db = tmp.open_db();
    let g = db.get_glossary().unwrap();
    assert_eq!(g.total, 155);
    assert!(g.entries.iter().all(|t| t.id != "t-0"));
    let t1 = g.entries.iter().find(|t| t.id == "t-1").unwrap();
    assert_eq!(t1.color, "#abcdef");
}

#[test]
fn add_term_validates_and_persists() {
    let tmp = TempDir::new("terms");
    let mut db = tmp.open_db();
    let now = "2026-12-26 10:00:00";

    // 缺省颜色取分类主题色；custom=true 排在最前
    let added = db
        .add_term(
            &TermInput {
                abbr: "  myTerm ".to_string(),
                zh: " 自定义术语 ".to_string(),
                en: "Custom term".to_string(),
                cat: "entry".to_string(),
                sec: 2,
                color: None,
            },
            now,
        )
        .unwrap();
    assert_eq!(added.abbr, "myTerm");
    assert_eq!(added.zh, "自定义术语");
    assert!(added.is_custom);
    assert_eq!(added.color, "#2f5d7c");
    assert!(added.id.starts_with("t-c"));
    assert_eq!(added.sec, 2);

    let g = db.get_glossary().unwrap();
    assert_eq!(g.total, 157);
    assert_eq!(g.entries[0].id, added.id, "自定义术语应排在最前");
    // 分类计数随 DB 实时变化
    let entry_count = g.entries.iter().filter(|t| t.cat == "entry").count();
    assert_eq!(g.categories.iter().find(|c| c.id == "entry").unwrap().count, entry_count);

    // 重复缩写（忽略大小写）被拒绝
    let err = db
        .add_term(
            &TermInput {
                abbr: "MYTERM".to_string(),
                zh: "重复".to_string(),
                en: String::new(),
                cat: "trend".to_string(),
                sec: 0,
                color: None,
            },
            now,
        )
        .unwrap_err()
        .to_string();
    assert!(err.contains("已存在"), "err = {err}");

    // 与内置缩写重复（忽略大小写）也被拒绝
    let err = db
        .add_term(
            &TermInput {
                abbr: "h2".to_string(),
                zh: "重复内置".to_string(),
                en: String::new(),
                cat: "entry".to_string(),
                sec: 2,
                color: None,
            },
            now,
        )
        .unwrap_err()
        .to_string();
    assert!(err.contains("术语缩写「h2」已存在"), "err = {err}");

    // 必填 / 枚举 / 颜色校验
    let mut bad = |input: TermInput| db.add_term(&input, now).unwrap_err().to_string();
    assert!(bad(TermInput { abbr: " ".into(), zh: "x".into(), en: String::new(), cat: "trend".into(), sec: 0, color: None }).contains("缩写不能为空"));
    assert!(bad(TermInput { abbr: "x".into(), zh: " ".into(), en: String::new(), cat: "trend".into(), sec: 0, color: None }).contains("中文释义不能为空"));
    assert!(bad(TermInput { abbr: "x".into(), zh: "x".into(), en: String::new(), cat: "nope".into(), sec: 0, color: None }).contains("未知主题分类"));
    assert!(bad(TermInput { abbr: "x".into(), zh: "x".into(), en: String::new(), cat: "trend".into(), sec: 5, color: None }).contains("0–4"));
    assert!(bad(TermInput { abbr: "x".into(), zh: "x".into(), en: String::new(), cat: "trend".into(), sec: 0, color: Some("red".into()) }).contains("#RRGGBB"));
    assert!(bad(TermInput { abbr: "a".repeat(33), zh: "x".into(), en: String::new(), cat: "trend".into(), sec: 0, color: None }).contains("32"));
}

#[test]
fn update_term_color_and_delete_term() {
    let tmp = TempDir::new("term_color");
    let mut db = tmp.open_db();
    let now = "2026-12-26 10:00:00";

    let updated = db.update_term_color("t-0", "#A1B2C3", now).unwrap();
    assert_eq!(updated.color, "#a1b2c3");
    assert_eq!(updated.abbr, "17t");

    let err = db.update_term_color("t-0", "#12345", now).unwrap_err().to_string();
    assert!(err.contains("#RRGGBB"), "err = {err}");
    let err = db.update_term_color("missing", "#123456", now).unwrap_err().to_string();
    assert!(err.contains("不存在"), "err = {err}");

    db.delete_term("t-5").unwrap();
    let err = db.delete_term("t-5").unwrap_err().to_string();
    assert!(err.contains("不存在"), "err = {err}");
    let g = db.get_glossary().unwrap();
    assert_eq!(g.total, 155);
    assert!(g.entries.iter().all(|t| t.id != "t-5"));
}

#[test]
fn settings_defaults_and_validation() {
    let tmp = TempDir::new("settings");
    let mut db = tmp.open_db();
    let s = db.get_settings().unwrap();
    assert_eq!(s.account_name, "复盘账户");
    assert_eq!(s.initial_deposit, 10000.0);
    assert_eq!(s.currency, "USD");

    let now = "2026-12-26 10:00:00";
    let s = db
        .update_settings(
            &SettingsInput {
                account_name: " 测试 ".to_string(),
                initial_deposit: 25000.0,
                currency: Some("USD".to_string()),
            },
            now,
        )
        .unwrap();
    assert_eq!(s.account_name, "测试");
    assert_eq!(s.initial_deposit, 25000.0);

    let err = db
        .update_settings(&SettingsInput { account_name: "   ".into(), initial_deposit: 1.0, currency: None }, now)
        .unwrap_err()
        .to_string();
    assert!(err.contains("账户名称"), "err = {err}");
    let err = db
        .update_settings(&SettingsInput { account_name: "a".repeat(41), initial_deposit: 1.0, currency: None }, now)
        .unwrap_err()
        .to_string();
    assert!(err.contains("40"), "err = {err}");
    let err = db
        .update_settings(&SettingsInput { account_name: "ok".into(), initial_deposit: -1.0, currency: None }, now)
        .unwrap_err()
        .to_string();
    assert!(err.contains("初始资金"), "err = {err}");
    let err = db
        .update_settings(&SettingsInput { account_name: "ok".into(), initial_deposit: f64::NAN, currency: None }, now)
        .unwrap_err()
        .to_string();
    assert!(err.contains("初始资金"), "err = {err}");

    // 持久化：重新打开
    drop(db);
    let db = tmp.open_db();
    let s = db.get_settings().unwrap();
    assert_eq!(s.account_name, "测试");
    assert_eq!(s.initial_deposit, 25000.0);
}

#[test]
fn schema_constraints_and_foreign_keys_enforced() {
    let tmp = TempDir::new("constraints");
    let db = tmp.open_db();
    // 直接拿第二个连接验证 CHECK / UNIQUE / 外键级联
    let conn = Connection::open(tmp.db_path()).unwrap();
    conn.execute_batch("PRAGMA foreign_keys = ON;").unwrap();

    // 术语：重复缩写（忽略大小写）被 UNIQUE NOCASE 索引拒绝；非法颜色被 CHECK 拒绝
    conn.execute(
        "INSERT INTO terms (id, abbr, zh, cat, sec, color, created_at, updated_at) VALUES ('x-0','H2','dup','entry',2,'#2f5d7c','t','t')",
        [],
    )
    .unwrap_err();
    conn.execute(
        "INSERT INTO terms (id, abbr, zh, cat, sec, color, created_at, updated_at) VALUES ('x-1','zz','bad','entry',2,'red','t','t')",
        [],
    )
    .unwrap_err();

    // 订单：非法状态被 CHECK 拒绝
    conn.execute(
        "INSERT INTO orders (symbol, order_type, lots, lot_size, open_time, open_price, order_status, created_at, updated_at)
         VALUES ('ES','BUY',1,50,'2026-12-22 05:00:00',7470,'Foo','t','t')",
        [],
    )
    .unwrap_err();
    // 合法订单
    conn.execute(
        "INSERT INTO orders (symbol, order_type, lots, lot_size, open_time, open_price, created_at, updated_at)
         VALUES ('ES','BUY',1,50,'2026-12-22 05:00:00',7470,'t','t')",
        [],
    )
    .unwrap();
    let order_id = conn.last_insert_rowid();

    // 复盘：同日第二篇被 UNIQUE 拒绝；非法评分被 CHECK 拒绝
    conn.execute(
        "INSERT INTO reviews (id, date, title, score, created_at, updated_at) VALUES ('r-2026-12-22','2026-12-22','ok',3,'t','t')",
        [],
    )
    .unwrap();
    conn.execute(
        "INSERT INTO reviews (id, date, title, score, created_at, updated_at) VALUES ('r-x','2026-12-22','dup',3,'t','t')",
        [],
    )
    .unwrap_err();
    conn.execute(
        "INSERT INTO reviews (id, date, title, score, created_at, updated_at) VALUES ('r-y','2026-12-23','bad',9,'t','t')",
        [],
    )
    .unwrap_err();

    // 关联 + 截图：删订单级联解除关联并删除截图行
    conn.execute("INSERT INTO review_orders (review_id, order_id) VALUES ('r-2026-12-22', ?1)", [order_id]).unwrap();
    conn.execute(
        "INSERT INTO screenshots (order_id, file_name, mime, created_at) VALUES (?1, 's-1-0.jpg', 'image/jpeg', 't')",
        [order_id],
    )
    .unwrap();
    // 截图归属 CHECK：同时填 order_id 与 review_id 被拒绝
    conn.execute(
        "INSERT INTO screenshots (order_id, review_id, file_name, mime, created_at) VALUES (?1, 'r-2026-12-22', 's-1-1.jpg', 'image/jpeg', 't')",
        [order_id],
    )
    .unwrap_err();
    conn.execute("DELETE FROM orders WHERE id = ?1", [order_id]).unwrap();
    let links: i64 = conn.query_row("SELECT COUNT(*) FROM review_orders", [], |r| r.get(0)).unwrap();
    let shots: i64 = conn.query_row("SELECT COUNT(*) FROM screenshots", [], |r| r.get(0)).unwrap();
    assert_eq!(links, 0);
    assert_eq!(shots, 0);

    // 删复盘不删订单（此处订单已删，重新插一笔验证）
    conn.execute(
        "INSERT INTO orders (symbol, order_type, lots, lot_size, open_time, open_price, created_at, updated_at)
         VALUES ('NQ','SELL',1,20,'2026-12-22 06:00:00',18000,'t','t')",
        [],
    )
    .unwrap();
    let oid = conn.last_insert_rowid();
    conn.execute("INSERT INTO review_orders (review_id, order_id) VALUES ('r-2026-12-22', ?1)", [oid]).unwrap();
    conn.execute("DELETE FROM reviews WHERE id = 'r-2026-12-22'", []).unwrap();
    let left: i64 = conn.query_row("SELECT COUNT(*) FROM orders WHERE id = ?1", [oid], |r| r.get(0)).unwrap();
    assert_eq!(left, 1);
    let _ = db;
}
