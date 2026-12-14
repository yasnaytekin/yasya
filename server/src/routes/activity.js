// Etkinlik kaydı ve özeti: ekran süreleri, oturumlar, giden bildirimler, konum geçmişi
const { add, raw } = require('../http');
const { q, q1, run, iso, daysAgo, USERS, logEvent } = require('../core');
const { districtOf } = require('../geo');

const KINDS = new Set(['screen', 'session', 'tap', 'widget', 'open']);

// Gövde: { platform, events: [{ kind, name, ms?, meta?, at? }] }  (uygulama biriktirip toplu yollar)
add('POST', '/activity', ({ user, body }) => {
  logEvent(user, 'activity', null);   // "son görülme" için
  const list = Array.isArray(body.events) ? body.events.slice(0, 300) : [];
  const platform = ['ios', 'android'].includes(body.platform) ? body.platform : null;
  let n = 0;
  for (const e of list) {
    if (!KINDS.has(e.kind)) continue;
    const at = typeof e.at === 'string' && !isNaN(Date.parse(e.at)) ? new Date(e.at).toISOString() : iso();
    const ms = e.ms == null ? null : Math.max(0, Math.min(24 * 3600e3, Math.round(+e.ms) || 0));
    run('INSERT INTO activity_log (user, platform, kind, name, ms, meta, at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      user, platform, e.kind, e.name == null ? null : String(e.name).slice(0, 60), ms, e.meta == null ? null : JSON.stringify(e.meta).slice(0, 1000), at);
    n++;
  }
  return { ok: true, saved: n };
});

// Özet: /activity/summary?days=7
add('GET', '/activity/summary', ({ query }) => {
  const days = Math.min(365, +query.days || 7), since = daysAgo(days) + 'T00:00:00';
  const out = {};
  for (const u of USERS) {
    const screens = q(`SELECT name, COUNT(*) visits, SUM(ms) ms FROM activity_log WHERE user = ? AND kind = 'screen' AND at > ? GROUP BY name ORDER BY ms DESC`, u, since);
    const sessions = q1(`SELECT COUNT(*) n, SUM(ms) ms FROM activity_log WHERE user = ? AND kind = 'session' AND at > ?`, u, since);
    const taps = q(`SELECT name, COUNT(*) n FROM activity_log WHERE user = ? AND kind = 'tap' AND at > ? GROUP BY name ORDER BY n DESC LIMIT 15`, u, since);
    const pushes = q(`SELECT data FROM events WHERE user = ? AND type IN ('push', 'push_dry_run') AND at > ?`, u, since).map(r => { try { return JSON.parse(r.data); } catch { return {}; } });
    const shown = pushes.filter(p => p.title);
    const byType = {};
    for (const p of shown) { const t = p.data?.type || 'diğer'; byType[t] = (byType[t] || 0) + 1; }
    const pokes = q(`SELECT kind, COUNT(*) n FROM pokes WHERE from_user = ? AND created_at > ? GROUP BY kind`, u, since);
    // konum geçmişi: ilçe başına nokta sayısı ve kabaca geçirilen süre (ardışık noktalar arası, en çok 2 saat)
    const pts = q(`SELECT lat, lng, at FROM location_history WHERE user = ? AND at > ? ORDER BY at`, u, since);
    const districts = {};
    for (let i = 0; i < pts.length; i++) {
      const d = districtOf(pts[i].lat, pts[i].lng);
      const next = pts[i + 1] ? Date.parse(pts[i + 1].at) : Date.now();
      const mins = Math.min(120, Math.max(0, (next - Date.parse(pts[i].at)) / 60000));
      districts[d] ||= { points: 0, minutes: 0 }; districts[d].points++; districts[d].minutes += mins;
    }
    out[u] = {
      sessions: { count: sessions.n, minutes: Math.round((sessions.ms || 0) / 60000) },
      screens: screens.map(s => ({ name: s.name, visits: s.visits, minutes: Math.round((s.ms || 0) / 6000) / 10 })),
      taps,
      notifications: { sent: shown.length, silent: pushes.length - shown.length, byType },
      pokesSent: Object.fromEntries(pokes.map(p => [p.kind, p.n])),
      locations: { points: pts.length, districts: Object.entries(districts).sort((a, b) => b[1].minutes - a[1].minutes).map(([name, v]) => ({ name, points: v.points, hours: Math.round(v.minutes / 6) / 10 })) },
    };
  }
  return { days, users: out };
});

// Android APK indirme: manifambirds.com.tr/yasya/indir → GitHub'daki son derleme
add('GET', '/indir', () => raw('', { Location: 'https://github.com/yasnaytekin/yasya/releases/download/android-latest/Yasya.apk' }, 302), { auth: false });

// Bildirim teşhisi: kayıtlı cihazlar ve son gönderimlerin sonuçları (başlıksız, token'sız)
add('GET', '/debug/push', () => {
  const { apnsReady, fcmReady } = require('../push');
  const devices = q('SELECT user, kind, env, updated_at FROM devices ORDER BY updated_at DESC');
  const last = q(`SELECT user, type, data, at FROM events WHERE type IN ('push', 'push_dry_run') ORDER BY id DESC LIMIT 15`).map(r => {
    let d = {}; try { d = JSON.parse(r.data); } catch {}
    return { user: r.user, at: r.at, dry: r.type === 'push_dry_run', titled: !!d.title, results: (d.results || []).map(x => ({ kind: x.kind, ok: x.ok, status: x.status, reason: x.reason, dryRun: x.dryRun })) };
  });
  return { apns: apnsReady(), fcm: fcmReady(), devices, last };
}, { auth: false });
