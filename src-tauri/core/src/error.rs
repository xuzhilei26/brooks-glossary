//! 统一错误模型：`Display` 输出中文可读信息，壳层命令直接转成字符串返回前端。

use std::fmt;

#[derive(Debug)]
pub enum CoreError {
    /// 业务校验失败（字段名 + 原因 + 订单号等）
    Validation(String),
    /// SQLite 错误
    Db(rusqlite::Error),
    /// 文件读写错误
    Io(std::io::Error),
    /// xlsx 导出错误
    Export(String),
    /// 目标记录 / 文件不存在
    NotFound(String),
}

impl CoreError {
    pub fn validation(msg: impl Into<String>) -> Self {
        CoreError::Validation(msg.into())
    }

    pub fn not_found(msg: impl Into<String>) -> Self {
        CoreError::NotFound(msg.into())
    }

    pub fn export(msg: impl Into<String>) -> Self {
        CoreError::Export(msg.into())
    }
}

impl fmt::Display for CoreError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            CoreError::Validation(msg) => write!(f, "{msg}"),
            CoreError::Db(e) => write!(f, "数据库错误：{e}"),
            CoreError::Io(e) => write!(f, "文件读写失败：{e}"),
            CoreError::Export(msg) => write!(f, "导出失败：{msg}"),
            CoreError::NotFound(msg) => write!(f, "{msg}"),
        }
    }
}

impl std::error::Error for CoreError {}

impl From<rusqlite::Error> for CoreError {
    fn from(e: rusqlite::Error) -> Self {
        CoreError::Db(e)
    }
}

impl From<std::io::Error> for CoreError {
    fn from(e: std::io::Error) -> Self {
        CoreError::Io(e)
    }
}

impl From<rust_xlsxwriter::XlsxError> for CoreError {
    fn from(e: rust_xlsxwriter::XlsxError) -> Self {
        CoreError::Export(e.to_string())
    }
}
