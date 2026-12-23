// Runs the page on http://localhost:4173 with made up readings, so you can work on it offline.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { build } from '../supabase/functions/brief/engine.ts';
import { readings, hist, spoil, pack, NOW } from './readings.js';

const root = path.resolve(import.meta.dirname, '../public'), offline = process.argv.includes('--offline');
const TYPE = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };
const sha = s => createHash('sha256').update(s).digest('hex');
const briefs = [];
for (let no = 1; no <= 4; no++) {
  const d = build(readings(), NOW, { hist, last: null, prevHash: briefs[0]?.hash ?? null, seq: no });
  briefs.unshift({ ...d, kind: no > 2 ? 'daily' : 'extra', took: 800, hash: sha(d.canon), before: briefs[0]?.hash ?? null });
}
const last = pack(briefs[0]);
http.createServer(async (q, s) => {
  const u = new URL(q.url, 'http://x'), json = (b, c = 200) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(JSON.stringify(b)); };
  if (u.pathname === '/api') {
    if (offline) return json({ error: 'off' }, 503);
    if (u.searchParams.get('route') === 'latest') return json({ brief: briefs[0], past: briefs.map(b => ({ no: b.no, kind: b.kind, run_at: b.run, hash: b.hash, prev_hash: b.before, canon: b.canon, headline: b.headline, passed: b.passed, total: b.total })) });
    let body = ''; for await (const c of q) body += c;
    const { source, fault } = JSON.parse(body);
    return json({ ...build(spoil(readings(), source, fault), NOW, { hist, last, prevHash: null, seq: 4 }), took: fault === 'down' ? 1010 : 3 });
  }
  const f = path.join(root, u.pathname === '/' ? 'index.html' : path.normalize(u.pathname));
  if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end('Not found'); }
  let out = fs.readFileSync(f);
  if (f.endsWith('app.js')) out = out.toString().replace(/const API = '.*?';/, "const API = '/api';");
  s.writeHead(200, { 'content-type': TYPE[path.extname(f)] ?? 'application/octet-stream' }); s.end(out);
}).listen(+process.env.PORT || 4173, () => console.log('http://localhost:' + (process.env.PORT || 4173)));
