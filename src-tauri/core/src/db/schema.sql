-- Review Desk Schema v1（与 technical-design.md §3.3 一致）
-- 所有日期时间以本地时间文本存储：YYYY-MM-DD HH:MM:SS；date 为 YYYY-MM-DD。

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
