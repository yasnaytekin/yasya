-- Günün fotoğrafı: kişi başı günde bir (yenisi eskisinin yerine geçer)
CREATE TABLE IF NOT EXISTS daily_photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  day TEXT NOT NULL,                    -- YYYY-MM-DD (İstanbul)
  file TEXT NOT NULL,                   -- data/photos altındaki dosya adı
  caption TEXT,
  width INTEGER, height INTEGER,
  created_at TEXT NOT NULL,
  UNIQUE (user, day)
);

-- Semt pasaportu: 39 ilçe, buluşulan her yeni ilçe damgalanır
CREATE TABLE IF NOT EXISTS district_stamps (
  district TEXT PRIMARY KEY,
  first_day TEXT NOT NULL,
  note TEXT,                            -- "İlk randevu", "Taksim" gibi
  visit_id INTEGER,
  source TEXT NOT NULL DEFAULT 'auto'   -- auto | manual
);

-- Film kulübü: her hafta sırayla biri seçer
CREATE TABLE IF NOT EXISTS club_picks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  week TEXT NOT NULL UNIQUE,            -- haftanın pazartesisi
  picker TEXT NOT NULL,
  slug TEXT,
  title TEXT NOT NULL,
  year INTEGER,
  poster_url TEXT,
  note TEXT,                            -- seçenin "neden bu film" notu
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS club_ratings (
  pick_id INTEGER NOT NULL REFERENCES club_picks(id) ON DELETE CASCADE,
  user TEXT NOT NULL,
  rating REAL NOT NULL CHECK (rating BETWEEN 0.5 AND 5),
  review TEXT,
  cried INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  PRIMARY KEY (pick_id, user)
);

-- Başlangıç damgaları (bir kez)
INSERT OR IGNORE INTO district_stamps (district, first_day, note, source) VALUES
  ('Kadıköy', '2026-10-21', 'İlk randevu', 'manual'),
  ('Beşiktaş', '2026-10-21', 'Çarşı', 'manual'),
  ('Beyoğlu', '2026-10-21', 'Taksim', 'manual');

-- Haber ver: "uyuyorum", "okula gidiyorum" gibi kısa durumlar (+ o anki semt)
CREATE TABLE IF NOT EXISTS statuses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  kind TEXT NOT NULL,
  text TEXT,
  district TEXT,
  lat REAL, lng REAL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_statuses_user ON statuses(user, id);

-- Anlık fotoğraflar: günün ilk fotoğrafından sonra atılanlar (sınırsız)
CREATE TABLE IF NOT EXISTS photo_moments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  day TEXT NOT NULL,
  file TEXT NOT NULL,
  caption TEXT,
  width INTEGER, height INTEGER,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_moments_day ON photo_moments(day, user);

-- Salon: ikisinin ortak koltuğu ve arka planı (tek satır)
CREATE TABLE IF NOT EXISTS home_style (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  sofa TEXT NOT NULL DEFAULT 'kadife',
  bg TEXT NOT NULL DEFAULT 'salon',
  updated_by TEXT,
  updated_at TEXT
);
INSERT OR IGNORE INTO home_style (id) VALUES (1);

-- Fotoğraflara tepki: emoji ya da kedili GIF (kind: daily | moment)
CREATE TABLE IF NOT EXISTS photo_reactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  photo_id INTEGER NOT NULL,
  user TEXT NOT NULL,
  emoji TEXT,
  gif TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reactions_photo ON photo_reactions(kind, photo_id);

-- Su: her kayıt bir bardak (250 ml); günlük hedef 8 bardak
CREATE TABLE IF NOT EXISTS water_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  day TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_water_day ON water_logs(user, day);

-- Pil: her telefonun son bildirdiği pil durumu
CREATE TABLE IF NOT EXISTS battery (
  user TEXT PRIMARY KEY,
  level INTEGER NOT NULL,
  charging INTEGER NOT NULL DEFAULT 0,
  low_notified INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
