-- Uygulama içi etkinlik: hangi ekranda ne kadar kalındı, uygulama açılış/kapanışları, dokunuşlar
CREATE TABLE IF NOT EXISTS activity_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  platform TEXT,             -- ios | android
  kind TEXT NOT NULL,        -- screen | session | tap | widget
  name TEXT,                 -- ekran ya da düğme adı
  ms INTEGER,                -- süre (ekran / oturum)
  meta TEXT,                 -- JSON
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_activity ON activity_log(user, kind, at);
