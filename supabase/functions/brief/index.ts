// Reads the eight sources, stores each brief, and answers the page.
// Everything here runs on free public data and needs no outside key.
import postgres from "npm:postgres@3.4.5";
import { build, SOURCES, type Reading } from "./engine.ts";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
const RPC = "https://ethereum-rpc.publicnode.com";
const SELF = Deno.env.get("SUPABASE_URL") + "/functions/v1/brief";
const FEED = { btc: "0xF4030086522a5bEEa4988F8cA5B36dbC97BeE88c", eth: "0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419" };
const POOL = { btc: "0x99ac8cA7087fA4A2A1FB6357269965A2014ABc35", eth: "0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640" };
const USDT = "0xdAC17F958D2ee523a2206206994597C13D831ec7", USDC = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";
const T = { mint: "0xab8530f87dc9b59234c4623bf917212bb2536d647574c8e7e5da92c2ede0c9f8", burn: "0xcc16f5dbb4873280815c1ee09dbd06736cffcc184412cf7a71a0fdb75d397ca5", issue: "0xcb8241adb0c3fdb35b70c24ce35c5eb0c17af7431c99f827d44a445ca624176a", redeem: "0x702d5967f45f6513a38ffc42d6ba9bf230bd40e8f53b16363c7eb4fd2deb9a44", destroyed: "0x61e6e66b0d6339b2980aecc6ccc0039736791f0ccde9ed512e789a7fbdd698c6" };
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,OPTIONS" };
const out = (b: unknown, s = 200, h = {}) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "content-type": "application/json", ...h } });
const iso = (sec: number) => new Date(sec * 1000).toISOString();
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const word = (n: number | bigint) => n.toString(16).padStart(64, "0");
const call = (to: string, data: string) => ({ method: "eth_call", params: [{ to, data: "0x" + data }, "latest"] });
const w = (r: string, i: number) => BigInt("0x" + r.slice(2 + i * 64, 66 + i * 64));

class Get {
  tries = 1; bytes = 0; shas: string[] = [];
  constructor(public broken = false) {}
  async text(url: string, init: RequestInit = {}) {
    let err = "";
    for (let i = 0; i < 2; i++) {
      this.tries = Math.max(this.tries, i + 1);
      try {
        const r = await fetch(this.broken ? SELF + "?route=broken" : url, { ...init, ...(this.broken ? { method: "GET", body: undefined } : {}), headers: { "user-agent": "checked-brief-demo/1.0", ...(init.headers ?? {}) }, signal: AbortSignal.timeout(12000) });
        const b = await r.text();
        if (r.ok) { this.bytes += b.length; this.shas.push(await sha(b)); return b; }
        err = `Error ${r.status}`;
      } catch (e) { err = e instanceof Error && e.name === "TimeoutError" ? "No answer in 12 seconds" : "Could not connect"; }
      if (i === 0) await new Promise((r) => setTimeout(r, 400));
    }
    throw new Error(err);
  }
  async rpc(calls: any[]) {
    const b = await this.text(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(calls.map((c, i) => ({ jsonrpc: "2.0", id: i, ...c }))) });
    const j = JSON.parse(b); if (!Array.isArray(j)) throw new Error(j.error?.message ?? "Unexpected answer");
    j.sort((a: any, b: any) => a.id - b.id); const e = j.find((x: any) => x.error); if (e) throw new Error(e.error.message);
    return j.map((x: any) => x.result);
  }
}
const round = (r: string) => ({ p: Number(w(r, 1)) / 1e8, t: iso(Number(w(r, 3))) });
const cs = (a: string) => `https://etherscan.io/address/${a}#readContract`;

