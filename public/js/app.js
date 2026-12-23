import { seal, setHash } from './seal.js';

// The address of the data service. Change this one line to point at your own project.
const API = 'https://bacvrrbkmokibsjbojqp.supabase.co/functions/v1/brief';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const link = u => /^https:\/\//.test(u ?? '') ? esc(u) : '#';
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const day = s => { const d = new Date(s); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };
const when = s => `${day(s)}, ${new Date(s).toISOString().slice(11, 16)} UTC`;
const IDS = ['oracle','dex','supply','chain','cftc','treasury','register','mood'];
const NAME = { oracle: 'Bitcoin and Ether price', dex: 'Second price source', supply: 'USDT and USDC supply', chain: 'Ethereum fee', cftc: 'Futures bets', treasury: 'US interest rate', register: 'US filings', mood: 'Market mood' };
const FAULT = { wrong: 'Wrong number', old: 'Old number', down: 'No answer' };
// The mistake that was fed in, in plain words. The figures come from the test's own answer.
function mistake(id, f, seen) {
  if (f === 'down') return `${NAME[id]}: the source stops answering.`;
  if (f === 'old') { const age = seen.match(/([\d.]+) (minutes|hours|days) old/); return `${NAME[id]}: ${age ? `a reading from ${age[1]} ${age[2]} ago` : 'an old reading'}, sent as if it were new.`; }
  const n = seen.match(/\$[\d,]+/)?.[0], y = seen.match(/yield of ([\d.]+)/)?.[1];
  return { oracle: `Bitcoin is at ${n ?? 'ten times its price'}.`, dex: 'The second price source reads 10% too low.', supply: 'USDT and USDC supply changed by 40% in one day.', chain: "Ethereum's fee is 1,000,000 gwei.", cftc: 'More futures bets on one side than there are contracts.', treasury: `The 10 year US interest rate is ${y ?? 50}%.`, register: 'New US filings with no titles and no dates.', mood: 'The market mood score is 512 out of 100.' }[id];
}
const TAG = { backup: 'From the second source', last: 'Last good reading', held: 'Left out', flag: 'Sources disagree' };

let b, past = [], saved = null, src = 'oracle', fault = 'wrong';
const one = seal($('seal1')), two = seal($('seal2'));
one([], null);

