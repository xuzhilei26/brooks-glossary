//! 截图存储：data URL 解码、文件头校验、写 `shots/<file_name>`、读取 data URL、随主体事务同步与清理。
//!
//! 约定：
//! - 文件实体存 `<app_data_dir>/shots/<file_name>`，DB 只存元数据；
//! - 随 `save_order` / `save_review` 在同一事务内同步：按数组下标更新已有截图 `sort_order`，
//!   解码新截图写文件并插行，删除本次未出现的旧行；提交成功后再删旧文件（best-effort）。

use crate::db::Database;
use crate::error::CoreError;
use crate::model::{Screenshot, ScreenshotData, ScreenshotInput};
use base64::engine::general_purpose::STANDARD;
use base64::Engine as _;
use rusqlite::{params, Connection, OptionalExtension};
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};

pub const MAX_SCREENSHOTS_PER_OWNER: usize = 20;
pub const MAX_SCREENSHOT_BYTES: usize = 5 * 1024 * 1024;
const MAX_ORIGINAL_NAME_CHARS: usize = 120;

/// 截图归属主体：订单或复盘（恰有一个非空，由 DB CHECK 保证）
#[derive(Debug, Clone, Copy)]
pub(crate) enum ShotOwner<'a> {
    Order(i64),
    Review(&'a str),
}

impl ShotOwner<'_> {
    fn label(&self) -> &'static str {
        match self {
            ShotOwner::Order(_) => "订单",
            ShotOwner::Review(_) => "复盘",
        }
    }
}

pub(crate) struct SyncOutcome {
    /// 本次新写入的文件（事务失败时由调用方清理）
    pub created_files: Vec<PathBuf>,
    /// 本次移除的旧文件（事务提交后由调用方 best-effort 删除）
    pub removed_files: Vec<PathBuf>,
}

/// 按 `sort_order, id` 升序读取某订单的截图元数据
pub(crate) fn load_order_screenshots(conn: &Connection, order_id: i64) -> Result<Vec<Screenshot>, CoreError> {
    let mut stmt = conn.prepare(
        "SELECT id, file_name, original_name, mime, byte_size, width, height, sort_order
         FROM screenshots WHERE order_id = ?1 ORDER BY sort_order ASC, id ASC",
    )?;
    let rows = stmt
        .query_map([order_id], row_to_screenshot)?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(rows)
}

/// 按 `sort_order, id` 升序读取某复盘的截图元数据
pub(crate) fn load_review_screenshots(conn: &Connection, review_id: &str) -> Result<Vec<Screenshot>, CoreError> {
    let mut stmt = conn.prepare(
        "SELECT id, file_name, original_name, mime, byte_size, width, height, sort_order
         FROM screenshots WHERE review_id = ?1 ORDER BY sort_order ASC, id ASC",
    )?;
    let rows = stmt
        .query_map([review_id], row_to_screenshot)?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(rows)
}

fn row_to_screenshot(row: &rusqlite::Row<'_>) -> rusqlite::Result<Screenshot> {
    Ok(Screenshot {
        id: row.get(0)?,
        file_name: row.get(1)?,
        original_name: row.get(2)?,
        mime: row.get(3)?,
        byte_size: row.get(4)?,
        width: row.get(5)?,
        height: row.get(6)?,
        sort_order: row.get(7)?,
    })
}

