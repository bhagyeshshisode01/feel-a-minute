// POST /api/guess  body: {"id":"<random player id>","s":<seconds>}
// Records each player's FIRST valid try only (one small hash entry per player, one counter per second).
// Guards: valid range 10-180s, id format, allowed origins, and at most 30 submissions per IP per hour.
const { cmd, pipe, bins, ready } = require('./_redis');

const ORIGINS = [
  'https://theoddbloop.in',
  'https://www.theoddbloop.in',
  'https://feel-a-minute.vercel.app',
  'https://oddbloop.vercel.app',
];
const PER_IP_PER_HOUR = 30;

module.exports = async (req, res) => {
  const origin = req.headers.origin || '';
  if (ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(204).end();
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!ORIGINS.includes(origin)) return res.status(403).json({ error: 'origin not allowed' });
  if (!ready) return res.status(503).json({ error: 'storage not configured' });

  let body = req.body;
  try { if (typeof body === 'string') body = JSON.parse(body); } catch { body = null; }
  const id = body && String(body.id || '');
  const s = body && Number(body.s);
  if (!/^[a-z0-9]{6,16}$/.test(id) || !Number.isFinite(s) || s < 10 || s > 180) {
    return res.status(400).json({ error: 'invalid' });
  }

  try {
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    const key = 'fam:ip:' + ip;
    const [n] = await pipe([['INCR', key]]);
    if (n === 1) await cmd('EXPIRE', key, 3600);
    if (n > PER_IP_PER_HOUR) return res.status(429).json({ error: 'slow down' });

    const isNew = await cmd('HSETNX', 'fam:p', id, s.toFixed(2));
    if (isNew === 1) await cmd('HINCRBY', 'fam:b', String(Math.floor(s)), 1);
    return res.status(200).json({ counted: isNew === 1, b: await bins() });
  } catch (e) {
    return res.status(502).json({ error: 'storage unavailable' });
  }
};
