//! 内置词库种子：编译期内嵌 `src-tauri/data/glossary.json`，启动时校验，首次建库时写入 `terms` 表。
//! 运行时不再读取外部文件；删除内置词条后不会复活（种子只在首次初始化执行一次）。

use crate::error::CoreError;
use crate::model::Category;
use serde::Deserialize;
use std::sync::OnceLock;

/// 内嵌的词库 JSON（5 个字母分组、11 个主题分类、156 条中英对照词条）
const GLOSSARY_JSON: &str = include_str!("../../data/glossary.json");

/// 种子版本：写入 `meta.glossary_seed_version`，标记内置词条已播种一次
pub const SEED_VERSION: &str = "1";

#[derive(Debug, Clone, Deserialize)]
pub struct SeedEntry {
    pub abbr: String,
    pub zh: String,
    pub en: String,
    pub cat: String,
    pub sec: usize,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RawGlossary {
    pub sections: Vec<String>,
    pub categories: Vec<Category>,
    pub entries: Vec<SeedEntry>,
}

/// 校验通过的内置词库种子（不含派生统计字段）
#[derive(Debug, Clone)]
pub struct SeedGlossary {
    pub sections: Vec<String>,
    pub categories: Vec<Category>,
    pub entries: Vec<SeedEntry>,
}

static CACHE: OnceLock<Result<SeedGlossary, String>> = OnceLock::new();

/// 解析并校验内置词库（进程内缓存一次）。
///
/// 校验项（沿用原 `lib.rs` 规则并补充）：
/// - 分组、分类、词条不能为空；
/// - 每条词条的缩写与中文释义不能为空；
/// - `sec` 不能越界，`cat` 必须存在于分类列表；
/// - 每个分类至少有一条词条；
/// - 分类主题色必须是 `#RRGGBB`；
/// - 缩写忽略大小写唯一。
pub fn seed_glossary() -> Result<&'static SeedGlossary, CoreError> {
    let cached = CACHE.get_or_init(|| {
        let raw: RawGlossary =
            serde_json::from_str(GLOSSARY_JSON).map_err(|e| format!("词库 JSON 解析失败：{e}"))?;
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
        for c in &categories {
            if !crate::is_hex_color(&c.color) {
                return Err(format!("主题 {} 的颜色格式非法：{}", c.id, c.color));
            }
        }
        let mut seen_abbr: Vec<String> = Vec::with_capacity(entries.len());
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
            let lower = e.abbr.to_lowercase();
            if seen_abbr.iter().any(|a| *a == lower) {
                return Err(format!("词库存在重复缩写：{}", e.abbr));
            }
            seen_abbr.push(lower);
        }
        for c in categories.iter_mut() {
            c.count = entries.iter().filter(|e| e.cat == c.id).count();
            if c.count == 0 {
                return Err(format!("主题 {} 下没有任何词条", c.id));
            }
        }
        Ok(SeedGlossary {
            sections,
            categories,
            entries,
        })
    });
    cached
        .as_ref()
        .map_err(|e| CoreError::validation(e.clone()))
}

/// 按分类 id 取主题色（小写入库）
pub fn category_color(seed: &SeedGlossary, cat: &str) -> Option<String> {
    seed.categories
        .iter()
        .find(|c| c.id == cat)
        .map(|c| c.color.to_lowercase())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// 词库应完整：156 条词条、11 个主题、5 个字母分组，且每条都有中英文释义
    #[test]
    fn glossary_is_complete() {
        let g = seed_glossary().expect("词库应能正常解析");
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
        let g = seed_glossary().expect("词库应能正常解析");
        let find = |a: &str| g.entries.iter().find(|e| e.abbr == a).expect("词条应存在");
        assert_eq!(find("AIL").cat, "trend");
        assert_eq!(find("H2").cat, "entry");
        assert_eq!(find("TTR").cat, "range");
        assert_eq!(find("ib").cat, "bar");
        assert!(find("H2").zh.contains("两腿回调"));
        assert!(find("ib").zh.contains("内包"));
    }
}