/// 同步某主体的截图集合。调用方必须已在事务内（`tx`）。
pub(crate) fn sync_screenshots(
    tx: &Connection,
    shots_dir: &Path,
    owner: ShotOwner<'_>,
    inputs: &[ScreenshotInput],
    now: &str,
    now_ms: i64,
) -> Result<SyncOutcome, CoreError> {
    if inputs.len() > MAX_SCREENSHOTS_PER_OWNER {
        return Err(CoreError::validation(format!(
            "每个{}最多 {MAX_SCREENSHOTS_PER_OWNER} 张截图（当前 {} 张）",
            owner.label(),
            inputs.len()
        )));
    }

    // 已有截图：id -> file_name
    let existing: HashMap<i64, String> = match owner {
        ShotOwner::Order(order_id) => {
            let mut stmt = tx.prepare("SELECT id, file_name FROM screenshots WHERE order_id = ?1")?;
            let rows = stmt
                .query_map([order_id], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?)))?
                .collect::<rusqlite::Result<Vec<_>>>()?;
            rows.into_iter().collect()
        }
        ShotOwner::Review(review_id) => {
            let mut stmt = tx.prepare("SELECT id, file_name FROM screenshots WHERE review_id = ?1")?;
            let rows = stmt
                .query_map([review_id], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?)))?
                .collect::<rusqlite::Result<Vec<_>>>()?;
            rows.into_iter().collect()
        }
    };

    let mut outcome = SyncOutcome {
        created_files: Vec::new(),
        removed_files: Vec::new(),
    };

    let result = (|| -> Result<(), CoreError> {
        let mut kept: HashSet<i64> = HashSet::new();
        let mut seq: i64 = 0;

        for (index, input) in inputs.iter().enumerate() {
            let sort_order = index as i64;
            match input.id {
                Some(sid) => {
                    if !existing.contains_key(&sid) {
                        return Err(CoreError::validation(format!(
                            "截图 #{sid} 不属于当前{}",
                            owner.label()
                        )));
                    }
                    if !kept.insert(sid) {
                        return Err(CoreError::validation(format!("截图 #{sid} 重复出现")));
                    }
                    tx.execute(
                        "UPDATE screenshots SET sort_order = ?1 WHERE id = ?2",
                        params![sort_order, sid],
                    )?;
                }
                None => {
                    let data_url = input.data_url.as_deref().ok_or_else(|| {
                        CoreError::validation("新截图缺少 dataUrl（请重新选择图片）")
                    })?;
                    let (bytes, mime, ext) = decode_data_url(data_url)?;

                    // 生成唯一文件名：s-<unix_ms>-<seq>.<ext>
                    let file_name = loop {
                        let candidate = format!("s-{now_ms}-{seq}.{ext}");
                        seq += 1;
                        let taken: i64 = tx.query_row(
                            "SELECT COUNT(*) FROM screenshots WHERE file_name = ?1",
                            [&candidate],
                            |r| r.get(0),
                        )?;
                        if taken == 0 && !shots_dir.join(&candidate).exists() {
                            break candidate;
                        }
                    };
                    let file_path = shots_dir.join(&file_name);
                    std::fs::write(&file_path, &bytes)?;
                    outcome.created_files.push(file_path);

                    let original_name: String = input
                        .original_name
                        .trim()
                        .chars()
                        .take(MAX_ORIGINAL_NAME_CHARS)
                        .collect();
                    let width = input.width.filter(|v| *v >= 0);
                    let height = input.height.filter(|v| *v >= 0);
                    match owner {
                        ShotOwner::Order(order_id) => {
                            tx.execute(
                                "INSERT INTO screenshots (order_id, file_name, original_name, mime, byte_size, width, height, sort_order, created_at)
                                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                                params![
                                    order_id,
                                    file_name,
                                    original_name,
                                    mime,
                                    bytes.len() as i64,
                                    width,
                                    height,
                                    sort_order,
                                    now
                                ],
                            )?;
                        }
                        ShotOwner::Review(review_id) => {
                            tx.execute(
                                "INSERT INTO screenshots (review_id, file_name, original_name, mime, byte_size, width, height, sort_order, created_at)
                                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                                params![
                                    review_id,
                                    file_name,
                                    original_name,
                                    mime,
                                    bytes.len() as i64,
                                    width,
                                    height,
                                    sort_order,
                                    now
                                ],
                            )?;
                        }
                    }
                    let new_id = tx.last_insert_rowid();
                    kept.insert(new_id);
                }
            }
        }

        // 删除本次未出现的旧行，记录待删文件
        for (sid, file_name) in &existing {
            if !kept.contains(sid) {
                tx.execute("DELETE FROM screenshots WHERE id = ?1", [sid])?;
                outcome.removed_files.push(shots_dir.join(file_name));
            }
        }
        Ok(())
    })();

    match result {
        Ok(()) => Ok(outcome),
        Err(e) => {
            // 清理本次已经写入的新文件；DB 变更随事务回滚
            for f in &outcome.created_files {
                let _ = std::fs::remove_file(f);
            }
            Err(e)
        }
    }
}

