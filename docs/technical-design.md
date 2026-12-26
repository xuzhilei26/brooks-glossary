# 「复盘 Review Desk」技术方案

| 项目 | 内容 |
| --- | --- |
| 文档状态 | 待评审（原型已确认，进入正式开发前最后一步） |
| 日期 | 2026-12-26 |
| 适用仓库 | brooks-glossary（基线 commit `7aed683`，Tauri 2.13.1 / tauri-build 2.8.1，Rust edition 2021，rust-version 1.96） |
| 产品原型 | `/home/trae/shared/review-desk-prototype/`（8 个静态页面，已确认） |
| 本次范围 | 只输出方案与验证，不提交业务代码 |

---

## 0. 结论速览

| 主题 | 结论 |
| --- | --- |
| 技术栈 | 保持 Rust + Tauri 2 + 原生 HTML/CSS/JS（无框架、无打包器、无 package.json），不引入 Node 构建链 |
| 持久化 | **SQLite**（`rusqlite 0.44` + `bundled` 特性，把 SQLite 静态编进可执行文件），单文件 `<app_data_dir>/review-desk.db`；截图文件存 `<app_data_dir>/shots/`，DB 只存元数据 |
| 代码结构 | `src-tauri` 保持为 workspace 根与 Tauri 壳；新增纯 Rust 子 crate `src-tauri/core`（包名 `review-core`）：模型、SQLite、种子词库、xlsx 导出全部在 core，**不依赖 tauri/GTK/WebKit**，可脱离桌面环境 `cargo test`；Tauri 壳只做状态注入与 18 个 `#[tauri::command]` 薄封装 |
| 术语模块 | `src-tauri/data/glossary.json` 保留为「内置词库种子」编译期内嵌（156 条 / 11 主题 / 5 字母分组）；首次启动把词条写入 `terms` 表并赋予 `color`（默认主题色）、`is_custom=0`；之后的新增、删除、逐条颜色全部落在 DB，`glossary.json` 不再被运行时读取 |
| xlsx 导出 | `rust_xlsxwriter 0.90.2`（纯 Rust；最新 0.107 不兼容 rustc 1.96，MSRV 回退实测锁定 0.90.2）；单 sheet `Trade History`；30 列固定顺序；日期用 `write_string` 写文本；布尔用 `write_boolean` 写真布尔；存款行/取消行/平仓市价在 core 的规范化与行组装中生成 |
| 统计口径 | 净盈亏 = 全状态 `profit` 求和（Cancelled / 存款行规则保证取消单为 0）；总点数 = **仅 Filled** 的 `points` 求和（统一首页与订单列表） |
| 图表/绘制 | 采用「外部软件画好 → 只保存截图」；本阶段不做内置 K 线、不做手绘标注层（成本对比见 §1.3） |
| 构建验证（实测） | 沙箱初始**没有** Rust 工具链，也没有 gcc/ld/pkg-config 与任何 Tauri 2 开发库；本次已装好 `rustc/cargo 1.96.0`（`/home/trae/.cargo`、`/home/trae/.rustup`）。完整 Tauri crate 的 `cargo check` **在本沙箱仍无法完成**：无 `cc` 时卡在 `linker cc not found`；用 zig cc 绕过链接器后卡在 `glib-sys` 找不到 `pkg-config`/`glib-2.0`。替代路径已验证：core 子 crate（rusqlite bundled + rust_xlsxwriter + chrono）用 zig cc 编译并 `cargo test` 3/3 通过，生成的 xlsx 用 openpyxl 与 calamine 双回读通过（详见 §10） |
| 建议实施顺序 | 工程改造与基线 → DB/迁移/种子 → 术语模块端到端 → 订单后端 → 订单前端 → 复盘后端/前端 → xlsx 导出与 UI → 概览与统计 → 打包发布（详见 §8.3） |

---

## 1. 范围、约束与方案取舍

### 1.1 已确认范围（不做扩张）

1. **订单记录**：严格对齐「复盘大师 Online」导出模板 30 列；新增/编辑/删除、搜索、筛选、排序、分页、关联截图。
2. **每日复盘**：每天一条（日期唯一）；评分 1–5 星、错误标签（预设 + 自定义）、四节正文（市场背景 / 今日执行 / 主要错误 / 明日改进）、多张截图、关联当天订单。
3. **数据导出**：xlsx，单 sheet `Trade History`，30 列固定顺序与固定格式（见 §7）。
4. **术语管理**：保留 156 条词条、11 主题、5 字母分组、中英文搜索；支持新增/删除；每条术语可单独设置字体颜色。

**明确不做**：内置 K 线图/行情接入、图表手绘标注、盈亏比/统计图表页面、交易执行、云同步/账号、多账户管理、复盘模板自定义。

### 1.2 约束

- 前端保持原生 HTML/CSS/JS，无框架、无打包器；`frontendDist` 仍指向 `../src`；继续使用 `withGlobalTauri: true`，前端通过 `window.__TAURI__.core.invoke` 调命令，不需要 `@tauri-apps/api` npm 包。
- 视觉与交互以已确认原型为准：8 个静态页面、字段分组（订单编辑「基本信息 / 时间与价格 / 结果与成本 / 高级字段」）、复盘四节结构、导出弹窗字段说明、术语页三栏布局。
- 仓库只由 Cargo 管理，不新增 `package.json`。
- 单用户、本地离线、单窗口；数据量级按长期积累 1 万笔订单 / 1 千篇复盘估算。

### 1.3 图表与标注：内置 vs 外部截图（职责要求评估）

| 维度 | 内置图表 + 手绘标注 | 外部截图标注（选定） |
| --- | --- | --- |
| 前置依赖 | 需接入行情数据或导入 K 线数据；需自研 Canvas/SVG 图表引擎 | 无；用户继续用熟悉的看盘软件画图 |
| 核心工作量 | 坐标映射、缩放/平移、K 线渲染、画笔/线段/文字/箭头工具、命中测试、撤销重做、标注数据模型与序列化、截图导出 | 仅「选择图片 → 前端压缩 → 存文件 → 展示/预览大图」 |
| 数据模型 | 需新增 chart / drawing / annotation 多套表与坐标体系 | `screenshots` 一张表 |
| 风险 | 工期与缺陷面远大于其余三个模块；与「复盘」核心价值弱相关 | 截图不可再编辑（用户回外部软件重画），符合当前工作流 |
| 结论 | 本期不做 | **本期采用**；后续若要内置，可把标注存为矢量 JSON 叠加在截图上，复用现有 `screenshots` 归属关系，不影响本期表结构 |

---

## 2. 数据模型

### 2.1 关系总览

```
orders 1 ─── n screenshots n ─── 1 reviews
orders n ─── n reviews        (review_orders 关联表，仅允许关联「当天」订单)
settings (单行)               meta (key/value：schema_version 等)
terms (独立；分类/字母分组为内嵌静态元数据)
```

- 存款行（id=0）是**虚拟行**，不入库，只在导出时生成。
- 所有日期时间在库内统一存本地时间文本 `YYYY-MM-DD HH:MM:SS`（`date` 为 `YYYY-MM-DD`）；不用时区转换，避免跨时区口径漂移。
- DB 列用 snake_case；对前端的 DTO 用 camelCase（`#[serde(rename_all = "camelCase")]`），字段名与原型 `MOCK.orders[i]` 保持一致。

### 2.2 Order（订单）

**枚举**

| 枚举 | 取值 | 说明 |
| --- | --- | --- |
| `OrderType` | `BUY` / `SELL` / `BUY LIMIT` / `SELL LIMIT` / `SELL STOP` | 与原型下拉一致；导出 `type` 列 |
| `OrderStatus` | `Filled` / `Cancelled` / `None` | `None` 仅用于未成交挂单与存款行 |
| `DisplayUnit` | `ticks` / `points` | 默认 `ticks` |
| `ConfidenceLevel` | `High` / `Medium` / `Low` / `NotSet` | 默认 `Medium` |

**字段（数据库列 / Rust 类型 / 约束 / 默认值）**

| 字段 | Rust 类型 | 约束 / 默认 | 说明 |
| --- | --- | --- | --- |
| `id` | `i64` | `INTEGER PRIMARY KEY AUTOINCREMENT` | 按记录顺序递增；`AUTOINCREMENT` 保证删除后不复用；存款行固定 0 |
| `symbol` | `String` | 非空，trim + 大写，≤ 16 字符 | 如 ES / NQ |
| `order_type` | `OrderType` | 枚举，入库为文本 | DTO 字段名 `type` |
| `display_unit_label` | `DisplayUnit` | 默认 `ticks` | |
| `lots` | `f64` | `> 0`，默认 1 | 手数 |
| `lot_size` | `f64` | `> 0`，默认 50 | 合约乘数 |
| `min_distance_to_price` | `f64` | 默认 0 | 高级字段 |
| `open_time` | `String` | 非空，格式 `YYYY-MM-DD HH:MM:SS` 且为合法时间 | 必填 |
| `open_price` | `f64` | 必填，有限数 | |
| `market_price` | `f64` | 默认 0；**保存时强制 = `close_price`** | 导出 `marketPrice` |
| `swap` | `f64` | 默认 0 | 库存费 |
| `commision` | `f64` | 默认 0 | **保留模板拼写（单 m）** |
| `points` | `f64` | 默认 0，可为负 | 点数 |
| `profit` | `f64` | 默认 0，可为负；`Cancelled` 强制 0 | 盈亏 |
| `sl` / `tp` | `f64` | 默认 0；负值归一为 0 | 未设置即 0 |
| `decimals` | `u32` | `0..=6`，默认 2 | 价格显示小数位 |
| `comment` | `String` | 默认 `""` | 可空 |
| `magic_number` | `i64` | 默认 0 | 高级字段 |
| `close_price` | `f64` | 默认 0 | 未平仓为 0 |
| `close_time` | `String` | 默认 `""`；非空时必须是合法 `YYYY-MM-DD HH:MM:SS` 且 ≥ `open_time` | |
| `order_status` | `OrderStatus` | 默认 `Filled` | |
| `opened_by_ea` | `bool` | 默认 `false`（DB 存 0/1） | DTO 字段名 `openedByEA`（**必须显式 `#[serde(rename = "openedByEA")]`**，`rename_all` 会生成错误的 `openedByEa`，spike 实测踩到） |
| `ea` | `String` | 默认 `""` | |
| `tags` | `Vec<String>` | DB 存 JSON 数组文本，默认 `[]`；去重、去空白，单项 ≤ 30 字符 | 导出 `,` 拼接 |
| `is_ghost` | `bool` | 默认 `false` | 模拟单 |
| `confidence_level` | `ConfidenceLevel` | 默认 `Medium` | |
| `backadjustment` | `bool` | 默认 `false` | 复权 |
| `checklist` | `Vec<String>` | DB 存 JSON 数组文本，默认 `[]` | 导出用竖线（U+007C）拼接 |
| `created_at` / `updated_at` | `String` | 非空 | 内部字段，不导出 |

**保存与导出共用的规范化（`normalize_order`，写库前与写 xlsx 前各执行一次，幂等）**

