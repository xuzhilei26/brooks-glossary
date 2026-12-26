//! 每日复盘：日期 upsert、同日唯一、跨天关联校验、列表统计、详情与相邻复盘、截图同步。

use crate::db::orders::{load_order, normalize_tag_list, row_to_order, ORDER_COLS};
use crate::db::screenshots::{load_review_screenshots, sync_screenshots, ShotOwner};
use crate::db::Database;
use crate::error::CoreError;
use crate::model::{
    Review, ReviewDetail, ReviewInput, ReviewListResult, ReviewQuery, ReviewRef, ReviewSection,
    ReviewSummary, SECTION_DEFS, POSITIVE_REVIEW_TAGS,
};
use chrono::{Duration, NaiveDate, Local};
use rusqlite::{params, params_from_iter, Connection, OptionalExtension};
use std::collections::{BTreeMap, HashSet};

const REVIEW_COLS: &str =
    "id, date, title, score, tags, body_market, body_execution, body_mistakes, body_improve, updated_at";

struct RawReview {
    id: String,
    date: String,
    title: String,
    score: u8,
    tags: Vec<String>,
    bodies: [String; 4],
    updated_at: String,
}

fn row_to_raw_review(row: &rusqlite::Row<'_>) -> rusqlite::Result<RawReview> {
    let score: i64 = row.get(3)?;
    let tags_raw: String = row.get(4)?;
    Ok(RawReview {
        id: row.get(0)?,
        date: row.get(1)?,
        title: row.get(2)?,
        score: score.clamp(0, 5) as u8,
        tags: serde_json::from_str(&tags_raw).unwrap_or_default(),
        bodies: [row.get(5)?, row.get(6)?, row.get(7)?, row.get(8)?],
        updated_at: row.get(9)?,
    })
}

fn raw_to_sections(bodies: &[String; 4]) -> Vec<ReviewSection> {
    SECTION_DEFS
        .iter()
        .enumerate()
        .map(|(i, (key, title))| ReviewSection {
            key: (*key).to_string(),
            title: (*title).to_string(),
            body: bodies[i].clone(),
        })
        .collect()
}

fn load_raw_review(conn: &Connection, id: &str) -> Result<Option<RawReview>, CoreError> {
    let mut stmt = conn.prepare(&format!("SELECT {REVIEW_COLS} FROM reviews WHERE id = ?1"))?;
    let mut rows = stmt.query_map([id], row_to_raw_review)?;
    match rows.next() {
        Some(row) => Ok(Some(row?)),
        None => Ok(None),
    }
}

fn find_review_id_by_date(conn: &Connection, date: &str) -> Result<Option<String>, CoreError> {
    Ok(conn
        .query_row("SELECT id FROM reviews WHERE date = ?1", [date], |r| r.get(0))
        .optional()?)
}

fn load_review_full(conn: &Connection, id: &str) -> Result<Option<Review>, CoreError> {
    let Some(raw) = load_raw_review(conn, id)? else {
        return Ok(None);
    };
    let mut stmt = conn.prepare("SELECT order_id FROM review_orders WHERE review_id = ?1 ORDER BY order_id ASC")?;
    let order_ids = stmt
        .query_map([id], |r| r.get::<_, i64>(0))?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    let screenshots = load_review_screenshots(conn, id)?;
    Ok(Some(Review {
        id: raw.id,
        date: raw.date,
        title: raw.title,
        score: raw.score,
        tags: raw.tags,
        order_ids,
        sections: raw_to_sections(&raw.bodies),
        screenshots,
        updated_at: raw.updated_at,
    }))
}

fn insert_review_row(
    tx: &Connection,
    id: &str,
    date: &str,
    title: &str,
    score: u8,
    tags_json: &str,
    bodies: &[String; 4],
    now: &str,
) -> Result<(), CoreError> {
    tx.execute(
        "INSERT INTO reviews (id, date, title, score, tags, body_market, body_execution, body_mistakes, body_improve, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10)",
        params![id, date, title, score as i64, tags_json, bodies[0], bodies[1], bodies[2], bodies[3], now],
    )?;
    Ok(())
}

