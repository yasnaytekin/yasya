-- Yasya: Letterboxd tabloları
CREATE TABLE IF NOT EXISTS lb_films (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tmdb_id TEXT
);
CREATE TABLE IF NOT EXISTS lb_ratings (        -- izlenen filmler (films sayfası)
  user TEXT NOT NULL,                          -- 'asya' | 'yasin'
  slug TEXT NOT NULL REFERENCES lb_films(slug),
  rating REAL,                                 -- 0.5..5, NULL = puansız
  liked INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user, slug)
);
CREATE TABLE IF NOT EXISTS lb_diary (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  slug TEXT NOT NULL REFERENCES lb_films(slug),
  watched_date TEXT,
  rating REAL,
  liked INTEGER NOT NULL DEFAULT 0,
  rewatch INTEGER NOT NULL DEFAULT 0,
  has_review INTEGER NOT NULL DEFAULT 0,
  UNIQUE (user, slug, watched_date)
);
CREATE TABLE IF NOT EXISTS lb_watchlist (
  user TEXT NOT NULL,
  slug TEXT NOT NULL REFERENCES lb_films(slug),
  PRIMARY KEY (user, slug)
);
CREATE TABLE IF NOT EXISTS lb_reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user TEXT NOT NULL,
  slug TEXT NOT NULL REFERENCES lb_films(slug),
  review_date TEXT,
  rating REAL,
  text TEXT,
  UNIQUE (user, slug, review_date)
);
CREATE INDEX IF NOT EXISTS idx_diary_date ON lb_diary(watched_date);

-- Hazır görünümler
CREATE VIEW IF NOT EXISTS v_common_films AS
  SELECT f.slug, f.name, a.rating AS asya, y.rating AS yasin,
         ABS(a.rating - y.rating) AS diff
  FROM lb_ratings a JOIN lb_ratings y ON a.slug = y.slug AND y.user = 'yasin'
  JOIN lb_films f ON f.slug = a.slug
  WHERE a.user = 'asya';
CREATE VIEW IF NOT EXISTS v_watched_together AS
  SELECT a.slug, f.name, a.watched_date, a.rating AS asya, y.rating AS yasin
  FROM lb_diary a JOIN lb_diary y
    ON a.slug = y.slug AND a.watched_date = y.watched_date AND y.user = 'yasin'
  JOIN lb_films f ON f.slug = a.slug
  WHERE a.user = 'asya';

-- Film detayları (Letterboxd /film/<slug>/json/ verisinden, API yok)
CREATE TABLE IF NOT EXISTS lb_film_meta (
  slug TEXT PRIMARY KEY,
  year INTEGER,
  runtime INTEGER,          -- dakika
  poster_url TEXT,          -- a.ltrbxd.com afiş (230px)
  directors TEXT            -- virgülle ayrılmış
);
-- Havuzu büyüten resmi listeler (top500, most_fans, horror250, crime250)
CREATE TABLE IF NOT EXISTS lb_list_items (
  list TEXT NOT NULL,
  slug TEXT NOT NULL,
  position INTEGER,
  PRIMARY KEY (list, slug)
);