/* ---------- Load: live first, and a clearly labelled saved copy if that fails ---------- */
async function get(url, init, ms = 9000) {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
async function load() {
  try {
    const d = await get(`${API}?route=latest`);
    if (!d.brief?.lines?.length) throw new Error('empty');
    b = d.brief; past = d.past ?? [];
    const hours = (Date.now() - Date.parse(b.run)) / 36e5;
    if (hours > 14) say(`The newest update is from ${when(b.run)}. The next run is late, so check the date before you use a number.`);
  } catch {
    saved = await import('./saved.js');
    b = saved.brief;
    say(`The live data isn't answering right now. This is the saved update from ${when(b.run)}, and the tests replay recorded results.`);
    $('labsay').textContent = 'Tap the red button to send in a Bitcoin price that is ten times too high. You see what the working system did with the same mistake on 22 December 2026.';
  }
  render();
}
function say(t) { $('notesay').textContent = t; $('note').hidden = false; }

function render() {
  if (/^[0-9a-f]{64}$/.test(b.hash ?? '')) setHash(b.hash);
  $('day').textContent = `${day(b.run)} ${new Date(b.run).getUTCFullYear()}`;
  $('headline').textContent = b.headline; $('today').hidden = false;
  $('checked').textContent = `Latest update, ${when(b.run)}`;
  $('passed').innerHTML = `${+b.passed}<i>/${+b.total}</i>`; $('passedsay').textContent = 'sources passed';
  $('main').hidden = false;
  one(IDS.map((id, i) => b.sources[id].pass ? -1 : i).filter(i => i >= 0), null);
  numbers(); filings(); bench(); drafts(); chain(); rights();
  if (location.hash) document.querySelector(CSS.escape ? `#${CSS.escape(location.hash.slice(1))}` : location.hash)?.scrollIntoView();
}

/* ---------- The numbers ---------- */
const bars = (a, z) => Array.from({ length: z - a }, (_, i) => `M${(a + i) * 4 + 1} 0V20`).join('');
const ticks = ({ n, of }) => `<svg class="ticks" viewBox="0 0 ${of * 4} 20" preserveAspectRatio="none" aria-hidden="true"><path d="${bars(n, of)}" stroke="currentColor" stroke-opacity=".26"/><path d="${bars(0, n)}" stroke="#ff4b2b" stroke-width="2.2"/></svg>`;
function spark(p, dark) {
  const v = p.map(q => q[1]), lo = Math.min(...v), hi = Math.max(...v), x0 = p[0][0], x1 = Math.max(p.at(-1)[0], x0 + 1);
  const x = t => ((t - x0) / (x1 - x0) * 600).toFixed(1), y = n => (8 + (1 - (n - lo) / (hi - lo || 1)) * 134).toFixed(1), f = n => '$' + Math.round(n).toLocaleString('en-US');
  const d = p.map((q, i) => i ? `H${x(q[0])}V${y(q[1])}` : `M0 ${y(q[1])}`).join('');
  const shade = Array.from({ length: 7 }, (_, i) => `<path d="${d}" transform="translate(0 ${(i + 1) * 5})" fill="none" stroke="${dark ? '#b9e2d3' : '#0c3a42'}" stroke-opacity="${(.34 - i * .045).toFixed(3)}" vector-effect="non-scaling-stroke"/>`).join('');
  return `<div><svg class="spark" viewBox="0 0 600 150" preserveAspectRatio="none" role="img" aria-label="Last 24 hours, from a low of ${f(lo)} to a high of ${f(hi)}">${shade}<path d="${d}" fill="none" stroke="${dark ? '#fff' : '#06272d'}" stroke-width="2.2" vector-effect="non-scaling-stroke"/></svg><p class="ends"><span>24 hours ago</span><span>Low ${f(lo)}, high ${f(hi)}</span></p></div>`;
}
const SINCE = { btc: ' in 24 hours', eth: ' in 24 hours', supply: ' in 24 hours', cftc: ' since the last report', chain: '' };
function numbers() {
  const at = Object.fromEntries(b.lines.map(l => [l.id, l]));
  $('grid').innerHTML = [['btc', 'big'], ['eth', ''], ['mood', 'half'], ['cftc', 'half'], ['supply', ''], ['treasury', ''], ['chain', '']].filter(([id]) => at[id]).map(([id, c]) => {
    const l = at[id], price = id === 'btc' || id === 'eth';
    const move = l.move ? cap(l.move) + (price && l.status === 'backup' ? ' since the last brief' : SINCE[id] ?? ' from the day before') : '';
    const words = l.rank ? (l.rank.n ? l.rank.words : `Quieter than all of the last ${l.rank.of} ${id === 'cftc' ? 'report changes' : 'daily moves'}`)
      : id === 'supply' && l.text ? `USDT and USDC on Ethereum. ${l.text.split('. ').slice(1).join('. ')}`
      : id === 'chain' && l.text ? cap((l.text.split(', so ')[1] ?? 'Read from the newest block.')) : '';
    const from = l.status === 'held' || !l.asOf ? l.note : `Data from ${/T(21|00):00:00\.000Z$/.test(l.asOf) ? day(l.asOf) : when(l.asOf)}`;
    const pts = b.spark?.[id];
    return `<article class="cell ${c}"><h3>${esc(l.label)}${id === 'mood' ? ', from Alternative.me' : ''}</h3>${TAG[l.status] ? `<span class="tag">${TAG[l.status]}</span>` : ''}
      <span class="num">${esc(l.big)}</span><p>${l.unit ? esc(l.unit) + '<br>' : ''}<b>${esc(move)}</b></p>${pts?.length > 1 ? spark(pts, c === 'big') : ''}${l.rank ? ticks(l.rank) : ''}<p>${esc(words)}</p>
      <div class="foot"><p>${esc(from)}</p>${saved ? '' : `<button class="rcpt" data-slip="${esc(l.source)}">Proof<span class="sr"> for ${esc(l.label)}</span></button>`}</div></article>`;
  }).join('');
}

/* ---------- Filings ---------- */
// Exchange filings open with a long legal phrase. Keep the exchange and what it asks for.
const short = t => { const m = t.match(/^Self-Regulatory Organizations;\s*(?:The )?([^;]+?)(?:,? (?:LLC|Inc\.|L\.L\.C\.))?;.*?\b(?:Rule Change|Order)\b.*?\b(?:To|Relating to|Regarding)\s+(.+)$/i); return m ? `${m[1]}: ${cap(m[2])}` : t; };
function filings() {
  if (saved) return;
  $('filings').hidden = false;
  $('files').innerHTML = b.filings.length ? b.filings.map(f => `<article class="file"><span>${day(f.date)}, ${esc(f.type.toLowerCase())}<br>${esc(f.agency)}</span><a href="${link(f.url)}" title="${esc(f.title)}" target="_blank" rel="noreferrer">${esc(short(f.title))}</a></article>`).join('')
    : `<p class="sub">${b.filingState === 'held' ? 'Held today, because the source failed a check.' : 'No new crypto filings in the last 21 days.'}</p>`;
}

/* ---------- Break it ---------- */
function bench() {
  $('srcs').innerHTML = IDS.map(id => `<button data-k="${id}">${NAME[id]}</button>`).join('');
  $('faults').innerHTML = Object.entries(FAULT).map(([k, n]) => `<button data-k="${k}">${n}</button>`).join('');
  $('srcs').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k) { src = k; rest(); } };
  $('faults').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k) { fault = k; rest(); } };
  $('back').onclick = rest; $('go').onclick = go;
  rest();
}
let turn = 0;
function rest() {
  turn++;
  for (const x of $('srcs').children) x.setAttribute('aria-pressed', x.dataset.k === src);
  for (const x of $('faults').children) x.setAttribute('aria-pressed', x.dataset.k === fault);
  $('told').innerHTML = ''; $('back').hidden = true; $('go').disabled = false; $('go').textContent = 'Send the mistake';
  $('score').innerHTML = `${+b.passed}<i>/${+b.total}</i>`; $('scoresay').textContent = +b.passed === +b.total ? 'sources are fine' : 'sources passed';
  two(IDS.map((id, i) => b.sources[id].pass ? -1 : i).filter(i => i >= 0), null);
}
// Turn a live test answer into the few things the page shows.
function sum(r) {
  const now = Object.fromEntries(b.lines.map(l => [l.id, l]));
  return {
    took: r.took, passed: r.passed, total: r.total, alerts: r.alerts, failed: IDS.filter(id => !r.sources[id].pass),
    caught: IDS.flatMap(id => r.sources[id].checks.filter(c => c.ok === false).map(c => `${NAME[id]}: ${c.detail}`)),
    changed: [...r.lines.filter(l => now[l.id]?.text !== l.text || now[l.id]?.status !== l.status).map(l => [`${l.label}, ${(TAG[l.status] ?? 'changed').toLowerCase()}`, l.status === 'flag' ? `${l.text} ${l.note}.` : l.text || `${l.note}.`]),
      ...(r.filingState === 'held' && b.filingState !== 'held' ? [['US filings, left out', 'No filings are shown until the source is right again.']] : [])],
    headline: r.headline !== b.headline ? r.headline : '', held: !r.lines.some(l => l.text),
  };
}
async function go() {
  const mine = ++turn, btn = $('go');
  btn.disabled = true; btn.textContent = 'Checking';
  let r, slow = '';
  try { r = saved ? saved.test(src, fault) : sum(await get(`${API}?route=test`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ source: src, fault }) }, 20000)); }
  catch { slow = "The test didn't run. Please try again."; }
  if (mine !== turn) return;
  btn.disabled = false; btn.textContent = 'Send the mistake';
  if (!r) { $('told').innerHTML = `<p class="step">${slow}</p>`; return; }
  const t = r.took < 100 ? 'in under a tenth of a second' : `in ${(r.took / 1000).toFixed(1)} seconds`;
  const list = a => a.map(x => `<p>${esc(x)}</p>`).join('');
  two(r.failed.map(id => IDS.indexOf(id)), null);
  $('back').hidden = false; $('score').innerHTML = `${+r.passed}<i>/${+r.total}</i>`; $('scoresay').textContent = 'sources are fine now';
  $('told').innerHTML = `<h3>Caught ${t}</h3>
    <div class="msg in"><h4>The mistake you sent</h4><p>${esc(mistake(src, fault, r.caught.join(' ')))}</p></div>
    <div class="msg out"><h4>What your readers get</h4>${r.changed.length ? r.changed.map(([k, x]) => `<p>${esc(x)}<small>${esc(k)}</small></p>`).join('') : `<p>${esc(b.headline)}<small>No change, because the main price source is still right</small></p>`}</div>
    <div class="why"><h4>Why it was caught</h4>${list(r.caught)}<h4>The note you'd get</h4>${list(r.alerts)}</div>`;
  if (!matchMedia('(min-width:940px)').matches) $('told').scrollIntoView({ block: 'start' });
}