1. `sl < 0` 或非有限数 → `0`；`tp` 同理。
2. `market_price = close_price`。
3. `order_status == "Cancelled"` → `profit = 0`（`points` 原样保留）。
4. `-0.0` 归一为 `0.0`。
5. 保存命令返回**规范化后的对象**，前端用返回值刷新，保证页面与导出值一致（例如把 Cancelled 的 profit 显示为 0）。

**截图关系**：订单的截图在 `screenshots` 表（`order_id` 外键，`ON DELETE CASCADE`）；DTO `screenshots: Vec<Screenshot>`（元数据，不含二进制）。

### 2.3 30 列导出字段映射（`Trade History` 第 1 行表头）

「来源」列标明：用户输入 / 自动生成 / 固定规则 / 留空。

| # | 列名 | 中文 | 来源与规则 | 单元格类型 |
| --- | --- | --- | --- | --- |
| 1 | `id` | 订单编号 | `orders.id`（自增，自动生成）；存款行=0 | 数值 |
| 2 | `symbol` | 品种代码 | 用户输入，必填；存款行留空 | 文本 |
| 3 | `type` | 订单类型 | 枚举；存款行=`DEPOSIT` | 文本 |
| 4 | `displayUnitLabel` | 点数单位 | `ticks` / `points`；存款行留空 | 文本 |
| 5 | `lots` | 手数 | 用户输入；存款行=0 | 数值 |
| 6 | `lotSize` | 合约乘数 | 用户输入；存款行=10000 | 数值 |
| 7 | `minDistanceToPrice` | 最小挂单距离 | 默认 0；存款行=0 | 数值 |
| 8 | `openTime` | 开仓时间 | 文本 `YYYY-MM-DD HH:MM:SS`；存款行=`2003-01-02 00:00:00` | 文本（日期字符串） |
| 9 | `openPrice` | 开仓价 | 用户输入；存款行=0 | 数值 |
| 10 | `marketPrice` | 平仓市价 | **自动**：恒等于 `closePrice` | 数值 |
| 11 | `swap` | 库存费 | 默认 0；存款行=0 | 数值 |
| 12 | `commision` | 佣金 | 默认 0，列名保留单 m；存款行=0 | 数值 |
| 13 | `points` | 点数 | 用户输入；Cancelled 行保留；存款行=0 | 数值 |
| 14 | `profit` | 盈亏 | 用户输入；Cancelled 强制 0；存款行=`initial_deposit`（默认 10000，见 §11 待确认） | 数值 |
| 15 | `sl` | 止损价 | 未设置写 0；存款行=0 | 数值 |
| 16 | `tp` | 止盈价 | 未设置写 0；存款行=0 | 数值 |
| 17 | `decimals` | 小数位 | 0–6；存款行=5 | 数值 |
| 18 | `comment` | 备注 | 可空；存款行=`初始存款` | 文本 |
| 19 | `magicNumber` | 魔术编号 | 默认 0；存款行=0 | 数值 |
| 20 | `closePrice` | 平仓价 | 未平仓 0；存款行=0 | 数值 |
| 21 | `closeTime` | 平仓时间 | 可空；存款行=`2003-01-02 00:00:00` | 文本（日期字符串） |
| 22 | `orderStatus` | 订单状态 | `Filled` / `Cancelled` / `None`；存款行=`None` | 文本 |
| 23 | `openedByEA` | 是否 EA 开仓 | 布尔；存款行=`false` | **布尔** |
| 24 | `ea` | EA 名称 | 可空；存款行留空 | 文本 |
| 25 | `tags` | 标签 | **自动**：`tags.join(",")`；存款行留空 | 文本 |
| 26 | `isGhost` | 是否模拟单 | 布尔；存款行=`false` | **布尔** |
| 27 | `confidenceLevel` | 信心等级 | 枚举；存款行留空 | 文本 |
| 28 | `screenshots` | 截图 | **自动**：`screenshots` 表按 `sort_order, id` 取 `file_name`，`,` 拼接（仅文件名，不含路径）；无则留空 | 文本 |
| 29 | `backadjustment` | 是否复权 | 布尔；存款行=`false` | **布尔** |
| 30 | `checklist` | 检查清单 | **自动**：`checklist` 用竖线（U+007C）连接；存款行留空 | 文本 |

- 数值列（15 个）：`id, lots, lotSize, minDistanceToPrice, openPrice, marketPrice, swap, commision, points, profit, sl, tp, decimals, magicNumber, closePrice`。
- 文本列（12 个）：`symbol, type, displayUnitLabel, openTime, comment, closeTime, orderStatus, ea, tags, confidenceLevel, screenshots, checklist`。
- 布尔列（3 个）：`openedByEA, isGhost, backadjustment`。
- **自动生成/留空列**：`id`（自增）、`marketPrice`（=closePrice）、`tags`/`checklist`（数组拼接）、`screenshots`（关联表拼接）；`ea`、`comment`、`closeTime`、`confidenceLevel` 等可空白；存款行除 §7.4 列出的固定值外全部留空/为 0。

### 2.4 Review（每日复盘）

| 字段 | Rust 类型 | 约束 / 默认 | 说明 |
| --- | --- | --- | --- |
| `id` | `String` | 主键，`r-YYYY-MM-DD`（**自动生成**，与日期绑定） | 与原型 `r-2026-12-25` 一致 |
| `date` | `String` | `UNIQUE`，`YYYY-MM-DD` 且合法日期 | **一天一篇**，自然键 |
| `title` | `String` | 非空，trim，≤ 120 字符 | 必填 |
| `score` | `u8` | `1..=5` | 1 差 / 2 有失误 / 3 一般 / 4 良好 / 5 很好 |
| `tags` | `Vec<String>` | DB 存 JSON 文本；预设 11 个 + 自定义；去重 | 预设：追单、过度交易、提前止盈、止损过近、情绪化、错过入场、逆势、复盘不具体、空仓、按计划、耐心 |
| `sections` | 固定 4 节 | 至少一节非空；其余可为空串 | 存储为 4 列：`body_market`、`body_execution`、`body_mistakes`、`body_improve` |
| `order_ids` | `Vec<i64>` | 经 `review_orders` 关联；**每个订单的 `open_time` 日期必须等于 `review.date`** | 跨天关联在保存时被后端拒绝 |
| `screenshots` | `Vec<Screenshot>` | `screenshots.review_id` 外键级联 | 多张 |
| `created_at` / `updated_at` | `String` | 自动 | 详情页「更新于」取 `updatedAt` |

**四节固定结构（DTO）**：`sections: [{ key, title, body }]`，顺序固定：

| key | title | DB 列 |
| --- | --- | --- |
| `market` | 市场背景 | `body_market` |
| `execution` | 今日执行 | `body_execution` |
| `mistakes` | 主要错误 | `body_mistakes` |
| `improve` | 明日改进 | `body_improve` |

DTO 仍返回数组形态，前端沿用原型 `review-edit.js` / `review-detail.js` 的渲染逻辑；Rust 侧负责数组 ↔ 4 列的转换。四节为空串的节在详情页不渲染。

**保存/日期规则**（避免「一天两篇」）：

- 新建（无 `id`）：按 `date` upsert；若该日期已有复盘则更新它并返回其 `id`（`r-<date>`），不产生第二条。
- 编辑（有 `id`）且改了日期：目标日期若已被其它复盘占用 → 报错「该日期已有复盘」；否则在同一事务内同步更新 `id` 与 `date`。
- 删除复盘：只删关联行与截图，不删订单；删除订单：`review_orders` 级联解除，复盘保留。
- 编辑订单改了 `open_time` 日期：保存时自动删除该订单与「新日期不匹配」的复盘关联（同一天的关联保留）。

### 2.5 Screenshot（截图）

| 字段 | Rust 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| `id` | `i64` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `order_id` | `Option<i64>` | `REFERENCES orders(id) ON DELETE CASCADE` | 与 `review_id` 恰有一个非空（CHECK） |
| `review_id` | `Option<String>` | `REFERENCES reviews(id) ON DELETE CASCADE` | |
| `file_name` | `String` | `UNIQUE`，磁盘文件名（不含路径） | 生成规则 `s-<unix_ms>-<seq>.<ext>`，如 `s-1798270604123-0.jpg` |
| `original_name` | `String` | 默认 `""`，上传时原始文件名（仅展示，≤ 120 字符） | |
| `mime` | `String` | `image/jpeg` / `image/png` / `image/webp` | 前端 canvas 压缩后实际为 `image/jpeg` |
| `byte_size` | `i64` | 默认 0，解码后字节数 | 单张 ≤ 5 MB（解码后） |
| `width` / `height` | `Option<i64>` | 可空 | 前端读取后传入，可为 NULL |
| `sort_order` | `i64` | 默认 0 | 按数组下标写入，导出与展示按 `sort_order, id` 升序 |
| `created_at` | `String` | 非空 | |

- 每张截图归属唯一（订单或复盘），数量上限 20 张/主体。
- 文件实体存 `<app_data_dir>/shots/<file_name>`；DB 行与文件的一致性由 core 的保存/删除逻辑保证（§3.5）。

### 2.6 Term（术语）

| 字段 | Rust 类型 | 约束 / 默认 | 说明 |
| --- | --- | --- | --- |
| `id` | `String` | 主键 | 内置：`t-0`…`t-155`（按 `glossary.json` 顺序，与原型一致）；自定义：`t-c<unix_ms>` |
| `abbr` | `String` | 非空，**忽略大小写唯一**（`UNIQUE INDEX ... COLLATE NOCASE`），≤ 32 字符 | 新增重复报错 |
| `zh` | `String` | 非空 | 中文释义 |
| `en` | `String` | 默认 `""` | 英文原文 |
| `cat` | `String` | 必须是 11 个主题 id 之一：`trend, bar, entry, breakout, range, reversal, pattern, gaps, level, session, risk` | 后端校验 |
| `sec` | `u8` | `0..=4` | 对应 5 个字母分组 `17t to DT` / `EB to HST` / `ib to NW` / `OB to RS` / `S to W` |
| `color` | `String` | `^#[0-9a-fA-F]{6}$`，入库转小写 | **逐条术语的字体颜色**；种子默认 = 所属主题色；「恢复主题色」= 写回主题色 |
| `is_custom` | `bool` | 默认 `false` | 内置 `false`，用户新增 `true`；DTO 字段名 `custom`（与原型一致） |
| `sort_order` | `i64` | 内置 = 0..155 | 自定义为 0，列表按 `is_custom DESC, sort_order ASC, created_at DESC` 排序，新增术语排在最前（与原型 `unshift` 一致） |
| `created_at` / `updated_at` | `String` | 非空 | |

**静态元数据（不进 DB、不可编辑）**：`sections: [String; 5]`、`categories: [{ id, zh, en, color, desc }]`（11 个，含主题色）。它们与内置词条一起来自 `glossary.json`，启动时由 core 校验（沿用原 `lib.rs` 的校验规则）。

**接口兼容**：`get_glossary` 返回结构与现有仓库一致并扩展：

