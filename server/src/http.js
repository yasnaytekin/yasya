// Küçük router: rota tanımları, JSON gövde, Bearer token ile giriş
const { q1, sha256, HttpError, fail } = require('./core');

const routes = [];
function add(method, pattern, handler, { auth = true, bodyLimit = 1 << 20 } = {}) {
  const keys = [];
  const rx = new RegExp('^' + pattern.replace(/\/:([a-z_]+)/gi, (_, k) => (keys.push(k), '/([^/]+)')) + '/?$');
  routes.push({ method, rx, keys, handler, auth, bodyLimit });
}

function readBody(req, limit = 1 << 20) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(new HttpError(413, 'Gövde çok büyük')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new HttpError(400, 'JSON okunamadı')); }
    });
    req.on('error', reject);
  });
}

function userFromReq(req, url) {
  const h = req.headers.authorization || '';
  const m = h.match(/^Bearer\s+(.+)$/i);
  // Resim (SVG) isteklerinde ?t=<token> da kabul edilir, widget'lar kolayca yükleyebilsin diye
  const tok = m ? m[1].trim() : url.searchParams.get('t');
  if (!tok) return null;
  const row = q1('SELECT id FROM users WHERE token_hash = ?', sha256(tok));
  return row ? row.id : null;
}

function send(res, status, body, headers = {}) {
  if (typeof body === 'string' || Buffer.isBuffer(body)) {
    res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', ...headers });
    return res.end(body);
  }
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
}

// Uygulama alt yolda yayınlanıyorsa (örn. alanadi.com/yasya) baştaki yolu at
const BASE = (process.env.BASE_PATH || '').replace(/\/+$/, '');

async function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  if (BASE && (url.pathname === BASE || url.pathname.startsWith(BASE + '/'))) url.pathname = url.pathname.slice(BASE.length) || '/';
  try {
    if (req.method === 'OPTIONS') return send(res, 204, '', { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE' });
    for (const r of routes) {
      if (r.method !== req.method) continue;
      const m = url.pathname.match(r.rx);
      if (!m) continue;
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      const user = userFromReq(req, url);
      if (r.auth && !user) fail(401, 'Giriş gerekli');
      const body = ['POST', 'PUT', 'PATCH'].includes(req.method) ? await readBody(req, r.bodyLimit) : {};
      const out = await r.handler({ req, url, params, query: Object.fromEntries(url.searchParams), body, user });
      if (out && out.__raw) return send(res, out.status || 200, out.body, out.headers);
      return send(res, out && out.__status ? out.__status : 200, out ?? { ok: true });
    }
    fail(404, 'Bulunamadı');
  } catch (e) {
    if (e instanceof HttpError || (e.status >= 400 && e.status < 500)) return send(res, e.status, { error: e.message });
    console.error(e);
    return send(res, 500, { error: 'Sunucu hatası' });
  }
}

const raw = (body, headers = {}, status = 200) => ({ __raw: true, body, headers, status });

module.exports = { add, handle, raw };