#[allow(clippy::too_many_arguments)]
fn update_review_fields(
    tx: &Connection,
    id: &str,
    date: &str,
    title: &str,
    score: u8,
    tags_json: &str,
    bodies: &[String; 4],
    now: &str,
) -> Result<(), CoreError> {
    tx.execute(
        "UPDATE reviews SET date = ?1, title = ?2, score = ?3, tags = ?4, body_market = ?5, body_execution = ?6,
            body_mistakes = ?7, body_improve = ?8, updated_at = ?9
         WHERE id = ?10",
        params![date, title, score as i64, tags_json, bodies[0], bodies[1], bodies[2], bodies[3], now, id],
    )?;
    Ok(())
}

/// 解析 `sections` 入参为固定四节正文；未知 key 报错，至少一节非空。
fn collect_sections(input: &[crate::model::ReviewSectionInput]) -> Result<[String; 4], CoreError> {
    let mut bodies: [String; 4] = Default::default();
    for sec in input {
        let idx = SECTION_DEFS
            .iter()
            .position(|(key, _)| *key == sec.key.as_str())
            .ok_or_else(|| CoreError::validation(format!("未知的复盘小节：{}", sec.key)))?;
        bodies[idx] = sec.body.trim().to_string();
    }
    if bodies.iter().all(|b| b.is_empty()) {
        return Err(CoreError::validation("复盘正文至少填写一节"));
    }
    Ok(bodies)
}

impl Database {
    /// 保存复盘：
    /// - 新建（无 id）：按 `date` upsert；该日期已有复盘则更新它并返回其 id；
    /// - 编辑（有 id）且改了日期：目标日期被其它复盘占用 → 报错「该日期已有复盘」；否则同步更新 id 与 date；
    /// - 每个关联订单的 `open_time` 日期必须等于复盘日期。
    pub fn save_review(&mut self, input: &ReviewInput, now: &str) -> Result<Review, CoreError> {
        let date = input.date.trim().to_string();
        if !crate::is_valid_date(&date) {
            return Err(CoreError::validation("复盘日期格式应为 YYYY-MM-DD 且为合法日期"));
        }
        let title = input.title.trim().to_string();
        if title.is_empty() {
            return Err(CoreError::validation("复盘标题不能为空"));
        }
        if title.chars().count() > 120 {
            return Err(CoreError::validation("复盘标题不能超过 120 个字符"));
        }
        if !(1..=5).contains(&input.score) {
            return Err(CoreError::validation("评分应在 1–5 之间"));
        }
        let tags = normalize_tag_list(&input.tags, None, "标签")?;
        let bodies = collect_sections(&input.sections)?;

        // 关联订单：去重并校验存在性与「当天」约束
        let mut order_ids: Vec<i64> = Vec::new();
        let mut seen_orders: HashSet<i64> = HashSet::new();
        for &oid in &input.order_ids {
            if !seen_orders.insert(oid) {
                continue;
            }
            let order = load_order(&self.conn, oid)?
                .ok_or_else(|| CoreError::validation(format!("关联订单 #{oid} 不存在")))?;
            let order_date = order.open_time.get(0..10).unwrap_or("");
            if order_date != date {
                return Err(CoreError::validation(format!(
                    "关联订单 #{oid} 不在 {date} 当天"
                )));
            }
            order_ids.push(oid);
        }

        let tags_json = serde_json::to_string(&tags).unwrap_or_else(|_| "[]".to_string());
        let req_id = input
            .id
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string);
        let now_ms = Local::now().timestamp_millis();
        let tx = self.conn.unchecked_transaction()?;

