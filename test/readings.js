// Made up readings in the same shape as the real ones, so the tests need no network.
export const NOW = '2026-12-22T22:09:02.024Z';
const ago = min => new Date(Date.parse(NOW) - min * 6e4).toISOString();
const base = id => ({ id, ok: true, at: NOW, url: 'https://example.com', look: 'https://example.com', how: `Reads ${id}`, tries: 1, ms: 50, bytes: 1200, sha: 'ab'.repeat(32), sample: 'raw answer' });
const spark = (a, z) => Array.from({ length: 30 }, (_, i) => [Date.parse(ago(1440 - i * 49)), a + (z - a) * (i / 29) + Math.sin(i) * a * .004]);
const wave = (n, size) => Array.from({ length: n }, (_, i) => Math.sin(i * 1.7) * size);

export const readings = () => ({
  oracle: { ...base('oracle'), asOf: ago(17), vals: { btc: { p: 48094, t: ago(17) }, eth: { p: 1563, t: ago(4) }, btc24: { p: 44953, t: ago(1445) }, eth24: { p: 1479, t: ago(1450) }, spark: { btc: spark(44953, 48094), eth: spark(1479, 1563) } } },
  dex: { ...base('dex'), asOf: ago(.2), vals: { btc: 48201, eth: 1561 } },
  supply: { ...base('supply'), asOf: ago(.2), vals: { usdt: 8.1e10, usdc: 4.56e10, total: 1.266e11, made: 3e8, gone: 4.49e8, net: -1.49e8, biggest: { amt: 1e8, token: 'USDC', tx: '0x1' }, events: 40 } },
  chain: { ...base('chain'), asOf: ago(.2), vals: { fee: .53, block: 24000000 } },
  cftc: { ...base('cftc'), asOf: '2026-12-16T21:00:00.000Z', vals: { btc: Array.from({ length: 60 }, (_, i) => ({ d: '2026-12-16', oi: 30000, long: 8000 + Math.round(Math.sin(i) * 900), short: 11000 })) } },
  treasury: { ...base('treasury'), asOf: '2026-12-22T21:00:00.000Z', vals: { rows: [{ d: '2026-12-22', y2: 4.85, y10: 5.02 }, { d: '2026-12-21', y2: 4.85, y10: 4.98 }] } },
  register: { ...base('register'), asOf: '2026-12-18T13:00:00.000Z', vals: { docs: [
    { id: '1', title: 'Self-Regulatory Organizations; The Example Stock Market LLC; Notice of Filing of Proposed Rule Change To List and Trade Shares of an Example Bitcoin ETF', date: '2026-12-18', type: 'Notice', agency: 'Securities and Exchange Commission', url: 'https://example.com/1' },
    { id: '2', title: 'Example Rules for Payment Stablecoins', date: '2026-12-14', type: 'Rule', agency: 'Federal Deposit Insurance Corporation', url: 'https://example.com/2' }] } },
  mood: { ...base('mood'), asOf: '2026-12-22T00:00:00.000Z', vals: { days: Array.from({ length: 91 }, (_, i) => ({ v: i ? 14 + (i % 40) : 12, c: 'Extreme Fear', t: ago(i * 1440) })) } },
});
export const hist = { btc: wave(90, 3), eth: wave(90, 4), y10: wave(90, 6).map(Math.round) };

const BACK = { oracle: 540, dex: 180, supply: 180, chain: 180, cftc: 57600, treasury: 17280, register: 43200, mood: 7200 };
export function spoil(rs, id, fault) {
  const r = rs[id], v = r.vals, back = t => new Date(Date.parse(t) - BACK[id] * 6e4).toISOString();
  if (fault === 'down') rs[id] = { ...r, ok: false, asOf: null, vals: null, sha: null, bytes: 0, tries: 2, error: 'Error 503' };
  else if (fault === 'old') r.asOf = back(r.asOf);
  else if (id === 'oracle') { v.btc.p *= 10; v.eth.p *= 10; }
  else if (id === 'dex') { v.btc *= .9; v.eth *= .9; }
  else if (id === 'supply') v.net = v.total * .4;
  else if (id === 'chain') v.fee = 1e6;
  else if (id === 'cftc') v.btc[0].short *= 100;
  else if (id === 'treasury') v.rows[0].y10 *= 10;
  else if (id === 'register') v.docs = [{ title: '', date: '' }];
  else if (id === 'mood') v.days[0].v = 512;
  return rs;
}
export const pack = d => ({ btc: 48000, eth: 1545, lines: Object.fromEntries(d.lines.map(l => [l.id, { run: ago(10), asOf: l.asOf, line: l }])) });
