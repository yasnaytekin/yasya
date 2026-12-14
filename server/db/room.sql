-- Mısır'ın odası: pati ile alınan eşyalar
CREATE TABLE IF NOT EXISTS room_items (
  key TEXT PRIMARY KEY,
  bought_by TEXT,
  bought_at TEXT NOT NULL
);
