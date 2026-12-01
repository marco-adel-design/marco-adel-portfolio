import { createHash } from 'node:crypto';
export default function handler(req, res) {
  const key = process.env.ADMIN_KEY || '';
  const got = String(req.headers['x-admin-key'] || '');
  const ok = key.length >= 8 && got.length === key.length && createHash('sha256').update(got).digest('hex') === createHash('sha256').update(key).digest('hex');
  res.statusCode = ok ? 200 : 401;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify({ ok }));
}