/// 解码 `data:image/...;base64,...`，校验 mime 白名单、大小（≤ 5 MB）与文件头魔数。
pub(crate) fn decode_data_url(data_url: &str) -> Result<(Vec<u8>, &'static str, &'static str), CoreError> {
    let rest = data_url
        .strip_prefix("data:")
        .ok_or_else(|| CoreError::validation("截图数据格式应为 data:image/...;base64,..."))?;
    let (meta, payload) = rest
        .split_once(',')
        .ok_or_else(|| CoreError::validation("截图数据缺少 base64 内容"))?;
    let mime_raw = meta
        .trim()
        .strip_suffix(";base64")
        .ok_or_else(|| CoreError::validation("截图数据必须为 base64 编码"))?
        .trim();
    let (mime, ext) = match mime_raw {
        "image/jpeg" | "image/jpg" => ("image/jpeg", "jpg"),
        "image/png" => ("image/png", "png"),
        "image/webp" => ("image/webp", "webp"),
        other => {
            return Err(CoreError::validation(format!(
                "不支持的图片格式：{other}（仅支持 JPEG / PNG / WebP）"
            )))
        }
    };

    let cleaned: String = payload.chars().filter(|c| !c.is_whitespace()).collect();
    let bytes = STANDARD
        .decode(cleaned.as_bytes())
        .map_err(|e| CoreError::validation(format!("截图 base64 解码失败：{e}")))?;
    if bytes.is_empty() {
        return Err(CoreError::validation("截图内容为空"));
    }
    if bytes.len() > MAX_SCREENSHOT_BYTES {
        return Err(CoreError::validation(format!(
            "单张截图不能超过 5 MB（当前 {:.1} MB）",
            bytes.len() as f64 / 1024.0 / 1024.0
        )));
    }

    let magic_ok = match ext {
        "jpg" => bytes.len() >= 3 && bytes[0..3] == [0xFF, 0xD8, 0xFF],
        "png" => bytes.len() >= 8 && bytes[0..8] == [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A],
        "webp" => bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP",
        _ => false,
    };
    if !magic_ok {
        return Err(CoreError::validation(format!(
            "图片文件头与声明的格式（{mime}）不一致"
        )));
    }
    Ok((bytes, mime, ext))
}

impl Database {
    /// 读取截图文件并编码为 data URL（前端不直接拼文件路径）。
    pub fn get_screenshot_data(&self, id: i64) -> Result<ScreenshotData, CoreError> {
        let found: Option<(String, String)> = self
            .conn
            .query_row(
                "SELECT file_name, mime FROM screenshots WHERE id = ?1",
                [id],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .optional()?;
        let (file_name, mime) = found.ok_or_else(|| CoreError::not_found(format!("截图不存在：#{id}")))?;
        let path = self.shots_dir.join(&file_name);
        let bytes = match std::fs::read(&path) {
            Ok(b) => b,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
                return Err(CoreError::not_found(format!("截图文件缺失：{file_name}")));
            }
            Err(e) => return Err(CoreError::Io(e)),
        };
        let data_url = format!("data:{mime};base64,{}", STANDARD.encode(&bytes));
        Ok(ScreenshotData {
            id,
            mime,
            data_url,
        })
    }
}