/* ---------- Drafts with a lock ---------- */
const ADVICE = /\b(buy|sell|bullish|bearish|should|guaranteed?|recommend(ed)?|profits?|price target|to the moon)\b/gi;
function drafts() {
  const NAMES = { telegram: 'Telegram', x: 'X', email: 'Email' }, titles = b.filings.map(f => short(f.title));
  const first = Object.fromEntries(Object.keys(NAMES).filter(k => b.drafts[k]).map(k => [k, b.filings.reduce((s, f) => s.replaceAll(f.title, short(f.title)), b.drafts[k]).replace('Daily market brief', 'Market brief')]));
  const text = { ...first }, good = new Set(b.guard.numbers), box = $('draft'); let tab = 'telegram';
  const check = () => {
    const t = text[tab] = box.value, hits = [], bad = [], words = []; let count = 0;
    const inTitle = i => titles.some(x => { const a = t.indexOf(x); return a >= 0 && i >= a && i < a + x.length; });
    for (const m of t.matchAll(/\d[\d,.]*\d|\d/g)) { count++; if (!good.has(m[0])) { bad.push(`${m[0]} isn't in the checked data`); hits.push([m.index, m[0].length]); } }
    for (const m of t.matchAll(ADVICE)) if (!inTitle(m.index)) { words.push(`"${m[0]}" reads as advice`); hits.push([m.index, m[0].length]); }
    hits.sort((p, q) => p[0] - q[0]); let at = 0, html = '';
    for (const [i, n] of hits) { if (i < at) continue; html += `${esc(t.slice(at, i))}<mark>${esc(t.slice(i, i + n))}</mark>`; at = i + n; }
    $('under').innerHTML = html + esc(t.slice(at)) + '\n';
    const stop = hits.length > 0;
    $('gate').classList.toggle('no', stop); $('copy').disabled = stop; $('undo').hidden = t === first[tab];
    $('gatesay').textContent = stop ? `Locked. ${[...bad, ...words].slice(0, 2).join('. ')}.` : `${count} numbers in this post, and all of them match the checked data.`;
  };
  const open = k => { tab = k; for (const x of $('tabs').children) x.setAttribute('aria-pressed', x.dataset.k === k); box.value = text[k]; box.scrollTop = 0; $('under').scrollTop = 0; check(); };
  $('tabs').innerHTML = Object.keys(first).map(k => `<button data-k="${k}">${NAMES[k]}</button>`).join('');
  $('tabs').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k) open(k); };
  box.oninput = check; box.onscroll = () => { $('under').scrollTop = box.scrollTop; };
  $('undo').onclick = () => { text[tab] = first[tab]; open(tab); };
  $('copy').onclick = async () => { const c = $('copy'); try { await navigator.clipboard.writeText(box.value); c.textContent = 'Copied'; } catch { c.textContent = 'Select the text to copy'; } setTimeout(() => { c.textContent = 'Copy post'; }, 2500); };
  open('telegram');
}

