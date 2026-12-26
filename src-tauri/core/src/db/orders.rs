//! 订单：规范化、校验、CRUD、列表查询与汇总、导出取数。

use crate::db::screenshots::{load_order_screenshots, sync_screenshots, ShotOwner};
use crate::db::Database;
use crate::error::CoreError;
use crate::model::{
    ConfidenceLevel, DisplayUnit, ExportRequest, LinkedReview, Order, OrderDetail, OrderFilter,
    OrderInput, OrderPage, OrderQuery, OrderStatus, OrderSummary, OrderType,
};
use rusqlite::types::Value;
use rusqlite::{params, params_from_iter, Connection, OptionalExtension};
use std::collections::HashSet;

pub(crate) const ORDER_COLS: &str = "id, symbol, order_type, display_unit_label, lots, lot_size, min_distance_to_price, open_time, open_price, market_price, swap, commision, points, profit, sl, tp, decimals, comment, magic_number, close_price, close_time, order_status, opened_by_ea, ea, tags, is_ghost, confidence_level, backadjustment, checklist";

/// 保存与导出共用的规范化（写库前与写 xlsx 前各执行一次，幂等）：
/// 1. `sl < 0` 或非有限数 → 0；`tp` 同理；
/// 2. `market_price = close_price`；
/// 3. `order_status == Cancelled` → `profit = 0`（`points` 原样保留）；
/// 4. `-0.0` 归一为 `0.0`。
pub fn normalize_order(o: &mut Order) {
    if !o.sl.is_finite() || o.sl < 0.0 {
        o.sl = 0.0;
    }
    if !o.tp.is_finite() || o.tp < 0.0 {
        o.tp = 0.0;
    }
    o.market_price = o.close_price;
    if o.order_status == OrderStatus::Cancelled {
        o.profit = 0.0;
    }
    o.sl = clean_zero(o.sl);
    o.tp = clean_zero(o.tp);
    o.market_price = clean_zero(o.market_price);
    o.close_price = clean_zero(o.close_price);
    o.open_price = clean_zero(o.open_price);
    o.profit = clean_zero(o.profit);
    o.points = clean_zero(o.points);
    o.swap = clean_zero(o.swap);
    o.commision = clean_zero(o.commision);
    o.lots = clean_zero(o.lots);
    o.lot_size = clean_zero(o.lot_size);
    o.min_distance_to_price = clean_zero(o.min_distance_to_price);
}

fn clean_zero(v: f64) -> f64 {
    if v == 0.0 {
        0.0
    } else {
        v
    }
}

fn order_label(id: i64) -> String {
    if id > 0 {
        format!("订单 #{id}")
    } else {
        "订单".to_string()
    }
}

/// 标签 / 清单清洗：去空白、去空项、去重（保持原顺序）；`max_chars` 限制单项长度。
pub(crate) fn normalize_tag_list(
    items: &[String],
    max_chars: Option<usize>,
    field: &str,
) -> Result<Vec<String>, CoreError> {
    let mut out: Vec<String> = Vec::new();
    for raw in items {
        let t = raw.trim();
        if t.is_empty() {
            continue;
        }
        if let Some(max) = max_chars {
            if t.chars().count() > max {
                return Err(CoreError::validation(format!(
                    "{field}「{t}」超过 {max} 个字符"
                )));
            }
        }
        if !out.iter().any(|x| x == t) {
            out.push(t.to_string());
        }
    }
    Ok(out)
}

