// Push: APNs (iOS bildirim + WidgetKit push) ve FCM HTTP v1 (Android)
// Kimlik dosyaları yoksa ya da PUSH_DRY_RUN=1 ise gönderim yapılmaz, events tablosuna yazılır.
const fs = require('node:fs');
const http2 = require('node:http2');
const crypto = require('node:crypto');
const { config, q, run, iso, logEvent, hourOf, hhmmOf } = require('./core');

const b64u = b => Buffer.from(b).toString('base64url');

// ------------------------------------------------------------------ APNs
let apnsJwt = null, apnsJwtAt = 0;
function apnsReady() {
  const a = config.apns;
  return !config.pushDryRun && a.keyId && a.teamId && a.bundleId && a.keyPath && fs.existsSync(a.keyPath);
}
function apnsToken() {
  if (apnsJwt && Date.now() - apnsJwtAt < 45 * 60 * 1000) return apnsJwt;
  const head = b64u(JSON.stringify({ alg: 'ES256', kid: config.apns.keyId }));
  const body = b64u(JSON.stringify({ iss: config.apns.teamId, iat: Math.floor(Date.now() / 1000) }));
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key: fs.readFileSync(config.apns.keyPath), dsaEncoding: 'ieee-p1363' });
  apnsJwt = `${head}.${body}.${b64u(sig)}`; apnsJwtAt = Date.now();
  return apnsJwt;
}
function apnsSend(device, payload, { type = 'alert', priority = 10 } = {}) {
  const host = device.env === 'sandbox' ? 'https://api.sandbox.push.apple.com' : 'https://api.push.apple.com';
  const topic = type === 'widgets' ? `${config.apns.bundleId}.push-type.widgets` : config.apns.bundleId;
  return new Promise(resolve => {
    const client = http2.connect(host);
    client.on('error', e => resolve({ ok: false, status: 0, reason: e.message }));
    const req = client.request({
      ':method': 'POST', ':path': `/3/device/${device.token}`,
      authorization: `bearer ${apnsToken()}`, 'apns-topic': topic, 'apns-push-type': type,
      'apns-priority': String(type === 'alert' ? priority : 5), 'content-type': 'application/json',
    });
    let status = 0, data = '';
    req.on('response', h => { status = h[':status']; });
    req.on('data', c => { data += c; });
    req.on('end', () => { client.close(); let reason = ''; try { reason = JSON.parse(data).reason; } catch {} resolve({ ok: status === 200, status, reason }); });
    req.on('error', e => { client.close(); resolve({ ok: false, status: 0, reason: e.message }); });
    req.end(JSON.stringify(payload));
  });
}

// ------------------------------------------------------------------ FCM
let fcmSa = null, fcmTok = null, fcmTokExp = 0;
function fcmReady() {
  const p = config.fcm.serviceAccountPath;
  if (config.pushDryRun || !p || !fs.existsSync(p)) return false;
  fcmSa = fcmSa || JSON.parse(fs.readFileSync(p, 'utf8'));
  return true;
}
async function fcmAccessToken() {
  if (fcmTok && Date.now() < fcmTokExp - 60000) return fcmTok;
  const t = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const body = b64u(JSON.stringify({ iss: fcmSa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: t, exp: t + 3600 }));
  const sig = crypto.sign('RSA-SHA256', Buffer.from(`${head}.${body}`), fcmSa.private_key);
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${body}.${b64u(sig)}` }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error('FCM token alınamadı: ' + JSON.stringify(j));
  fcmTok = j.access_token; fcmTokExp = Date.now() + j.expires_in * 1000;
  return fcmTok;
}
async function fcmSend(device, message) {
  try {
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${fcmSa.project_id}/messages:send`, {
      method: 'POST',
      headers: { authorization: `Bearer ${await fcmAccessToken()}`, 'content-type': 'application/json' },
      body: JSON.stringify({ message: { token: device.token, ...message } }),
    });
    const j = await r.json().catch(() => ({}));
    const reason = j.error?.details?.find?.(d => d.errorCode)?.errorCode || j.error?.status || '';
    return { ok: r.ok, status: r.status, reason };
  } catch (e) { return { ok: false, status: 0, reason: e.message }; }
}