```json
{
  "sections": ["17t to DT", "..."],
  "categories": [{ "id": "trend", "zh": "趋势与方向", "en": "...", "color": "#1c5d4a", "desc": "...", "count": 12 }],
  "entries": [{ "id": "t-0", "abbr": "17t", "zh": "...", "en": "...", "cat": "breakout", "sec": 0, "color": "#c8451c", "custom": false }],
  "total": 157
}
```

`categories[].count` 由 DB 实际词条统计；删空某个分类不报错（原校验只作用于内置种子）。旧 `Entry` 增加 `id / color / custom` 三个字段（原型 `MOCK.terms` 即此形状）。

### 2.7 AppSettings（应用设置）

| 字段 | Rust 类型 | 默认 | 用途 |
| --- | --- | --- | --- |
| `account_name` | `String` | `复盘账户` | 侧栏账户显示；**导出文件名中的 `<名称>`**（原型 `测试`） |
| `initial_deposit` | `f64` | `10000` | 侧栏「初始资金」；存款行 `profit` |
| `currency` | `String` | `USD` | 侧栏/展示货币符号（界面目前按 `$` 渲染，预留） |
| `updated_at` | `String` | — | 内部 |

DB 为单行表（`id = 1`），首次初始化插入默认值。`update_settings` 校验：`account_name` 非空、≤ 40 字符、去掉非法文件名字符后非空；`initial_deposit` 有限且 ≥ 0。

### 2.8 前端 DTO 契约（与原型字段对齐）

```jsonc
// Order（列表项与详情共用；截图只含元数据）
{
  "id": 1, "symbol": "ES", "type": "SELL STOP", "displayUnitLabel": "ticks",
  "lots": 1, "lotSize": 50, "minDistanceToPrice": 0,
  "openTime": "2026-12-22 04:14:57", "openPrice": 7469.5, "marketPrice": 7504.25,
  "swap": 0, "commision": 0, "points": 139, "profit": 0, "sl": 0, "tp": 0,
  "decimals": 2, "comment": "", "magicNumber": 0,
  "closePrice": 7504.25, "closeTime": "2026-12-22 06:44:57", "orderStatus": "Cancelled",
  "openedByEA": false, "ea": "", "tags": ["SELL STOP", "未触发"], "isGhost": false,
  "confidenceLevel": "Low", "screenshots": [], "backadjustment": false,
  "checklist": ["趋势方向已确认", "止损在信号 K 线外"]
}

// Screenshot（元数据）
{ "id": 7, "fileName": "s-1798270604123-0.jpg", "originalName": "es-h2.png",
  "mime": "image/jpeg", "byteSize": 182340, "width": 1400, "height": 900, "sortOrder": 0 }

// Review（sections 数组形态，orderIds 为关联订单 id）
{ "id": "r-2026-12-22", "date": "2026-12-22", "title": "先手太多，被区间来回打", "score": 3,
  "tags": ["追单", "过度交易"], "orderIds": [1, 2, 3],
  "sections": [
    { "key": "market", "title": "市场背景", "body": "..." },
    { "key": "execution", "title": "今日执行", "body": "..." },
    { "key": "mistakes", "title": "主要错误", "body": "" },
    { "key": "improve", "title": "明日改进", "body": "..." }
  ],
  "screenshots": [], "updatedAt": "2026-12-26 20:05:00" }
```

---

## 3. 持久化方案

### 3.1 选型：SQLite vs JSON 文件

| 维度 | SQLite（`rusqlite` bundled） | JSON 文件（如 `data.json` + 原子重写） |
| --- | --- | --- |
| 关联完整性 | 外键 + `ON DELETE CASCADE`：删订单自动解除复盘关联、删主体自动清截图行；`review_orders` 防脏数据 | 手写级联与一致性检查，删除订单要遍历所有复盘改 `orderIds`（原型 `store.js` 正是这么做的） |
| 唯一/自增约束 | `orders.id AUTOINCREMENT`、`reviews.date UNIQUE`、`terms.abbr NOCASE UNIQUE` 由 DB 保证 | 全部在内存里自己维护，异常退出易产生重复 id / 同日两篇 |
| 写入安全 | 事务 + WAL，单条命令原子落盘 | 每次保存重写整文件，进程被杀可能留下半截 JSON |
| 查询/分页/排序 | SQL `WHERE / ORDER BY / LIMIT` + 聚合汇总，分页只取一页 | 全量读入内存再过滤（数据量大后首页与列表变慢） |
| 演进/迁移 | `PRAGMA user_version` + 版本化 DDL；后续加表/加列容易 | 需自己写版本迁移与兼容解析 |
| 依赖成本 | 一个 C 依赖（bundled 静态编译 SQLite，无系统库要求）；已实测在 rustc 1.96 下可编译 | 无额外依赖 |
| 备份 | 单文件 `review-desk.db` + `shots/` 目录 | 单文件 + 截图目录 |

**结论：选 SQLite。** 订单↔复盘↔截图是有外键与唯一约束的关系数据，且列表需要筛选/排序/分页与汇总；JSON 方案会把这些问题全部推给手写代码。JSON 只保留一个职责：**内置词库种子** `src-tauri/data/glossary.json`（编译期内嵌，只读）。当前数据规模下两种方案性能都够，但 SQLite 在正确性与演进性上明显更优。

### 3.2 数据文件位置

| 内容 | 路径（Tauri `app_data_dir()` 下） | Windows 示例 |
| --- | --- | --- |
| 主库 | `<app_data_dir>/review-desk.db`（WAL 模式会有 `-wal` / `-shm` 伴生文件） | `C:\Users\<用户>\AppData\Roaming\com.brookstrading.reviewdesk\review-desk.db` |
| 截图 | `<app_data_dir>/shots/<file_name>` | `...\com.brookstrading.reviewdesk\shots\s-1798270604123-0.jpg` |
| 导出文件 | 系统下载目录 `download_dir()`；失败时回退 `document_dir()` → `<app_data_dir>/exports/` | `C:\Users\<用户>\Downloads\Terminal_<名称>_DD-MM-YYYY_HH-mm.xlsx` |

- 启动时（`setup`）创建 `app_data_dir` 与 `shots/`，打开 DB 并执行迁移/种子。
- **标识符变更**：`tauri.conf.json` 的 `identifier` 从 `com.brookstrading.glossary` 改为 `com.brookstrading.reviewdesk`，`productName` 改为 `Review Desk`（或 `复盘 Review Desk`），窗口标题改为 `复盘 · Review Desk`。旧版没有持久化用户数据（词库是编译期内嵌），因此改标识符不丢数据。

### 3.3 Schema v1（完整 DDL，已在 spike 中由 SQLite 实际执行通过）

