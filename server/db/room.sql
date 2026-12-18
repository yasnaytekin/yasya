-- Mısır'ın odası: pati ile alınan eşyalar
CREATE TABLE IF NOT EXISTS room_items (
  key TEXT PRIMARY KEY,
  bought_by TEXT,
  bought_at TEXT NOT NULL
);

-- Odanın duvar ve zemin teması
CREATE TABLE IF NOT EXISTS room_style (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  wall TEXT,
  floor TEXT
);
