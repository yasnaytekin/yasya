-- Yasya film widget'ları için görünümler

-- 1) "Senin listende, X izlemiş": birinin watchlist'i ∩ diğerinin izledikleri
CREATE VIEW IF NOT EXISTS v_watchlist_crossover AS
  SELECT w.user AS owner,                 -- widget'ı gören kişi (listenin sahibi)
         r.user AS seen_by,
         w.slug, f.name, m.poster_url, r.rating, r.liked
  FROM lb_watchlist w
  JOIN lb_ratings r ON r.slug = w.slug AND r.user <> w.user
  JOIN lb_films f ON f.slug = w.slug
  LEFT JOIN lb_film_meta m ON m.slug = w.slug;

-- 2) "Son film gecesi": aynı gün ikinizin de logladığı en son film
CREATE VIEW IF NOT EXISTS v_last_film_night AS
  SELECT t.*, m.poster_url FROM v_watched_together t
  LEFT JOIN lb_film_meta m ON m.slug = t.slug
  ORDER BY t.watched_date DESC LIMIT 1;

-- 3) "Bu akşam ne izlesek?" havuzu (ikinizin de izlemediği ya da biriniz çok sevmiş)
CREATE VIEW IF NOT EXISTS v_tonight_pool AS
  WITH seen_a AS (SELECT slug FROM lb_ratings WHERE user = 'asya'),
       seen_y AS (SELECT slug FROM lb_ratings WHERE user = 'yasin'),
       src AS (
         SELECT slug, 'asya_sevdi'  AS reason, rating AS score FROM lb_ratings
           WHERE user = 'asya'  AND rating >= 4 AND slug NOT IN (SELECT slug FROM seen_y)
         UNION ALL
         SELECT slug, 'yasin_sevdi', rating FROM lb_ratings
           WHERE user = 'yasin' AND rating >= 4 AND slug NOT IN (SELECT slug FROM seen_a)
         UNION ALL
         SELECT slug, 'watchlist_' || user, 4 FROM lb_watchlist
           WHERE slug NOT IN (SELECT slug FROM seen_a) AND slug NOT IN (SELECT slug FROM seen_y)
         UNION ALL
         SELECT slug, list, 3.5 FROM lb_list_items
           WHERE slug NOT IN (SELECT slug FROM seen_a) AND slug NOT IN (SELECT slug FROM seen_y)
       )
  SELECT s.slug, f.name, m.poster_url, m.runtime, m.year,
         GROUP_CONCAT(DISTINCT s.reason) AS reasons, MAX(s.score) AS score
  FROM src s JOIN lb_films f ON f.slug = s.slug
  LEFT JOIN lb_film_meta m ON m.slug = s.slug
  GROUP BY s.slug;

-- 4) 2026 obez kedi yarışı: her diary kaydı = 1 mama
CREATE VIEW IF NOT EXISTS v_cat_race_2026 AS
  SELECT user,
         COUNT(*) AS films,
         SUM(rewatch) AS rewatches,
         MAX(watched_date) AS last_watch,
         CASE WHEN COUNT(*) >= 250 THEN 'somun'
              WHEN COUNT(*) >= 150 THEN 'top'
              WHEN COUNT(*) >= 75  THEN 'tombik'
              WHEN COUNT(*) >= 25  THEN 'tosun'
              ELSE 'yavru' END AS cat_level
  FROM lb_diary
  WHERE watched_date BETWEEN '2026-01-01' AND '2026-12-31'
  GROUP BY user;