```sql
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS terms (
  id TEXT PRIMARY KEY,
  abbr TEXT NOT NULL,
  zh TEXT NOT NULL,
  en TEXT NOT NULL DEFAULT '',
  cat TEXT NOT NULL,
  sec INTEGER NOT NULL CHECK (sec BETWEEN 0 AND 4),
  color TEXT NOT NULL CHECK (length(color) = 7 AND substr(color, 1, 1) = '#'),
  is_custom INTEGER NOT NULL DEFAULT 0 CHECK (is_custom IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_terms_abbr_nocase ON terms (abbr COLLATE NOCASE);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  symbol TEXT NOT NULL,
  order_type TEXT NOT NULL CHECK (order_type IN ('BUY', 'SELL', 'BUY LIMIT', 'SELL LIMIT', 'SELL STOP')),
  display_unit_label TEXT NOT NULL DEFAULT 'ticks' CHECK (display_unit_label IN ('ticks', 'points')),
  lots REAL NOT NULL CHECK (lots > 0),
  lot_size REAL NOT NULL CHECK (lot_size > 0),
  min_distance_to_price REAL NOT NULL DEFAULT 0,
  open_time TEXT NOT NULL,
  open_price REAL NOT NULL,
  market_price REAL NOT NULL DEFAULT 0,
  swap REAL NOT NULL DEFAULT 0,
  commision REAL NOT NULL DEFAULT 0,
  points REAL NOT NULL DEFAULT 0,
  profit REAL NOT NULL DEFAULT 0,
  sl REAL NOT NULL DEFAULT 0,
  tp REAL NOT NULL DEFAULT 0,
  decimals INTEGER NOT NULL DEFAULT 2 CHECK (decimals BETWEEN 0 AND 6),
  comment TEXT NOT NULL DEFAULT '',
  magic_number INTEGER NOT NULL DEFAULT 0,
  close_price REAL NOT NULL DEFAULT 0,
  close_time TEXT NOT NULL DEFAULT '',
  order_status TEXT NOT NULL DEFAULT 'Filled' CHECK (order_status IN ('Filled', 'Cancelled', 'None')),
  opened_by_ea INTEGER NOT NULL DEFAULT 0 CHECK (opened_by_ea IN (0, 1)),
  ea TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '[]',
  is_ghost INTEGER NOT NULL DEFAULT 0 CHECK (is_ghost IN (0, 1)),
  confidence_level TEXT NOT NULL DEFAULT 'Medium' CHECK (confidence_level IN ('High', 'Medium', 'Low', 'NotSet')),
  backadjustment INTEGER NOT NULL DEFAULT 0 CHECK (backadjustment IN (0, 1)),
  checklist TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_open_time ON orders (open_time);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (order_status);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL UNIQUE CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  title TEXT NOT NULL,
  score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 5),
  tags TEXT NOT NULL DEFAULT '[]',
  body_market TEXT NOT NULL DEFAULT '',
  body_execution TEXT NOT NULL DEFAULT '',
  body_mistakes TEXT NOT NULL DEFAULT '',
  body_improve TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS screenshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER REFERENCES orders (id) ON DELETE CASCADE,
  review_id TEXT REFERENCES reviews (id) ON DELETE CASCADE,
  file_name TEXT NOT NULL UNIQUE,
  original_name TEXT NOT NULL DEFAULT '',
  mime TEXT NOT NULL CHECK (mime IN ('image/jpeg', 'image/png', 'image/webp')),
  byte_size INTEGER NOT NULL DEFAULT 0,
  width INTEGER,
  height INTEGER,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  CHECK ((order_id IS NOT NULL) + (review_id IS NOT NULL) = 1)
);
CREATE INDEX IF NOT EXISTS idx_screenshots_order ON screenshots (order_id);
CREATE INDEX IF NOT EXISTS idx_screenshots_review ON screenshots (review_id);

CREATE TABLE IF NOT EXISTS review_orders (
  review_id TEXT NOT NULL REFERENCES reviews (id) ON DELETE CASCADE,
  order_id INTEGER NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  PRIMARY KEY (review_id, order_id)
);
CREATE INDEX IF NOT EXISTS idx_review_orders_order ON review_orders (order_id);

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  account_name TEXT NOT NULL,
  initial_deposit REAL NOT NULL,
  currency TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

- 连接初始化（每个连接）：`PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;`（spike 已验证外键级联、CHECK、唯一索引生效）。
- `reviews.date` 的 `GLOB` 只校验形状，**合法日期由 Rust 用 `chrono::NaiveDate::parse_from_str` 再校验**；时间戳同理由 Rust 严格解析。
- 迁移：`meta.schema_version`（当前 `"1"`）与 `PRAGMA user_version` 同步维护；后续版本在 `db/migrate.rs` 里按版本号顺序追加 `ALTER TABLE` / 新表。
- 首次初始化在一个事务内完成：建表 → 写 `meta` → 写 `settings` 默认行 → 写 `terms` 156 条种子。

### 3.4 `glossary.json` 的迁移与保留策略

| 问题 | 方案 |
| --- | --- |
| 文件还留吗？ | 留。位置不变 `src-tauri/data/glossary.json`，继续作为**唯一内置词库源**，由 `review-core/src/seed.rs` 用 `include_str!("../../data/glossary.json")` 编译期内嵌，运行时不读外部文件 |
| 如何迁移到 DB？ | 首次创建库时，在一个事务里把 156 条按原顺序插入 `terms`：`id = "t-{index}"`、`color = 所属分类的 color`、`is_custom = 0`、`sort_order = index`；`categories` / `sections` 只做启动校验与 `get_glossary` 返回，不入库 |
| 用户改了颜色/删了内置词条会怎样？ | 都持久化在 `terms` 表；之后启动**不再重新种子**（种子只在 `terms` 为空且 `meta.glossary_seed_version` 未写时执行一次），所以删除的内置词条不会复活、颜色不会被覆盖 |
| 未来版本想新增/修订内置词条？ | 修改 `glossary.json` 并提升 `glossary.json` 里的版本号 / `meta.glossary_seed_version`；迁移只 `INSERT` 新 `id`（老 `id` 永不重插、不覆盖已有颜色），删除语义保持不变 |
| 原 `lib.rs` 的 `GLOSSARY_JSON` 校验与 2 个 cargo test？ | 迁到 `review-core::seed` 的 `validate()`，测试改为断言「新库种子后 156 条 / 11 分类 / 5 分组 / 抽查 AIL→trend、H2→entry、TTR→range、ib→bar」；保持原有完整性约束 |

### 3.5 截图存储

1. **压缩在前端**（沿用原型 `UI.readImage`）：选择图片 → `FileReader` → `<canvas>` 缩放到最大 1400×900 → `toDataURL('image/jpeg', 0.76)`；失败时回退原始 data URL。上传前不落盘，不产生「取消编辑后的孤儿文件」。
2. **随主体一起保存**：`save_order` / `save_review` 的入参里带有序的 `screenshots: Vec<ScreenshotInput>`：
   ```jsonc
   { "id": 7, "dataUrl": null, "originalName": "es-h2.png" }        // 已存在的截图，仅更新顺序
   { "id": null, "dataUrl": "data:image/jpeg;base64,/9j/4AAQ...", "originalName": "new.png", "width": 1400, "height": 900 } // 新截图
   ```
   后端在一个事务里：upsert 主体 → 按数组下标更新已有截图 `sort_order` → 解码新 `dataUrl`（`base64 0.23`，校验 mime 白名单、解码后 ≤ 5 MB、文件头魔数与 mime 一致）→ 写 `shots/<file_name>` → 插入行 → 删除本次未出现的旧行 → 提交 → 删除旧文件（best-effort）。事务失败则删除本次新写的文件。
3. **读取**：前端不直接拼文件路径，统一调 `get_screenshot_data(id)`，Rust 读文件返回 `data:image/jpeg;base64,...`，前端在页面内存 `Map<id, dataUrl>` 缓存。这样无需开启 Tauri asset 协议与额外 fs 权限。
4. **删除**：`delete_order` / `delete_review` 先查出该主体的 `file_name` 列表，再删 DB（外键级联删截图行），提交后删文件。
5. **孤儿兜底**：启动时可选扫描 `shots/`，删除 DB 中不存在的文件（只清 `s-*` 命名的文件；低优先级，可最后做）。

### 3.6 连接、事务与并发

- 单连接：`AppState { db: Mutex<Database>, data_dir: PathBuf, shots_dir: PathBuf }`，由 `tauri::Builder::manage` 注入。`rusqlite::Connection` 不是 `Sync`，用 `Mutex` 串行化；个人桌面应用命令都是毫秒级，不存在锁竞争问题。
- 写操作统一走 `conn.transaction()`；导出只读。
- 命令里不要跨 `.await` 持锁；导出与截图编解码为同步 CPU/IO，数据量小，直接执行即可（若未来导出上万行再移到 `spawn_blocking`）。

---

## 4. Rust 后端模块划分与 Tauri 命令

### 4.1 目录结构（workspace + 纯 Rust core）

```
src-tauri/
├── Cargo.toml                 # workspace 根：members = ["core"]；包 review-desk（lib review_desk_lib + bin）
├── build.rs                   # tauri_build::build()（不变）
├── tauri.conf.json
├── capabilities/default.json  # 仍只需 core:default（自定义命令无需额外授权）
├── data/glossary.json         # 内置词库种子（保留原位）
├── icons/
├── src/
│   ├── main.rs                # review_desk_lib::run()
│   ├── lib.rs                 # Builder + setup（打开 DB/目录）+ invoke_handler
│   ├── state.rs               # AppState
│   └── commands.rs            # 18 个 #[tauri::command] 薄封装（参数/返回转换、错误转字符串）
└── core/                      # 包名 review-core；不依赖 tauri，可在无桌面环境测试
    ├── Cargo.toml
    ├── src/
    │   ├── lib.rs
    │   ├── error.rs           # CoreError：Validation(String) / Db(rusqlite::Error) / Io / Export / NotFound
    │   ├── model.rs           # Order/Review/Screenshot/Term/AppSettings/Query/Input/Export DTO
    │   ├── seed.rs            # include_str! + 校验 + 种子写入
    │   ├── db/
    │   │   ├── mod.rs         # Database::open(path)、事务辅助、PRAGMA
    │   │   ├── schema.sql     # §3.3 DDL
    │   │   ├── orders.rs      # CRUD + list/summary + normalize_order
    │   │   ├── reviews.rs     # upsert + 同日校验 + 关联 + 统计
    │   │   ├── terms.rs       # seed/list/add/update_color/delete
    │   │   ├── screenshots.rs # 解码/写文件/读 data URL/清理
    │   │   └── settings.rs
    │   └── export/
    │       ├── mod.rs         # EXPORT_COLUMNS 常量、校验、行组装、文件名、目录
    │       └── xlsx.rs        # rust_xlsxwriter 写入（Trade History）
    └── tests/                 # 集成测试：临时 DB + calamine 回读 xlsx
```

- `src-tauri/Cargo.toml` 同时声明 `[workspace] members = ["core"]` 与 `[dependencies] review-core = { path = "core" }`；`cargo test -p review-core` 只编译纯 Rust 部分（含 bundled SQLite 的 C 编译），不触发 GTK/WebKit 构建脚本。
- `src-tauri/src/commands.rs` 只做 `State` 取出、`Mutex` 加锁、调用 core、把 `CoreError` 转成前端可读字符串；业务规则全部在 core，便于测试。
- 原 `lib.rs` 的 `GLOSSARY_JSON`、`Entry`、`Category`、`Glossary`、`glossary()`、`get_glossary` 迁入 core（`seed.rs` / `db/terms.rs` / `model.rs`），Tauri 侧只保留一个转调命令。

### 4.2 命令接口清单（18 个）

> 约定：结构体参数/返回值全部 camelCase；`OrderQuery`、`OrderFilter` 等嵌套对象也是 camelCase。命令参数名：`invoke('save_order', { input })`。

**术语（4）**

| 命令 | 入参 | 返回 | 说明 |
| --- | --- | --- | --- |
| `get_glossary` | — | `Glossary` | 保留旧命令名；`sections`、`categories`（含实时 `count`）、`entries`（含 `color`、`custom`）、`total` |
| `add_term` | `{ input: TermInput }` = `{ abbr, zh, en?, cat, sec, color? }` | `Term` | 校验必填/长度/枚举/颜色/缩写忽略大小写唯一；`color` 缺省取分类主题色；`custom=true` |
| `update_term_color` | `{ id, color }` | `Term` | 颜色必须是 `#RRGGBB`，入库小写；「恢复主题色」即传分类色 |
| `delete_term` | `{ id }` | `()` | 硬删除；内置与自定义都可删；删内置后不再种子复活 |

**订单（4）**

| 命令 | 入参 | 返回 | 说明 |
| --- | --- | --- | --- |
| `list_orders` | `{ query: OrderQuery }` = `{ q?, type?, status?, confidence?, dateFrom?, dateTo?, sortBy?('openTime'\|'points'\|'profit'), sortDir?('asc'\|'desc'), page?, pageSize? }` | `OrderPage` = `{ items: Order[], total, page, pageSize, summary }`；`summary = { count, filled, cancelled, netProfit, totalPoints }` | SQL 过滤/排序/分页；`q` 匹配 `symbol / comment / order_type / tags / '#id'`（忽略大小写）；默认 `openTime desc`、`pageSize=12`（上限 200）；`summary` 为**过滤后全量**的汇总（不受分页影响）；`items[].screenshots` 为元数据 |
| `get_order` | `{ id }` | `OrderDetail` = 订单字段 + `screenshots` + `linkedReview: Option<{ id, date, title, score }>` | `linkedReview` 先查 `review_orders` 显式关联，否则按开仓日期取当天复盘 |
| `save_order` | `{ input: OrderInput }` = 订单字段（无 `id` 表示新增）+ `screenshots: ScreenshotInput[]` | `OrderDetail` | 规范化（§2.2）→ 校验 → 事务 upsert 订单 + 截图 + 清理跨天复盘关联 → 返回落库后的对象 |
| `delete_order` | `{ id }` | `()` | 级联删截图行与 `review_orders`；提交后删截图文件 |

**复盘（5）**

| 命令 | 入参 | 返回 | 说明 |
| --- | --- | --- | --- |
| `list_reviews` | `{ query: ReviewQuery }` = `{ q?, score?, sort?('dateDesc'\|'dateAsc'\|'scoreDesc') }` | `ReviewListResult` = `{ items: Review[], summary }`；`summary = { total, avgScore, topErrorTag?, topErrorTagCount, streakDays, linkedOrderCount, screenshotCount }` | `summary` 为**全量**复盘口径（不随筛选变化），对应原型四张统计卡与概览；`items` 含全部字段与截图元数据 |
| `get_review` | `{ id }` | `ReviewDetail` = 复盘字段 + `linkedOrders: Order[]` + `prev: Option<ReviewRef>` + `next: Option<ReviewRef>` | 详情页一次取齐关联订单与相邻复盘 |
| `get_review_by_date` | `{ date }` | `Option<Review>` | 订单详情/编辑页显示当天复盘；复盘编辑页判断当天是否已写 |
| `save_review` | `{ input: ReviewInput }` = 复盘字段 + `orderIds: number[]` + `screenshots: ScreenshotInput[]` | `Review` | 日期 upsert 规则（§2.4）；校验每个 `orderId` 属于当天；事务保存 + 截图 |
| `delete_review` | `{ id }` | `()` | 只删复盘、关联与截图，不删订单 |