        let target_id: String = match req_id {
            Some(id) => {
                let existing = load_raw_review(&tx, &id)?
                    .ok_or_else(|| CoreError::not_found(format!("复盘 {id} 不存在")))?;
                if existing.date == date {
                    update_review_fields(&tx, &id, &date, &title, input.score, &tags_json, &bodies, now)?;
                    id
                } else {
                    // 改了日期：目标日期被其它复盘占用则拒绝
                    if let Some(other_id) = find_review_id_by_date(&tx, &date)? {
                        if other_id != id {
                            return Err(CoreError::validation("该日期已有复盘"));
                        }
                    }
                    let new_id = format!("r-{date}");
                    if new_id != id {
                        let taken = tx
                            .query_row("SELECT 1 FROM reviews WHERE id = ?1", [&new_id], |_| Ok(()))
                            .optional()?;
                        if taken.is_some() {
                            return Err(CoreError::validation("该日期已有复盘"));
                        }
                    }
                    // 先插入新 id 行，再把关联与截图迁过去，最后删除旧行（外键无 ON UPDATE CASCADE）
                    insert_review_row(&tx, &new_id, &date, &title, input.score, &tags_json, &bodies, now)?;
                    tx.execute(
                        "UPDATE review_orders SET review_id = ?1 WHERE review_id = ?2",
                        params![new_id, id],
                    )?;
                    tx.execute(
                        "UPDATE screenshots SET review_id = ?1 WHERE review_id = ?2",
                        params![new_id, id],
                    )?;
                    tx.execute("DELETE FROM reviews WHERE id = ?1", [&id])?;
                    new_id
                }
            }
            None => match find_review_id_by_date(&tx, &date)? {
                Some(existing_id) => {
                    update_review_fields(&tx, &existing_id, &date, &title, input.score, &tags_json, &bodies, now)?;
                    existing_id
                }
                None => {
                    let new_id = format!("r-{date}");
                    insert_review_row(&tx, &new_id, &date, &title, input.score, &tags_json, &bodies, now)?;
                    new_id
                }
            },
        };

        // 关联订单：整表替换
        tx.execute("DELETE FROM review_orders WHERE review_id = ?1", [&target_id])?;
        for oid in &order_ids {
            tx.execute(
                "INSERT OR IGNORE INTO review_orders (review_id, order_id) VALUES (?1, ?2)",
                params![target_id, oid],
            )?;
        }

        let outcome = sync_screenshots(
            &tx,
            &self.shots_dir,
            ShotOwner::Review(&target_id),
            &input.screenshots,
            now,
            now_ms,
        )?;

        let result: Result<(), CoreError> = tx.commit().map_err(CoreError::from);
        if let Err(e) = result {
            for f in &outcome.created_files {
                let _ = std::fs::remove_file(f);
            }
            return Err(e);
        }
        for f in &outcome.removed_files {
            let _ = std::fs::remove_file(f);
        }

