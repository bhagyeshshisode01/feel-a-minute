// POST /api/guess  body: {"id":"<random device id>","s":<seconds>,"first":<true on this device's first try>}
// Fixed-size storage only, no per-player records:
//   fam:t  total valid tries (1 number)
//   fam:b  players per whole second, 10-180s, built from first tries (at most 171 numbers)
// Short-lived guard keys expire on their own: fam:ip:* (1h), fam:rl:* (8s), fam:f:* (24h).
// Guards: valid range 10-180s, id format, allowed origins, 60 tries per IP per hour,
// one try per device every 8 seconds, and at most 5 "first tries" per IP per day.
const { cmd, pipe, bins, tries, ready } = require('./_redis');

const ORIGINS = [
  'https://theoddbloop.in',
  'https://www.theoddbloop.in',
  'https://feel-a-minute.vercel.app',
  'https://oddbloop.vercel.app',
];
const PER_IP_PER_HOUR = 60;
const FIRSTS_PER_IP_PER_DAY = 5;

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
  const first = !!(body && body.first === true);
  if (!/^[a-z0-9]{6,16}$/.test(id) || !Number.isFinite(s) || s < 10 || s > 180) {
    return res.status(400).json({ error: 'invalid' });
  }

  try {
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    const key = 'fam:ip:' + ip;
    const [n] = await pipe([['INCR', key]]);
    if (n === 1) await cmd('EXPIRE', key, 3600);
    if (n > PER_IP_PER_HOUR) return res.status(429).json({ error: 'slow down' });

    // One try per device every 8 seconds; faster repeats are ignored (not an error).
    const fresh = await cmd('SET', 'fam:rl:' + id, '1', 'NX', 'EX', 8);
    if (fresh !== 'OK') {
      const b = await bins();
      return res.status(200).json({ counted: false, tried: false, b, t: await tries(b) });
    }

    // First try on this device feeds the chart, capped per IP per day so it can't be faked repeatedly.
    let counted = false;
    if (first) {
      const fk = 'fam:f:' + ip;
      const f = await cmd('INCR', fk);
      if (f === 1) await cmd('EXPIRE', fk, 86400);
      if (f <= FIRSTS_PER_IP_PER_DAY) {
        await cmd('HINCRBY', 'fam:b', String(Math.floor(s)), 1);
        counted = true;
      }
    }

    const t = await cmd('INCR', 'fam:t');
    const b = await bins();
    return res.status(200).json({ counted, tried: true, b, t });
  } catch (e) {
    return res.status(502).json({ error: 'storage unavailable' });
  }
};
