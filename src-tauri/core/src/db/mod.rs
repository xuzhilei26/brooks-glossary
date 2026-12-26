//! SQLite 持久化：连接、PRAGMA、Schema 迁移与首次种子。

pub mod orders;
pub mod reviews;
pub mod screenshots;
pub mod settings;
pub mod terms;

use crate::error::CoreError;
use crate::model::{DEFAULT_ACCOUNT_NAME, DEFAULT_CURRENCY, DEFAULT_INITIAL_DEPOSIT};
use crate::seed::{self, SEED_VERSION};
use rusqlite::{params, Connection, OptionalExtension};
use std::path::{Path, PathBuf};

const SCHEMA_SQL: &str = include_str!("schema.sql");

/// 当前 Schema 版本（`meta.schema_version` 与 `PRAGMA user_version` 同步维护）
pub const SCHEMA_VERSION: i64 = 1;

pub struct Database {
    pub(crate) conn: Connection,
    pub(crate) shots_dir: PathBuf,
}

impl Database {
    /// 打开（必要时创建）数据库文件，执行迁移与首次种子；同时确保截图目录存在。
    pub fn open(db_path: &Path, shots_dir: &Path) -> Result<Self, CoreError> {
        if let Some(parent) = db_path.parent() {
            if !parent.as_os_str().is_empty() {
                std::fs::create_dir_all(parent)?;
            }
        }
        std::fs::create_dir_all(shots_dir)?;
        let conn = Connection::open(db_path)?;
        Self::from_conn(conn, shots_dir)
    }

    /// 内存库（仅测试与临时验证使用；截图目录仍落在磁盘）
    pub fn open_in_memory(shots_dir: &Path) -> Result<Self, CoreError> {
        std::fs::create_dir_all(shots_dir)?;
        let conn = Connection::open_in_memory()?;
        Self::from_conn(conn, shots_dir)
    }

    fn from_conn(conn: Connection, shots_dir: &Path) -> Result<Self, CoreError> {
        conn.execute_batch(
            "PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;",
        )?;
        let db = Database {
            conn,
            shots_dir: shots_dir.to_path_buf(),
        };
        db.migrate()?;
        Ok(db)
    }

    /// 截图目录（导出校验等只读场景使用）
    pub fn shots_dir(&self) -> &Path {
        &self.shots_dir
    }

    pub(crate) fn meta_get(&self, key: &str) -> Result<Option<String>, CoreError> {
        Ok(self
            .conn
            .query_row("SELECT value FROM meta WHERE key = ?1", [key], |r| r.get(0))
            .optional()?)
    }

    pub(crate) fn meta_set(&self, key: &str, value: &str) -> Result<(), CoreError> {
        self.conn.execute(
            "INSERT INTO meta (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            params![key, value],
        )?;
        Ok(())
    }

    /// 建表 → 写 meta → settings 默认行 → 首次播种内置词条（仅一次）。
    fn migrate(&self) -> Result<(), CoreError> {
        self.conn.execute_batch(SCHEMA_SQL)?;

        if self.meta_get("schema_version")?.is_none() {
            self.meta_set("schema_version", &SCHEMA_VERSION.to_string())?;
        }
        self.conn
            .execute_batch(&format!("PRAGMA user_version = {SCHEMA_VERSION};"))?;

        // 设置默认行（已存在则保留用户修改）
        self.conn.execute(
            "INSERT OR IGNORE INTO settings (id, account_name, initial_deposit, currency, updated_at) VALUES (1, ?1, ?2, ?3, ?4)",
            params![
                DEFAULT_ACCOUNT_NAME,
                DEFAULT_INITIAL_DEPOSIT,
                DEFAULT_CURRENCY,
                crate::now_local_string()
            ],
        )?;

        // 种子只在 terms 为空且 meta.glossary_seed_version 未写时执行一次：
        // 之后删除内置词条不会复活，修改颜色不会被覆盖。
        if self.meta_get("glossary_seed_version")?.is_none() {
            let seed = seed::seed_glossary()?;
            let tx = self.conn.unchecked_transaction()?;
            let existing: i64 = tx.query_row("SELECT COUNT(*) FROM terms", [], |r| r.get(0))?;
            if existing == 0 {
                let now = crate::now_local_string();
                let mut stmt = tx.prepare(
                    "INSERT INTO terms (id, abbr, zh, en, cat, sec, color, is_custom, sort_order, created_at, updated_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 0, ?8, ?9, ?9)",
                )?;
                for (index, entry) in seed.entries.iter().enumerate() {
                    let color = seed::category_color(seed, &entry.cat)
                        .ok_or_else(|| CoreError::validation(format!("词条 {} 引用了未知主题", entry.abbr)))?;
                    stmt.execute(params![
                        format!("t-{index}"),
                        entry.abbr,
                        entry.zh,
                        entry.en,
                        entry.cat,
                        entry.sec as i64,
                        color,
                        index as i64,
                        now
                    ])?;
                }
            }
            tx.execute(
                "INSERT OR REPLACE INTO meta (key, value) VALUES ('glossary_seed_version', ?1)",
                [SEED_VERSION],
            )?;
            tx.commit()?;
        }
        Ok(())
    }
}