/// 保存前校验（错误信息：`订单 #12：字段原因`）
pub fn validate_order(o: &Order) -> Result<(), CoreError> {
    let tag = order_label(o.id);
    let fail = |msg: String| -> Result<(), CoreError> { Err(CoreError::validation(format!("{tag}：{msg}"))) };

    if o.symbol.trim().is_empty() {
        return fail("品种代码不能为空".into());
    }
    if o.symbol.chars().count() > 16 {
        return fail("品种代码不能超过 16 个字符".into());
    }
    if !o.lots.is_finite() || o.lots <= 0.0 {
        return fail("手数必须大于 0".into());
    }
    if !o.lot_size.is_finite() || o.lot_size <= 0.0 {
        return fail("合约乘数必须大于 0".into());
    }
    if !o.min_distance_to_price.is_finite() || o.min_distance_to_price < 0.0 {
        return fail("最小挂单距离不能为负数".into());
    }
    if o.decimals > 6 {
        return fail("小数位应在 0–6 之间".into());
    }
    if o.magic_number < 0 {
        return fail("魔术编号不能为负数".into());
    }
    let numeric_fields: [(&str, f64); 9] = [
        ("开仓价", o.open_price),
        ("平仓价", o.close_price),
        ("平仓市价", o.market_price),
        ("库存费", o.swap),
        ("佣金", o.commision),
        ("点数", o.points),
        ("盈亏", o.profit),
        ("止损价", o.sl),
        ("止盈价", o.tp),
    ];
    for (name, v) in numeric_fields {
        if !v.is_finite() {
            return fail(format!("{name}必须是有限数字"));
        }
    }
    if !crate::is_valid_datetime(&o.open_time) {
        return fail("开仓时间格式应为 YYYY-MM-DD HH:MM:SS".into());
    }
    if !o.close_time.is_empty() {
        if !crate::is_valid_datetime(&o.close_time) {
            return fail("平仓时间格式应为 YYYY-MM-DD HH:MM:SS".into());
        }
        if o.close_time < o.open_time {
            return fail("平仓时间不能早于开仓时间".into());
        }
    }
    Ok(())
}

/// 行内数据损坏 / 枚举非法时包装成 rusqlite 转换错误（Display 为中文说明）
#[derive(Debug)]
struct OrderRowError(String);

impl std::fmt::Display for OrderRowError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}", self.0)
    }
}

impl std::error::Error for OrderRowError {}

fn row_err(col: usize, msg: String) -> rusqlite::Error {
    rusqlite::Error::FromSqlConversionFailure(
        col,
        rusqlite::types::Type::Text,
        Box::new(OrderRowError(msg)),
    )
}

pub(crate) fn row_to_order(row: &rusqlite::Row<'_>) -> rusqlite::Result<Order> {
    let id: i64 = row.get(0)?;
    let order_type_raw: String = row.get(2)?;
    let unit_raw: String = row.get(3)?;
    let status_raw: String = row.get(21)?;
    let confidence_raw: String = row.get(26)?;
    let decimals_raw: i64 = row.get(16)?;
    let tags_raw: String = row.get(24)?;
    let checklist_raw: String = row.get(28)?;

    let order_type = OrderType::parse(&order_type_raw)
        .ok_or_else(|| row_err(2, format!("订单 #{id}：订单类型非法（{order_type_raw}）")))?;
    let display_unit_label = DisplayUnit::parse(&unit_raw)
        .ok_or_else(|| row_err(3, format!("订单 #{id}：点数单位非法（{unit_raw}）")))?;
    let order_status = OrderStatus::parse(&status_raw)
        .ok_or_else(|| row_err(21, format!("订单 #{id}：订单状态非法（{status_raw}）")))?;
    let confidence_level = ConfidenceLevel::parse(&confidence_raw)
        .ok_or_else(|| row_err(26, format!("订单 #{id}：信心等级非法（{confidence_raw}）")))?;
    let tags: Vec<String> = serde_json::from_str(&tags_raw)
        .map_err(|e| row_err(24, format!("订单 #{id}：标签数据损坏（{e}）")))?;
    let checklist: Vec<String> = serde_json::from_str(&checklist_raw)
        .map_err(|e| row_err(28, format!("订单 #{id}：检查清单数据损坏（{e}）")))?;

    Ok(Order {
        id,
        symbol: row.get(1)?,
        order_type,
        display_unit_label,
        lots: row.get(4)?,
        lot_size: row.get(5)?,
        min_distance_to_price: row.get(6)?,
        open_time: row.get(7)?,
        open_price: row.get(8)?,
        market_price: row.get(9)?,
        swap: row.get(10)?,
        commision: row.get(11)?,
        points: row.get(12)?,
        profit: row.get(13)?,
        sl: row.get(14)?,
        tp: row.get(15)?,
        decimals: decimals_raw.clamp(0, 6) as u32,
        comment: row.get(17)?,
        magic_number: row.get(18)?,
        close_price: row.get(19)?,
        close_time: row.get(20)?,
        order_status,
        opened_by_ea: row.get::<_, i64>(22)? != 0,
        ea: row.get(23)?,
        tags,
        is_ghost: row.get::<_, i64>(25)? != 0,
        confidence_level,
        screenshots: Vec::new(),
        backadjustment: row.get::<_, i64>(27)? != 0,
        checklist,
    })
}

