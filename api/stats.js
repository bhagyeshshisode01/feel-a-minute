// GET /api/stats -> { b: { "<second>": players, ... }, t: total tries }
// Cached at Vercel's edge for 30s, so heavy traffic costs about one database read per region per 30s.
const { bins, tries, ready } = require('./_redis');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
  if (!ready) return res.status(503).json({ error: 'storage not configured' });
  try {
    const b = await bins();
    const t = await tries(b);
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30, stale-while-revalidate=86400');
    return res.status(200).json({ b, t });
  } catch (e) {
    return res.status(502).json({ error: 'storage unavailable' });
  }
};
