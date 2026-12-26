// 发布构建下隐藏 Windows 控制台窗口，仅保留桌面窗口
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    brooks_glossary_lib::run()
}