pub(crate) fn load_order(conn: &Connection, id: i64) -> Result<Option<Order>, CoreError> {
    let mut stmt = conn.prepare(&format!("SELECT {ORDER_COLS} FROM orders WHERE id = ?1"))?;
    let mut rows = stmt.query_map([id], row_to_order)?;
    match rows.next() {
        Some(row) => Ok(Some(row?)),
        None => Ok(None),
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

/// 构建订单筛选 WHERE 子句与参数（供列表与导出复用）。
pub(crate) fn build_order_where(filter: &OrderFilter) -> (String, Vec<String>) {
    let mut clauses: Vec<&str> = Vec::new();
    let mut args: Vec<String> = Vec::new();

    if let Some(q) = filter.q.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        let like = format!("%{}%", escape_like(q));
        clauses.push(
            "(symbol LIKE ? ESCAPE '\\' OR comment LIKE ? ESCAPE '\\' OR order_type LIKE ? ESCAPE '\\' OR tags LIKE ? ESCAPE '\\' OR ('#' || id) LIKE ? ESCAPE '\\')",
        );
        for _ in 0..5 {
            args.push(like.clone());
        }
    }
    if let Some(v) = filter.order_type.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        clauses.push("order_type = ?");
        args.push(v.to_string());
    }
    if let Some(v) = filter.status.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        clauses.push("order_status = ?");
        args.push(v.to_string());
    }
    if let Some(v) = filter.confidence.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        clauses.push("confidence_level = ?");
        args.push(v.to_string());
    }
    if let Some(v) = filter.date_from.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        clauses.push("substr(open_time, 1, 10) >= ?");
        args.push(v.to_string());
    }
    if let Some(v) = filter.date_to.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        clauses.push("substr(open_time, 1, 10) <= ?");
        args.push(v.to_string());
    }

    let sql = if clauses.is_empty() {
        String::new()
    } else {
        format!("WHERE {}", clauses.join(" AND "))
    };
    (sql, args)
}

fn attach_order_screenshots(conn: &Connection, order: &mut Order) -> Result<(), CoreError> {
    order.screenshots = load_order_screenshots(conn, order.id)?;
    Ok(())
}

fn insert_order(tx: &Connection, o: &Order, now: &str) -> Result<i64, CoreError> {
    tx.execute(
        "INSERT INTO orders (symbol, order_type, display_unit_label, lots, lot_size, min_distance_to_price,
            open_time, open_price, market_price, swap, commision, points, profit, sl, tp, decimals, comment,
            magic_number, close_price, close_time, order_status, opened_by_ea, ea, tags, is_ghost,
            confidence_level, backadjustment, checklist, created_at, updated_at)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19,?20,?21,?22,?23,?24,?25,?26,?27,?28,?29,?29)",
        params![
            o.symbol,
            o.order_type.as_str(),
            o.display_unit_label.as_str(),
            o.lots,
            o.lot_size,
            o.min_distance_to_price,
            o.open_time,
            o.open_price,
            o.market_price,
            o.swap,
            o.commision,
            o.points,
            o.profit,
            o.sl,
            o.tp,
            o.decimals as i64,
            o.comment,
            o.magic_number,
            o.close_price,
            o.close_time,
            o.order_status.as_str(),
            o.opened_by_ea as i64,
            o.ea,
            serde_json::to_string(&o.tags).unwrap_or_else(|_| "[]".to_string()),
            o.is_ghost as i64,
            o.confidence_level.as_str(),
            o.backadjustment as i64,
            serde_json::to_string(&o.checklist).unwrap_or_else(|_| "[]".to_string()),
            now,
        ],
    )?;
    Ok(tx.last_insert_rowid())
}

