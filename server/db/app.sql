-- Yasya uygulama tabloları (film tabloları letterboxd.sql'de)

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,                 -- 'asya' | 'yasin'
  name TEXT NOT NULL,
  pair_code TEXT,                      -- tek seferlik eşleştirme kodu
  token_hash TEXT,                     -- sha256(token)
  quiet_on INTEGER NOT NULL DEFAULT 0, -- sessiz saatler açık mı
  quiet_start TEXT NOT NULL DEFAULT '00:30',
  quiet_end TEXT NOT NULL DEFAULT '08:30',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT OR IGNORE INTO users (id, name) VALUES ('asya', 'Asya'), ('yasin', 'Yasin');

-- Push adresleri: apns (bildirim), apns_widget (WidgetKit push), fcm (Android)
CREATE TABLE IF NOT EXISTS devices (
  token TEXT PRIMARY KEY,
  user TEXT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK (kind IN ('apns', 'apns_widget', 'fcm')),
  env TEXT NOT NULL DEFAULT 'production', -- apns: production | sandbox
  updated_at TEXT NOT NULL
);

-- Dürtmeler
CREATE TABLE IF NOT EXISTS pokes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  from_user TEXT NOT NULL,
  to_user TEXT NOT NULL,
  kind TEXT NOT NULL,
  held INTEGER NOT NULL DEFAULT 0,     -- sessiz saatte geldi, sabah özetlenecek
  created_at TEXT NOT NULL,
  seen_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_pokes_to ON pokes(to_user, created_at);

-- Yemek / sipariş kayıtları
CREATE TABLE IF NOT EXISTS food_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  kind TEXT NOT NULL,
  place TEXT,
  amount REAL,                         -- TL, isteğe bağlı
  note TEXT,
  day TEXT NOT NULL,                   -- İstanbul tarihi YYYY-MM-DD
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_food_day ON food_logs(user, day);

-- Günlük adımlar (telefon günün toplamını gönderir)
CREATE TABLE IF NOT EXISTS steps_daily (
  user TEXT NOT NULL,
  day TEXT NOT NULL,
  steps INTEGER NOT NULL,
  source TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user, day)
);

-- Son konum + gizleme / canlı mod
CREATE TABLE IF NOT EXISTS locations (
  user TEXT PRIMARY KEY,
  lat REAL, lng REAL, accuracy REAL,
  district TEXT,
  updated_at TEXT,
  hidden_until TEXT,
  live_until TEXT
);
CREATE TABLE IF NOT EXISTS location_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  lat REAL NOT NULL, lng REAL NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_lochist ON location_history(user, at);

-- Birlikte bulunulan yerler (otomatik)
CREATE TABLE IF NOT EXISTS visits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lat REAL NOT NULL, lng REAL NOT NULL,
  district TEXT,
  name TEXT,
  place_id INTEGER,
  started_at TEXT NOT NULL,
  last_seen TEXT NOT NULL,
  confirmed INTEGER NOT NULL DEFAULT 0
);

-- "Buraya gidelim" pinleri
CREATE TABLE IF NOT EXISTS places (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_by TEXT NOT NULL,
  name TEXT NOT NULL,
  lat REAL NOT NULL, lng REAL NOT NULL,
  district TEXT,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'gidilecek' CHECK (status IN ('gidilecek', 'gittik', 'begenmedik')),
  created_at TEXT NOT NULL,
  visited_at TEXT
);

-- Ortak yavru (tek satır, ölmez)
CREATE TABLE IF NOT EXISTS pet (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  fur TEXT NOT NULL,
  eyes TEXT,
  hunger REAL NOT NULL,                -- 100 = tok
  happiness REAL NOT NULL,
  energy REAL NOT NULL,
  updated_at TEXT NOT NULL
);
INSERT OR IGNORE INTO pet (id, name, fur, eyes, hunger, happiness, energy, updated_at)
  VALUES (1, 'Rıfkıcan', 'kaplumbaga', 'heterokrom', 80, 80, 80, strftime('%Y-%m-%dT%H:%M:%fZ','now'));
CREATE TABLE IF NOT EXISTS pet_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT,
  action TEXT NOT NULL,
  at TEXT NOT NULL
);

-- Sınavlar (final haftası durumu için)
CREATE TABLE IF NOT EXISTS exams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  title TEXT NOT NULL,
  at TEXT NOT NULL                     -- ISO tarih-saat
);

-- Genel olay günlüğü (aktivite, dry-run push vs.)
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT,
  type TEXT NOT NULL,
  data TEXT,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events ON events(user, type, at);
