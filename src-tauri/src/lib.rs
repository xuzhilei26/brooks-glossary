//! Brooks Price Action 缩写术语手册 —— Tauri 后端。
//!
//! 职责：
//! 1. 在编译期通过 `include_str!` 内嵌词库 JSON，运行时无需额外文件；
//! 2. 启动后把词库解析为强类型结构并做完整性校验，结果缓存在进程内；
//! 3. 通过 `get_glossary` 命令把词库下发给前端页面。

use serde::{Deserialize, Serialize};
use std::sync::OnceLock;

/// 内嵌的词库 JSON（含 5 个字母分组、11 个主题分类、156 条中英对照词条）
const GLOSSARY_JSON: &str = include_str!("../data/glossary.json");

/// 单条缩写词条
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Entry {
    /// 缩写，如 `H2`、`ib`
    pub abbr: String,
    /// 中文释义
    pub zh: String,
    /// 英文原文释义
    pub en: String,
    /// 所属主题分类 id
    pub cat: String,
    /// 原页面字母分组索引（0–4）
    pub sec: usize,
}

/// 主题分类
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Category {
    /// 分类 id，如 `trend`、`pattern`
    pub id: String,
    /// 中文名称
    pub zh: String,
    /// 英文名称
    pub en: String,
    /// 分类主题色（十六进制）
    pub color: String,
    /// 分类说明
    pub desc: String,
    /// 该分类下的词条数量，加载时由 Rust 统计
    #[serde(default)]
    pub count: usize,
}

/// 下发给前端的完整词库
#[derive(Debug, Clone, Serialize)]
pub struct Glossary {
    /// 原页面 5 个字母分组名称
    pub sections: Vec<String>,
    /// 11 个主题分类（含各自词条数）
    pub categories: Vec<Category>,
    /// 156 条词条，保持原页面顺序
    pub entries: Vec<Entry>,
    /// 词条总数
    pub total: usize,
}

/// 词库文件的反序列化结构（与 [`Glossary`] 相比不含派生字段）
#[derive(Deserialize)]
struct RawGlossary {
    sections: Vec<String>,
    categories: Vec<Category>,
    entries: Vec<Entry>,
}

/// 进程级缓存：词库只解析、校验一次
static CACHE: OnceLock<Result<Glossary, String>> = OnceLock::new();

/// 解析并校验词库，返回缓存后的结果。
///
/// 校验项：
/// - 分类、分组不能为空；
/// - 每条词条的缩写与中文释义不能为空；
/// - 词条的 `sec` 不能越界；
/// - 每条词条的 `cat` 必须存在于分类列表中，且每个分类至少有一条词条。
fn glossary() -> Result<&'static Glossary, String> {
    CACHE
        .get_or_init(|| {
            let raw: RawGlossary = serde_json::from_str(GLOSSARY_JSON)
                .map_err(|e| format!("词库 JSON 解析失败：{e}"))?;
            let RawGlossary {
                sections,
                mut categories,
                entries,
            } = raw;

            if sections.is_empty() {
                return Err("词库缺少字母分组（sections 为空）".to_string());
            }
            if categories.is_empty() {
                return Err("词库缺少主题分类（categories 为空）".to_string());
            }
            if entries.is_empty() {
                return Err("词库缺少词条（entries 为空）".to_string());
            }

            for e in &entries {
                if e.abbr.trim().is_empty() || e.zh.trim().is_empty() {
                    return Err("存在缩写或中文释义为空的词条".to_string());
                }
                if e.sec >= sections.len() {
                    return Err(format!("词条 {} 的分组索引越界：{}", e.abbr, e.sec));
                }
                if !categories.iter().any(|c| c.id == e.cat) {
                    return Err(format!("词条 {} 引用了未知主题：{}", e.abbr, e.cat));
                }
            }

            // 统计每个主题下的词条数，顺便确保没有空分类
            for c in categories.iter_mut() {
                c.count = entries.iter().filter(|e| e.cat == c.id).count();
                if c.count == 0 {
                    return Err(format!("主题 {} 下没有任何词条", c.id));
                }
            }

            let total = entries.len();
            Ok(Glossary {
                sections,
                categories,
                entries,
                total,
            })
        })
        .as_ref()
        .map_err(|e| e.clone())
}

/// 前端通过 `invoke('get_glossary')` 调用，获取完整词库（分组、分类、词条与总数）。
#[tauri::command]
fn get_glossary() -> Result<Glossary, String> {
    glossary().cloned()
}

/// 启动 Tauri 应用并注册命令。
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_glossary])
        .run(tauri::generate_context!())
        .expect("启动 Tauri 应用失败");
}

#[cfg(test)]
mod tests {
    use super::*;

    /// 词库应完整：156 条词条、11 个主题、5 个字母分组，且每条都有中英文释义
    #[test]
    fn glossary_is_complete() {
        let g = glossary().expect("词库应能正常解析");
        assert_eq!(g.total, 156);
        assert_eq!(g.entries.len(), 156);
        assert_eq!(g.categories.len(), 11);
        assert_eq!(g.sections.len(), 5);
        assert_eq!(g.categories.iter().map(|c| c.count).sum::<usize>(), 156);
        assert!(g.entries.iter().all(|e| !e.en.trim().is_empty()));
        assert!(g.entries.iter().all(|e| !e.zh.trim().is_empty()));
    }

    /// 抽查若干词条的归属与内容，防止数据错位
    #[test]
    fn sample_entries_are_mapped() {
        let g = glossary().expect("词库应能正常解析");
        let find = |a: &str| g.entries.iter().find(|e| e.abbr == a).expect("词条应存在");
        assert_eq!(find("AIL").cat, "trend");
        assert_eq!(find("H2").cat, "entry");
        assert_eq!(find("TTR").cat, "range");
        assert_eq!(find("ib").cat, "bar");
        assert!(find("H2").zh.contains("两腿回调"));
        assert!(find("ib").zh.contains("内包"));
    }
}