/* ---------- Fingerprints, checked in the visitor's own browser ---------- */
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('');
function chain() {
  if (past.length < 2 || !crypto.subtle) return;
  $('chainbox').hidden = false;
  const draw = (st = {}) => { $('chain').innerHTML = past.map(p => `<div class="link${st[p.no] === false ? ' broken' : ''}"><b>${esc(p.headline)}</b><span class="st">${p.no in st ? (st[p.no] ? 'Matches' : 'Broken') : `${+p.passed} of ${+p.total}`}</span><span>Update ${+p.no}, ${when(p.run_at)}</span><code>${esc(p.hash.slice(0, 32))}</code></div>`).join(''); };
  const check = async spoil => {
    const t0 = performance.now(), st = {}, seen = {}, victim = past[1].no;
    for (const p of [...past].reverse()) {
      const c = spoil && p.no === victim ? p.canon.replace(/\d(?=[^\d]*"\])/, x => String((+x + 1) % 10)) : p.canon, h = await sha(c), prev = seen[p.no - 1];
      st[p.no] = h === p.hash && (prev === undefined || JSON.parse(c).before === prev); seen[p.no] = h;
    }
    const n = Object.values(st).filter(x => !x).length;
    draw(st);
    $('verdict').textContent = n ? `Caught. Changing one character in update ${victim} breaks ${n === 1 ? 'its fingerprint' : `${n} links in the chain`}.` : `All ${past.length} fingerprints match, checked on your device in ${Math.max(1, Math.round(performance.now() - t0))} ms.`;
  };
  $('verify').onclick = () => check(false); $('tamper').onclick = () => check(true);
  draw();
}

/* ---------- Receipts ---------- */
document.addEventListener('click', e => {
  const id = e.target.closest('[data-slip]')?.dataset.slip, r = id && b?.sources[id];
  if (!r?.checks) return;
  const mark = c => c.ok === false ? ['no', '×', ': failed'] : c.ok === null ? ['na', '?', ': not checked'] : ['', '✓', ''];
  $('slipin').innerHTML = `<h2 id="slip-h">${esc(r.name)}</h2><p>${esc(r.how)}.</p>
    <ul>${r.checks.map(c => { const [k, s, w] = mark(c); return `<li><span class="mark ${k}" aria-hidden="true">${s}</span><b>${esc(c.name)}${w}</b><span>${esc(c.detail)}</span></li>`; }).join('')}</ul>
    <dl><dt>Data time</dt><dd>${r.asOf ? when(r.asOf) : 'None'}</dd><dt>Read at</dt><dd>${when(r.at)}</dd><dt>Size</dt><dd>${(+r.bytes).toLocaleString('en-US')} characters</dd>${r.sha ? `<dt>Fingerprint</dt><dd>${esc(r.sha)}</dd>` : ''}</dl>
    ${r.sample ? `<pre tabindex="0" aria-label="Start of the raw answer">${esc(r.sample)}</pre>` : ''}
    <div class="row"><a class="btn dark" href="${link(r.look)}" target="_blank" rel="noreferrer">See it at the source</a><button class="btn plain" data-close>Close</button></div>`;
  $('slip').showModal();
});
$('slip').addEventListener('click', e => { if (e.target === $('slip') || e.target.closest('[data-close]')) $('slip').close(); });

/* ---------- What each source allows ---------- */
function rights() {
  $('rights').innerHTML = [
    ['Ethereum contracts and blocks', 'Prices, dollar tokens, network fee', 'Read through PublicNode, whose terms allow production use and showing the data to your own users.', 'https://www.publicnode.com/terms'],
    ['CFTC', 'Bitcoin futures positions', 'Public domain. The CFTC asks to be credited.', 'https://cftc.gov/WebPolicy'],
    ['US Treasury', '2 and 10 year yields', 'Official US government data, open without a key.', 'https://home.treasury.gov/treasury-daily-interest-rate-xml-feed'],
    ['Federal Register', 'New filings', "Official US government documents, open without a key. The official logos can't be reused.", 'https://www.federalregister.gov/reader-aids/developer-resources/rest-api'],
    ['Alternative.me', 'Fear and Greed Index', 'Commercial use is allowed when the credit sits right next to the number.', 'https://alternative.me/crypto/fear-and-greed-index/'],
    ["DefiLlama's free feed", 'Left out', 'Its terms cover personal, non commercial use and bar republishing without permission.', 'https://defillama.com/terms', 'out'],
  ].map(([n, g, p, u, c]) => `<div class="right ${c ?? ''}"><b>${esc(n)}</b><span>${esc(g)}</span><p>${esc(p)} <a href="${u}" target="_blank" rel="noreferrer">Read the page</a></p></div>`).join('');
}

load();