fn update_order(tx: &Connection, o: &Order, now: &str) -> Result<usize, CoreError> {
    let changed = tx.execute(
        "UPDATE orders SET symbol = ?1, order_type = ?2, display_unit_label = ?3, lots = ?4, lot_size = ?5,
            min_distance_to_price = ?6, open_time = ?7, open_price = ?8, market_price = ?9, swap = ?10,
            commision = ?11, points = ?12, profit = ?13, sl = ?14, tp = ?15, decimals = ?16, comment = ?17,
            magic_number = ?18, close_price = ?19, close_time = ?20, order_status = ?21, opened_by_ea = ?22,
            ea = ?23, tags = ?24, is_ghost = ?25, confidence_level = ?26, backadjustment = ?27, checklist = ?28,
            updated_at = ?29
         WHERE id = ?30",
        params![
            o.symbol,
            o.order_type.as_str(),
            o.display_unit_label.as_str(),
            o.lots,
            o.lot_size,
            o.min_distance_to_price,
            o.open_time,
            o.open_price,
            o.market_price,
            o.swap,
            o.commision,
            o.points,
            o.profit,
            o.sl,
            o.tp,
            o.decimals as i64,
            o.comment,
            o.magic_number,
            o.close_price,
            o.close_time,
            o.order_status.as_str(),
            o.opened_by_ea as i64,
            o.ea,
            serde_json::to_string(&o.tags).unwrap_or_else(|_| "[]".to_string()),
            o.is_ghost as i64,
            o.confidence_level.as_str(),
            o.backadjustment as i64,
            serde_json::to_string(&o.checklist).unwrap_or_else(|_| "[]".to_string()),
            now,
            o.id,
        ],
    )?;
    Ok(changed)
}

impl Database {
    /// 列表查询：过滤 / 排序 / 分页；`summary` 为过滤后全量的汇总（不受分页影响）。
    /// 统计口径：净盈亏 = 全状态 `profit` 求和；总点数 = 仅 `Filled` 的 `points` 求和。
    pub fn list_orders(&self, query: &OrderQuery) -> Result<OrderPage, CoreError> {
        let filter = OrderFilter {
            q: query.q.clone(),
            order_type: query.order_type.clone(),
            status: query.status.clone(),
            confidence: query.confidence.clone(),
            date_from: query.date_from.clone(),
            date_to: query.date_to.clone(),
        };
        let (where_sql, args) = build_order_where(&filter);

        let summary: OrderSummary = self.conn.query_row(
            &format!(
                "SELECT COUNT(*),
                        COALESCE(SUM(CASE WHEN order_status = 'Filled' THEN 1 ELSE 0 END), 0),
                        COALESCE(SUM(CASE WHEN order_status = 'Cancelled' THEN 1 ELSE 0 END), 0),
                        COALESCE(SUM(profit), 0.0),
                        COALESCE(SUM(CASE WHEN order_status = 'Filled' THEN points ELSE 0.0 END), 0.0)
                 FROM orders {where_sql}"
            ),
            params_from_iter(args.iter()),
            |r| {
                Ok(OrderSummary {
                    count: r.get(0)?,
                    filled: r.get(1)?,
                    cancelled: r.get(2)?,
                    net_profit: r.get(3)?,
                    total_points: r.get(4)?,
                })
            },
        )?;

        let sort_col = match query.sort_by.as_deref() {
            Some("points") => "points",
            Some("profit") => "profit",
            _ => "open_time",
        };
        let dir = match query.sort_dir.as_deref() {
            Some("asc") => "ASC",
            _ => "DESC",
        };
        let page = query.page.unwrap_or(1).max(1);
        let page_size = match query.page_size {
            None | Some(0) => 12,
            Some(n) => n.clamp(1, 200),
        };
        let offset = (page as i64 - 1) * page_size as i64;

        let sql = format!(
            "SELECT {ORDER_COLS} FROM orders {where_sql} ORDER BY {sort_col} {dir}, id {dir} LIMIT ? OFFSET ?"
        );
        let mut values: Vec<Value> = args.into_iter().map(Value::Text).collect();
        values.push(Value::Integer(page_size as i64));
        values.push(Value::Integer(offset));

        let mut stmt = self.conn.prepare(&sql)?;
        let mut items = stmt
            .query_map(params_from_iter(values.iter()), row_to_order)?
            .collect::<Result<Vec<_>, _>>()?;
        for o in items.iter_mut() {
            attach_order_screenshots(&self.conn, o)?;
        }

        Ok(OrderPage {
            items,
            total: summary.count,
            page,
            page_size,
            summary,
        })
    }