**截图 / 设置 / 导出（5）**

| 命令 | 入参 | 返回 | 说明 |
| --- | --- | --- | --- |
| `get_screenshot_data` | `{ id }` | `{ id, mime, dataUrl }` | 读 `shots/<file_name>` → base64 data URL；文件缺失返回 `NotFound` |
| `get_settings` | — | `AppSettings` | 侧栏账户名、初始资金 |
| `update_settings` | `{ input: { accountName, initialDeposit, currency } }` | `AppSettings` | 校验并更新单行表 |
| `get_export_schema` | — | `Vec<ExportColumn>` = `[{ key, label, type, note }]`（30 项） | 来自 core 的 `EXPORT_COLUMNS` 常量（即原型 `MOCK.exportFields`），供导出弹窗与订单详情「全部导出字段」使用，**与写 xlsx 共用同一份列定义**，避免表头漂移 |
| `export_orders` | `{ request: ExportRequest }` = `{ ids?: number[], filter?: OrderFilter }` | `ExportResult` = `{ path, fileName, orderCount, rowCount, warnings: string[] }` | `ids` 优先（单笔/选中）；否则按 `filter`（当前筛选）；都为空导出全部；始终按 `openTime ASC, id ASC`；写下载目录；失败返回可读错误（含校验明细） |

说明：概览页不新增专用命令，前端用 `list_orders`（今天 / 最近 6 笔）、`list_reviews`、`get_glossary`、`get_settings` 组合即可；侧栏计数同样来自这些命令。

### 4.3 错误模型

- core 定义 `CoreError`（`Display` 输出中文可读信息：字段名 + 原因 + 订单号），Tauri 命令统一 `Result<T, String>`，前端 `catch` 后用 `UI.toast` 展示。
- 校验错误示例：`订单 #12：开仓时间格式应为 YYYY-MM-DD HH:MM:SS`；`该日期已有复盘`；`关联订单 #8 不在 2026-12-22 当天`；`术语缩写「H2」已存在`。

---

## 5. 前端页面与模块（原生 HTML/CSS/JS，无框架）

### 5.1 页面 ↔ 原型文件 ↔ 命令

| 页面（`src/`） | 原型文件 | 主要命令 | 说明 |
| --- | --- | --- | --- |
| 概览 `index.html` + `home.js` | `index.html` `home.js` | `list_orders`（今天、最近）、`list_reviews`、`get_glossary`、`get_settings` | 今日做单、今日净盈亏、本周复盘、术语条数、今日复盘卡、本周节奏、错误标签云、最近订单、术语速查 |
| 订单列表 `orders.html` + `orders.js` | `orders.html` `orders.js` | `list_orders`、`export_orders`、`get_export_schema`、`get_settings` | 筛选条件改为服务端查询参数；翻页/排序/筛选每次调用 `list_orders`；`summary` 直接渲染摘要条；导出弹窗「当前筛选」传 `filter`，「全部订单」传空 |
| 订单详情 `order-detail.html` + `order-detail.js` | 同名 | `get_order`、`delete_order`、`export_orders({ids:[id]})`、`get_screenshot_data`、`get_export_schema` | 关联复盘来自 `linkedReview`；30 列导出表用 `get_export_schema` + 前端 `exportValue` 渲染 |
| 订单编辑 `order-edit.html` + `order-edit.js` | 同名 | `get_order`、`save_order`、`get_review_by_date` | 字段分组完全沿用原型四段；图片上传先在页面内压缩成 dataURL 留在 `shots` 数组，点保存随 `OrderInput.screenshots` 一次提交；取消则无副作用 |
| 复盘列表 `reviews.html` + `reviews.js` | 同名 | `list_reviews`、`list_orders`（缺今日复盘提示里的今日盈亏） | 统计卡来自 `summary`；筛选项传给 `list_reviews` |
| 复盘详情 `review-detail.html` + `review-detail.js` | 同名 | `get_review`、`delete_review`、`get_screenshot_data` | 关联订单、当日数据、相邻复盘来自 `ReviewDetail` |
| 复盘编辑 `review-edit.html` + `review-edit.js` | 同名 | `save_review`、`get_review_by_date`（或 `get_review`）、`list_orders`（当天订单） | 四节正文、评分、预设/自定义标签、关联当天订单勾选、多图 |
| 术语管理 `glossary.html` + `glossary.js` | 同名 | `get_glossary`、`add_term`、`update_term_color`、`delete_term` | 156 条 + 11 主题 + 5 字母分组 + 中英搜索 + 新增/删除 + 逐条颜色（原型功能原样保留） |

### 5.2 共享模块与状态边界

| 文件 | 职责 | 相对原型的改动 |
| --- | --- | --- |
| `src/styles.css` | 原型 `styles.css`（60 KB）直接复用 | 替换现有 209 KB 的 `style.css` |
| `src/ui.js` | 图标、toast、modal、confirm、lightbox、格式化（`money/points/fmtTime/stars/statusBadge/sideBadge/confLevel`）、`exportValue`、`readImage`（canvas 压缩） | 去掉对 `MOCK` 的依赖：`exportModal` 的字段表改由 `Api.getExportSchema()` 注入；`shotTitle` 用 `originalName`；删除 `MOCK.shotMeta`；`positive` 标签列表保留前端常量 |
| `src/api.js` | **唯一**与后端交互层：把原型 `Api.*` 方法体改为 `invoke('...')`；集中做 DTO ↔ 页面结构适配 | 替换 `localStorage/Store` 实现；函数名尽量不变，页面改动最小 |
| `src/shell.js` | 侧栏 + 顶栏；账户信息来自 `get_settings`；计数来自 `list_orders` / `get_glossary` | 改为 async 加载；去掉 `MOCK.today/account`；今日日期用本地时间 `new Date()` |
| `src/mock.js`、`src/store.js` | 删除 | 真实数据来自 SQLite；原型示例订单/复盘不播种（见 §11） |
| `src/assets/shot-*.svg` | 删除（原型演示用示例图表） | 真实截图走上传 |

**状态边界**：

- 无全局状态库、无跨页面缓存；每个页面进入时通过 `Api.*` 拉取自己需要的数据，写操作成功后跳转（带回 `?saved=1` 等参数与原型一致）或就地刷新。
- URL 查询参数保持原型约定：`order-detail.html?id=`、`order-edit.html?id=|?new=1`、`review-detail.html?id=`、`review-edit.html?new=1&date=`、`glossary.html?term=`、`orders.html?export=1`。
- 编辑页草稿（含尚未保存的图片 dataURL、标签、勾选项）只存在页面内存；保存时一次提交给后端事务。
- `api.js` 示例：

```js
const invoke = window.__TAURI__.core.invoke;

const Api = {
  getGlossary: () => invoke('get_glossary'),
  listOrders: (query) => invoke('list_orders', { query }),
  saveOrder: (input) => invoke('save_order', { input }),
  addTerm: (input) => invoke('add_term', { input }),
  setTermColor: (id, color) => invoke('update_term_color', { id, color }),
  exportOrders: (request) => invoke('export_orders', { request }),
  getScreenshotData: (id) => invoke('get_screenshot_data', { id }),
  // ...
};
```

- 不改 `withGlobalTauri: true`，不引入 npm、不引入 Tauri dialog/fs/shell 插件；`capabilities/default.json` 保持 `core:default`。

---

## 6. 统计口径（统一规则）

| 指标 | 口径 | 出处 |
| --- | --- | --- |
| 订单笔数 `count` | 过滤后全部订单行数 | 订单列表摘要 |
| 已成交 / 已取消 | `orderStatus == 'Filled'` / `'Cancelled'` 的笔数（`None` 单独归类「未成交」，不计入这两项） | 订单列表、概览 |
| 净盈亏 `netProfit` | Σ `profit`（全状态；`Cancelled` 的 profit 已被规范化为 0；存款行不参与任何统计） | 订单列表、今日、复盘关联订单、概览 |
| 总点数 `totalPoints` | **仅 `orderStatus == 'Filled'`** 的 Σ `points`（`Cancelled` 行保留 points 仅作记录，不计入统计；`None` 同样不计） | 订单列表、今日、复盘关联订单——**统一口径**，修正原型首页对今日点数未过滤 Filled 的不一致 |
| 今日做单 / 今日净盈亏 | `substr(openTime, 1, 10) == 今天本地日期` 的订单集合，再套用上面口径 | 概览、复盘列表提示 |
| 本周复盘 | 本地周一到周日日期范围内 `reviews.date` 的条数 | 概览 |
| 已写复盘 `total` | 复盘总数 | 复盘列表 |
| 平均评分 `avgScore` | mean(`score`)，保留 1 位小数；无复盘时为 `null`（显示 —） | 复盘列表 |
| 最常见错误 `topErrorTag` | 全部复盘 `tags` 计数，**排除正向标签** `["按计划","耐心","空仓","H2","趋势恢复"]` 后取最高（并列取字典序最小，保证稳定） | 概览、复盘列表 |
| 连续复盘 `streakDays` | 从今天向前数连续有复盘的天数；今天没写则从昨天开始数（与原型一致，不因今天未写立即断签） | 复盘列表 |
| 涉及订单数 `linkedOrderCount` | 所有复盘 `order_ids` 去重后的数量 | 复盘列表 |
| 截图数 `screenshotCount` | 所有复盘的截图行数 | 复盘列表 |
| 复盘详情「当日数据」 | 关联订单数；净盈亏 = Σ 关联订单 `profit`；总点数 = Σ 关联订单中 `Filled` 的 `points`；截图数 = 该复盘截图数 | 复盘详情 |
| 术语总数 / 分类计数 | `terms` 表实际行数；分类计数按 `cat` 分组统计 | 侧栏、概览、术语管理 |

---

## 7. xlsx 导出实现

### 7.1 库选型

| 候选 | 结论 | 理由 |
| --- | --- | --- |
| **`rust_xlsxwriter 0.90.2`** | **选用** | 纯 Rust（无 C 依赖、无系统库），写入 API 完整（字符串/数字/布尔/格式/列宽/工作表名），在 rustc 1.96 下实测编译运行通过；最新 0.107 需要更高 rustc，MSRV 回退锁定 0.90.2 |
| `umya-spreadsheet` | 否 | 读写一体、功能多但依赖重、体积大；本项目只需写 |
| `calamine` | 仅测试用 | 只读不写；作为 `review-core` 的 dev-dependency 做 xlsx 回读断言 |
| `xlsxwriter`（C 库绑定）/ SheetJS（Node） | 否 | 前者引入 C 编译依赖；后者破坏「无 npm/无打包器」约束且导出放在后端更一致 |

`core/Cargo.toml` 里固定 `rust_xlsxwriter = "0.90"`（解析为 0.90.2），并在代码注释注明原因。

### 7.2 写 xlsx 流程（`review-core/src/export/`）