const FETCH: Record<string, { url: string; look: string; how: string; go: (g: Get) => Promise<{ asOf: string; vals: any; sample: string }> }> = {
  oracle: { url: RPC, look: cs(FEED.btc), how: "Reads latestRoundData and the last 90 rounds from the BTC / USD and ETH / USD contracts", go: async (g) => {
    const [b, e] = await g.rpc([call(FEED.btc, "feaf968c"), call(FEED.eth, "feaf968c")]), vals: any = { btc: round(b), eth: round(e), spark: {} };
    const cut = Date.now() - 864e5;
    for (const [k, r] of [["btc", b], ["eth", e]] as const) {
      const id = w(r, 0), res = await g.rpc(Array.from({ length: 90 }, (_, i) => call((FEED as any)[k], "9a6fc8f5" + word(id - BigInt(i)))));
      const rs = res.map(round).filter((x: any) => x.p > 0).reverse();
      const before = rs.filter((x: any) => Date.parse(x.t) <= cut).pop() ?? rs[0];
      vals[k + "24"] = before; vals.spark[k] = [before, ...rs.filter((x: any) => Date.parse(x.t) > cut)].map((x: any) => [Date.parse(x.t), Number(x.p.toFixed(2))]);
    }
    return { asOf: vals.btc.t < vals.eth.t ? vals.btc.t : vals.eth.t, vals, sample: `BTC / USD latestRoundData\n${b}\n\nETH / USD latestRoundData\n${e}` };
  } },
  dex: { url: RPC, look: cs(POOL.btc), how: "Reads the 5 minute average price from the WBTC / USDC and USDC / WETH pools", go: async (g) => {
    const ob = "883bdbfd" + word(32) + word(2) + word(300) + word(0);
    const [b, e, bl] = await g.rpc([call(POOL.btc, ob), call(POOL.eth, ob), { method: "eth_getBlockByNumber", params: ["latest", false] }]);
    const tick = (r: string) => Number(BigInt.asIntN(56, w(r, 4)) - BigInt.asIntN(56, w(r, 3))) / 300;
    return { asOf: iso(parseInt(bl.timestamp, 16)), vals: { btc: 1.0001 ** tick(b) * 100, eth: 1e12 / 1.0001 ** tick(e) }, sample: `WBTC / USDC observe(300, 0)\n${b}` };
  } },
  supply: { url: RPC, look: `https://etherscan.io/token/${USDC}`, how: "Adds up both token contracts, then every token created or destroyed in the last 7,190 blocks. USDC moved to another chain counts as destroyed here", go: async (g) => {
    const [t, c, bl] = await g.rpc([call(USDT, "18160ddd"), call(USDC, "18160ddd"), { method: "eth_getBlockByNumber", params: ["latest", false] }]);
    const n = parseInt(bl.number, 16), [logs] = await g.rpc([{ method: "eth_getLogs", params: [{ address: [USDT, USDC], topics: [Object.values(T)], fromBlock: "0x" + (n - 7190).toString(16), toBlock: "0x" + n.toString(16) }] }]);
    let made = 0, gone = 0, biggest: any = null;
    for (const l of logs) {
      const k = l.topics[0], amt = Number(k === T.destroyed ? w(l.data, 1) : w(l.data, 0)) / 1e6;
      if (k === T.mint || k === T.issue) { made += amt; if (!biggest || amt > biggest.amt) biggest = { amt, token: k === T.issue ? "USDT" : "USDC", tx: l.transactionHash }; } else gone += amt;
    }
    const usdt = Number(w(t, 0)) / 1e6, usdc = Number(w(c, 0)) / 1e6;
    return { asOf: iso(parseInt(bl.timestamp, 16)), vals: { usdt, usdc, total: usdt + usdc, made, gone, net: made - gone, biggest, events: logs.length }, sample: `USDT totalSupply\n${t}\n\nUSDC totalSupply\n${c}\n\n${logs.length} create and destroy events read` };
  } },
  chain: { url: RPC, look: "https://etherscan.io/blocks", how: "Reads the newest block header", go: async (g) => {
    const [b] = await g.rpc([{ method: "eth_getBlockByNumber", params: ["latest", false] }]);
    return { asOf: iso(parseInt(b.timestamp, 16)), vals: { fee: parseInt(b.baseFeePerGas, 16) / 1e9, block: parseInt(b.number, 16) }, sample: `block ${parseInt(b.number, 16)}\nbaseFeePerGas ${b.baseFeePerGas}\ntimestamp ${b.timestamp}\nhash ${b.hash}` };
  } },
  cftc: { url: "https://publicreporting.cftc.gov/resource/gpe5-46if.json", look: "https://publicreporting.cftc.gov/", how: "Reads the leveraged funds column for bitcoin futures, contract code 133741", go: async (g) => {
    const b = await g.text("https://publicreporting.cftc.gov/resource/gpe5-46if.json?$limit=60&$order=report_date_as_yyyy_mm_dd%20DESC&$select=report_date_as_yyyy_mm_dd,contract_market_name,contract_units,open_interest_all,lev_money_positions_long,lev_money_positions_short&$where=" + encodeURIComponent("cftc_contract_market_code='133741'"));
    const btc = JSON.parse(b).map((r: any) => ({ d: r.report_date_as_yyyy_mm_dd.slice(0, 10), oi: +r.open_interest_all, long: +r.lev_money_positions_long, short: +r.lev_money_positions_short }));
    if (!btc.length) throw new Error("Answered with no rows");
    return { asOf: btc[0].d + "T21:00:00.000Z", vals: { btc }, sample: b.slice(0, 520) };
  } },
  treasury: { url: "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml", look: "https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics", how: "Reads the 2 and 10 year points of the daily par yield curve", go: async (g) => {
    const rows: any[] = [], now = new Date();
    for (let k = 0; k < 2 && rows.length < 2; k++) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - k, 1));
      rows.push(...yields(await g.text(`https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=${d.toISOString().slice(0, 7).replace("-", "")}`)));
    }
    if (!rows.length) throw new Error("Answered with no rows");
    rows.sort((a, b) => (a.d < b.d ? 1 : -1));
    return { asOf: rows[0].d + "T21:00:00.000Z", vals: { rows: rows.slice(0, 25) }, sample: rows.slice(0, 5).map((r) => `${r.d}  2 year ${r.y2}  10 year ${r.y10}`).join("\n") };
  } },
  register: { url: "https://www.federalregister.gov/api/v1/documents.json", look: "https://www.federalregister.gov/", how: "Searches new US government filings for crypto terms, then keeps the ones whose title is about crypto", go: async (g) => {
    const f = ["title", "publication_date", "type", "agency_names", "html_url", "document_number"].map((x) => "&fields[]=" + x).join(""), seen = new Map<string, any>(); let first = "";
    let newest = "";
    for (const q of ['"bitcoin"', '"crypto asset"', '"digital asset"', '"stablecoin"']) {
      const b = await g.text(`https://www.federalregister.gov/api/v1/documents.json?per_page=20&order=newest&conditions[term]=${encodeURIComponent(q)}${f}`); first ||= b;
      for (const d of JSON.parse(b).results ?? []) { if (d.publication_date > newest) newest = d.publication_date; seen.set(d.document_number, { id: d.document_number, title: d.title, date: d.publication_date, type: d.type, agency: (d.agency_names ?? []).slice(-1)[0] ?? "", url: d.html_url }); }
    }
    const docs = [...seen.values()].filter((d) => /bitcoin|ether\b|ethereum|crypto|digital asset|stablecoin|tokeniz|blockchain|solana|genius act/i.test(d.title) && Date.now() - Date.parse(d.date) < 21 * 864e5).sort((a, b) => (a.date < b.date ? 1 : -1));
    if (!newest) throw new Error("Answered with no filings");
    return { asOf: newest + "T13:00:00.000Z", vals: { docs, read: seen.size }, sample: first.slice(0, 520) };
  } },
  mood: { url: "https://api.alternative.me/fng/", look: "https://alternative.me/crypto/fear-and-greed-index/", how: "Reads today's score and the last 91 days", go: async (g) => {
    const b = await g.text("https://api.alternative.me/fng/?limit=91"), days = JSON.parse(b).data.map((d: any) => ({ v: +d.value, c: d.value_classification, t: iso(+d.timestamp) }));
    return { asOf: days[0].t, vals: { days }, sample: b.slice(0, 420) };
  } },
};
function yields(x: string) {
  return x.split("<entry>").slice(1).map((e) => ({ d: e.match(/NEW_DATE[^>]*>(\d{4}-\d\d-\d\d)/)?.[1] ?? "", y2: +(e.match(/BC_2YEAR[^>]*>([\d.-]+)/)?.[1] ?? NaN), y10: +(e.match(/BC_10YEAR[^>]*>([\d.-]+)/)?.[1] ?? NaN) })).filter((r) => r.d);
}
async function read(id: string, broken = false): Promise<Reading> {
  const f = FETCH[id], g = new Get(broken), t0 = Date.now(), at = new Date().toISOString(), b = { id, at, url: f.url, look: f.look, how: f.how };
  try { const r = await f.go(g); return { ...b, ok: true, ...r, tries: g.tries, ms: Date.now() - t0, bytes: g.bytes, sha: g.shas.length > 1 ? await sha(g.shas.join("")) : g.shas[0] }; }
  catch (e) { return { ...b, ok: false, asOf: null, vals: null, tries: g.tries, ms: Date.now() - t0, bytes: 0, sha: null, error: e instanceof Error ? e.message : String(e) }; }
}
const moves = (v: number[]) => v.slice(1).map((x, i) => (x / v[i] - 1) * 100);
async function history() {
  const rows = await sql`select series, day, v from brief.history order by series, day`, by: Record<string, number[]> = {};
  for (const r of rows) (by[r.series] ??= []).push(Number(r.v));
  const y = by.y10 ?? [];
  return { btc: moves(by.btc ?? []).slice(-90), eth: moves(by.eth ?? []).slice(-90), y10: y.slice(1).map((x, i) => Math.round((x - y[i]) * 100)).slice(-91, -1) };
}
const pack = (d: any, run: string, rs: any) => ({ btc: rs.oracle.ok ? rs.oracle.vals.btc.p : rs.dex.ok ? rs.dex.vals.btc : null, eth: rs.oracle.ok ? rs.oracle.vals.eth.p : rs.dex.ok ? rs.dex.vals.eth : null, lines: Object.fromEntries(d.lines.filter((l: any) => ["ok", "flag", "backup"].includes(l.status)).map((l: any) => [l.id, { run, asOf: l.asOf, line: l }])) });

