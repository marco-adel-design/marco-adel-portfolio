import { put, list, get, del } from '@vercel/blob';
import { createHash } from 'node:crypto';

const PREFIX = 'reviews/';
const MAX_SHOW = 150;
const LIMITS = { name: 40, role: 40, text: 600 };

function clean(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
function cleanText(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
}
function send(res, code, body) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}
async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let raw = '';
  if (typeof req.body === 'string') raw = req.body;
  else for await (const c of req) { raw += c; if (raw.length > 20000) break; }
  try { return JSON.parse(raw || '{}'); } catch { return {}; }
}
async function readOne(b) {
  try {
    const r = await get(b.pathname, { access: 'private', useCache: false });
    if (!r || r.statusCode !== 200) return null;
    const text = await new Response(r.stream).text();
    const j = JSON.parse(text);
    return { id: b.pathname, n: j.n, r: j.r || '', t: j.t, ts: j.ts, h: j.h || '' };
  } catch { return null; }
}
async function loadAll(limit) {
  const out = await list({ prefix: PREFIX, limit: 1000 });
  let blobs = out.blobs.slice().sort((a, b) => (a.pathname < b.pathname ? 1 : -1)).slice(0, limit);
  const items = await Promise.all(blobs.map(readOne));
  return items.filter(Boolean);
}
function isAdmin(req) {
  const key = process.env.ADMIN_KEY || '';
  const got = String(req.headers['x-admin-key'] || '');
  return key.length >= 8 && got.length === key.length && createHash('sha256').update(got).digest('hex') === createHash('sha256').update(key).digest('hex');
}
function ipHash(req) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  return createHash('sha256').update(ip + '|marco-reviews').digest('hex').slice(0, 16);
}

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const items = await loadAll(MAX_SHOW);
      return send(res, 200, { reviews: items.map(({ h, ...rest }) => rest) });
    }
    if (req.method === 'POST') {
      const b = await readBody(req);
      if (b.website) return send(res, 200, { ok: true }); // honeypot: pretend success
      const name = clean(b.name, LIMITS.name);
      const role = clean(b.role, LIMITS.role);
      const text = cleanText(b.text, LIMITS.text);
      if (!name) return send(res, 400, { error: 'name' });
      if (text.length < 4) return send(res, 400, { error: 'text' });
      if (/https?:\/\/|www\./i.test(name + ' ' + role + ' ' + text)) return send(res, 400, { error: 'links' });
      const h = ipHash(req);
      const recent = await loadAll(40);
      const now = Date.now();
      const mine = recent.filter((x) => x.h === h && now - x.ts < 10 * 60 * 1000);
      if (mine.length >= 4) return send(res, 429, { error: 'rate' });
      if (mine.some((x) => x.t === text)) return send(res, 200, { ok: true });
      const ts = now;
      const id = PREFIX + String(ts).padStart(14, '0') + '-' + Math.random().toString(36).slice(2, 8) + '.json';
      await put(id, JSON.stringify({ n: name, r: role, t: text, ts, h }), { access: 'private', contentType: 'application/json', addRandomSuffix: false });
      return send(res, 200, { ok: true, review: { id, n: name, r: role, t: text, ts } });
    }
    if (req.method === 'DELETE') {
      if (!isAdmin(req)) return send(res, 401, { error: 'auth' });
      const id = String(new URL(req.url, 'http://x').searchParams.get('id') || '');
      if (!id.startsWith(PREFIX) || id.includes('..')) return send(res, 400, { error: 'id' });
      await del(id);
      return send(res, 200, { ok: true });
    }
    if (req.method === 'HEAD' || req.method === 'OPTIONS') return send(res, 204, {});
    return send(res, 405, { error: 'method' });
  } catch (e) {
    return send(res, 500, { error: 'server' });
  }
}