1. 取数：按导出范围（`ids` / `filter` / 全部）查 `orders`，**`ORDER BY open_time ASC, id ASC`**；为每笔订单取 `screenshots.file_name`（按 `sort_order, id`）；读 `settings` 的 `initial_deposit`。
2. 规范化：对每笔订单执行 `normalize_order`（§2.2），幂等。
3. 校验：`validate_for_export`（§7.6）；有 error 立即返回，不产生文件。
4. 建工作簿：`Workbook::new()` → `add_worksheet()` → `set_name("Trade History")`（**单 sheet**，无其它工作表）。
5. 表头：第 1 行（0 基行 0）按 `EXPORT_COLUMNS` 常量顺序写 30 个字符串（加粗格式，纯样式不影响值）；设置 `openTime`/`closeTime` 列宽 20；不加自动筛选/冻结（保持最小化，可按需加）。
6. 存款行：第 2 行（行号 1）写虚拟存款行（§7.4）。
7. 数据行：从第 3 行起逐笔写 30 列。
8. 保存：先写 `<目标路径>.tmp`，成功后 `rename` 到正式文件，避免半成品。
9. 清理 `Content_Types` 无关项不用管（rust_xlsxwriter 自行处理）。

**列类型写入规则**

| 类型 | 写入方法 | 实测结果（calamine / openpyxl） |
| --- | --- | --- |
| 文本（含 `openTime` / `closeTime`） | `write_string(row, col, &str)` | `Data::String` / `data_type='s'`；**字符串 "2026-12-22 04:14:57" 保持文本，不会被转成日期序列号** |
| 数值（15 列） | `write_number(row, col, f64)` | `Data::Float`（整数值如 1、0 读回为 `1.0`/`0.0`）/ `data_type='n'` |
| 布尔（`openedByEA`、`isGhost`、`backadjustment`） | `write_boolean(row, col, bool)` | `Data::Bool(true/false)` / `data_type='b'`，Excel 显示 TRUE/FALSE |
| 空文本 | `write_string(row, col, "")` → rust_xlsxwriter **直接忽略、不写单元格** | calamine `Data::Empty`，openpyxl `None`（见 §7.8 说明） |

**日期写为文本的落法**：DB 里就存 `YYYY-MM-DD HH:MM:SS` 字符串（写入前由 Rust 严格校验并规范化补零），导出直接 `write_string`，全程不经过 `ExcelDateTime`/序列号，因此单元格类型天然是文本；`closeTime` 为空串时不写单元格（空白），不写 `0` 或假日期。

**数值格式化细节**：

- 整型列（`id, lotSize, decimals, magicNumber`）也以 `f64` 写入数值单元格，单元格常规格式下显示为 0、10000、5，**不带小数点**；`-0.0` 写前归一为 `0.0`。
- `lots`、`points`、`profit`、`swap`、`commision`、价格列保留 DB 原始 f64 精度，不做四舍五入、不套金额格式（避免改变读回值）；界面展示的 `toFixed(decimals)` 只影响显示与注释，不写回数据。
- `sl` / `tp`：规范化后未设置即 `0`，写数值 0。
- `marketPrice`：写 `close_price`（保存时已同步，导出前再同步一次）。

### 7.3 存款行（`id=0`，始终作为首条数据行）

| 列 | 值 | 列 | 值 |
| --- | --- | --- | --- |
| `id` | `0`（数值） | `decimals` | `5` |
| `symbol` | 留空 | `comment` | `"初始存款"` |
| `type` | `"DEPOSIT"` | `magicNumber` | `0` |
| `displayUnitLabel` | 留空 | `closePrice` | `0` |
| `lots` | `0` | `closeTime` | `"2003-01-02 00:00:00"` |
| `lotSize` | `10000` | `orderStatus` | `"None"` |
| `minDistanceToPrice` | `0` | `openedByEA` | `false`（布尔） |
| `openTime` | `"2003-01-02 00:00:00"` | `ea` | 留空 |
| `openPrice` | `0` | `tags` | 留空 |
| `marketPrice` | `0` | `isGhost` | `false`（布尔） |
| `swap` | `0` | `confidenceLevel` | 留空 |
| `commision` | `0` | `screenshots` | 留空 |
| `points` | `0` | `backadjustment` | `false`（布尔） |
| `profit` | `initial_deposit`（默认 `10000`，**待确认**） | `sl` / `tp` | `0` / `0` |
| `checklist` | 留空 | | |

- 规格只明确了 `id/type/lotSize/decimals/comment/orderStatus/openTime/closeTime`，其余空列按「文本留空、数值 0、布尔 false」补齐，集中定义在 `export/deposit_row(initial_deposit)` 一个函数里，便于与样例核对后一处修改。
- 无论导出全部、当前筛选还是单笔，**都带且只带一行存款行**。

### 7.4 取消行、排序与文件名

- `Cancelled` 行：`profit = 0`，`points` 原样保留（保存与导出两次规范化保证）。
- 数据行顺序：存款行固定第 1 条数据行；订单按 `openTime` 升序、`id` 升序（与列表默认倒序无关，导出按时间顺序更贴近交易流水；待与样例核对）。
- 文件名：`Terminal_<名称>_<DD-MM-YYYY_HH-mm>.xlsx`，`<名称>` = `settings.account_name` 经合法化（`\ / : * ? " < > |`、换行、制表符替换为 `_`，trim；空则 `Account`）；时间取导出瞬间本地时间（`chrono::Local`），DD-MM-YYYY 与 HH-mm 均为补零；例：`Terminal_测试_26-12-2026_13-40.xlsx`（spike 单测已验证）。
- 输出目录：`download_dir()` → 回退 `document_dir()` → 回退 `<app_data_dir>/exports/`，不存在则创建；同名文件存在时**覆盖**（同一分钟重复导出得到同一文件名，符合命名约定）。
- 返回 `{ path, fileName, orderCount, rowCount }`（`rowCount = 1 表头 + 1 存款行 + orderCount`）。

### 7.5 导出前校验（`validate_for_export`）

**Errors（阻止导出，返回全部错误拼接信息）**

| 检查 | 规则 |
| --- | --- |
| 范围为空 | 无任何订单可选 → `没有可导出的订单` |
| id 唯一性 | 导出集合内 `id` 不重复且 > 0（存款行不参与） |
| 文本列长度 | 单单元格 ≤ 32767 字符（Excel 上限） |
| 数值有限性 | 所有数值列 `is_finite()`；`lots > 0`、`lot_size > 0`、`decimals ∈ 0..=6`、`min_distance_to_price ≥ 0`、`magic_number ≥ 0` |
| 时间格式 | `open_time` 必须匹配 `^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$` 且为合法日期时间；`close_time` 非空时同样校验且 ≥ `open_time` |
| 枚举 | `order_type`、`order_status`、`display_unit_label`、`confidence_level` 必须在枚举内（DB CHECK 已兜底，防御旧库/手改库） |
| 必填 | `symbol` 非空 |
| 表头常量 | 单元测试断言 `EXPORT_COLUMNS.len() == 30` 且顺序与规格逐字一致 |

**Warnings（不阻止，随 `ExportResult.warnings` 返回并在 UI 提示）**

- `Filled` 但 `close_time` 为空或 `close_price == 0`（可能漏填）；
- `order_status == "None"` 但 `close_time` 非空；
- `screenshots` 列引用的文件在 `shots/` 缺失（仍写文件名，提示文件缺失）；
- 发生自动归一的情况不逐条警告（Cancelled 归零、sl/tp 负值归零、marketPrice 同步），属于既定规则。

### 7.6 测试策略（已验证可行）

- **Rust 侧**（`review-core` 集成测试，dev-dependency `calamine 0.41`）：导出到临时路径 → `open_workbook_auto` → 断言 sheet 名恰为 `["Trade History"]`、行数 = 2 + N、列数 30、表头逐字一致、存款行全部字段、Cancelled 行 `profit=0` 且 `points` 保留、日期为 `Data::String`、布尔为 `Data::Bool`、`marketPrice == closePrice`、`tags/checklist/screenshots` 拼接、文件名正则。spike 已跑通这套断言（§10.5）。
- **交叉验证**：用 Python `openpyxl 3.1.5` 读取生成文件核对 `data_type`（`s / n / b`）；可作为手工验收步骤，不进 Cargo 测试。
- **样例对照**：拿到「复盘大师 Online」真实导出样例（`Terminal_测试_26-12-2026_13-40.xlsx`）后，用同一套 openpyxl/calamine 脚本逐格比对（值 + 类型 + 顺序），确认 §11 的待确认项。

### 7.7 已知边界（实测发现，需在实现时保留注释）

1. `rust_xlsxwriter` 忽略空字符串：`write_string(..., "")` 不产生单元格，读回为空白（openpyxl `None` / calamine `Empty`），不是「空字符串单元格」。若模板逐格比对要求空文本必须是空字符串单元格，需要额外手段（例如 `write_string_with_format` 也只写 blank，需后处理 XML），目前判断空白可被导入方接受——列入待确认。
2. 文本日期在 Excel 中可能显示绿色三角「以文本形式存储的数字」提示，属预期，不影响值。
3. `openedByEA` 的 serde 命名陷阱（`rename_all` 生成 `openedByEa`），必须显式 `rename`，并加序列化单测。
4. 浮点精度：`profit/points/commision/swap` 用 f64 原值写出；若后续出现 `-12.500000000000002` 这类输入，显示层用 `toFixed(2)`，导出保留原始值（与原型「金额与点数保留原始精度」一致）。
5. Excel 单工作表上限 1,048,576 行，个人数据量不会触及；超出时返回明确错误。

---

## 8. 现有 Tauri 2 工程改造步骤与实施顺序

### 8.1 Cargo 依赖清单

**`src-tauri/core/Cargo.toml`（新增，包名 `review-core`，纯 Rust）**

| 依赖 | 版本 | 用途 | 实测（rustc 1.96） |
| --- | --- | --- | --- |
| `serde` | `1` + `derive` | DTO 序列化 | 1.0.230 通过 |
| `serde_json` | `1` | tags/checklist JSON、种子解析 | 1.0.157 通过 |
| `rusqlite` | `0.44` + `bundled` | SQLite（libsqlite3-sys 0.41.0 静态编译） | 通过（zig cc 编译 C） |
| `rust_xlsxwriter` | `0.90`（锁 0.90.2） | 写 xlsx | 通过 |
| `chrono` | `0.4`（默认 features） | 本地时间、日期校验、文件名 | 0.4.46 通过 |
| `base64` | `0.23` | 解码 data URL / 编码读取 | 0.23.1（解析通过，spike 未直接用） |
| `calamine`（dev） | `0.41` | 测试回读 xlsx | 0.41.0 通过 |

**`src-tauri/Cargo.toml`（现有包改造）**

- 新增 `[workspace] members = ["core"]`、`[dependencies] review-core = { path = "core" }`。
- 保留 `tauri = { version = "2", features = [] }`（锁 2.13.1）、`tauri-build = "2"`（2.8.1）、`serde`、`serde_json`；`build.rs` 不变。
- 不再在壳里直接依赖 `rusqlite`/`rust_xlsxwriter`（全部经 core）。
- 包名从 `brooks-glossary` 改为 `review-desk`，`[lib] name = "review_desk_lib"`，`src/main.rs` 改调 `review_desk_lib::run()`（若想减小改动可保留旧包名，仅改 `tauri.conf.json` 的 `productName/identifier`，不影响 core 拆分）。