async function run(kind: string) {
  const t0 = Date.now(), rs = Object.fromEntries((await Promise.all(Object.keys(SOURCES).map((id) => read(id)))).map((r) => [r.id, r]));
  const now = new Date().toISOString(), hist = await history();
  return await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(4711)`;
    const [p] = await tx`select no, hash, pack from brief.briefs order by no desc limit 1`, prev = p?.pack ?? {};
    const d: any = build(rs, now, { hist, last: prev, prevHash: p?.hash ?? null, seq: (p?.no ?? 0) + 1 }), hash = await sha(d.canon);
    const np = pack(d, now, rs); np.lines = { ...(prev.lines ?? {}), ...np.lines };
    const { canon, ...doc } = d; doc.kind = kind; doc.took = Date.now() - t0;
    await tx`insert into brief.briefs(no, kind, run_at, doc, canon, hash, prev_hash, pack, prev_pack, readings, hist) values (${d.no}, ${kind}, ${now}, ${tx.json(doc)}, ${canon}, ${hash}, ${p?.hash ?? null}, ${tx.json(np as any)}, ${tx.json(prev)}, ${tx.json(rs as any)}, ${tx.json(hist)})`;
    await tx`update brief.briefs set readings = null where no < ${d.no - 9}`;
    if (kind === "daily") for (const k of ["btc", "eth"] as const) if (rs.oracle.ok) await tx`insert into brief.history(series, day, v) values (${k}, ${now.slice(0, 10)}, ${rs.oracle.vals[k].p}) on conflict (series, day) do update set v = excluded.v`;
    if (rs.treasury.ok) for (const r of rs.treasury.vals.rows) await tx`insert into brief.history(series, day, v) values ('y10', ${r.d}, ${r.y10}) on conflict (series, day) do update set v = excluded.v`;
    return d.no;
  });
}
async function backfill() {
  const g = new Get(), end = Math.floor(Date.now() / 864e5) * 86400 + 43200, targets = Array.from({ length: 92 }, (_, i) => end - i * 86400).filter((t) => t * 1000 < Date.now()).slice(0, 91), res: any = {};
  for (const k of ["btc", "eth"] as const) {
    const [l] = await g.rpc([call(FEED[k], "feaf968c")]), id = w(l, 0), top = Number(id & ((1n << 64n) - 1n)), ph = id >> 64n << 64n;
    const lo = targets.map(() => Math.max(1, top - 9000)), hi = targets.map(() => top);
    for (let i = 0; i < 15; i++) {
      const mid = lo.map((a, j) => Math.ceil((a + hi[j]) / 2)), r = (await g.rpc(mid.map((m) => call(FEED[k], "9a6fc8f5" + word(ph + BigInt(m)))))).map(round);
      r.forEach((x: any, j: number) => { if (Date.parse(x.t) / 1000 <= targets[j]) lo[j] = mid[j]; else hi[j] = mid[j] - 1; });
    }
    const r = (await g.rpc(lo.map((m) => call(FEED[k], "9a6fc8f5" + word(ph + BigInt(m)))))).map(round);
    let worst = 0;
    for (let j = 0; j < targets.length; j++) { const gap = targets[j] - Date.parse(r[j].t) / 1000; worst = Math.max(worst, gap); if (gap < 7200) await sql`insert into brief.history(series, day, v) values (${k}, ${iso(targets[j]).slice(0, 10)}, ${r[j].p}) on conflict (series, day) do update set v = excluded.v`; }
    res[k] = { n: targets.length, worst, top };
  }
  const y = yields(await g.text(`https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value=${new Date().getUTCFullYear()}`));
  for (const r of y) if (r.y10) await sql`insert into brief.history(series, day, v) values ('y10', ${r.d}, ${r.y10}) on conflict (series, day) do update set v = excluded.v`;
  res.y10 = y.length; return res;
}
const show = (b: any) => ({ ...b.doc, hash: b.hash, before: b.prev_hash, canon: b.canon });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const u = new URL(req.url), route = u.searchParams.get("route") ?? "latest";
  try {
    if (route === "broken") { await new Promise((r) => setTimeout(r, 250)); return out({ error: "This address always fails. The demo uses it to test a source that is down." }, 503); }
    if (route === "latest") {
      const [b] = await sql`select doc, hash, prev_hash, canon from brief.briefs order by no desc limit 1`;
      const past = await sql`select no, kind, run_at, hash, prev_hash, canon, doc->>'headline' as headline, (doc->>'passed')::int as passed, (doc->>'total')::int as total from brief.briefs order by no desc limit 14`;
      return b ? out({ brief: show(b), past }, 200, { "cache-control": "public, max-age=30" }) : out({ error: "No brief yet" }, 404);
    }
    if (route === "test" && req.method === "POST") {
      const { source, fault } = await req.json().catch(() => ({}));
      if (!Object.hasOwn(SOURCES, source ?? "") || !["down", "old", "wrong"].includes(fault)) return out({ error: "Pick a source and a fault" }, 400);
      const [b] = await sql`select no, run_at, readings, prev_pack, prev_hash, hist from brief.briefs where readings is not null order by no desc limit 1`;
      const t0 = Date.now(), rs = structuredClone(b.readings), now = new Date(b.run_at).toISOString();
      if (fault === "down") rs[source] = await read(source, true);
      else tamper(rs[source], source, fault);
      const d: any = build(rs, now, { hist: b.hist, last: b.prev_pack, prevHash: b.prev_hash, seq: b.no }), hash = await sha(d.canon); const { canon, ...doc } = d;
      return out({ ...doc, hash, took: Date.now() - t0, test: { source, fault } });
    }
    if (route === "run" && req.method === "POST") {
      const key = req.headers.get("x-run-key"), [s] = await sql`select v from brief.settings where k = 'run_key'`;
      if (!key || key !== s?.v) return out({ error: "Not allowed" }, 403);
      if (u.searchParams.get("kind") === "backfill") return out(await backfill());
      return out({ no: await run(u.searchParams.get("kind") === "extra" ? "extra" : "daily") });
    }
    return out({ error: "Not found" }, 404);
  } catch (e) { console.error(e); return out({ error: "Something went wrong" }, 500); }
});
function tamper(r: any, id: string, fault: string) {
  if (!r.ok) return;
  if (fault === "old") {
    const back = ({ oracle: 9 * 60, dex: 180, supply: 180, chain: 180, cftc: 40 * 1440, treasury: 12 * 1440, register: 30 * 1440, mood: 5 * 1440 } as any)[id] * 6e4, sh = (t: string) => new Date(Date.parse(t) - back).toISOString();
    r.asOf = sh(r.asOf); if (id === "oracle") { r.vals.btc.t = sh(r.vals.btc.t); r.vals.eth.t = sh(r.vals.eth.t); }
  } else {
    const v = r.vals;
    if (id === "oracle") { v.btc.p *= 10; v.eth.p *= 10; } else if (id === "dex") { v.btc *= 0.9; v.eth *= 0.9; } else if (id === "supply") { v.net = v.total * 0.4; }
    else if (id === "chain") v.fee = 1e6; else if (id === "cftc") v.btc[0].short *= 100; else if (id === "treasury") v.rows[0].y10 *= 10; else if (id === "register") v.docs = [{ title: "", date: "" }]; else if (id === "mood") v.days[0].v = 512;
  }
}