        self.get_review_fields(&target_id)
    }

    fn get_review_fields(&self, id: &str) -> Result<Review, CoreError> {
        load_review_full(&self.conn, id)?
            .ok_or_else(|| CoreError::not_found(format!("复盘 {id} 不存在")))
    }

    /// 删除复盘：只删复盘、关联与截图，不删订单。
    pub fn delete_review(&mut self, id: &str) -> Result<(), CoreError> {
        let file_names: Vec<String> = {
            let mut stmt = self
                .conn
                .prepare("SELECT file_name FROM screenshots WHERE review_id = ?1")?;
            let rows = stmt
                .query_map([id], |r| r.get::<_, String>(0))?
                .collect::<rusqlite::Result<Vec<_>>>()?;
            rows
        };
        let tx = self.conn.unchecked_transaction()?;
        let changed = tx.execute("DELETE FROM reviews WHERE id = ?1", [id])?;
        if changed == 0 {
            return Err(CoreError::not_found(format!("复盘 {id} 不存在")));
        }
        tx.commit()?;
        for f in file_names {
            let _ = std::fs::remove_file(self.shots_dir.join(f));
        }
        Ok(())
    }

    pub fn get_review_by_date(&self, date: &str) -> Result<Option<Review>, CoreError> {
        match find_review_id_by_date(&self.conn, date)? {
            Some(id) => load_review_full(&self.conn, &id),
            None => Ok(None),
        }
    }

    /// 复盘详情：复盘字段 + 关联订单（含截图元数据）+ 相邻复盘。
    pub fn get_review(&self, id: &str) -> Result<ReviewDetail, CoreError> {
        let review = self.get_review_fields(id)?;

        let mut stmt = self.conn.prepare(&format!(
            "SELECT o.{cols} FROM orders o JOIN review_orders ro ON ro.order_id = o.id
             WHERE ro.review_id = ?1 ORDER BY o.open_time ASC, o.id ASC",
            cols = ORDER_COLS.replace(", ", ", o.")
        ))?;
        let mut linked_orders = stmt
            .query_map([id], row_to_order)?
            .collect::<Result<Vec<_>, _>>()?;
        for o in linked_orders.iter_mut() {
            o.screenshots = crate::db::screenshots::load_order_screenshots(&self.conn, o.id)?;
        }

        let map_ref = |r: &rusqlite::Row<'_>| -> rusqlite::Result<ReviewRef> {
            let score: i64 = r.get(3)?;
            Ok(ReviewRef {
                id: r.get(0)?,
                date: r.get(1)?,
                title: r.get(2)?,
                score: score.clamp(0, 5) as u8,
            })
        };
        let prev = self
            .conn
            .query_row(
                "SELECT id, date, title, score FROM reviews WHERE date < ?1 ORDER BY date DESC LIMIT 1",
                [&review.date],
                map_ref,
            )
            .optional()?;
        let next = self
            .conn
            .query_row(
                "SELECT id, date, title, score FROM reviews WHERE date > ?1 ORDER BY date ASC LIMIT 1",
                [&review.date],
                map_ref,
            )
            .optional()?;

        Ok(ReviewDetail {
            review,
            linked_orders,
            prev,
            next,
        })
    }

    /// 复盘列表：`items` 按查询条件筛选/排序；`summary` 为全量口径（不随筛选变化）。
    pub fn list_reviews(&self, query: &ReviewQuery, today: &str) -> Result<ReviewListResult, CoreError> {
        let mut clauses: Vec<String> = Vec::new();
        let mut args: Vec<String> = Vec::new();
        if let Some(q) = query.q.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            let like = format!("%{}%", escape_like(q));
            clauses.push(
                "(title LIKE ? ESCAPE '\\' OR tags LIKE ? ESCAPE '\\' OR body_market LIKE ? ESCAPE '\\' OR body_execution LIKE ? ESCAPE '\\' OR body_mistakes LIKE ? ESCAPE '\\' OR body_improve LIKE ? ESCAPE '\\')".to_string(),
            );
            for _ in 0..6 {
                args.push(like.clone());
            }
        }
        if let Some(score) = query.score {
            clauses.push("score = ?".to_string());
            args.push(score.to_string());
        }
        let where_sql = if clauses.is_empty() {
            String::new()
        } else {
            format!("WHERE {}", clauses.join(" AND "))
        };
        let order_sql = match query.sort.as_deref() {
            Some("dateAsc") => "ORDER BY date ASC",
            Some("scoreDesc") => "ORDER BY score DESC, date DESC",
            _ => "ORDER BY date DESC",
        };
        let sql = format!("SELECT {REVIEW_COLS} FROM reviews {where_sql} {order_sql}");
        let mut stmt = self.conn.prepare(&sql)?;
        let raws = stmt
            .query_map(params_from_iter(args.iter()), row_to_raw_review)?
            .collect::<rusqlite::Result<Vec<_>>>()?;

        let mut items: Vec<Review> = Vec::with_capacity(raws.len());
        for raw in raws {
            let mut ids_stmt = self
                .conn
                .prepare("SELECT order_id FROM review_orders WHERE review_id = ?1 ORDER BY order_id ASC")?;
            let order_ids = ids_stmt
                .query_map([&raw.id], |r| r.get::<_, i64>(0))?
                .collect::<rusqlite::Result<Vec<_>>>()?;
            let screenshots = load_review_screenshots(&self.conn, &raw.id)?;
            items.push(Review {
                id: raw.id,
                date: raw.date,
                title: raw.title,
                score: raw.score,
                tags: raw.tags,
                order_ids,
                sections: raw_to_sections(&raw.bodies),
                screenshots,
                updated_at: raw.updated_at,
            });
        }

        let summary = self.review_summary(today)?;
        Ok(ReviewListResult { items, summary })
    }

    fn review_summary(&self, today: &str) -> Result<ReviewSummary, CoreError> {
        let total: i64 = self.conn.query_row("SELECT COUNT(*) FROM reviews", [], |r| r.get(0))?;
        let avg_raw: Option<f64> = self.conn.query_row("SELECT AVG(score) FROM reviews", [], |r| r.get(0))?;
        let avg_score = avg_raw.map(|v| (v * 10.0).round() / 10.0);

        // 最常见错误标签：排除正向标签；并列取字典序最小
        let mut tag_counts: BTreeMap<String, i64> = BTreeMap::new();
        {
            let mut stmt = self.conn.prepare("SELECT tags FROM reviews")?;
            let rows = stmt
                .query_map([], |r| r.get::<_, String>(0))?
                .collect::<rusqlite::Result<Vec<_>>>()?;
            for raw in rows {
                let tags: Vec<String> = serde_json::from_str(&raw).unwrap_or_default();
                for t in tags {
                    if POSITIVE_REVIEW_TAGS.contains(&t.as_str()) {
                        continue;
                    }
                    *tag_counts.entry(t).or_insert(0) += 1;
                }
            }
        }
        let top_error_tag = tag_counts
            .iter()
            .max_by(|a, b| a.1.cmp(b.1).then_with(|| b.0.cmp(a.0)))
            .map(|(tag, count)| (tag.clone(), *count));
        let (top_error_tag, top_error_tag_count) = match top_error_tag {
            Some((tag, count)) => (Some(tag), count),
            None => (None, 0),
        };

        // 连续复盘：从今天向前数；今天没写则从昨天开始数
        let mut dates: HashSet<NaiveDate> = HashSet::new();
        {
            let mut stmt = self.conn.prepare("SELECT date FROM reviews")?;
            let rows = stmt
                .query_map([], |r| r.get::<_, String>(0))?
                .collect::<rusqlite::Result<Vec<_>>>()?;
            for d in rows {
                if let Ok(parsed) = NaiveDate::parse_from_str(&d, "%Y-%m-%d") {
                    dates.insert(parsed);
                }
            }
        }
        let today_date = NaiveDate::parse_from_str(today, "%Y-%m-%d")
            .unwrap_or_else(|_| Local::now().date_naive());
        let mut cursor = if dates.contains(&today_date) {
            today_date
        } else {
            today_date - Duration::days(1)
        };
        let mut streak_days: i64 = 0;
        while dates.contains(&cursor) {
            streak_days += 1;
            cursor -= Duration::days(1);
        }

        let linked_order_count: i64 =
            self.conn.query_row("SELECT COUNT(DISTINCT order_id) FROM review_orders", [], |r| r.get(0))?;
        let screenshot_count: i64 = self.conn.query_row(
            "SELECT COUNT(*) FROM screenshots WHERE review_id IS NOT NULL",
            [],
            |r| r.get(0),
        )?;

        Ok(ReviewSummary {
            total,
            avg_score,
            top_error_tag,
            top_error_tag_count,
            streak_days,
            linked_order_count,
            screenshot_count,
        })
    }
}

fn escape_like(q: &str) -> String {
    let mut out = String::with_capacity(q.len());
    for ch in q.chars() {
        match ch {
            '\\' | '%' | '_' => {
                out.push('\\');
                out.push(ch);
            }
            _ => out.push(ch),
        }
    }
    out
}
