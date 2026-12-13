-- Yasya: kedi profilleri (ayarlar ekranından)
CREATE TABLE IF NOT EXISTS cat_profiles (
  user TEXT PRIMARY KEY,               -- 'asya' | 'yasin'
  fur TEXT NOT NULL,
  eyes TEXT,
  outfit TEXT NOT NULL DEFAULT 'yok',
  hat TEXT NOT NULL DEFAULT 'yok',
  face TEXT NOT NULL DEFAULT 'yok',
  neck TEXT NOT NULL DEFAULT 'yok',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- Anlık durum: sunucu olaylara göre (film gecesi, final, uyku...) seçer
CREATE TABLE IF NOT EXISTS cat_state (
  user TEXT PRIMARY KEY,
  scene TEXT NOT NULL DEFAULT 'normal',
  until TEXT,                          -- bu saatten sonra 'normal'e döner
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
INSERT OR IGNORE INTO cat_profiles (user, fur, eyes, outfit) VALUES
  ('asya', 'smokin', 'sariyesil', 'misir_kazak'),
  ('yasin', 'sarman', 'kehribar', 'film_kapusonlu');
