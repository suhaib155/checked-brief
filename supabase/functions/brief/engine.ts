// The checks and the wording. No network here: same readings in, same brief out.
export type Reading = {
  id: string; ok: boolean; at: string; asOf: string | null; url: string; look: string; how: string;
  tries: number; ms: number; bytes: number; sha: string | null; error?: string; sample?: string; vals: any;
};
export type Check = { name: string; ok: boolean | null; detail: string };
export type Line = {
  id: string; source: string; label: string; big: string; unit: string; move: string; dir: number;
  text: string; head: string; status: "ok" | "flag" | "backup" | "last" | "held"; note: string;
  asOf: string | null; rank: { n: number; of: number; words: string } | null; lead: boolean; nums: string[];
};
export const SOURCES: Record<string, { name: string; short: string; limitMin: number; limit: string }> = {
  oracle: { name: "Chainlink price contracts on Ethereum", short: "Price contracts", limitMin: 75, limit: "75 minutes" },
  dex: { name: "Uniswap pools on Ethereum", short: "Exchange pools", limitMin: 5, limit: "5 minutes" },
  supply: { name: "USDT and USDC contracts on Ethereum", short: "Dollar tokens", limitMin: 5, limit: "5 minutes" },
  chain: { name: "Ethereum's latest block", short: "Network", limitMin: 5, limit: "5 minutes" },
  cftc: { name: "CFTC Commitments of Traders", short: "Futures", limitMin: 12 * 1440, limit: "12 days" },
  treasury: { name: "US Treasury par yield curve", short: "US rates", limitMin: 5 * 1440, limit: "5 days" },
  register: { name: "Federal Register", short: "Filings", limitMin: 6 * 1440, limit: "6 days" },
  mood: { name: "Alternative.me Fear and Greed Index", short: "Mood", limitMin: 30 * 60, limit: "30 hours" },
};
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const day = (s: string) => { const d = new Date(s); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };
export const clock = (s: string) => new Date(s).toISOString().slice(11, 16) + " UTC";
export const when = (s: string) => `${day(s)}, ${clock(s)}`;
const usd = (n: number, d = 0) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const num = (n: number, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const age = (min: number) => min < 1 ? "under a minute old" : min < 90 ? `${Math.round(min)} minutes old` : min < 2880 ? `${num(min / 60, min < 600 ? 1 : 0)} hours old` : `${Math.round(min / 1440)} days old`;
const pct = (a: number, b: number) => (a / b - 1) * 100;
const updown = (x: number, d: number) => Number(Math.abs(x).toFixed(d)) === 0 ? 0 : Math.sign(x);
const beats = (cur: number, hist: number[]) => hist.filter((h) => Math.abs(h) < Math.abs(cur)).length;

const RANGE: Record<string, (v: any, last: any) => string | null> = {
  oracle: (v, last) => {
    for (const k of ["btc", "eth"]) {
      const ref = v[k + "24"]?.p ?? last?.[k];
      if (!(v[k].p > 0)) return `${k.toUpperCase()} price is not a positive number`;
      if (ref && Math.abs(pct(v[k].p, ref)) > 30) return `${k.toUpperCase()} at ${usd(v[k].p)} is ${num(Math.abs(pct(v[k].p, ref)))}% away from the day before`;
    }
    return null;
  },
  dex: (v) => (v.btc > 0 && v.eth > 0 ? null : "A pool price is not a positive number"),
  supply: (v) => Math.abs(v.net) / v.total > 0.05 ? `A ${num(Math.abs(v.net) / v.total * 100)}% change in one day is not believable` : v.total > 5e10 && v.total < 2e12 ? null : `A total of ${usd(v.total / 1e9)} billion is outside the believable range`,
  chain: (v) => (v.fee > 0 && v.fee < 2000 ? null : `A base fee of ${num(v.fee)} gwei is outside 0 to 2,000`),
  cftc: (v) => { const r = v.btc[0]; return r && r.oi > 0 && r.long <= r.oi && r.short <= r.oi ? null : "One side adds up to more than all open contracts"; },
  treasury: (v) => { const r = v.rows[0]; return r && r.y10 > -1 && r.y10 < 20 && r.y2 > -1 && r.y2 < 20 ? null : `A 10 year yield of ${num(r?.y10 ?? NaN, 2)}% is outside the believable range`; },
  register: (v) => (Array.isArray(v.docs) && v.docs.every((d: any) => d.title && /^\d{4}-/.test(d.date)) ? null : "Filings came back without titles or dates"),
  mood: (v) => { const x = v.days[0]?.v; return x >= 0 && x <= 100 ? null : `A score of ${num(x)} is outside 0 to 100`; },
};

export function checkSource(r: Reading, now: string, last: any) {
  const S = SOURCES[r.id], c: Check[] = [];
  c.push({ name: "Answered", ok: r.ok, detail: r.ok ? `${r.tries > 1 ? "After a retry, in" : "In"} ${num(r.ms)} ms` : `${r.error ?? "No answer"}, after ${r.tries} tries` });
  if (!r.ok) return c;
  const mins = (Date.parse(now) - Date.parse(r.asOf!)) / 6e4;
  c.push({ name: "Fresh", ok: mins <= S.limitMin && mins > -30, detail: mins <= -30 ? "Dated in the future" : `${age(Math.max(0, mins))}, limit ${S.limit}` });
  const bad = RANGE[r.id](r.vals, last);
  c.push({ name: "Believable", ok: !bad, detail: bad ?? "Inside the expected range" });
  return c;
}

export function build(rs: Record<string, Reading>, now: string, ctx: { hist: Record<string, number[]>; last: any; prevHash: string | null; seq: number }) {
  const checks: Record<string, Check[]> = {};
  for (const id in rs) checks[id] = checkSource(rs[id], now, ctx.last);
  const solid = (id: string) => checks[id].every((c) => c.ok === true), both = solid("oracle") && solid("dex");
  const gap = both ? Math.max(Math.abs(pct(rs.dex.vals.btc, rs.oracle.vals.btc.p)), Math.abs(pct(rs.dex.vals.eth, rs.oracle.vals.eth.p))) : 0;
  for (const id of ["oracle", "dex"]) if (solid(id)) checks[id].push({ name: "Second source agrees", ok: both ? gap <= 1.5 : null, detail: both ? `${gap <= 1.5 ? "Within" : "Off by"} ${num(gap, gap < 1 ? 2 : 1)}%, limit 1.5%` : "The other price source failed, so this was not compared" });
  const core = (id: string) => checks[id].filter((c) => c.name !== "Second source agrees").every((c) => c.ok === true);
  const why = (id: string) => { const f = checks[id].find((c) => c.ok === false); return f ? `${SOURCES[id].name}: ${f.detail}` : ""; };
  const lines: Line[] = [], alerts: string[] = [];
  const last = ctx.last ?? {};
  const agree = checks.oracle.find((c) => c.name === "Second source agrees")?.ok;
  const base = { rank: null, lead: false, note: "", dir: 0, move: "", unit: "" } as const;
  const lastOr = (id: string, source: string, label: string) => {
    const l = last.lines?.[id], w = why(source);
    const recent = l && Date.parse(now) - Date.parse(l.run) < 26 * 36e5 && Date.parse(now) - Date.parse(l.asOf) < SOURCES[source].limitMin * 6e4 + 26 * 36e5;
    if (recent) {
      alerts.push(`${label}: used the last good reading from ${when(l.asOf)}. ${w}.`);
      lines.push({ ...l.line, status: "last", rank: null, lead: false, note: `Last good reading, from ${when(l.asOf)}`, text: `${l.line.text.replace(/\.$/, "")} (last good reading, ${when(l.asOf)}).`, nums: [...l.line.nums, when(l.asOf)] });
    } else {
      alerts.push(`${label}: left out of the brief. ${w}.`);
      lines.push({ ...base, id, source, label, big: "Held", text: "", head: "", status: "held", note: "Left out until the source passes", asOf: rs[source]?.asOf ?? null, nums: [] });
    }
  };

  // Prices, with the exchange pools as the backup
  for (const [k, name] of [["btc", "Bitcoin"], ["eth", "Ether"]] as const) {
    if (core("oracle")) {
      const v = rs.oracle.vals, p = v[k].p, m = pct(p, v[k + "24"].p), d = updown(m, 1), h = ctx.hist[k] ?? [];
      const n = beats(m, h), rank = h.length >= 30 ? { n, of: h.length, words: `Bigger than ${n} of the last ${h.length} daily moves` } : null;
      const flag = agree === false;
      const mv = d === 0 ? "flat" : `${d > 0 ? "up" : "down"} ${num(Math.abs(m), 1)}%`;
      lines.push({ ...base, id: k, source: "oracle", label: name, big: usd(p), move: mv, dir: d, asOf: v[k].t, status: flag ? "flag" : "ok",
        note: flag ? "Published with a warning: the second source disagrees" : "", rank, lead: !flag,
        text: `${name} is at ${usd(p)}, ${mv} in 24 hours.`, head: d === 0 ? `${name} is flat at ${usd(p)}` : `${name} is ${mv} to ${usd(p)}`, nums: [usd(p), num(Math.abs(m), 1), "24"] });
      if (flag && k === "btc") alerts.push(`Prices: published with a warning. ${why("dex") || why("oracle")}.`);
    } else if (core("dex")) {
      const p = rs.dex.vals[k], y = last[k], m = y ? pct(p, y) : null, d = m === null ? 0 : updown(m, 1);
      const mv = m === null ? "" : d === 0 ? "flat" : `${d > 0 ? "up" : "down"} ${num(Math.abs(m), 1)}%`;
      lines.push({ ...base, id: k, source: "dex", label: name, big: usd(p), move: mv, dir: d, asOf: rs.dex.asOf, status: "backup", note: "Backup source: the exchange pools",
        text: `${name} is at ${usd(p)}${mv ? `, ${mv} since the last brief` : ""}.`, head: `${name} is at ${usd(p)}`, nums: [usd(p), ...(m === null ? [] : [num(Math.abs(m), 1)])] });
      if (k === "btc") alerts.push(`Prices: switched to the backup source. ${why("oracle")}.`);
    } else lastOr(k, "oracle", name);
  }
  if (core("oracle") && !core("dex")) alerts.push(`Price backup: not usable right now. ${why("dex")}.`);

  if (core("supply")) {
    const v = rs.supply.vals, d = updown(v.net / 1e6, 0), a = num(Math.abs(v.net) / 1e6), t = num(v.total / 1e9, 1);
    const b = v.biggest?.amt ?? 0, big = b >= 1e9 ? `${num(b / 1e9, 1)} billion` : b >= 5e7 ? `${num(b / 1e6)} million` : null;
    lines.push({ ...base, id: "supply", source: "supply", label: "Dollar tokens", big: `$${t}B`, move: d === 0 ? "flat" : `${d > 0 ? "up" : "down"} $${a}M`, dir: d, asOf: rs.supply.asOf, status: "ok",
      text: `USDT and USDC on Ethereum total $${t} billion, ${d === 0 ? "unchanged" : `${d > 0 ? "up" : "down"} $${a} million`} in 24 hours.${big ? ` The largest single issue was $${big} of ${v.biggest.token}.` : ""}`,
      head: `Dollar tokens on Ethereum ${d >= 0 ? "grow" : "shrink"} by $${a} million`, nums: [t, a, "24", ...(big ? [big] : [])] });
  } else lastOr("supply", "supply", "Dollar tokens");

  if (core("cftc")) {
    const [r, q] = rs.cftc.vals.btc, net = r.long - r.short, pn = q ? q.long - q.short : net, ch = net - pn;
    const h = rs.cftc.vals.btc.slice(1, 54).map((x: any, i: number, a: any[]) => a[i + 1] ? (x.long - x.short) - (a[i + 1].long - a[i + 1].short) : null).filter((x: any) => x !== null);
    const n = beats(ch, h), side = net < 0 ? "short" : "long", fresh = last.lines?.cftc && last.lines.cftc.asOf !== rs.cftc.asOf;
    const grew = Math.abs(net) > Math.abs(pn);
    lines.push({ ...base, id: "cftc", source: "cftc", label: "Hedge funds in CME bitcoin futures", big: num(Math.abs(net)), unit: `contracts net ${side}`, move: `${grew ? "up" : "down"} ${num(Math.abs(ch))}`, dir: grew ? 1 : -1, asOf: rs.cftc.asOf, status: "ok",
      rank: h.length >= 20 ? { n, of: h.length, words: `Bigger than ${n} of the last ${h.length} report changes` } : null, lead: !!fresh,
      text: `Leveraged funds, mostly hedge funds, hold ${num(Math.abs(net))} more ${side} than ${side === "short" ? "long" : "short"} contracts in CME bitcoin futures, ${num(Math.abs(ch))} ${grew ? "more" : "fewer"} than the report before (positions on ${day(rs.cftc.asOf!)}).`,
      head: `Hedge funds' ${side} position in bitcoin futures ${grew ? "grows" : "shrinks"}`, nums: [num(Math.abs(net)), num(Math.abs(ch)), day(rs.cftc.asOf!)] });
  } else lastOr("cftc", "cftc", "Futures positions");

  if (core("treasury")) {
    const [r, q] = rs.treasury.vals.rows, bp = q ? Math.round((r.y10 - q.y10) * 100) : 0, h = ctx.hist.y10 ?? [];
    const isNew = !last.lines?.treasury || last.lines.treasury.asOf !== rs.treasury.asOf, n = beats(bp, h);
    lines.push({ ...base, id: "treasury", source: "treasury", label: "10 year US yield", big: `${num(r.y10, 2)}%`, move: bp === 0 ? "flat" : `${bp > 0 ? "up" : "down"} ${Math.abs(bp)} bp`, dir: Math.sign(bp), asOf: rs.treasury.asOf, status: "ok",
      rank: h.length >= 30 ? { n, of: h.length, words: `Bigger than ${n} of the last ${h.length} daily moves` } : null, lead: isNew,
      text: `The 10 year US Treasury yield closed at ${num(r.y10, 2)}% on ${day(rs.treasury.asOf!)}, ${bp === 0 ? "unchanged" : `${bp > 0 ? "up" : "down"} ${Math.abs(bp)} basis points`}. The 2 year is at ${num(r.y2, 2)}%.`,
      head: bp === 0 ? `US 10 year yield holds at ${num(r.y10, 2)}%` : `US 10 year yield ${bp > 0 ? "rises" : "falls"} to ${num(r.y10, 2)}%`, nums: ["10", "2", num(r.y10, 2), num(r.y2, 2), String(Math.abs(bp)), day(rs.treasury.asOf!)] });
  } else lastOr("treasury", "treasury", "10 year US yield");

  if (core("mood")) {
    const ds = rs.mood.vals.days, v = ds[0].v, y = ds[1]?.v ?? v, rest = ds.slice(1, 91), lo = rest.filter((d: any) => d.v > v).length, hi = rest.filter((d: any) => d.v < v).length;
    const low = lo >= hi, n = Math.max(lo, hi), d = Math.sign(v - y);
    lines.push({ ...base, id: "mood", source: "mood", label: "Fear and Greed Index", big: String(v), unit: `out of 100, ${ds[0].c}`, move: d === 0 ? "flat" : `${d > 0 ? "up" : "down"} ${Math.abs(v - y)}`, dir: d, asOf: rs.mood.asOf, status: "ok",
      rank: rest.length >= 30 ? { n, of: rest.length, words: `${low ? "Lower" : "Higher"} than ${n} of the last ${rest.length} days` } : null, lead: true,
      text: `The Fear and Greed Index from Alternative.me is at ${v} out of 100 (${ds[0].c}), ${d === 0 ? "the same as" : `${Math.abs(v - y)} ${d > 0 ? "above" : "below"}`} the day before.`,
      head: `Crypto mood sits at ${v} out of 100, ${low ? "lower" : "higher"} than ${n} of the last ${rest.length} days`, nums: [String(v), "100", String(Math.abs(v - y)), String(n), String(rest.length)] });
  } else lastOr("mood", "mood", "Fear and Greed Index");

  if (core("chain")) {
    const v = rs.chain.vals, f = v.fee < 10 ? num(v.fee, 2) : num(v.fee), px = core("oracle") ? rs.oracle.vals.eth.p : core("dex") ? rs.dex.vals.eth : null;
    const cost = px ? v.fee * 1e-9 * 21000 * px : null, cs = cost === null ? null : cost < 0.01 ? "under $0.01" : usd(cost, 2);
    lines.push({ ...base, id: "chain", source: "chain", label: "Ethereum base fee", big: f, unit: "gwei", asOf: rs.chain.asOf, status: "ok", 
      text: `Ethereum's base fee is ${f} gwei${cs ? `, so a plain transfer costs ${cs.startsWith("under") ? cs : "about " + cs}` : ""}.`, head: `Ethereum fees at ${f} gwei`, nums: [f, ...(cs ? [cs.replace("under ", "")] : [])] });
  } else lastOr("chain", "chain", "Ethereum base fee");

  let filings: any[] = [], filingState = "ok";
  if (core("register")) filings = rs.register.vals.docs.slice(0, 4);
  else { filingState = "held"; alerts.push(`Filings: left out of the brief. ${why("register")}.`); }

  const share = (l: Line) => (l.rank ? l.rank.n / l.rank.of : 0);
  const lead = lines.filter((l) => l.lead && l.rank && l.status === "ok").sort((a, b) => share(b) - share(a))[0] ?? lines.find((l) => l.text);
  const passed = Object.keys(rs).filter((id) => checks[id].every((c) => c.ok !== false)).length, total = Object.keys(rs).length;
  const shown = lines.filter((l) => l.text);
  const headline = lead ? lead.head : "Every source is held today";
  const src = [...new Set([...shown.map((l) => l.source), ...(filings.length ? ["register"] : [])])].map((s) => SOURCES[s].name).join("; ");
  const foot = `Checked ${when(now)}. ${passed} of ${total} sources passed. Information only, not advice.`;
  const order = [...shown].sort((a, b) => Number(b === lead) - Number(a === lead));
  const drafts = {
    telegram: `Daily market brief, ${day(now)}\n\n${headline}\n\n${order.map((l) => "• " + l.text).join("\n")}${filings.length ? `\n\nNew official filings\n${filings.slice(0, 2).map((f) => `• ${f.title} (${f.agency}, ${day(f.date)})`).join("\n")}` : ""}\n\nSources: ${src}\n${foot}`,
    x: `${headline}.\n\n${order.filter((l) => ["btc", "eth", "mood", "treasury"].includes(l.id)).map((l) => `${l.id === "mood" ? "Fear and Greed (Alternative.me)" : l.label}: ${l.big}${l.move && l.move !== "flat" ? ` (${l.move})` : ""}${l.status === "last" ? " (last good reading)" : ""}`).join("\n")}\n\nChecked ${when(now)}. Not advice.`,
    email: `Subject: ${headline}\n\nGood morning,\n\n${order.map((l) => l.text).join("\n\n")}${filings.length ? `\n\nNew in the Federal Register:\n\n${filings.map((f) => `${f.title}\n${f.agency}, published ${day(f.date)}\n${f.url}`).join("\n\n")}` : ""}\n\nSources: ${src}.\n${foot}`,
  };
  const allowed = [...new Set([...lines.flatMap((l) => [...l.nums, l.big, l.move, l.unit]), ...filings.flatMap((f) => [f.title, f.url, day(f.date)]), when(now), day(now), `${passed} ${total}`, ...lines.filter((l) => l.status === "last").map((l) => l.note), "10", "2", "24", "100"].flatMap((s) => s.match(/\d[\d,.]*\d|\d/g) ?? []))];
  const guard = { numbers: allowed, unknown: [] as string[], words: [] as string[], read: 0 };
  for (const t of Object.values(drafts)) {
    const found = t.match(/\d[\d,.]*\d|\d/g) ?? []; guard.read += found.length;
    guard.unknown.push(...found.filter((x) => !allowed.includes(x)));
    const own = filings.reduce((s, f) => s.replaceAll(f.title, "").replaceAll(f.url, ""), t);
    guard.words.push(...(own.match(ADVICE) ?? []));
  }
  const canon = JSON.stringify({ no: ctx.seq, run: now, before: ctx.prevHash, headline, lines: lines.map((l) => [l.id, l.status, l.text, l.asOf]), filings: filings.map((f) => f.id), sources: Object.values(rs).map((r) => [r.id, r.ok, r.sha, checks[r.id].map((c) => c.ok)]) });
  const reading = Object.fromEntries(Object.values(rs).map((r) => [r.id, { name: SOURCES[r.id].name, short: SOURCES[r.id].short, ok: r.ok, at: r.at, asOf: r.asOf, url: r.url, look: r.look, how: r.how, tries: r.tries, ms: r.ms, bytes: r.bytes, sha: r.sha, error: r.error, sample: r.sample, checks: checks[r.id], pass: checks[r.id].every((c) => c.ok !== false) }]));
  return { no: ctx.seq, run: now, headline, lead: lead?.id ?? null, passed, total, lines, filings, filingState, alerts, drafts, guard, sources: reading, spark: core("oracle") ? rs.oracle.vals.spark : null, canon };
}
export const ADVICE = /\b(buy|sell|bullish|bearish|should|guaranteed?|recommend(ed)?|profits?|price target|to the moon)\b/gi;