**明确不新增**：`tauri-plugin-dialog` / `tauri-plugin-fs` / `tauri-plugin-opener` / `tokio` 显式依赖（Tauri 自带运行时即可）；不引入任何 npm 包。

### 8.2 配置改造

| 文件 | 改动 |
| --- | --- |
| `src-tauri/tauri.conf.json` | `productName: "Review Desk"`；`identifier: "com.brookstrading.reviewdesk"`；窗口 `title: "复盘 · Review Desk"`、`width: 1440`、`height: 920`、`minWidth: 1120`、`minHeight: 700`；`bundle.shortDescription/longDescription` 改为复盘软件描述；`frontendDist` 保持 `../src`；`withGlobalTauri` 保持 `true`；`csp` 维持现状（`null`） |
| `src-tauri/capabilities/default.json` | 保持 `permissions: ["core:default"]`（自定义命令不需要额外 permission；未用插件故无新增） |
| `src-tauri/.cargo/config.toml` | 保持 `incompatible-rust-versions = "fallback"`；**新增** `.cargo/config.toml` 在 workspace 根同样生效（`src-tauri` 即根） |
| `src-tauri/icons/` | 后续替换为复盘软件图标（`icon.ico` / `32x32.png` / `128x128.png` / `icon.png`）；不影响功能开发 |
| `src/` | 用原型 8 个页面 + `styles.css` + `ui.js` + JS 替换现有 3 个文件；删除 `mock.js`、`store.js`、示例 SVG |

### 8.3 建议实施顺序（每阶段可独立验收）

| 阶段 | 内容 | 验收 |
| --- | --- | --- |
| **P0 工程改造与基线** | 建 workspace 与 `core` crate（先放 `seed.rs` + `model.rs` 最小集）；`get_glossary` 改由 core 从内存种子返回（暂不接 DB，先把旧功能跑通）；`tauri.conf.json` 改名/标识符；保留 2 个旧测试迁到 core | 本地 `cargo test -p review-core` 通过（156/11/5 与抽查映射）；本地 `cargo tauri build` 菜单/词库页可用 |
| **P1 DB 与迁移** | `db/schema.sql`、`Database::open`、事务、`meta`/`settings`、terms 首次种子（`t-0..t-155`、默认主题色）；单测用临时文件库 | `cargo test -p review-core` 覆盖：新库 156 条种子、重复初始化不重复播种、外键级联、CHECK 拒绝非法值 |
| **P2 术语模块端到端** | `get_glossary` 读 DB + `add_term` / `update_term_color` / `delete_term`；前端 `glossary.html` 接 `api.js`；`shell.js` 实时条数 | 删除内置词条重启不复活；改色持久化；新增重复缩写报错；搜索/双视图/字母分组正常 |
| **P3 订单后端** | `orders.rs`：规范化、CRUD、`list_orders`（过滤/排序/分页/summary）、`get_order`（含 linkedReview）；截图保存/读取/删除；`get_export_schema` | 单测：规范化、筛选 q/type/status/confidence/日期、排序三键、分页、汇总口径（仅 Filled 计 points）、级联、截图文件清理 |
| **P4 订单前端** | 订单列表（服务端分页/筛选/排序 + 摘要条）、订单详情、订单编辑（四段字段分组、标签、清单、截图上传压缩）；删除 `store.js/mock.js` 依赖 | 手工冒烟：增删改查、搜索筛选分页、图片上传/预览/删除、取消编辑无脏文件、关联当天复盘提示 |
| **P5 复盘后端 + 前端** | `reviews.rs`：日期 upsert、同日唯一、跨天关联校验、统计 `summary`、`get_review` 详情、截图；4 个复盘页面接真实数据 | 单测：同日两篇被拒/upsert、跨天关联报错、删订单解除关联、streak/topErrorTag/avgScore；手工冒烟四节正文、评分、标签、关联订单、多图 |
| **P6 xlsx 导出** | `export/`：`EXPORT_COLUMNS`、存款行、规范化、校验、rust_xlsxwriter 写入、文件名与下载目录；`export_orders`；导出弹窗与详情页按钮接线；`calamine` 回读测试 | 单测全绿（§7.6 断言清单）；用真实样例逐格比对；导出后 Excel/WPS 打开核对中文、布尔、日期、30 列顺序 |
| **P7 概览与统计** | `home.js` 接真实数据（今日指标、本周节奏、错误标签云、最近订单、术语速查、今日复盘卡） | 数字与订单/复盘页一致（口径见 §6） |
| **P8 收尾与发布** | 空态/错误提示/加载态、图标与文案、README 式构建说明（如需）、`cargo test` 全量、`cargo tauri build` 产物安装验证 | 本地 `cargo test --workspace`、`cargo tauri build` 通过；Windows 安装包在干净机器上启动、建单、复盘、导出、重启数据仍在 |

依赖关系：P0 → P1 → P2；P1 → P3 → P4；P3 → P5（P5 前端可与 P4 并行）；P3 + P1 → P6；P4 + P5 → P7；P7 → P8。**先做 P2 术语端到端**的原因是它链路最短（1 张表 + 4 个命令 + 已有页面），能最早验证 Tauri IPC、DB 位置、打包与持久化是否打通。

### 8.4 风险点

| 风险 | 应对 |
| --- | --- |
| 模板细节（存款行 profit、空白列、行顺序、空字符串单元格）与样例不一致 | 集中常量/单个函数（§7.3/§7.4），拿到真实样例后逐格 diff 一处调整；已列待确认清单 §11 |
| 沙箱内无法完整编译 Tauri 壳，联调反馈慢 | 把业务逻辑全部放 `review-core`，在沙箱用 zig cc 跑 core 测试；前端页面可先用静态服务 + mock 数据验收布局；完整联调在本地 Windows 机器 |
| rustc 1.96 与最新 crate 不兼容 | 保留 `incompatible-rust-versions = "fallback"` 并在 `Cargo.toml` 写明主版本（rust_xlsxwriter 0.90、rusqlite 0.44、calamine 0.41），提交 `Cargo.lock` |
| 截图 base64 经 IPC 体积大 | 前端 canvas 压缩到 1400×900 JPEG 0.76（单张通常 100–400 KB）；单张 ≤ 5 MB；编辑页保存时一次提交；列表只取元数据、按需取图 |
| 原 `get_glossary` 返回结构变化 | 只增字段（`id/color/custom`），旧字段不变；旧前端删除，无兼容负担 |
| 改 identifier 后数据目录变化 | 旧版无持久化数据，无损；文档注明目录位置便于备份 |

---

## 9. 构建、测试与发布方案

### 9.1 本地开发环境建议

**Windows 10/11 x64（首选开发与验收平台，与「复盘大师 Online」用户环境一致）**

1. 安装 Rust（`rustup`，stable ≥ 1.96；建议直接 1.96.x 与仓库 `rust-version` 一致）。
2. 安装 Visual Studio 2022 Build Tools，勾选「使用 C++ 的桌面开发」（提供 MSVC 链接器与 Windows SDK；`rusqlite bundled` 编译 `sqlite3.c` 需要它）。
3. WebView2 Runtime：Windows 11 自带，Windows 10 需装 Evergreen Runtime（Tauri 2 依赖）。
4. `cargo install tauri-cli --version "^2" --locked`（或使用 `cargo binstall`）；仓库无 npm，不需要 Node。
5. 命令：
   ```powershell
   cd src-tauri
   cargo test -p review-core          # 纯 Rust 核心测试（最快，日常主力）
   cargo test --workspace             # 含 Tauri 壳（首次编译较久）
   cargo run                          # 开发运行（debug）
   cargo tauri build                  # 打包：NSIS .exe 与 .msi 安装包（target/release/bundle/）
   ```
6. 产物：`src-tauri/target/release/bundle/nsis/Review Desk_<version>_x64-setup.exe`、`.../msi/...msi`；`bundle.targets` 当前为 `"all"`，在 Windows 上即 nsis + msi。

**Linux（次要，供 CI / 服务器验证）**

- 依赖（Debian/Ubuntu，需 root）：
  ```bash
  sudo apt-get update
  sudo apt-get install -y build-essential curl wget file pkg-config \
    libwebkit2gtk-4.1-dev libgtk-3-dev librsvg2-dev patchelf \
    libssl-dev libxdo-dev libayatana-appindicator3-dev
  ```
- 之后 `cargo test --workspace`、`cargo tauri build`（产出 `.deb` / `.AppImage` / `.rpm`）。当前云端沙箱**不具备**这些依赖与 root（§10）。

**macOS**：Xcode Command Line Tools + Rust；`cargo tauri build` 产出 `.app` / `.dmg`。

### 9.2 测试矩阵

| 层级 | 工具/命令 | 覆盖 |
| --- | --- | --- |
| core 单元/集成 | `cargo test -p review-core`（无需桌面库） | 种子校验、schema/迁移、订单规范化与查询汇总、复盘日期规则与关联、截图文件生命周期、xlsx 回读（calamine）、文件名 |
| 壳层 | `cargo check -p review-desk`（本地带系统库） | 命令注册、State 注入、序列化编译 |
| 前端 | 手动冒烟 + 浏览器静态预览（布局） | 8 个页面：增删改查、筛选分页排序、导出弹窗、四节复盘、术语颜色/新增/删除 |
| 端到端 | `cargo tauri build` 后安装运行 | 首次启动建库、重启数据保留、导出文件在 Excel/WPS 打开正常、模板逐格比对 |

### 9.3 CI 建议（可选）

- `review-core` 任务：`ubuntu-latest` + `cargo test -p review-core`（无需安装 GTK/WebKit，速度快）。
- 壳层任务：在带系统依赖的容器或 self-hosted Windows runner 上跑 `cargo check -p review-desk` / `cargo tauri build`。

---

## 10. 当前云端环境构建验证（实测）

> 全部结论来自本次在 `/workspace/brooks-glossary-8p9xn5j9` 所在沙箱的实际命令，不沿用旧结论。

### 10.1 环境事实

| 项 | 实测结果 |
| --- | --- |
| 系统 / 用户 | Debian GNU/Linux 13 (trixie) x86_64，内核 6.18.5；用户 `trae`（uid 1000，**无 sudo**）；5 核、约 8 GB 可用内存、磁盘充足 |
| Node / npm | `node v22.23.4`、`npm 10.9.9`（仓库未使用） |
| Rust（初始） | **未安装**：`rustc/cargo/rustup` 均不存在，`~/.cargo`、`~/.rustup` 不存在；`CARGO_HOME=/home/trae/.cargo`、`RUSTUP_HOME=/home/trae/.rustup` |
| C 工具链（初始） | **完全没有**：`gcc/cc/clang/ld/as/ar/make/cmake/pkg-config` 均不存在；无 `/usr/include/stdio.h` |
| Tauri 2 系统依赖 | **缺失**：`pkg-config` 不存在；dpkg 仅有运行时 `libgtk-3-0t64 3.24.49`、`librsvg2-2 2.60.0`；没有 `libwebkit2gtk-*`、`libjavascriptcoregtk-*`、`libsoup-*`、任何 `-dev` 包；无 `/usr/include/gtk-3.0`、`/usr/include/glib-2.0` |
| 网络 | `static.rust-lang.org`、aliyun crates 镜像、`mirrors.volces.com`（PyPI / Debian）、`registry.npmmirror.com` 可达；环境变量里的 `RUSTUP_DIST_SERVER=https://mirrors.aliyun.com/rustup` 对 dist 清单返回 404，安装时临时覆盖为 `https://static.rust-lang.org` 成功 |
| Python | `python3 3.13`、`pip 25.1.1`；初始无 openpyxl（已装到 `/tmp/pylib-openpyxl` 用于交叉验证） |

