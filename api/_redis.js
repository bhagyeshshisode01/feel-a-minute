// Tiny Upstash Redis REST client (no dependencies).
// Vercel's Upstash integration provides KV_REST_API_URL and KV_REST_API_TOKEN.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function call(path, body) {
  const r = await fetch(URL_ + path, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  return r.json();
}

const cmd = async (...args) => (await call('', args)).result;
const pipe = async (cmds) => (await call('/pipeline', cmds)).map((x) => x.result);

// Bins are whole seconds (10..180) -> number of players.
async function bins() {
  const flat = (await cmd('HGETALL', 'fam:b')) || [];
  const b = {};
  for (let i = 0; i < flat.length; i += 2) {
    const n = parseInt(flat[i + 1], 10);
    if (n > 0) b[flat[i]] = n;
  }
  return b;
}

// Total valid tries ever recorded (every try, not just first tries).
// Falls back to the number of players if the counter has not been created yet.
async function tries(b) {
  const t = await cmd('GET', 'fam:t');
  if (t != null) return parseInt(t, 10);
  return Object.values(b || (await bins())).reduce((a, n) => a + n, 0);
}

module.exports = { cmd, pipe, bins, tries, ready: !!(URL_ && TOKEN) };
