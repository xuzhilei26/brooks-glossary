/* 单一数据源：示例订单来自附件 Terminal_测试_26-12-2026_13-40.xlsx，日期映射到 2026-12-22/23/24/26；术语来自 brooks-glossary 仓库 156 条词库。 */
window.MOCK = {
  "seedVersion": "2026-12-26-a",
  "today": "2026-12-26",
  "exportName": "Terminal_测试_26-12-2026_13-40.xlsx",
  "exportFields": [
    {
      "key": "id",
      "label": "订单编号",
      "type": "number",
      "note": "整数，按记录顺序递增"
    },
    {
      "key": "symbol",
      "label": "品种代码",
      "type": "text",
      "note": "如 ES / NQ"
    },
    {
      "key": "type",
      "label": "订单类型",
      "type": "text",
      "note": "BUY / SELL / BUY LIMIT / SELL LIMIT / SELL STOP"
    },
    {
      "key": "displayUnitLabel",
      "label": "点数单位",
      "type": "text",
      "note": "ticks 或 points"
    },
    {
      "key": "lots",
      "label": "手数",
      "type": "number",
      "note": "按实际手数"
    },
    {
      "key": "lotSize",
      "label": "合约乘数",
      "type": "number",
      "note": "ES 为 50"
    },
    {
      "key": "minDistanceToPrice",
      "label": "最小挂单距离",
      "type": "number",
      "note": "未使用时写 0"
    },
    {
      "key": "openTime",
      "label": "开仓时间",
      "type": "datetime",
      "note": "YYYY-MM-DD HH:MM:SS"
    },
    {
      "key": "openPrice",
      "label": "开仓价",
      "type": "number",
      "note": "保留 decimals 位小数"
    },
    {
      "key": "marketPrice",
      "label": "平仓市价",
      "type": "number",
      "note": "成交/取消时的市价"
    },
    {
      "key": "swap",
      "label": "库存费",
      "type": "number",
      "note": "无则 0"
    },
    {
      "key": "commision",
      "label": "佣金",
      "type": "number",
      "note": "模板原始拼写，保留单 m"
    },
    {
      "key": "points",
      "label": "点数",
      "type": "number",
      "note": "可为负数"
    },
    {
      "key": "profit",
      "label": "盈亏",
      "type": "number",
      "note": "账户货币金额"
    },
    {
      "key": "sl",
      "label": "止损价",
      "type": "number",
      "note": "未设置写 0"
    },
    {
      "key": "tp",
      "label": "止盈价",
      "type": "number",
      "note": "未设置写 0"
    },
    {
      "key": "decimals",
      "label": "小数位",
      "type": "number",
      "note": "如 2"
    },
    {
      "key": "comment",
      "label": "备注",
      "type": "text",
      "note": "可空"
    },
    {
      "key": "magicNumber",
      "label": "魔术编号",
      "type": "number",
      "note": "无则 0"
    },
    {
      "key": "closePrice",
      "label": "平仓价",
      "type": "number",
      "note": "未平仓写 0"
    },
    {
      "key": "closeTime",
      "label": "平仓时间",
      "type": "datetime",
      "note": "YYYY-MM-DD HH:MM:SS"
    },
    {
      "key": "orderStatus",
      "label": "订单状态",
      "type": "text",
      "note": "Filled / Cancelled / None"
    },
    {
      "key": "openedByEA",
      "label": "是否 EA 开仓",
      "type": "boolean",
      "note": "true / false"
    },
    {
      "key": "ea",
      "label": "EA 名称",
      "type": "text",
      "note": "无则空字符串"
    },
    {
      "key": "tags",
      "label": "标签",
      "type": "text",
      "note": "多个标签用英文逗号分隔"
    },
    {
      "key": "isGhost",
      "label": "是否模拟单",
      "type": "boolean",
      "note": "true / false"
    },
    {
      "key": "confidenceLevel",
      "label": "信心等级",
      "type": "text",
      "note": "High / Medium / Low / NotSet"
    },
    {
      "key": "screenshots",
      "label": "截图",
      "type": "text",
      "note": "多个文件名用英文逗号分隔"
    },
    {
      "key": "backadjustment",
      "label": "是否复权",
      "type": "boolean",
      "note": "true / false"
    },
    {
      "key": "checklist",
      "label": "检查清单",
      "type": "text",
      "note": "完成项用 | 分隔"
    }
  ],
  "categories": [
    {
      "id": "trend",
      "zh": "趋势与方向",
      "en": "Trend & Direction",
      "color": "#1c5d4a",
      "desc": "判断市场处于多头、空头还是趋势恢复状态的方向性术语。"
    },
    {
      "id": "bar",
      "zh": "K 线与信号",
      "en": "Bars & Signals",
      "color": "#b0532a",
      "desc": "单根或连续 K 线的形态命名，以及买卖信号 K 线与入场后的跟随 K 线。"
    },
    {
      "id": "entry",
      "zh": "回调与入场",
      "en": "Pullback & Entry",
      "color": "#2f5d7c",
      "desc": "趋势中的回调计数（H1–H4 / L1–L4）与多空双方的挂单、入场位置和容忍度。"
    },
    {
      "id": "breakout",
      "zh": "突破与陷阱",
      "en": "Breakout & Traps",
      "color": "#c8451c",
      "desc": "突破的成立、失败与回测，以及围绕目标点数设置的整数跳数陷阱。"
    },
    {
      "id": "range",
      "zh": "区间与市场状态",
      "en": "Range & Market State",
      "color": "#8a6a1f",
      "desc": "交易区间、限价单市场、多空博弈状态与各类交易日型。"
    },
    {
      "id": "reversal",
      "zh": "反转信号",
      "en": "Reversal Signals",
      "color": "#7a2e3a",
      "desc": "高潮、衰竭、失望的多空头以及各类趋势反转、开盘反转与日内反转。"
    },
    {
      "id": "pattern",
      "zh": "图表形态",
      "en": "Chart Patterns",
      "color": "#5a4a7a",
      "desc": "双顶双底、楔形、三角形、头肩形、旗形、通道等经典结构形态。"
    },
    {
      "id": "gaps",
      "zh": "均线与缺口",
      "en": "Moving Average & Gaps",
      "color": "#3b6e6a",
      "desc": "移动平均线、均线缺口 K 线以及各类价格缺口与测量缺口。"
    },
    {
      "id": "level",
      "zh": "价位与结构",
      "en": "Price Levels & Structure",
      "color": "#8c5a10",
      "desc": "日内、前日、历史与摆动高低点，支撑阻力、测量移动、磁吸位与目标位。"
    },
    {
      "id": "session",
      "zh": "时段与事件",
      "en": "Session & Events",
      "color": "#56606a",
      "desc": "开盘与收盘时点、Globex 时段高低点及美联储议息等重要事件。"
    },
    {
      "id": "risk",
      "zh": "风险管理",
      "en": "Risk & Trade Management",
      "color": "#4a6b2f",
      "desc": "成功概率、交易者方程、盈亏比、目标位与分批建仓等仓位管理概念。"
    }
  ],
  "sections": [
    "17t to DT",
    "EB to HST",
    "ib to NW",
    "OB to RS",
    "S to W"
  ],
  "terms": [
    {
      "id": "t-0",
      "abbr": "17t",
      "en": "17 Tick Trap. Trader entering with stop order usually needs 18 ticks to make 4 points. Stopping at 17 ticks traps traders just shy of goal. Many will exit, sometimes creating reversal",
      "zh": "17 跳陷阱：用停止单入场的交易者通常需要 18 跳才能赚到 4 个点，价格在 17 跳处止步，恰好把差一点到目标的交易者困住。许多人会离场，有时因此引发反转。",
      "cat": "breakout",
      "sec": 0,
      "color": "#c8451c",
      "custom": false
    },
    {
      "id": "t-1",
      "abbr": "20GB",
      "en": "Twenty Gap Bars, about 20 consecutive bars that have not touched the moving average",
      "zh": "二十根缺口 K 线：连续约 20 根 K 线都未触及移动平均线。",
      "cat": "gaps",
      "sec": 0,
      "color": "#3b6e6a",
      "custom": false
    },
    {
      "id": "t-2",
      "abbr": "41t",
      "en": "41 Tick Trap. Trader entering with stop order usually needs 42 ticks to make 10 points. Stopping at 41 ticks traps traders just shy of goal. Many will exit",
      "zh": "41 跳陷阱：用停止单入场的交易者通常需要 42 跳才能赚到 10 个点，价格在 41 跳处止步，恰好把差一点到目标的交易者困住。许多人会离场。",
      "cat": "breakout",
      "sec": 0,
      "color": "#c8451c",
      "custom": false
    },
    {
      "id": "t-3",
      "abbr": "5t",
      "en": "5 Tick Trap. Trader entering with stop order usually needs 6 ticks to make 1 point. Stopping at 5 ticks traps traders just shy of goal. Many will exit, sometimes creating reversal",
      "zh": "5 跳陷阱：用停止单入场的交易者通常需要 6 跳才能赚到 1 个点，价格在 5 跳处止步，恰好把差一点到目标的交易者困住。许多人会离场，有时因此引发反转。",
      "cat": "breakout",
      "sec": 0,
      "color": "#c8451c",
      "custom": false
    },
    {
      "id": "t-4",
      "abbr": "9t",
      "en": "9 Tick Trap. Trader entering with stop order usually needs 10 ticks to make 2 points. Stopping at 9 ticks traps traders just shy of goal. Many will exit, sometimes creating reversal",
      "zh": "9 跳陷阱：用停止单入场的交易者通常需要 10 跳才能赚到 2 个点，价格在 9 跳处止步，恰好把差一点到目标的交易者困住。许多人会离场，有时因此引发反转。",
      "cat": "breakout",
      "sec": 0,
      "color": "#c8451c",
      "custom": false
    },
    {
      "id": "t-5",
      "abbr": "AIL",
      "en": "Always In Long",
      "zh": "始终看多（Always In Long）：市场始终处于多头方向。",
      "cat": "trend",
      "sec": 0,
      "color": "#1c5d4a",
      "custom": false
    },
    {
      "id": "t-6",
      "abbr": "AIS",
      "en": "Always In Short",
      "zh": "始终看空（Always In Short）：市场始终处于空头方向。",
      "cat": "trend",
      "sec": 0,
      "color": "#1c5d4a",
      "custom": false
    },
    {
      "id": "t-7",
      "abbr": "AODD",
      "en": "Almost Outside Down Day is a reversal down from above yesterday’s high and a sell climax to just above yesterday’s low and a reversal up",
      "zh": "近似外包下跌日：先从昨日高点上方反转向下，在略高于昨日低点处出现卖出高潮，随后反转向上。",
      "cat": "range",
      "sec": 0,
      "color": "#8a6a1f",
      "custom": false
    },
    {
      "id": "t-8",
      "abbr": "AOUD",
      "en": "Almost Outside Up Day is a reversal up from below yesterday’s low and a buy climax to just below yesterday’s high and a reversal down",
      "zh": "近似外包上涨日：先从昨日低点下方反转向上，在略低于昨日高点处出现买入高潮，随后反转向下。",
      "cat": "range",
      "sec": 0,
      "color": "#8a6a1f",
      "custom": false
    },
    {
      "id": "t-9",
      "abbr": "ATH",
      "en": "All Time High",
      "zh": "历史最高点（All Time High）。",
      "cat": "level",
      "sec": 0,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-10",
      "abbr": "B",
      "en": "Buy or Long, depending on context",
      "zh": "买入或做多（Buy / Long），具体含义视语境而定。",
      "cat": "entry",
      "sec": 0,
      "color": "#2f5d7c",
      "custom": false
    },
    {
      "id": "t-11",
      "abbr": "BA",
      "en": "Buy Above or probably buyers at the high of the bar",
      "zh": "在 K 线上方买入；或指该 K 线高点处可能有买方。",
      "cat": "entry",
      "sec": 0,
      "color": "#2f5d7c",
      "custom": false
    },
    {
      "id": "t-12",
      "abbr": "BB",
      "en": "Buy Below, or probably buyers at the low of the bar and scaling in lower",
      "zh": "在 K 线下方买入；或指该 K 线低点处可能有买方，并向下分批加仓。",
      "cat": "entry",
      "sec": 0,
      "color": "#2f5d7c",
      "custom": false
    },
    {
      "id": "t-13",
      "abbr": "BDBU",
      "en": "Big Down, Big Up",
      "zh": "先大跌、后大涨（Big Down, Big Up）。",
      "cat": "range",
      "sec": 0,
      "color": "#8a6a1f",
      "custom": false
    },
    {
      "id": "t-14",
      "abbr": "BDBUC",
      "en": "Big Down, Big Up, big Confusion so trading range likely",
      "zh": "先大跌、后大涨，市场高度混乱，因此可能形成交易区间。",
      "cat": "range",
      "sec": 0,
      "color": "#8a6a1f",
      "custom": false
    },
    {
      "id": "t-15",
      "abbr": "BLSHS",
      "en": "Buy Low, Sell High, Scalp",
      "zh": "低买高卖，只做剥头皮（Buy Low, Sell High, Scalp）。",
      "cat": "range",
      "sec": 0,
      "color": "#8a6a1f",
      "custom": false
    },
    {
      "id": "t-16",
      "abbr": "BO",
      "en": "Breakout",
      "zh": "突破（Breakout）。",
      "cat": "breakout",
      "sec": 0,
      "color": "#c8451c",
      "custom": false
    },
    {
      "id": "t-17",
      "abbr": "BOM",
      "en": "Breakout Mode means trading range. About 50% chance successful breakout up or down, and then about a measured move based on the height of trading range. 50% chance 1st breakout up or down will reverse",
      "zh": "突破模式，意味着当前处于交易区间：向上或向下突破成功的概率各约 50%，成功后大约会走出一个以交易区间高度为基准的测量移动；首次向上或向下突破有 50% 的概率反转。",
      "cat": "breakout",
      "sec": 0,
      "color": "#c8451c",
      "custom": false
    },
    {
      "id": "t-18",
      "abbr": "BP",
      "en": "Breakout Pullback",
      "zh": "突破回调（Breakout Pullback）。",
      "cat": "breakout",
      "sec": 0,
      "color": "#c8451c",
      "custom": false
    },
    {
      "id": "t-19",
      "abbr": "BRN",
      "en": "Big Round Number like 2100, 2200",
      "zh": "大整数关口，如 2100、2200 这类整数价位。",
      "cat": "level",
      "sec": 0,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-20",
      "abbr": "BSB",
      "en": "Buy Signal Bar",
      "zh": "买入信号 K 线（Buy Signal Bar）。",
      "cat": "bar",
      "sec": 0,
      "color": "#b0532a",
      "custom": false
    },
    {
      "id": "t-21",
      "abbr": "BT",
      "en": "Breakout Test or Bought, depending on context",
      "zh": "突破回测（Breakout Test），或指“已买入”（Bought），具体含义视语境而定。",
      "cat": "breakout",
      "sec": 0,
      "color": "#c8451c",
      "custom": false
    },
    {
      "id": "t-22",
      "abbr": "BTC",
      "en": "Buy The Close bull trend so traders will buy the close of bull bar closing near its high or buy above bull bar that closes near its high",
      "zh": "收盘买入（Buy The Close，多头趋势）：交易者会在收于高点附近的阳线收盘时买入，或在该阳线上方买入。",
      "cat": "trend",
      "sec": 0,
      "color": "#1c5d4a",
      "custom": false
    },
    {
      "id": "t-23",
      "abbr": "BUBD",
      "en": "Big Up, Big Down",
      "zh": "先大涨、后大跌（Big Up, Big Down）。",
      "cat": "range",
      "sec": 0,
      "color": "#8a6a1f",
      "custom": false
    },
    {
      "id": "t-24",
      "abbr": "BUBDC",
      "en": "Big Up, Big Down, big Confusion so trading range likely",
      "zh": "先大涨、后大跌，市场高度混乱，因此可能形成交易区间。",
      "cat": "range",
      "sec": 0,
      "color": "#8a6a1f",
      "custom": false
    },
    {
      "id": "t-25",
      "abbr": "BVT",
      "en": "Buy Vacuum test of resistance",
      "zh": "买入真空：对阻力位的测试（Buy Vacuum test of resistance）。",
      "cat": "breakout",
      "sec": 0,
      "color": "#c8451c",
      "custom": false
    },
    {
      "id": "t-26",
      "abbr": "BX",
      "en": "Buy Climax, one or more big bull bars closing near their highs",
      "zh": "买入高潮：一根或多根收于高点附近的大阳线。",
      "cat": "reversal",
      "sec": 0,
      "color": "#7a2e3a",
      "custom": false
    },
    {
      "id": "t-27",
      "abbr": "C",
      "en": "Close",
      "zh": "收盘价（Close）。",
      "cat": "bar",
      "sec": 0,
      "color": "#b0532a",
      "custom": false
    },
    {
      "id": "t-28",
      "abbr": "CH",
      "en": "Channel",
      "zh": "通道（Channel）。",
      "cat": "pattern",
      "sec": 0,
      "color": "#5a4a7a",
      "custom": false
    },
    {
      "id": "t-29",
      "abbr": "DB",
      "en": "Double Bottom, or two consecutive bars with identical lows",
      "zh": "双底（Double Bottom）；也指连续两根低点相同的 K 线。",
      "cat": "pattern",
      "sec": 0,
      "color": "#5a4a7a",
      "custom": false
    },
    {
      "id": "t-30",
      "abbr": "DBL",
      "en": "Disappointed Bulls, bulls who bought recent strong bull bar are disappointed by bear bar and might sell out of their longs around the close of that bull bar, which could create micro double top and start reversal down",
      "zh": "失望的多头：在近期强势阳线买入的多头，因随后出现阴线而失望，可能在该阳线收盘附近卖出多头仓位，从而形成微型双顶并启动反转下跌。",
      "cat": "reversal",
      "sec": 0,
      "color": "#7a2e3a",
      "custom": false
    },
    {
      "id": "t-31",
      "abbr": "DBR",
      "en": "Disappointed Bears, bears who sold recent strong bear bar are disappointed and might buy back their shorts around the close of that bear bar, which could create micro double bottom and start reversal up",
      "zh": "失望的空头：在近期强势阴线卖出的空头，因随后出现阳线而失望，可能在该阴线收盘附近买回空头仓位，从而形成微型双底并启动反转上涨。",
      "cat": "reversal",
      "sec": 0,
      "color": "#7a2e3a",
      "custom": false
    },
    {
      "id": "t-32",
      "abbr": "DT",
      "en": "Double Top, or two consecutive bars with identical highs",
      "zh": "双顶（Double Top）；也指连续两根高点相同的 K 线。",
      "cat": "pattern",
      "sec": 0,
      "color": "#5a4a7a",
      "custom": false
    },
    {
      "id": "t-33",
      "abbr": "EB",
      "en": "Entry Bar",
      "zh": "入场 K 线（Entry Bar）。",
      "cat": "bar",
      "sec": 1,
      "color": "#b0532a",
      "custom": false
    },
    {
      "id": "t-34",
      "abbr": "EG",
      "en": "Exhaustion Gap, a gap at any kind at the end of a trend, just before a reversal (only certain in hindsight)",
      "zh": "衰竭缺口：趋势末端、反转之前出现的任何类型缺口（只有事后才能确认）。",
      "cat": "gaps",
      "sec": 1,
      "color": "#3b6e6a",
      "custom": false
    },
    {
      "id": "t-35",
      "abbr": "EMA",
      "en": "20 bar Exponential Moving Average",
      "zh": "20 周期指数移动平均线（20 bar Exponential Moving Average）。",
      "cat": "gaps",
      "sec": 1,
      "color": "#3b6e6a",
      "custom": false
    },
    {
      "id": "t-36",
      "abbr": "EOD",
      "en": "End of Day",
      "zh": "收盘 / 交易日结束（End of Day）。",
      "cat": "session",
      "sec": 1,
      "color": "#56606a",
      "custom": false
    },
    {
      "id": "t-37",
      "abbr": "ET",
      "en": "Expanding Triangle",
      "zh": "扩散三角形（Expanding Triangle）。",
      "cat": "pattern",
      "sec": 1,
      "color": "#5a4a7a",
      "custom": false
    },
    {
      "id": "t-38",
      "abbr": "FBO",
      "en": "Failed BreakOut",
      "zh": "失败突破（Failed BreakOut）。",
      "cat": "breakout",
      "sec": 1,
      "color": "#c8451c",
      "custom": false
    },
    {
      "id": "t-39",
      "abbr": "FF",
      "en": "Final Flag, usually a horizontal pattern after a trend. The breakout often fails and reverses",
      "zh": "最终旗形：通常是趋势之后出现的横向整理形态，其突破常常失败并反转。",
      "cat": "pattern",
      "sec": 1,
      "color": "#5a4a7a",
      "custom": false
    },
    {
      "id": "t-40",
      "abbr": "FOMC",
      "en": "Federal Open Market Committee meeting and announcement",
      "zh": "美联储联邦公开市场委员会会议及声明。",
      "cat": "session",
      "sec": 1,
      "color": "#56606a",
      "custom": false
    },
    {
      "id": "t-41",
      "abbr": "FT",
      "en": "Follow Through",
      "zh": "跟随（Follow Through）：入场后顺势延续的走势或 K 线。",
      "cat": "bar",
      "sec": 1,
      "color": "#b0532a",
      "custom": false
    },
    {
      "id": "t-42",
      "abbr": "G",
      "en": "Gap",
      "zh": "缺口（Gap）。",
      "cat": "gaps",
      "sec": 1,
      "color": "#3b6e6a",
      "custom": false
    },
    {
      "id": "t-43",
      "abbr": "GB",
      "en": "Gap Bar",
      "zh": "缺口 K 线（Gap Bar）：与移动平均线之间留有缺口的 K 线。",
      "cat": "gaps",
      "sec": 1,
      "color": "#3b6e6a",
      "custom": false
    },
    {
      "id": "t-44",
      "abbr": "GD",
      "en": "Gap Down",
      "zh": "跳空低开（Gap Down）。",
      "cat": "gaps",
      "sec": 1,
      "color": "#3b6e6a",
      "custom": false
    },
    {
      "id": "t-45",
      "abbr": "GU",
      "en": "Gap Up",
      "zh": "跳空高开（Gap Up）。",
      "cat": "gaps",
      "sec": 1,
      "color": "#3b6e6a",
      "custom": false
    },
    {
      "id": "t-46",
      "abbr": "GUB",
      "en": "Give-up Bar, breakout that often leads to a swing",
      "zh": "放弃 K 线：一种突破 K 线，常常引发一波波段行情。",
      "cat": "breakout",
      "sec": 1,
      "color": "#c8451c",
      "custom": false
    },
    {
      "id": "t-47",
      "abbr": "GX",
      "en": "Globex Session",
      "zh": "Globex 电子盘时段。",
      "cat": "session",
      "sec": 1,
      "color": "#56606a",
      "custom": false
    },
    {
      "id": "t-48",
      "abbr": "GXH",
      "en": "Globex High",
      "zh": "Globex 时段最高价。",
      "cat": "session",
      "sec": 1,
      "color": "#56606a",
      "custom": false
    },
    {
      "id": "t-49",
      "abbr": "GXL",
      "en": "Globex Low",
      "zh": "Globex 时段最低价。",
      "cat": "session",
      "sec": 1,
      "color": "#56606a",
      "custom": false
    },
    {
      "id": "t-50",
      "abbr": "H",
      "en": "High or High of Day",
      "zh": "最高价（High），或当日最高价。",
      "cat": "level",
      "sec": 1,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-51",
      "abbr": "H1",
      "en": "One legged pullback in a bull move",
      "zh": "多头行情中的单腿回调。",
      "cat": "entry",
      "sec": 1,
      "color": "#2f5d7c",
      "custom": false
    },
    {
      "id": "t-52",
      "abbr": "H2",
      "en": "Two legged pullback in a bull move, but it can also be a 2nd reversal up from a selloff (variation of a double bottom)",
      "zh": "多头行情中的两腿回调；也可指自下跌以来的第二次反转向上（双底的一种变体）。",
      "cat": "entry",
      "sec": 1,
      "color": "#2f5d7c",
      "custom": false
    },
    {
      "id": "t-53",
      "abbr": "H3",
      "en": "Three legged pullback in a bull move, which usually means a wedge bull flag or a wedge bottom",
      "zh": "多头行情中的三腿回调，通常意味着楔形多头旗形或楔形底。",
      "cat": "entry",
      "sec": 1,
      "color": "#2f5d7c",
      "custom": false
    },
    {
      "id": "t-54",
      "abbr": "H4",
      "en": "High 4 bottom or bull flag, 4 legged bear channel, often consecutive High 2 pullbacks",
      "zh": "高 4：底部或多头旗形，即 4 腿的下跌通道，常见为连续的高 2 回调。",
      "cat": "entry",
      "sec": 1,
      "color": "#2f5d7c",
      "custom": false
    },
    {
      "id": "t-55",
      "abbr": "HFT",
      "en": "High Frequency Trading",
      "zh": "高频交易（High Frequency Trading）。",
      "cat": "session",
      "sec": 1,
      "color": "#56606a",
      "custom": false
    },
    {
      "id": "t-56",
      "abbr": "HH",
      "en": "Higher High",
      "zh": "更高的高点（Higher High）。",
      "cat": "level",
      "sec": 1,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-57",
      "abbr": "HL",
      "en": "Higher Low",
      "zh": "更高的低点（Higher Low）。",
      "cat": "level",
      "sec": 1,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-58",
      "abbr": "HOD",
      "en": "High of the Day",
      "zh": "当日最高价（High of the Day）。",
      "cat": "level",
      "sec": 1,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-59",
      "abbr": "HOY",
      "en": "High of Yesterday",
      "zh": "昨日最高价（High of Yesterday）。",
      "cat": "level",
      "sec": 1,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-60",
      "abbr": "HP",
      "en": "High Probability",
      "zh": "高概率（High Probability）。",
      "cat": "risk",
      "sec": 1,
      "color": "#4a6b2f",
      "custom": false
    },
    {
      "id": "t-61",
      "abbr": "HSB",
      "en": "Head and Shoulders Bottom, a continuation pattern in both bull and bear markets that sometimes is a reversal pattern",
      "zh": "头肩底：在多头和空头市场中都可作为持续形态，有时也是反转形态。",
      "cat": "pattern",
      "sec": 1,
      "color": "#5a4a7a",
      "custom": false
    },
    {
      "id": "t-62",
      "abbr": "HST",
      "en": "Head and Shoulders Top, a bull continuation pattern in both bull and bear markets that sometimes is a reversal pattern",
      "zh": "头肩顶：在多头和空头市场中都可作为持续形态（原文表述为 bull continuation pattern），有时也是反转形态。",
      "cat": "pattern",
      "sec": 1,
      "color": "#5a4a7a",
      "custom": false
    },
    {
      "id": "t-63",
      "abbr": "ib",
      "en": "Inside bar, the high of the bar is at or below the high of the prior bar and the low is at or above the low of the prior bar",
      "zh": "内包 K 线（孕线）：该 K 线的高点不高于前一根 K 线的高点，低点不低于前一根 K 线的低点。",
      "cat": "bar",
      "sec": 2,
      "color": "#b0532a",
      "custom": false
    },
    {
      "id": "t-64",
      "abbr": "ii",
      "en": "Consecutive inside bars, Breakout Mode, so both buy and sell signal",
      "zh": "连续两根内包 K 线：处于突破模式，买入和卖出信号皆可。",
      "cat": "bar",
      "sec": 2,
      "color": "#b0532a",
      "custom": false
    },
    {
      "id": "t-65",
      "abbr": "iii",
      "en": "Three inside bars in a row, Breakout Mode, so both buy and sell signal",
      "zh": "连续三根内包 K 线：处于突破模式，买入和卖出信号皆可。",
      "cat": "bar",
      "sec": 2,
      "color": "#b0532a",
      "custom": false
    },
    {
      "id": "t-66",
      "abbr": "ioi",
      "en": "Outside bar surrounded by Inside bars",
      "zh": "内—外—内组合：外包 K 线被前后两根内包 K 线夹住。",
      "cat": "bar",
      "sec": 2,
      "color": "#b0532a",
      "custom": false
    },
    {
      "id": "t-67",
      "abbr": "ioii",
      "en": "Consecutive inside bars after an outside bar, Breakout Mode setup so both buy and sell signal bar",
      "zh": "外包 K 线之后连续出现内包 K 线：突破模式形态，买入和卖出信号 K 线皆可。",
      "cat": "bar",
      "sec": 2,
      "color": "#b0532a",
      "custom": false
    },
    {
      "id": "t-68",
      "abbr": "L",
      "en": "Low or Low of Day",
      "zh": "最低价（Low），或当日最低价。",
      "cat": "level",
      "sec": 2,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-69",
      "abbr": "L1",
      "en": "One legged PullBack in a bear move",
      "zh": "空头行情中的单腿回调。",
      "cat": "entry",
      "sec": 2,
      "color": "#2f5d7c",
      "custom": false
    },
    {
      "id": "t-70",
      "abbr": "L2",
      "en": "Two legged PullBack in a bear move, but it can also be a 2nd reversal down from a rally (variation of a double top)",
      "zh": "空头行情中的两腿回调；也可指自反弹以来的第二次反转向下（双顶的一种变体）。",
      "cat": "entry",
      "sec": 2,
      "color": "#2f5d7c",
      "custom": false
    },
    {
      "id": "t-71",
      "abbr": "L3",
      "en": "Three legged PullBack in a bear move, which usually means a wedge bear flag or a wedge top",
      "zh": "空头行情中的三腿回调，通常意味着楔形空头旗形或楔形顶。",
      "cat": "entry",
      "sec": 2,
      "color": "#2f5d7c",
      "custom": false
    },
    {
      "id": "t-72",
      "abbr": "L4",
      "en": "Low 4 top or bear flag, 4 legged bull channel, often consecutive Low 2 pullbacks",
      "zh": "低 4：顶部或空头旗形，即 4 腿的上涨通道，常见为连续的低 2 回调。",
      "cat": "entry",
      "sec": 2,
      "color": "#2f5d7c",
      "custom": false
    },
    {
      "id": "t-73",
      "abbr": "LH",
      "en": "Lower High",
      "zh": "更低的高点（Lower High）。",
      "cat": "level",
      "sec": 2,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-74",
      "abbr": "LL",
      "en": "Lower Low",
      "zh": "更低的低点（Lower Low）。",
      "cat": "level",
      "sec": 2,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-75",
      "abbr": "LOD",
      "en": "Low of the Day",
      "zh": "当日最低价（Low of the Day）。",
      "cat": "level",
      "sec": 2,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-76",
      "abbr": "LOM",
      "en": "Limit Order Market so easier to make money with limit orders than with stop orders. Bears will probably sell above and many will scale in higher, and bulls will buy below and many will scale in lower. Both expect small moves and will mostly scalp",
      "zh": "限价单市场：用限价单比用停止单更容易赚钱。空头大概率会在上方卖出，许多人越涨越加空；多头会在下方买入，许多人越跌越加多。双方都预期波动幅度有限，大多只做剥头皮。",
      "cat": "range",
      "sec": 2,
      "color": "#8a6a1f",
      "custom": false
    },
    {
      "id": "t-77",
      "abbr": "LOY",
      "en": "Low of Yesterday",
      "zh": "昨日最低价（Low of Yesterday）。",
      "cat": "level",
      "sec": 2,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-78",
      "abbr": "LP",
      "en": "Low Probability so swing only or wait",
      "zh": "低概率：只适合做波段，或者继续等待。",
      "cat": "risk",
      "sec": 2,
      "color": "#4a6b2f",
      "custom": false
    },
    {
      "id": "t-79",
      "abbr": "MA",
      "en": "Moving Average",
      "zh": "移动平均线（Moving Average）。",
      "cat": "gaps",
      "sec": 2,
      "color": "#3b6e6a",
      "custom": false
    },
    {
      "id": "t-80",
      "abbr": "MAG",
      "en": "Moving Average Gap Bar",
      "zh": "均线缺口 K 线（Moving Average Gap Bar）。",
      "cat": "gaps",
      "sec": 2,
      "color": "#3b6e6a",
      "custom": false
    },
    {
      "id": "t-81",
      "abbr": "MDB",
      "en": "Micro Double Bottom",
      "zh": "微型双底（Micro Double Bottom）。",
      "cat": "pattern",
      "sec": 2,
      "color": "#5a4a7a",
      "custom": false
    },
    {
      "id": "t-82",
      "abbr": "MDR",
      "en": "Midday reversal is a reversal in the middle of the day, sometimes exactly at bar 40 or 41, and sometimes leads to opposite trend for rest of day",
      "zh": "午间反转：在交易日中段发生的反转，有时恰好出现在第 40 或 41 根 K 线，有时会导致当日剩余时间走出相反趋势。",
      "cat": "reversal",
      "sec": 2,
      "color": "#7a2e3a",
      "custom": false
    },
    {
      "id": "t-83",
      "abbr": "MDT",
      "en": "Micro Double Top",
      "zh": "微型双顶（Micro Double Top）。",
      "cat": "pattern",
      "sec": 2,
      "color": "#5a4a7a",
      "custom": false
    },
    {
      "id": "t-84",
      "abbr": "MG",
      "en": "Measuring Gap, a gap of any kind that can lead to a measured move (only certain in hindsight)",
      "zh": "测量缺口：可能引发测量移动的任何类型缺口（只有事后才能确认）。",
      "cat": "gaps",
      "sec": 2,
      "color": "#3b6e6a",
      "custom": false
    },
    {
      "id": "t-85",
      "abbr": "MGA",
      "en": "Magnet Above",
      "zh": "上方磁吸位（Magnet Above）。",
      "cat": "level",
      "sec": 2,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-86",
      "abbr": "MGB",
      "en": "Magnet Below",
      "zh": "下方磁吸位（Magnet Below）。",
      "cat": "level",
      "sec": 2,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-87",
      "abbr": "MGN",
      "en": "Magnet",
      "zh": "磁吸位（Magnet）。",
      "cat": "level",
      "sec": 2,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-88",
      "abbr": "MM",
      "en": "Measured Move",
      "zh": "测量移动（Measured Move）。",
      "cat": "level",
      "sec": 2,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-89",
      "abbr": "MP",
      "en": "Midpoint",
      "zh": "中点（Midpoint）。",
      "cat": "level",
      "sec": 2,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-90",
      "abbr": "MRV",
      "en": "Minor Trend Reversal so trading range or pullback more likely than opposite trend",
      "zh": "小趋势反转：更可能演变为交易区间或回调，而非相反趋势。",
      "cat": "reversal",
      "sec": 2,
      "color": "#7a2e3a",
      "custom": false
    },
    {
      "id": "t-91",
      "abbr": "MTR",
      "en": "Major Trend Reversal",
      "zh": "主要趋势反转（Major Trend Reversal）。",
      "cat": "reversal",
      "sec": 2,
      "color": "#7a2e3a",
      "custom": false
    },
    {
      "id": "t-92",
      "abbr": "MW",
      "en": "MicroWedge, a wedge formed by only 3 – 4 bars",
      "zh": "微型楔形：仅由 3–4 根 K 线构成的楔形。",
      "cat": "pattern",
      "sec": 2,
      "color": "#5a4a7a",
      "custom": false
    },
    {
      "id": "t-93",
      "abbr": "NL",
      "en": "NeckLine",
      "zh": "颈线（NeckLine）。",
      "cat": "pattern",
      "sec": 2,
      "color": "#5a4a7a",
      "custom": false
    },
    {
      "id": "t-94",
      "abbr": "NW",
      "en": "Nested Wedge, 3rd leg is smaller wedge",
      "zh": "嵌套楔形：第三腿本身是一个更小的楔形。",
      "cat": "pattern",
      "sec": 2,
      "color": "#5a4a7a",
      "custom": false
    },
    {
      "id": "t-95",
      "abbr": "OB",
      "en": "Outside bar, the high is at or above the high of the prior bar and the low is at or below the low",
      "zh": "外包 K 线：高点不低于前一根 K 线的高点，低点不高于前一根 K 线的低点。",
      "cat": "bar",
      "sec": 3,
      "color": "#b0532a",
      "custom": false
    },
    {
      "id": "t-96",
      "abbr": "OD",
      "en": "Outside down bar, which means its high is at or above the high of the prior bar and its low is at or below the low of the prior bar and its close is below the open",
      "zh": "外包阴线：高点不低于前一根 K 线高点、低点不高于前一根 K 线低点，且收盘价低于开盘价。",
      "cat": "bar",
      "sec": 3,
      "color": "#b0532a",
      "custom": false
    },
    {
      "id": "t-97",
      "abbr": "ODD",
      "en": "Outside Down Day, which means a reversal down from above yesterdays high to below yesterdays low",
      "zh": "外包下跌日：从昨日高点上方反转向下，并一路跌至昨日低点下方。",
      "cat": "range",
      "sec": 3,
      "color": "#8a6a1f",
      "custom": false
    },
    {
      "id": "t-98",
      "abbr": "OO",
      "en": "Consecutive outside bars, Breakout Mode, so both Buy and Sell signal. In a bull trend, it can be top or bull flag. In a bear trend, it can be bottom or bear flag",
      "zh": "连续外包 K 线：处于突破模式，买入和卖出信号皆可。在多头趋势中可能是顶部或多头旗形；在空头趋势中可能是底部或空头旗形。",
      "cat": "bar",
      "sec": 3,
      "color": "#b0532a",
      "custom": false
    },
    {
      "id": "t-99",
      "abbr": "OOD",
      "en": "Open of Day",
      "zh": "当日开盘价（Open of Day）。",
      "cat": "session",
      "sec": 3,
      "color": "#56606a",
      "custom": false
    },
    {
      "id": "t-100",
      "abbr": "ORV",
      "en": "Opening Reversal",
      "zh": "开盘反转（Opening Reversal）。",
      "cat": "reversal",
      "sec": 3,
      "color": "#7a2e3a",
      "custom": false
    },
    {
      "id": "t-101",
      "abbr": "ORVD",
      "en": "Opening Reversal Down",
      "zh": "开盘反转向下（Opening Reversal Down）。",
      "cat": "reversal",
      "sec": 3,
      "color": "#7a2e3a",
      "custom": false
    },
    {
      "id": "t-102",
      "abbr": "ORVU",
      "en": "Opening Reversal Up",
      "zh": "开盘反转向上（Opening Reversal Up）。",
      "cat": "reversal",
      "sec": 3,
      "color": "#7a2e3a",
      "custom": false
    },
    {
      "id": "t-103",
      "abbr": "OU",
      "en": "Outside up bar, which means its high is at or above the high of the prior bar and its low is at or below the low of the prior bar and its close is above the open",
      "zh": "外包阳线：高点不低于前一根 K 线高点、低点不高于前一根 K 线低点，且收盘价高于开盘价。",
      "cat": "bar",
      "sec": 3,
      "color": "#b0532a",
      "custom": false
    },
    {
      "id": "t-104",
      "abbr": "OUD",
      "en": "Outside Up Day, which means a reversal up from below yesterdays low to above yesterdays high",
      "zh": "外包上涨日：从昨日低点下方反转向上，并一路涨至昨日高点上方。",
      "cat": "range",
      "sec": 3,
      "color": "#8a6a1f",
      "custom": false
    },
    {
      "id": "t-105",
      "abbr": "OW",
      "en": "Open of Week",
      "zh": "当周开盘价（Open of Week）。",
      "cat": "session",
      "sec": 3,
      "color": "#56606a",
      "custom": false
    },
    {
      "id": "t-106",
      "abbr": "P",
      "en": "Probability",
      "zh": "概率（Probability）。",
      "cat": "risk",
      "sec": 3,
      "color": "#4a6b2f",
      "custom": false
    },
    {
      "id": "t-107",
      "abbr": "PB",
      "en": "Pullback",
      "zh": "回调（Pullback）。",
      "cat": "entry",
      "sec": 3,
      "color": "#2f5d7c",
      "custom": false
    },
    {
      "id": "t-108",
      "abbr": "PBX",
      "en": "Parabolic Buy Climax",
      "zh": "抛物线式买入高潮（Parabolic Buy Climax）。",
      "cat": "reversal",
      "sec": 3,
      "color": "#7a2e3a",
      "custom": false
    },
    {
      "id": "t-109",
      "abbr": "PH",
      "en": "Possible High of day or swing high, reasonable sell setup. Since it is a reversal trade, it is not high probability so it is a swing setup",
      "zh": "可能的高点（日内高点或摆动高点），是合理的做空形态。由于属于反转型交易，概率并不高，因此按波段交易处理。",
      "cat": "entry",
      "sec": 3,
      "color": "#2f5d7c",
      "custom": false
    },
    {
      "id": "t-110",
      "abbr": "PL",
      "en": "Possible Low of day or swing low, reasonable buy setup. Since it is a reversal trade, it is not high probability so it is a swing setup",
      "zh": "可能的低点（日内低点或摆动低点），是合理的做多形态。由于属于反转型交易，概率并不高，因此按波段交易处理。",
      "cat": "entry",
      "sec": 3,
      "color": "#2f5d7c",
      "custom": false
    },
    {
      "id": "t-111",
      "abbr": "PSX",
      "en": "Parabolic Sell Climax",
      "zh": "抛物线式卖出高潮（Parabolic Sell Climax）。",
      "cat": "reversal",
      "sec": 3,
      "color": "#7a2e3a",
      "custom": false
    },
    {
      "id": "t-112",
      "abbr": "PT",
      "en": "Profit Target",
      "zh": "目标盈利位 / 止盈目标（Profit Target）。",
      "cat": "risk",
      "sec": 3,
      "color": "#4a6b2f",
      "custom": false
    },
    {
      "id": "t-113",
      "abbr": "PTG",
      "en": "Profit Taking",
      "zh": "获利了结（Profit Taking）。",
      "cat": "risk",
      "sec": 3,
      "color": "#4a6b2f",
      "custom": false
    },
    {
      "id": "t-114",
      "abbr": "PW",
      "en": "Parabolic Wedge",
      "zh": "抛物线楔形（Parabolic Wedge）。",
      "cat": "pattern",
      "sec": 3,
      "color": "#5a4a7a",
      "custom": false
    },
    {
      "id": "t-115",
      "abbr": "RB",
      "en": "Reversal Bar",
      "zh": "反转 K 线（Reversal Bar）。",
      "cat": "bar",
      "sec": 3,
      "color": "#b0532a",
      "custom": false
    },
    {
      "id": "t-116",
      "abbr": "REV",
      "en": "Reversal",
      "zh": "反转（Reversal）。",
      "cat": "reversal",
      "sec": 3,
      "color": "#7a2e3a",
      "custom": false
    },
    {
      "id": "t-117",
      "abbr": "REVD",
      "en": "Reversal Down",
      "zh": "反转向下（Reversal Down）。",
      "cat": "reversal",
      "sec": 3,
      "color": "#7a2e3a",
      "custom": false
    },
    {
      "id": "t-118",
      "abbr": "REVU",
      "en": "Reversal Up",
      "zh": "反转向上（Reversal Up）。",
      "cat": "reversal",
      "sec": 3,
      "color": "#7a2e3a",
      "custom": false
    },
    {
      "id": "t-119",
      "abbr": "RR",
      "en": "Risk Reward, or Risk Reward Ratio, most easily thought of as the size of your stop compared to the size of your profit target",
      "zh": "风险回报，或风险回报比：最简单的理解是止损空间与盈利目标空间之比。",
      "cat": "risk",
      "sec": 3,
      "color": "#4a6b2f",
      "custom": false
    },
    {
      "id": "t-120",
      "abbr": "RS",
      "en": "Resistance",
      "zh": "阻力（Resistance）。",
      "cat": "level",
      "sec": 3,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-121",
      "abbr": "S",
      "en": "Sell or Short, depending on context",
      "zh": "卖出或做空（Sell / Short），具体含义视语境而定。",
      "cat": "entry",
      "sec": 4,
      "color": "#2f5d7c",
      "custom": false
    },
    {
      "id": "t-122",
      "abbr": "SA",
      "en": "Sellers Above, or probably sellers at the high of the bar and scaling in higher",
      "zh": "上方有卖方；或指该 K 线高点处可能有卖方，并向上分批加仓。",
      "cat": "entry",
      "sec": 4,
      "color": "#2f5d7c",
      "custom": false
    },
    {
      "id": "t-123",
      "abbr": "SB",
      "en": "Sellers Below or probably sellers at the low of the bar",
      "zh": "下方有卖方；或指该 K 线低点处可能有卖方。",
      "cat": "entry",
      "sec": 4,
      "color": "#2f5d7c",
      "custom": false
    },
    {
      "id": "t-124",
      "abbr": "SBL",
      "en": "Scale in Bulls",
      "zh": "分批加仓的多头（Scale in Bulls）。",
      "cat": "risk",
      "sec": 4,
      "color": "#4a6b2f",
      "custom": false
    },
    {
      "id": "t-125",
      "abbr": "SBR",
      "en": "Scale in Bears",
      "zh": "分批加仓的空头（Scale in Bears）。",
      "cat": "risk",
      "sec": 4,
      "color": "#4a6b2f",
      "custom": false
    },
    {
      "id": "t-126",
      "abbr": "SCB",
      "en": "Spike and Channel Bottom",
      "zh": "高潮—通道底（尖峰与通道底）。",
      "cat": "pattern",
      "sec": 4,
      "color": "#5a4a7a",
      "custom": false
    },
    {
      "id": "t-127",
      "abbr": "SCT",
      "en": "Spike and Channel Top",
      "zh": "高潮—通道顶（尖峰与通道顶）。",
      "cat": "pattern",
      "sec": 4,
      "color": "#5a4a7a",
      "custom": false
    },
    {
      "id": "t-128",
      "abbr": "SH",
      "en": "Swing High",
      "zh": "摆动高点（Swing High）。",
      "cat": "level",
      "sec": 4,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-129",
      "abbr": "SL",
      "en": "Swing Low",
      "zh": "摆动低点（Swing Low）。",
      "cat": "level",
      "sec": 4,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-130",
      "abbr": "SP",
      "en": "Support",
      "zh": "支撑（Support）。",
      "cat": "level",
      "sec": 4,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-131",
      "abbr": "SSB",
      "en": "Sell Signal Bar",
      "zh": "卖出信号 K 线（Sell Signal Bar）。",
      "cat": "bar",
      "sec": 4,
      "color": "#b0532a",
      "custom": false
    },
    {
      "id": "t-132",
      "abbr": "STC",
      "en": "Sell The Close bear trend so traders will sell the close of bear bar closing near its low or sell below bear bar that closes near its low",
      "zh": "收盘卖出（Sell The Close，空头趋势）：交易者会在收于低点附近的阴线收盘时卖出，或在该阴线下方卖出。",
      "cat": "trend",
      "sec": 4,
      "color": "#1c5d4a",
      "custom": false
    },
    {
      "id": "t-133",
      "abbr": "SVT",
      "en": "Sell Vacuum test of support",
      "zh": "卖出真空：对支撑位的测试（Sell Vacuum test of support）。",
      "cat": "breakout",
      "sec": 4,
      "color": "#c8451c",
      "custom": false
    },
    {
      "id": "t-134",
      "abbr": "SX",
      "en": "Sell Climax, one or more big bear bars closing near their lows",
      "zh": "卖出高潮：一根或多根收于低点附近的大阴线。",
      "cat": "reversal",
      "sec": 4,
      "color": "#7a2e3a",
      "custom": false
    },
    {
      "id": "t-135",
      "abbr": "TBTL",
      "en": "Ten Bars, Two Legs correction",
      "zh": "十根 K 线、两腿回调（Ten Bars, Two Legs correction）。",
      "cat": "entry",
      "sec": 4,
      "color": "#2f5d7c",
      "custom": false
    },
    {
      "id": "t-136",
      "abbr": "TE",
      "en": "Traders Equation (need chance of success times the reward greater than chance of loss times the risk)",
      "zh": "交易者方程：成功概率 × 回报 必须大于 失败概率 × 风险。",
      "cat": "risk",
      "sec": 4,
      "color": "#4a6b2f",
      "custom": false
    },
    {
      "id": "t-137",
      "abbr": "TGA",
      "en": "Target Above",
      "zh": "上方目标位（Target Above）。",
      "cat": "level",
      "sec": 4,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-138",
      "abbr": "TGB",
      "en": "Target Below",
      "zh": "下方目标位（Target Below）。",
      "cat": "level",
      "sec": 4,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-139",
      "abbr": "TL",
      "en": "Trendline",
      "zh": "趋势线（Trendline）。",
      "cat": "level",
      "sec": 4,
      "color": "#8c5a10",
      "custom": false
    },
    {
      "id": "t-140",
      "abbr": "TR",
      "en": "Trading Range",
      "zh": "交易区间（Trading Range）。",
      "cat": "range",
      "sec": 4,
      "color": "#8a6a1f",
      "custom": false
    },
    {
      "id": "t-141",
      "abbr": "TRD",
      "en": "Trading Range Day",
      "zh": "交易区间日（Trading Range Day）。",
      "cat": "range",
      "sec": 4,
      "color": "#8a6a1f",
      "custom": false
    },
    {
      "id": "t-142",
      "abbr": "TRES",
      "en": "Trend Resumption",
      "zh": "趋势恢复（Trend Resumption）。",
      "cat": "trend",
      "sec": 4,
      "color": "#1c5d4a",
      "custom": false
    },
    {
      "id": "t-143",
      "abbr": "TRESD",
      "en": "Trend Resumption Down",
      "zh": "趋势恢复（向下）。",
      "cat": "trend",
      "sec": 4,
      "color": "#1c5d4a",
      "custom": false
    },
    {
      "id": "t-144",
      "abbr": "TRESU",
      "en": "Trend Resumption Up",
      "zh": "趋势恢复（向上）。",
      "cat": "trend",
      "sec": 4,
      "color": "#1c5d4a",
      "custom": false
    },
    {
      "id": "t-145",
      "abbr": "TREV",
      "en": "Trend Reversal",
      "zh": "趋势反转（Trend Reversal）。",
      "cat": "reversal",
      "sec": 4,
      "color": "#7a2e3a",
      "custom": false
    },
    {
      "id": "t-146",
      "abbr": "TREVD",
      "en": "Trend Reversal Down",
      "zh": "趋势反转（向下）。",
      "cat": "reversal",
      "sec": 4,
      "color": "#7a2e3a",
      "custom": false
    },
    {
      "id": "t-147",
      "abbr": "TREVU",
      "en": "Trend Reversal Up",
      "zh": "趋势反转（向上）。",
      "cat": "reversal",
      "sec": 4,
      "color": "#7a2e3a",
      "custom": false
    },
    {
      "id": "t-148",
      "abbr": "TRI",
      "en": "Triangle means trading range with 5 or more reversals with either 2 higher lows and 1 lower high or 1 higher low and 2 lower highs. 50% chance breakout up or down, and 50% chance 1st breakout fails, Breakout Mode",
      "zh": "三角形：包含 5 次或以上反转的交易区间——或为 2 个更高的低点加 1 个更低的高点，或为 1 个更高的低点加 2 个更低的高点。向上或向下突破的概率各约 50%，首次突破失败的概率也是 50%，属于突破模式。",
      "cat": "pattern",
      "sec": 4,
      "color": "#5a4a7a",
      "custom": false
    },
    {
      "id": "t-149",
      "abbr": "TRO",
      "en": "Trading Range Open so mostly a limit order market and Breakout Mode. The bulls will look for a double bottom or wedge bottom and then a swing up. The bears want a double top or wedge top and then a swing down",
      "zh": "区间开盘：多数情况下是限价单市场，并处于突破模式。多头会寻找双底或楔形底，然后期待波段上涨；空头则希望出现双顶或楔形顶，然后期待波段下跌。",
      "cat": "range",
      "sec": 4,
      "color": "#8a6a1f",
      "custom": false
    },
    {
      "id": "t-150",
      "abbr": "TTR",
      "en": "Tight Trading Range, limit order market, bad for scalping with stop orders. Most traders should wait",
      "zh": "窄幅交易区间：属于限价单市场，用停止单做剥头皮很不友好，大多数交易者应当等待。",
      "cat": "range",
      "sec": 4,
      "color": "#8a6a1f",
      "custom": false
    },
    {
      "id": "t-151",
      "abbr": "TTRD",
      "en": "Trending Trading Range Day",
      "zh": "趋势性交易区间日（Trending Trading Range Day）。",
      "cat": "range",
      "sec": 4,
      "color": "#8a6a1f",
      "custom": false
    },
    {
      "id": "t-152",
      "abbr": "TTRDD",
      "en": "Trending Trading Range Day down",
      "zh": "趋势性交易区间日（向下）。",
      "cat": "range",
      "sec": 4,
      "color": "#8a6a1f",
      "custom": false
    },
    {
      "id": "t-153",
      "abbr": "TTRDU",
      "en": "Trending Trading Range Day up",
      "zh": "趋势性交易区间日（向上）。",
      "cat": "range",
      "sec": 4,
      "color": "#8a6a1f",
      "custom": false
    },
    {
      "id": "t-154",
      "abbr": "TW",
      "en": "Truncated Wedge",
      "zh": "截断楔形（Truncated Wedge）。",
      "cat": "pattern",
      "sec": 4,
      "color": "#5a4a7a",
      "custom": false
    },
    {
      "id": "t-155",
      "abbr": "W",
      "en": "Wedge or anything similar, like any 3 push pattern",
      "zh": "楔形或任何类似形态，例如任何三推（3 push）形态。",
      "cat": "pattern",
      "sec": 4,
      "color": "#5a4a7a",
      "custom": false
    }
  ],
  "orders": [
    {
      "id": 1,
      "symbol": "ES",
      "type": "SELL STOP",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-22 04:14:57",
      "openPrice": 7469.5,
      "marketPrice": 7504.25,
      "swap": 0,
      "commision": 0,
      "points": 139,
      "profit": 0,
      "sl": 0,
      "tp": 0,
      "decimals": 2,
      "comment": "",
      "magicNumber": 0,
      "closePrice": 7504.25,
      "closeTime": "2026-12-22 06:44:57",
      "orderStatus": "Cancelled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "SELL STOP",
        "未触发"
      ],
      "isGhost": false,
      "confidenceLevel": "Low",
      "screenshots": [],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外"
      ]
    },
    {
      "id": 2,
      "symbol": "ES",
      "type": "BUY",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-22 05:07:29",
      "openPrice": 7479.5,
      "marketPrice": 7476,
      "swap": 0,
      "commision": 0,
      "points": -14,
      "profit": -175,
      "sl": 7476,
      "tp": 0,
      "decimals": 2,
      "comment": "开盘反弹失败，追空被止损",
      "magicNumber": 0,
      "closePrice": 7476,
      "closeTime": "2026-12-22 05:14:53",
      "orderStatus": "Filled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "止损",
        "回调失败"
      ],
      "isGhost": false,
      "confidenceLevel": "Medium",
      "screenshots": [
        "assets/shot-01.svg"
      ],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外"
      ]
    },
    {
      "id": 3,
      "symbol": "ES",
      "type": "SELL",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-22 05:14:58",
      "openPrice": 7476.25,
      "marketPrice": 7476.75,
      "swap": 0,
      "commision": 0,
      "points": -2,
      "profit": -25,
      "sl": 7479.75,
      "tp": 7471.5,
      "decimals": 2,
      "comment": "",
      "magicNumber": 0,
      "closePrice": 7476.75,
      "closeTime": "2026-12-22 05:24:57",
      "orderStatus": "Filled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "H2",
        "逆势"
      ],
      "isGhost": false,
      "confidenceLevel": "Medium",
      "screenshots": [
        "assets/shot-01.svg"
      ],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外"
      ]
    },
    {
      "id": 4,
      "symbol": "ES",
      "type": "BUY",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-22 05:30:00",
      "openPrice": 7477,
      "marketPrice": 7476.25,
      "swap": 0,
      "commision": 0,
      "points": -3,
      "profit": -37.5,
      "sl": 7473,
      "tp": 0,
      "decimals": 2,
      "comment": "区间中部入场，方向不清晰",
      "magicNumber": 0,
      "closePrice": 7476.25,
      "closeTime": "2026-12-22 05:39:59",
      "orderStatus": "Filled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "区间",
        "假突破"
      ],
      "isGhost": false,
      "confidenceLevel": "Medium",
      "screenshots": [
        "assets/shot-02.svg"
      ],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外"
      ]
    },
    {
      "id": 5,
      "symbol": "ES",
      "type": "BUY LIMIT",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-22 06:14:59",
      "openPrice": 7484.25,
      "marketPrice": 7488.5,
      "swap": 0,
      "commision": 0,
      "points": 17,
      "profit": 0,
      "sl": 0,
      "tp": 0,
      "decimals": 2,
      "comment": "",
      "magicNumber": 0,
      "closePrice": 7488.5,
      "closeTime": "2026-12-22 06:54:58",
      "orderStatus": "Cancelled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "BUY LIMIT",
        "错过"
      ],
      "isGhost": false,
      "confidenceLevel": "Low",
      "screenshots": [],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外"
      ]
    },
    {
      "id": 6,
      "symbol": "ES",
      "type": "SELL",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-22 06:49:57",
      "openPrice": 7485.75,
      "marketPrice": 7486,
      "swap": 0,
      "commision": 0,
      "points": -1,
      "profit": -12.5,
      "sl": 0,
      "tp": 0,
      "decimals": 2,
      "comment": "",
      "magicNumber": 0,
      "closePrice": 7486,
      "closeTime": "2026-12-22 06:49:57",
      "orderStatus": "Filled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "快速离场"
      ],
      "isGhost": false,
      "confidenceLevel": "Low",
      "screenshots": [],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外"
      ]
    },
    {
      "id": 7,
      "symbol": "ES",
      "type": "SELL LIMIT",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-22 07:04:59",
      "openPrice": 7486.75,
      "marketPrice": 7482.75,
      "swap": 0,
      "commision": 0,
      "points": -16,
      "profit": 0,
      "sl": 0,
      "tp": 0,
      "decimals": 2,
      "comment": "",
      "magicNumber": 0,
      "closePrice": 7482.75,
      "closeTime": "2026-12-22 07:09:58",
      "orderStatus": "Cancelled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "SELL LIMIT",
        "未触发"
      ],
      "isGhost": false,
      "confidenceLevel": "Low",
      "screenshots": [],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外"
      ]
    },
    {
      "id": 8,
      "symbol": "ES",
      "type": "SELL STOP",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-22 07:24:54",
      "openPrice": 7483.25,
      "marketPrice": 7486.75,
      "swap": 0,
      "commision": 0,
      "points": 14,
      "profit": 0,
      "sl": 7485.5,
      "tp": 7477,
      "decimals": 2,
      "comment": "",
      "magicNumber": 0,
      "closePrice": 7486.75,
      "closeTime": "2026-12-22 07:34:59",
      "orderStatus": "Cancelled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "止损单",
        "未触发"
      ],
      "isGhost": false,
      "confidenceLevel": "Low",
      "screenshots": [],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外"
      ]
    },
    {
      "id": 9,
      "symbol": "ES",
      "type": "SELL",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-22 07:47:54",
      "openPrice": 7486.25,
      "marketPrice": 7482.25,
      "swap": 0,
      "commision": 0,
      "points": 16,
      "profit": 200,
      "sl": 7489.25,
      "tp": 7476,
      "decimals": 2,
      "comment": "H2 做空，趋势加速",
      "magicNumber": 0,
      "closePrice": 7482.25,
      "closeTime": "2026-12-22 08:09:57",
      "orderStatus": "Filled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "H2",
        "强趋势"
      ],
      "isGhost": false,
      "confidenceLevel": "High",
      "screenshots": [
        "assets/shot-02.svg",
        "assets/shot-03.svg"
      ],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外",
        "目标位 ≥ 2R",
        "截图已归档"
      ]
    },
    {
      "id": 11,
      "symbol": "ES",
      "type": "SELL",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-23 11:54:58",
      "openPrice": 7493.75,
      "marketPrice": 7494.5,
      "swap": 0,
      "commision": 0,
      "points": -3,
      "profit": -37.5,
      "sl": 7493.75,
      "tp": 7488.5,
      "decimals": 2,
      "comment": "",
      "magicNumber": 0,
      "closePrice": 7494.5,
      "closeTime": "2026-12-23 12:01:37",
      "orderStatus": "Filled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "止损过近"
      ],
      "isGhost": false,
      "confidenceLevel": "Low",
      "screenshots": [
        "assets/shot-03.svg"
      ],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外"
      ]
    },
    {
      "id": 12,
      "symbol": "ES",
      "type": "SELL",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-23 12:10:47",
      "openPrice": 7495,
      "marketPrice": 7495,
      "swap": 0,
      "commision": 0,
      "points": 0,
      "profit": 0,
      "sl": 7495,
      "tp": 7491.5,
      "decimals": 2,
      "comment": "入场后立刻保本离场",
      "magicNumber": 0,
      "closePrice": 7495,
      "closeTime": "2026-12-23 12:15:42",
      "orderStatus": "Filled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "保本"
      ],
      "isGhost": false,
      "confidenceLevel": "Low",
      "screenshots": [],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外"
      ]
    },
    {
      "id": 13,
      "symbol": "ES",
      "type": "SELL",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-23 12:30:02",
      "openPrice": 7496,
      "marketPrice": 7495.75,
      "swap": 0,
      "commision": 0,
      "points": 1,
      "profit": 12.5,
      "sl": 0,
      "tp": 0,
      "decimals": 2,
      "comment": "",
      "magicNumber": 0,
      "closePrice": 7495.75,
      "closeTime": "2026-12-23 12:34:59",
      "orderStatus": "Filled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "快速离场"
      ],
      "isGhost": false,
      "confidenceLevel": "Medium",
      "screenshots": [],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外"
      ]
    },
    {
      "id": 14,
      "symbol": "ES",
      "type": "SELL",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-23 14:25:13",
      "openPrice": 7502.5,
      "marketPrice": 7504.25,
      "swap": 0,
      "commision": 0,
      "points": -7,
      "profit": -87.5,
      "sl": 7504.25,
      "tp": 0,
      "decimals": 2,
      "comment": "",
      "magicNumber": 0,
      "closePrice": 7504.25,
      "closeTime": "2026-12-23 14:30:00",
      "orderStatus": "Filled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "追空"
      ],
      "isGhost": false,
      "confidenceLevel": "Low",
      "screenshots": [
        "assets/shot-04.svg"
      ],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外"
      ]
    },
    {
      "id": 15,
      "symbol": "ES",
      "type": "BUY",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-23 17:06:26",
      "openPrice": 7520.5,
      "marketPrice": 7514.75,
      "swap": 0,
      "commision": 0,
      "points": -23,
      "profit": -287.5,
      "sl": 7514.75,
      "tp": 0,
      "decimals": 2,
      "comment": "连续第三笔追高，停手",
      "magicNumber": 0,
      "closePrice": 7514.75,
      "closeTime": "2026-12-23 17:14:47",
      "orderStatus": "Filled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "追高",
        "情绪单"
      ],
      "isGhost": false,
      "confidenceLevel": "Low",
      "screenshots": [
        "assets/shot-04.svg"
      ],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外"
      ]
    },
    {
      "id": 17,
      "symbol": "ES",
      "type": "SELL",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-24 18:00:02",
      "openPrice": 7520.25,
      "marketPrice": 7513.25,
      "swap": 0,
      "commision": 0,
      "points": 28,
      "profit": 350,
      "sl": 7527.5,
      "tp": 7509.5,
      "decimals": 2,
      "comment": "强趋势第一次 H1，按计划入场",
      "magicNumber": 0,
      "closePrice": 7513.25,
      "closeTime": "2026-12-24 18:04:59",
      "orderStatus": "Filled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "H1",
        "强趋势"
      ],
      "isGhost": false,
      "confidenceLevel": "High",
      "screenshots": [
        "assets/shot-05.svg"
      ],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外",
        "目标位 ≥ 2R",
        "截图已归档"
      ]
    },
    {
      "id": 18,
      "symbol": "ES",
      "type": "BUY",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-24 18:14:59",
      "openPrice": 7522.75,
      "marketPrice": 7522,
      "swap": 0,
      "commision": 0,
      "points": -3,
      "profit": -37.5,
      "sl": 7522,
      "tp": 7534.5,
      "decimals": 2,
      "comment": "",
      "magicNumber": 0,
      "closePrice": 7522,
      "closeTime": "2026-12-24 18:26:15",
      "orderStatus": "Filled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "止损"
      ],
      "isGhost": false,
      "confidenceLevel": "Medium",
      "screenshots": [
        "assets/shot-02.svg"
      ],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外"
      ]
    },
    {
      "id": 19,
      "symbol": "ES",
      "type": "BUY",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-24 19:04:59",
      "openPrice": 7529.25,
      "marketPrice": 7528.25,
      "swap": 0,
      "commision": 0,
      "points": -4,
      "profit": -50,
      "sl": 7523,
      "tp": 0,
      "decimals": 2,
      "comment": "区间下沿多单，提前离场",
      "magicNumber": 0,
      "closePrice": 7528.25,
      "closeTime": "2026-12-24 19:14:59",
      "orderStatus": "Filled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "区间",
        "提前离场"
      ],
      "isGhost": false,
      "confidenceLevel": "Low",
      "screenshots": [],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外"
      ]
    },
    {
      "id": 20,
      "symbol": "ES",
      "type": "SELL",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-24 19:24:41",
      "openPrice": 7527.25,
      "marketPrice": 7527.75,
      "swap": 0,
      "commision": 0,
      "points": -2,
      "profit": -25,
      "sl": 7531.75,
      "tp": 0,
      "decimals": 2,
      "comment": "",
      "magicNumber": 0,
      "closePrice": 7527.75,
      "closeTime": "2026-12-24 19:34:59",
      "orderStatus": "Filled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "逆势"
      ],
      "isGhost": false,
      "confidenceLevel": "Medium",
      "screenshots": [
        "assets/shot-03.svg"
      ],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外"
      ]
    },
    {
      "id": 21,
      "symbol": "ES",
      "type": "SELL",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-24 19:34:59",
      "openPrice": 7527.5,
      "marketPrice": 7526.25,
      "swap": 0,
      "commision": 0,
      "points": 5,
      "profit": 62.5,
      "sl": 7531.75,
      "tp": 0,
      "decimals": 2,
      "comment": "",
      "magicNumber": 0,
      "closePrice": 7526.25,
      "closeTime": "2026-12-24 19:59:59",
      "orderStatus": "Filled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "快速离场"
      ],
      "isGhost": false,
      "confidenceLevel": "Low",
      "screenshots": [],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外"
      ]
    },
    {
      "id": 22,
      "symbol": "ES",
      "type": "SELL",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-24 20:04:59",
      "openPrice": 7529,
      "marketPrice": 7524,
      "swap": 0,
      "commision": 0,
      "points": 20,
      "profit": 250,
      "sl": 7522.25,
      "tp": 7508,
      "decimals": 2,
      "comment": "趋势恢复，持有到收盘前",
      "magicNumber": 0,
      "closePrice": 7524,
      "closeTime": "2026-12-24 20:48:11",
      "orderStatus": "Filled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "趋势恢复"
      ],
      "isGhost": false,
      "confidenceLevel": "High",
      "screenshots": [
        "assets/shot-03.svg"
      ],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外",
        "目标位 ≥ 2R",
        "截图已归档"
      ]
    },
    {
      "id": 23,
      "symbol": "ES",
      "type": "SELL",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-26 00:34:58",
      "openPrice": 7524.75,
      "marketPrice": 7504,
      "swap": 0,
      "commision": 0,
      "points": 83,
      "profit": 1037.5,
      "sl": 0,
      "tp": 0,
      "decimals": 2,
      "comment": "隔夜持有，等趋势恢复",
      "magicNumber": 0,
      "closePrice": 7504,
      "closeTime": "2026-12-26 02:44:57",
      "orderStatus": "Filled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "波段",
        "耐心"
      ],
      "isGhost": false,
      "confidenceLevel": "High",
      "screenshots": [
        "assets/shot-06.svg"
      ],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外",
        "目标位 ≥ 2R",
        "截图已归档"
      ]
    },
    {
      "id": 24,
      "symbol": "ES",
      "type": "BUY",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-26 09:35:12",
      "openPrice": 7531.25,
      "marketPrice": 7533.75,
      "swap": 0,
      "commision": -2.5,
      "points": 5,
      "profit": 62.5,
      "sl": 7528.5,
      "tp": 7535,
      "decimals": 2,
      "comment": "今日第一笔，按计划 H2",
      "magicNumber": 0,
      "closePrice": 7533.75,
      "closeTime": "2026-12-26 09:52:40",
      "orderStatus": "Filled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "H2",
        "强趋势"
      ],
      "isGhost": false,
      "confidenceLevel": "High",
      "screenshots": [
        "assets/shot-05.svg"
      ],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认",
        "止损在信号 K 线外",
        "目标位 ≥ 2R",
        "截图已归档"
      ]
    },
    {
      "id": 25,
      "symbol": "ES",
      "type": "SELL",
      "displayUnitLabel": "ticks",
      "lots": 1,
      "lotSize": 50,
      "minDistanceToPrice": 0,
      "openTime": "2026-12-26 10:18:05",
      "openPrice": 7536.5,
      "marketPrice": 7538.25,
      "swap": 0,
      "commision": -2.5,
      "points": -7,
      "profit": -87.5,
      "sl": 7538.25,
      "tp": 7530,
      "decimals": 2,
      "comment": "区间上沿逆势，违反计划",
      "magicNumber": 0,
      "closePrice": 7538.25,
      "closeTime": "2026-12-26 10:41:33",
      "orderStatus": "Filled",
      "openedByEA": false,
      "ea": "",
      "tags": [
        "逆势",
        "区间上沿"
      ],
      "isGhost": false,
      "confidenceLevel": "Low",
      "screenshots": [
        "assets/shot-02.svg"
      ],
      "backadjustment": false,
      "checklist": [
        "趋势方向已确认"
      ]
    }
  ],
  "reviews": [
    {
      "id": "r-2026-12-25",
      "date": "2026-12-25",
      "title": "空仓观察：没有交易也是决策",
      "score": 4,
      "tags": [
        "耐心",
        "空仓"
      ],
      "orderIds": [],
      "screenshots": [],
      "updatedAt": "2026-12-25 20:05",
      "sections": [
        {
          "key": "market",
          "title": "市场背景",
          "body": "圣诞节前最后一个交易日，ES 成交清淡，开盘后 30 分钟只有 12 跳振幅，没有符合模型的入场。"
        },
        {
          "key": "execution",
          "title": "今日执行",
          "body": "全天没有下单，只做了两件事：把 12-24 的 6 笔单逐笔截图归档，重写了强趋势日的检查清单。"
        },
        {
          "key": "mistakes",
          "title": "主要错误",
          "body": "差点在 11:20 因为无聊做一笔区间突破，最后按规则放弃。空仓也是执行的一部分，但需要在复盘里明确记录，避免明天报复性交易。"
        },
        {
          "key": "improve",
          "title": "明日改进",
          "body": "清淡日把观察重点放在开盘前 30 分钟的高低点，不主动找单；连续两天没有 A 级机会，周末只做复盘。"
        }
      ]
    },
    {
      "id": "r-2026-12-24",
      "date": "2026-12-24",
      "title": "趋势给的钱，被三笔小单还回去",
      "score": 3,
      "tags": [
        "提前止盈",
        "区间",
        "按计划"
      ],
      "orderIds": [
        17,
        18,
        19,
        20,
        21,
        22
      ],
      "screenshots": [
        "assets/shot-04.svg",
        "assets/shot-05.svg"
      ],
      "updatedAt": "2026-12-24 23:20",
      "sections": [
        {
          "key": "market",
          "title": "市场背景",
          "body": "ES 下午从 7510 快速拉到 7533，5 分钟连续 6 根阳线，属于强趋势日。计划是只做第一次 H1/H2 回调多单，或等趋势恢复后的空单。"
        },
        {
          "key": "execution",
          "title": "今日执行",
          "body": "18:00 的 SELL 拿到 28 跳（+350），是全天最好的一笔；但 18:14 追多、19:04 和 19:24 两笔区间中部多单连亏 3 笔，共 -112.5；19:34 和 20:04 两笔空单拿回 312.5。全天净赚 550。"
        },
        {
          "key": "mistakes",
          "title": "主要错误",
          "body": "强趋势里反手做多，18:14 的 BUY 追在阳线收盘，止损只有 3 跳；19:04 的多单同样是区间中部入场。盈利单没有提前止盈的问题，真正的问题是乱做。"
        },
        {
          "key": "improve",
          "title": "明日改进",
          "body": "强趋势只做顺势回调；18:00 之后不再做多；每笔单先写下入场理由再点下单；区间中部一律不碰。"
        }
      ]
    },
    {
      "id": "r-2026-12-23",
      "date": "2026-12-23",
      "title": "方向对了，单子做反了",
      "score": 4,
      "tags": [
        "按计划",
        "止损过近"
      ],
      "orderIds": [
        11,
        12,
        13,
        14,
        15
      ],
      "screenshots": [
        "assets/shot-03.svg"
      ],
      "updatedAt": "2026-12-23 21:55",
      "sections": [
        {
          "key": "market",
          "title": "市场背景",
          "body": "ES 开盘后沿均线上行，11:00 后进入 7490–7500 的窄幅区间。我的计划是等 H2 回调做多，目标前高。"
        },
        {
          "key": "execution",
          "title": "今日执行",
          "body": "11:54 的 SELL 是逆势单，亏 3 跳；12:30 的 SELL 拿到 1 跳就离场；14:25 又逆势空了一笔，亏 7 跳。17:06 看到大阳线后追多，止损 23 跳，单笔亏 287.5。全天 5 笔，净亏 400。"
        },
        {
          "key": "mistakes",
          "title": "主要错误",
          "body": "方向判断对了，但 4 笔空单全是逆势；17:06 的追高是当天最大的一笔亏损，止损远大于信号 K 线高度。"
        },
        {
          "key": "improve",
          "title": "明日改进",
          "body": "把「只做计划方向」写在屏幕便签上；强趋势日不在第三根大阳线后追多；单笔止损不超过 8 跳，超过就放弃这笔机会。"
        }
      ]
    },
    {
      "id": "r-2026-12-22",
      "date": "2026-12-22",
      "title": "先手太多，被区间来回打",
      "score": 3,
      "tags": [
        "过度交易",
        "止损过近"
      ],
      "orderIds": [
        1,
        2,
        3,
        4,
        5,
        6,
        7,
        8,
        9
      ],
      "screenshots": [
        "assets/shot-01.svg",
        "assets/shot-02.svg"
      ],
      "updatedAt": "2026-12-22 22:40",
      "sections": [
        {
          "key": "market",
          "title": "市场背景",
          "body": "ES 开盘在前日区间下沿 7470–7490 之间震荡，5 分钟均线走平，早盘没有明确方向。开盘前计划只做区间边缘的第二次入场，实际执行却把第一次突破也当成信号。"
        },
        {
          "key": "execution",
          "title": "今日执行",
          "body": "04:14 挂 SELL STOP 未触发，随后连续做了 3 笔 BUY，其中两笔在区间中部入场，止损放在 4 跳以内，被正常回撤扫掉。全天 9 笔，只有 07:47 的 SELL 拿到 16 跳。"
        },
        {
          "key": "mistakes",
          "title": "主要错误",
          "body": "一是把区间中部当趋势起点；二是止损过近，给市场留的空间小于信号 K 线高度；三是一天内连续补单，情绪被前一笔亏损带着走。"
        },
        {
          "key": "improve",
          "title": "明日改进",
          "body": "只做两类单：区间边缘的 H2/L2，或强趋势第一次回调。止损至少放在信号 K 线外 2 跳；单日最多 4 笔，连续两笔亏损后停手 30 分钟。"
        }
      ]
    },
    {
      "id": "r-2026-12-19",
      "date": "2026-12-19",
      "title": "只做一笔，把利润拿完",
      "score": 5,
      "tags": [
        "H2",
        "按计划"
      ],
      "orderIds": [],
      "screenshots": [
        "assets/shot-02.svg"
      ],
      "updatedAt": "2026-12-19 22:10",
      "sections": [
        {
          "key": "market",
          "title": "市场背景",
          "body": "周五趋势日，ES 开盘后形成双底，10:05 出现 H2 回调。均线向上，前高在 7498 附近。"
        },
        {
          "key": "execution",
          "title": "今日执行",
          "body": "按计划在 H2 收盘后入场，止损放在信号 K 线外 2 跳，目标前高，持有 40 分钟拿到 22 跳。全天只做这一笔。"
        },
        {
          "key": "mistakes",
          "title": "主要错误",
          "body": "没有明显错误；唯一可以改进的是入场后前 10 分钟一直盯盘，差点手动平仓。"
        },
        {
          "key": "improve",
          "title": "明日改进",
          "body": "把「入场后设置提醒，不盯 1 分钟图」写进清单；目标位到达前不做主观判断。"
        }
      ]
    }
  ],
  "shotMeta": [
    {
      "path": "assets/shot-01.svg",
      "title": "ES 5 分钟 · H2 回调做多",
      "note": "2026-12-22 09:35 · 入场、止损与目标位标注"
    },
    {
      "path": "assets/shot-02.svg",
      "title": "ES 5 分钟 · 区间下沿假突破",
      "note": "2026-12-22 11:20 · FT 后反手做空"
    },
    {
      "path": "assets/shot-03.svg",
      "title": "ES 5 分钟 · 强趋势 H1",
      "note": "2026-12-23 13:05 · 均线之上只做多"
    },
    {
      "path": "assets/shot-04.svg",
      "title": "ES 5 分钟 · 追高被套",
      "note": "2026-12-24 17:05 · 第三根大阳线后追多"
    },
    {
      "path": "assets/shot-05.svg",
      "title": "ES 5 分钟 · 趋势恢复",
      "note": "2026-12-24 18:00 · TR 后的 H2 入场"
    },
    {
      "path": "assets/shot-06.svg",
      "title": "ES 5 分钟 · 隔夜波段空",
      "note": "2026-12-26 00:35 · Globex 持有至 02:44"
    }
  ],
  "account": {
    "name": "复盘账户 · ES 日内",
    "initial": 10000,
    "currency": "USD"
  }
};