// ------------------------------------------------------------------ ortak
// INVALID_ARGUMENT ölü token demek değil (çoğu zaman mesajda hata var); cihazı silme
const DEAD = new Set(['BadDeviceToken', 'Unregistered', 'DeviceTokenNotForTopic', 'UNREGISTERED']);
function dropIfDead(device, res) {
  if (!res.ok && (res.status === 410 || DEAD.has(res.reason))) run('DELETE FROM devices WHERE token = ?', device.token);
}
// FCM veri anahtarlarında "from", "notification", "message_type" ve google./gcm. ile başlayanlar yasak (INVALID_ARGUMENT)
const RESERVED = k => ['from', 'notification', 'message_type', 'collapse_key'].includes(k) || /^(google|gcm)\./.test(k);
const toStrings = o => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v != null)
  .map(([k, v]) => [RESERVED(k) ? 'x_' + k : k, typeof v === 'string' ? v : JSON.stringify(v)]));

function inQuietHours(userRow, d = new Date()) {
  if (!userRow || !userRow.quiet_on) return false;
  const t = hhmmOf(d), a = userRow.quiet_start, b = userRow.quiet_end;
  return a <= b ? t >= a && t < b : t >= a || t < b;
}

/**
 * Bir kullanıcıya bildirim gönder.
 * alert: { title, body } (yoksa sessiz veri mesajı), data: uygulamaya giden ek bilgi,
 * silent: sessiz saatte sesi kapat, refresh: widget'ları da yenile
 */
// Bildirimlerde emoji yok: sadece yazı (uygulama içi simgeler ayrıca çizilir)
const noEmoji = t => (t == null ? t : String(t).replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '').replace(/\s{2,}/g, ' ').trim());

async function notify(user, { title, body, data = {}, sound = true, category, refresh = true } = {}) {
  title = noEmoji(title); body = noEmoji(body);
  const devices = q('SELECT * FROM devices WHERE user = ?', user);
  const results = [];
  const apnsOk = apnsReady(), fcmOk = fcmReady();
  for (const d of devices) {
    if (d.kind === 'apns' && title) {
      if (!apnsOk) { results.push({ kind: d.kind, dryRun: true }); continue; }
      const payload = { aps: { alert: { title, body }, 'content-available': refresh ? 1 : undefined, sound: sound ? 'yasya.wav' : undefined, category, 'thread-id': 'yasya', 'interruption-level': sound ? 'active' : 'passive' }, ...data };
      const r = await apnsSend(d, payload); dropIfDead(d, r); results.push({ kind: d.kind, ...r });
    } else if (d.kind === 'apns' && refresh) {
      // sessiz arka plan itmesi: iOS uygulaması uyanır, widget zaman çizelgelerini yeniler
      if (!apnsOk) { results.push({ kind: d.kind, dryRun: true }); continue; }
      const r = await apnsSend(d, { aps: { 'content-available': 1 }, ...data }, { type: 'background', priority: 5 }); dropIfDead(d, r); results.push({ kind: d.kind, ...r });
    } else if (d.kind === 'apns_widget' && refresh) {
      if (!apnsOk) { results.push({ kind: d.kind, dryRun: true }); continue; }
      const r = await apnsSend(d, { aps: { 'content-changed': true } }, { type: 'widgets' }); dropIfDead(d, r); results.push({ kind: d.kind, ...r });
    } else if (d.kind === 'fcm') {
      if (!fcmOk) { results.push({ kind: d.kind, dryRun: true }); continue; }
      // Android: her zaman veri mesajı; uygulama widget'ı yeniler ve bildirimi kendi çizer (kedili, titreşimli)
      // Başlıklı bildirimler "notification" olarak gider: Xiaomi uygulamayı kapatmış olsa bile sistem gösterir.
      // Sessiz yenilemeler sadece veri mesajı kalır.
      const msg = { data: toStrings({ ...data, title: title || '', body: body || '', refresh: refresh ? '1' : '0', sound: sound ? '1' : '0' }), android: { priority: 'high', ttl: '3600s' } };
      if (title) msg.android.notification = { title, body: body || '', channel_id: 'yasya_v1', sound: sound ? 'yasya' : undefined, color: '#8E2B45', icon: 'ic_stat', tag: data.type || 'yasya' };
      const r = await fcmSend(d, msg); dropIfDead(d, r); results.push({ kind: d.kind, ...r });
    }
  }
  logEvent(user, apnsOk || fcmOk ? 'push' : 'push_dry_run', { title, body, data, devices: devices.length, results });
  return results;
}

const refreshWidgets = (users = ['asya', 'yasin']) => Promise.all([].concat(users).map(u => notify(u, { data: { type: 'refresh' }, refresh: true })));

module.exports = { notify, refreshWidgets, inQuietHours, apnsReady, fcmReady, noEmoji };