### 10.2 本次在沙箱里实际完成的安装

| 动作 | 结果 |
| --- | --- |
| 下载 `rustup-init 1.29.4` → 安装 toolchain `1.96.0`（minimal，`--no-modify-path`）到 `/home/trae/.cargo`（21 MB）与 `/home/trae/.rustup`（585 MB） | `rustc 1.96.0 (ac68faa20 2026-05-25)`、`cargo 1.96.0`；stable 通道当前为 1.101.0；已加 `x86_64-unknown-linux-musl` target |
| 尝试 `cargo check`（仓库拷贝 `/tmp/repo-probe`，host target） | 依赖下载正常；编译第一批 build script（`proc-macro2`/`quote`/`serde_core`）时失败：`error: linker 'cc' not found` |
| 从 PyPI 镜像取 `ziglang 0.16.0`（clang 21.1.0），写 `cc/cxx/ar` 包装脚本作为 C 编译器与链接器，再 `cargo check` | 绕过链接器后继续编译，最终失败于 `glib-sys v0.22.11` 的 build script：`Could not run PKG_CONFIG_ALLOW_SYSTEM_CFLAGS=1 pkg-config --libs --cflags glib-2.0 'glib-2.0 >= 2.70'` / `The pkg-config command could not be found.` |
| 在 `/tmp/review-spike` 建纯 Rust 验证 crate（`serde/serde_json/rusqlite 0.44 bundled/rust_xlsxwriter 0.90/chrono 0.4` + dev `calamine 0.41`），用 zig cc 编译并 `cargo test` | **3/3 通过**（见 §10.4） |

### 10.3 结论

1. **Rust 工具链**：初始没有；**现在已有** `rustc/cargo 1.96.0`（位于 `/home/trae/.cargo/bin`，`/home/trae` 为团队共享持久盘）。新开 shell 需 `export PATH=/home/trae/.cargo/bin:$PATH`。
2. **Tauri 2 Linux 系统依赖**：**没有**，且无 root/apt 不可安装；即使补了 C 编译器，也会卡在 `glib-2.0`、`gtk+-3.0`、`webkit2gtk-4.1`、`libsoup-3.0`、`javascriptcoregtk-4.1`、`librsvg-2.0` 等开发包上。
3. **能否完成 `cargo check` / `cargo test`**：
   - 对**整个 Tauri crate（`review-desk`）**：**不能**。沙箱内最多走到 `glib-sys` 构建脚本失败；没有可行的手工补齐路径（缺几十个 `-dev` 包与运行时 WebKit）。
   - 对**纯 Rust 的 `review-core`**：**能**，前提是补一个 C 编译器（zig cc）来链接宿主 build script 与编译 bundled SQLite；已实测通过。补充：无 C 工具链时，仅 `rustc --target x86_64-unknown-linux-musl -C linker=rust-lld` 能链接单文件纯 Rust 程序（hello world 实测可运行）；但 cargo 构建即使指定 musl，宿主 build script 仍需要宿主链接器，所以沙箱里实际可行的仍是「zig cc + 宿主 target」这条路径。
4. **本地开发构建建议**：日常开发与最终验收在本地 **Windows** 机器（§9.1）；沙箱用于写代码 + 跑 `cargo test -p review-core`（或仅 `cargo check -p review-core`）+ 静态页布局验收；打包 `cargo tauri build` 与 `cargo run` 只在本地做。

### 10.4 已验证的替代验证路径（可执行）

```bash
# 1) 工具链：Rust 已装在 /home/trae；zig cc 可用共享盘里的 wheel 一键还原
bash /home/trae/shared/review-desk-validation/setup-zig-cc.sh
source /home/trae/shared/review-desk-validation/zig-env.sh   # PATH/CC/CXX/AR/LINKER

# 2) 纯 Rust 核心验证（等 core crate 落地后）
cargo test -p review-core

# 3) 当前 spike（验证用，不属于业务代码）
cd /home/trae/shared/review-desk-validation/spike && cargo test
```

- 共享盘产物（`/home/trae/shared/review-desk-validation/`）：`setup-zig-cc.sh`、`zig-env.sh`（脚本生成）、`tooling/ziglang-0.16.0-*.whl`、`spike/`（`Cargo.toml`、`Cargo.lock`、`src/main.rs`、`src/schema.sql`）、`cargo-check-no-cc.log`、`cargo-check-with-zig.log`。
- 踩坑记录（脚本已处理）：cc-rs 传给编译器的 `--target=x86_64-unknown-linux-gnu` 需映射为 zig 认识的 `--target=x86_64-linux-gnu`；`libsqlite3-sys` 还需要 `AR`（用 `zig ar`）。

### 10.5 Spike 实测结果（方案可行性的直接证据）

**crate 解析（rustc 1.96 + MSRV fallback）**：`rusqlite 0.44.0`（`libsqlite3-sys 0.41.0`）、`rust_xlsxwriter 0.90.2`（最新 0.107.0 被回退）、`chrono 0.4.46`、`serde 1.0.230`、`serde_json 1.0.157`、`calamine 0.41.0`、`base64 0.23.1`。

**`cargo test` 3 项全部通过**（编译约 30 s，测试执行 0.07 s）：

| 测试 | 验证内容 | 结果 |
| --- | --- | --- |
| `xlsx_roundtrip_matches_template` | 新库 → 插入 Cancelled/Filled/None 三笔 → `export_xlsx` → calamine 回读：sheet 名、30 列表头逐字、5 行（表头+存款+3 笔）、存款行全部规则、日期 `Data::String`、布尔 `Data::Bool`、数值、Cancelled `profit=0` 且 `points=139`、`marketPrice==closePrice`、`tags/checklist/screenshots` 拼接、空文本为 `Empty` | 通过 |
| `filter_sort_paginate_summary_and_cascade` | `list_orders` 关键词过滤、排序分页、`summary`（filled/cancelled/netProfit/totalPoints 仅 Filled）、删订单级联解除 `review_orders`、同日第二篇复盘被 UNIQUE 拒绝、非法 status 被 CHECK 拒绝、术语重复缩写（忽略大小写）与非法颜色被拒 | 通过 |
| `filename_sanitizes_account_name` | `Terminal_测试_26-12-2026_13-40.xlsx`、非法字符替换、秒级截断到分钟 | 通过 |

**openpyxl 3.1.5 交叉核对**（对同一生成文件）：`sheetnames == ['Trade History']`、`max_row=5, max_column=30`；`openTime` → `('2026-12-22 04:14:57', 's')`；`profit` → `(0, 'n')`；`openedByEA/isGhost/backadjustment` → `(True/False, 'b')`；空文本列 `comment/checklist/screenshots` 读回 `(None, 'n')`。与 calamine 结果一致。

**Spike 暴露的 4 个实现细节（已写入 §7.7 / §2.8）**：`openedByEA` 需显式 serde rename；空字符串不产生单元格；`rust_xlsxwriter` 版本需按 rustc 1.96 锁 0.90.x；`screenshots` 列导出必须从 `screenshots` 表按顺序回填（DB 的 orders 行本身不存截图列表）。

---

## 11. 待确认清单（与样例/产品对齐后即可开工，不阻塞 P0–P5）

| # | 问题 | 方案默认值 | 影响 |
| --- | --- | --- | --- |
| 1 | 存款行 `profit` 是否等于账户初始存款（默认 10000）？ | `profit = settings.initial_deposit` | 仅改 `deposit_row()` 一处 |
| 2 | 导出是否每次（含「导出此笔」）都带存款行且固定首行？ | 是 | 同上 |
| 3 | 订单数据行顺序：按 `openTime` 升序 + `id` 升序？ | 是 | 改 `ORDER BY` 一处 |
| 4 | 空文本列写成「空白单元格」是否可被复盘大师导入接受？ | 空白（rust_xlsxwriter 默认） | 若必须是空字符串单元格，需后处理 xlsx XML |
| 5 | 账户名称、初始资金是否需要可编辑入口？原型没有设置页。 | 提供设置命令，初版可在侧栏账户区点击编辑或先固定默认值 | 小改动 |
| 6 | 订单类型是否只需 5 种（BUY / SELL / BUY LIMIT / SELL LIMIT / SELL STOP）？ | 5 种（原型） | 若模板有 BUY STOP 等，改枚举 + CHECK + 下拉 |
| 7 | 导出保存位置：直接写系统下载目录并同名覆盖，还是弹保存对话框？ | 直接写下载目录（符合原型「保存位置：下载文件夹」），不引入 dialog 插件 | 若要对话框需加 `tauri-plugin-dialog` 与权限 |
| 8 | 订单编辑页 `marketPrice` 输入框：保持可编辑但保存时强制等于 `closePrice`，还是改为只读自动同步？ | 保存时强制同步并在 UI 提示（返回规范化结果） | 前端小改 |
| 9 | Cancelled 行 `profit` 在保存时就归零（UI 立即显示 0），还是仅导出时归零？ | 保存与导出均归零 | 若希望保留原输入，需另加字段 |
| 10 | 是否需要在全新安装时导入原型里的示例订单/复盘？ | 不导入，首次启动为空库（术语仍有 156 条） | 如果需要演示数据，加一个一次性 seed 命令 |
| 11 | 复盘「正向标签」集合是否统一为 `按计划/耐心/空仓/H2/趋势恢复`？ | 是 | 前后端各一处常量 |
| 12 | 删除内置术语后是否提供「恢复默认词库」入口？ | 本期不做；删库可重置 | 后续可加 |

---

## 附录 A：参考资料

- 仓库现有实现：`src-tauri/src/lib.rs`（内嵌词库 + `get_glossary` + 2 个测试）、`src-tauri/Cargo.toml`、`src-tauri/tauri.conf.json`、`src-tauri/data/glossary.json`（156 条 / 11 分类 / 5 分组）。
- 已确认原型：`/home/trae/shared/review-desk-prototype/`（`index/orders/order-detail/order-edit/reviews/review-detail/review-edit/glossary` 8 页 + `styles.css` + `ui.js/shell.js/api.js` + `mock.js`）。
- 验证产物：`/home/trae/shared/review-desk-validation/`（spike 源码、zig cc 脚本、cargo check 日志）。
- 共享工具链：Rust 1.96.0 在 `/home/trae/.cargo`、`/home/trae/.rustup`（使用前 `export PATH=/home/trae/.cargo/bin:$PATH`）。
