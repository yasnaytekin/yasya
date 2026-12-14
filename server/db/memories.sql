-- Anı kutusu: yere bağlı fotoğraflar
CREATE TABLE IF NOT EXISTS memories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT,
  file TEXT NOT NULL,
  title TEXT,
  note TEXT,
  day TEXT,
  district TEXT,
  lat REAL, lng REAL,
  place_id INTEGER,
  width INTEGER, height INTEGER,
  seed TEXT UNIQUE,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mem_district ON memories(district);