    /// 订单详情：订单字段 + 截图 + `linkedReview`（先查显式关联，否则按开仓日期取当天复盘）。
    pub fn get_order(&self, id: i64) -> Result<OrderDetail, CoreError> {
        let mut order = load_order(&self.conn, id)?
            .ok_or_else(|| CoreError::not_found(format!("订单 #{id} 不存在")))?;
        attach_order_screenshots(&self.conn, &mut order)?;
        let linked_review = self.linked_review_for_order(&order)?;
        Ok(OrderDetail {
            order,
            linked_review,
        })
    }

    fn linked_review_for_order(&self, order: &Order) -> Result<Option<LinkedReview>, CoreError> {
        let map_linked = |r: &rusqlite::Row<'_>| -> rusqlite::Result<LinkedReview> {
            let score: i64 = r.get(3)?;
            Ok(LinkedReview {
                id: r.get(0)?,
                date: r.get(1)?,
                title: r.get(2)?,
                score: score.clamp(0, 5) as u8,
            })
        };
        let explicit = self
            .conn
            .query_row(
                "SELECT r.id, r.date, r.title, r.score FROM reviews r
                 JOIN review_orders ro ON ro.review_id = r.id
                 WHERE ro.order_id = ?1 ORDER BY r.date DESC LIMIT 1",
                [order.id],
                map_linked,
            )
            .optional()?;
        if explicit.is_some() {
            return Ok(explicit);
        }
        let date = order.open_time.get(0..10).unwrap_or("");
        let by_date = self
            .conn
            .query_row(
                "SELECT id, date, title, score FROM reviews WHERE date = ?1",
                [date],
                map_linked,
            )
            .optional()?;
        Ok(by_date)
    }

    /// 保存订单（无 `id` 新增，有 `id` 更新）：规范化 → 校验 → 事务内 upsert 订单 + 同步截图 +
    /// 清理跨天复盘关联；返回落库后的详情（含规范化后的值）。
    pub fn save_order(&mut self, input: &OrderInput, now: &str) -> Result<OrderDetail, CoreError> {
        if let Some(id) = input.id {
            if id <= 0 {
                return Err(CoreError::validation(format!("订单编号非法：{id}")));
            }
        }
        let tags = normalize_tag_list(&input.tags, Some(30), "标签")?;
        let checklist = normalize_tag_list(&input.checklist, None, "检查清单")?;

        let mut order = Order {
            id: input.id.unwrap_or(0),
            symbol: input.symbol.trim().to_uppercase(),
            order_type: input.order_type,
            display_unit_label: input.display_unit_label,
            lots: input.lots,
            lot_size: input.lot_size,
            min_distance_to_price: input.min_distance_to_price,
            open_time: input.open_time.trim().to_string(),
            open_price: input.open_price,
            market_price: input.market_price,
            swap: input.swap,
            commision: input.commision,
            points: input.points,
            profit: input.profit,
            sl: input.sl,
            tp: input.tp,
            decimals: input.decimals,
            comment: input.comment.trim().to_string(),
            magic_number: input.magic_number,
            close_price: input.close_price,
            close_time: input.close_time.trim().to_string(),
            order_status: input.order_status,
            opened_by_ea: input.opened_by_ea,
            ea: input.ea.trim().to_string(),
            tags,
            is_ghost: input.is_ghost,
            confidence_level: input.confidence_level,
            screenshots: Vec::new(),
            backadjustment: input.backadjustment,
            checklist,
        };
        normalize_order(&mut order);
        validate_order(&order)?;

        let now_ms = chrono::Local::now().timestamp_millis();
        let tx = self.conn.unchecked_transaction()?;

        if order.id > 0 {
            let existing = load_order(&tx, order.id)?;
            if existing.is_none() {
                return Err(CoreError::not_found(format!("订单 #{} 不存在", order.id)));
            }
            update_order(&tx, &order, now)?;
        } else {
            order.id = insert_order(&tx, &order, now)?;
        }

        let outcome = sync_screenshots(
            &tx,
            &self.shots_dir,
            ShotOwner::Order(order.id),
            &input.screenshots,
            now,
            now_ms,
        )?;

        // 编辑订单改了 open_time 日期：删除与新日期不匹配的复盘关联（同一天的关联保留）
        let open_date = order.open_time.get(0..10).unwrap_or("").to_string();
        let result: Result<(), CoreError> = tx
            .execute(
                "DELETE FROM review_orders WHERE order_id = ?1 AND review_id NOT IN (SELECT id FROM reviews WHERE date = ?2)",
                params![order.id, open_date],
            )
            .map_err(CoreError::from)
            .and_then(|_| tx.commit().map_err(CoreError::from));

        if let Err(e) = result {
            for f in &outcome.created_files {
                let _ = std::fs::remove_file(f);
            }
            return Err(e);
        }
        for f in &outcome.removed_files {
            let _ = std::fs::remove_file(f);
        }

        self.get_order(order.id)
    }

    /// 删除订单：级联删截图行与复盘关联；提交后删除截图文件（best-effort）。
    pub fn delete_order(&mut self, id: i64) -> Result<(), CoreError> {
        let file_names: Vec<String> = {
            let mut stmt = self
                .conn
                .prepare("SELECT file_name FROM screenshots WHERE order_id = ?1")?;
            let rows = stmt
                .query_map([id], |r| r.get::<_, String>(0))?
                .collect::<rusqlite::Result<Vec<_>>>()?;
            rows
        };
        let tx = self.conn.unchecked_transaction()?;
        let changed = tx.execute("DELETE FROM orders WHERE id = ?1", [id])?;
        if changed == 0 {
            return Err(CoreError::not_found(format!("订单 #{id} 不存在")));
        }
        tx.commit()?;
        for f in file_names {
            let _ = std::fs::remove_file(self.shots_dir.join(f));
        }
        Ok(())
    }

    /// 导出取数：`ids` 优先，否则按 `filter`，都为空导出全部；始终按 `open_time ASC, id ASC`；
    /// 每笔订单附带按 `sort_order, id` 排序的截图元数据，并执行 `normalize_order`。
    pub fn load_orders_for_export(&self, request: &ExportRequest) -> Result<Vec<Order>, CoreError> {
        let mut orders: Vec<Order> = Vec::new();
        if let Some(ids) = request.ids.as_ref().filter(|v| !v.is_empty()) {
            let mut seen: HashSet<i64> = HashSet::new();
            for &id in ids {
                if id <= 0 {
                    return Err(CoreError::validation(format!("导出订单编号非法：{id}")));
                }
                if !seen.insert(id) {
                    return Err(CoreError::validation(format!("导出订单编号重复：#{id}")));
                }
                let o = load_order(&self.conn, id)?
                    .ok_or_else(|| CoreError::validation(format!("订单 #{id} 不存在，无法导出")))?;
                orders.push(o);
            }
        } else {
            let filter = request.filter.clone().unwrap_or_default();
            let (where_sql, args) = build_order_where(&filter);
            let sql = format!("SELECT {ORDER_COLS} FROM orders {where_sql} ORDER BY open_time ASC, id ASC");
            let mut stmt = self.conn.prepare(&sql)?;
            orders = stmt
                .query_map(params_from_iter(args.iter()), row_to_order)?
                .collect::<Result<Vec<_>, _>>()?;
        }

        orders.sort_by(|a, b| a.open_time.cmp(&b.open_time).then(a.id.cmp(&b.id)));
        for o in orders.iter_mut() {
            attach_order_screenshots(&self.conn, o)?;
            normalize_order(o);
        }
        Ok(orders)
    }
}
