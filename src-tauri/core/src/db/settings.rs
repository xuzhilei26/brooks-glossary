//! 应用设置（单行表 id = 1）：账户名、初始资金、货币。

use crate::db::Database;
use crate::error::CoreError;
use crate::model::{AppSettings, SettingsInput, DEFAULT_CURRENCY};
use rusqlite::{params, OptionalExtension};

impl Database {
    pub fn get_settings(&self) -> Result<AppSettings, CoreError> {
        let found = self
            .conn
            .query_row(
                "SELECT account_name, initial_deposit, currency FROM settings WHERE id = 1",
                [],
                |r| {
                    Ok(AppSettings {
                        account_name: r.get(0)?,
                        initial_deposit: r.get(1)?,
                        currency: r.get(2)?,
                    })
                },
            )
            .optional()?;
        Ok(found.unwrap_or_default())
    }

    pub fn update_settings(&mut self, input: &SettingsInput, now: &str) -> Result<AppSettings, CoreError> {
        let account_name = input.account_name.trim().to_string();
        if account_name.is_empty() {
            return Err(CoreError::validation("账户名称不能为空"));
        }
        if account_name.chars().count() > 40 {
            return Err(CoreError::validation("账户名称不能超过 40 个字符"));
        }
        if crate::sanitize_account_name(&account_name).is_empty() {
            return Err(CoreError::validation("账户名称去除非法文件名字符后不能为空"));
        }
        if !input.initial_deposit.is_finite() || input.initial_deposit < 0.0 {
            return Err(CoreError::validation("初始资金应为不小于 0 的有限数字"));
        }
        let currency = input
            .currency
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(DEFAULT_CURRENCY)
            .to_string();
        if currency.chars().count() > 10 {
            return Err(CoreError::validation("货币代码不能超过 10 个字符"));
        }

        let changed = self.conn.execute(
            "UPDATE settings SET account_name = ?1, initial_deposit = ?2, currency = ?3, updated_at = ?4 WHERE id = 1",
            params![account_name, input.initial_deposit, currency, now],
        )?;
        if changed == 0 {
            self.conn.execute(
                "INSERT INTO settings (id, account_name, initial_deposit, currency, updated_at) VALUES (1, ?1, ?2, ?3, ?4)",
                params![account_name, input.initial_deposit, currency, now],
            )?;
        }
        self.get_settings()
    }
}
