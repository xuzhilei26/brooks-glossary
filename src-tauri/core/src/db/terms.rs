//! 术语表：读取词库（含实时分类计数）、新增、改色、删除。

use crate::db::Database;
use crate::error::CoreError;
use crate::model::{Glossary, Term, TermInput};
use crate::seed;
use rusqlite::{params, OptionalExtension};

/// 11 个主题 id（与 glossary.json 一致；新增/修改术语时后端校验）
pub const CATEGORY_IDS: [&str; 11] = [
    "trend", "bar", "entry", "breakout", "range", "reversal", "pattern", "gaps", "level", "session",
    "risk",
];

const TERM_COLS: &str = "id, abbr, zh, en, cat, sec, color, is_custom";

fn row_to_term(row: &rusqlite::Row<'_>) -> rusqlite::Result<Term> {
    let sec: i64 = row.get(5)?;
    let is_custom: i64 = row.get(7)?;
    Ok(Term {
        id: row.get(0)?,
        abbr: row.get(1)?,
        zh: row.get(2)?,
        en: row.get(3)?,
        cat: row.get(4)?,
        sec: sec.clamp(0, 4) as u8,
        color: row.get(6)?,
        is_custom: is_custom != 0,
    })
}

fn validate_color(color: &str) -> Result<String, CoreError> {
    let c = color.trim();
    if !crate::is_hex_color(c) {
        return Err(CoreError::validation(format!(
            "颜色格式应为 #RRGGBB（当前：{c}）"
        )));
    }
    Ok(c.to_lowercase())
}

impl Database {
    /// 返回完整词库：sections / categories（含 DB 实时计数）/ entries（含 color、custom）/ total。
    pub fn get_glossary(&self) -> Result<Glossary, CoreError> {
        let seed = seed::seed_glossary()?;
        let mut categories = seed.categories.clone();

        let mut stmt = self.conn.prepare(&format!(
            "SELECT {TERM_COLS} FROM terms ORDER BY is_custom DESC, sort_order ASC, created_at DESC, rowid DESC"
        ))?;
        let entries = stmt
            .query_map([], row_to_term)?
            .collect::<rusqlite::Result<Vec<_>>>()?;

        for t in &entries {
            if !CATEGORY_IDS.contains(&t.cat.as_str()) {
                return Err(CoreError::validation(format!(
                    "术语「{}」引用了未知主题：{}",
                    t.abbr, t.cat
                )));
            }
        }
        for c in categories.iter_mut() {
            c.count = entries.iter().filter(|t| t.cat == c.id).count();
        }
        let total = entries.len();
        Ok(Glossary {
            sections: seed.sections.clone(),
            categories,
            entries,
            total,
        })
    }

    pub fn add_term(&mut self, input: &TermInput, now: &str) -> Result<Term, CoreError> {
        let abbr = input.abbr.trim().to_string();
        let zh = input.zh.trim().to_string();
        let en = input.en.trim().to_string();
        let cat = input.cat.trim().to_string();

        if abbr.is_empty() {
            return Err(CoreError::validation("术语缩写不能为空"));
        }
        if abbr.chars().count() > 32 {
            return Err(CoreError::validation("术语缩写不能超过 32 个字符"));
        }
        if zh.is_empty() {
            return Err(CoreError::validation("中文释义不能为空"));
        }
        if !CATEGORY_IDS.contains(&cat.as_str()) {
            return Err(CoreError::validation(format!("未知主题分类：{cat}")));
        }
        if input.sec > 4 {
            return Err(CoreError::validation("字母分组索引应在 0–4 之间"));
        }

        let seed = seed::seed_glossary()?;
        let color = match input.color.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            Some(c) => validate_color(c)?,
            None => seed::category_color(seed, &cat)
                .ok_or_else(|| CoreError::validation(format!("未知主题分类：{cat}")))?,
        };

        let dup: Option<String> = self
            .conn
            .query_row(
                "SELECT id FROM terms WHERE abbr = ?1 COLLATE NOCASE",
                [&abbr],
                |r| r.get(0),
            )
            .optional()?;
        if dup.is_some() {
            return Err(CoreError::validation(format!("术语缩写「{abbr}」已存在")));
        }

        // 自定义 id：t-c<unix_ms>；极端情况下同毫秒冲突则追加序号
        let base = format!("t-c{}", chrono::Local::now().timestamp_millis());
        let mut id = base.clone();
        let mut seq = 1u32;
        while self
            .conn
            .query_row("SELECT 1 FROM terms WHERE id = ?1", [&id], |_| Ok(()))
            .optional()?
            .is_some()
        {
            id = format!("{base}-{seq}");
            seq += 1;
        }

        self.conn.execute(
            "INSERT INTO terms (id, abbr, zh, en, cat, sec, color, is_custom, sort_order, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1, 0, ?8, ?8)",
            params![id, abbr, zh, en, cat, input.sec as i64, color, now],
        )?;

        self.get_term(&id)
    }

    pub fn update_term_color(&mut self, id: &str, color: &str, now: &str) -> Result<Term, CoreError> {
        let color = validate_color(color)?;
        let changed = self.conn.execute(
            "UPDATE terms SET color = ?1, updated_at = ?2 WHERE id = ?3",
            params![color, now, id],
        )?;
        if changed == 0 {
            return Err(CoreError::not_found(format!("术语不存在：{id}")));
        }
        self.get_term(id)
    }

    pub fn delete_term(&mut self, id: &str) -> Result<(), CoreError> {
        let changed = self.conn.execute("DELETE FROM terms WHERE id = ?1", [id])?;
        if changed == 0 {
            return Err(CoreError::not_found(format!("术语不存在：{id}")));
        }
        Ok(())
    }

    pub fn get_term(&self, id: &str) -> Result<Term, CoreError> {
        self.conn
            .query_row(
                &format!("SELECT {TERM_COLS} FROM terms WHERE id = ?1"),
                [id],
                row_to_term,
            )
            .optional()?
            .ok_or_else(|| CoreError::not_found(format!("术语不存在：{id}")))
    }
}
