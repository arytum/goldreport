// Builds data/report.json: 30 years of monthly gold prices, ~20 factors that
// influence gold, statistics on each relationship, and a statistical outlook.
// Run with: npm run data
// Sources: FRED (St. Louis Fed), Yahoo Finance, datahub.io gold-prices,
// Caldara & Iacoviello Geopolitical Risk Index, World Gold Council (annual, curated).

import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as XLSX from "xlsx";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const UA = "Mozilla/5.0 (compatible; goldreport-data/1.0)";
const YEARS = 30;

async function get(url, as = "text", tries = 4) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA },
        signal: AbortSignal.timeout(60000),
      });
      if (!res.ok) throw new Error(`${res.status} for ${url}`);
      const out = as === "json" ? await res.json() : as === "buffer" ? Buffer.from(await res.arrayBuffer()) : await res.text();
      if (as === "text" && out.trim().length < 20) throw new Error(`empty response for ${url}`);
      return out;
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
  throw lastErr;
}

// ---------- fetchers: each returns Map<'YYYY-MM', number> ----------

async function fred(id) {
  const csv = await get(
    `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=1994-01-01&fq=Monthly&fam=avg`,
  );
  const m = new Map();
  for (const line of csv.trim().split("\n").slice(1)) {
    const [d, v] = line.split(",");
    const n = Number(v);
    if (v !== "" && v !== "." && Number.isFinite(n)) m.set(d.slice(0, 7), n);
  }
  if (m.size < 12) throw new Error(`FRED ${id}: too few rows`);
  return m;
}

async function fredQuarterly(id) {
  const csv = await get(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=1994-01-01`);
  const m = new Map();
  for (const line of csv.trim().split("\n").slice(1)) {
    const [d, v] = line.split(",");
    const n = Number(v);
    if (v !== "" && v !== "." && Number.isFinite(n)) m.set(d.slice(0, 7), n);
  }
  return m;
}

async function yahoo(symbol, interval = "1mo", from = "1994-01-01") {
  const p1 = Math.floor(new Date(from).getTime() / 1000);
  const p2 = Math.floor(Date.now() / 1000) + 86400;
  const j = await get(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${p1}&period2=${p2}&interval=${interval}`,
    "json",
  );
  const r = j.chart.result[0];
  const close = r.indicators.quote[0].close;
  const rows = [];
  r.timestamp.forEach((t, i) => {
    if (close[i] != null) rows.push([new Date((t + (r.meta.gmtoffset ?? 0)) * 1000).toISOString().slice(0, 10), close[i]]);
  });
  return { rows, meta: r.meta };
}

// Monthly average of daily closes -> Map<'YYYY-MM', number>
function monthlyAvg(rows) {
  const acc = new Map();
  for (const [d, v] of rows) {
    const k = d.slice(0, 7);
    const a = acc.get(k) ?? [0, 0];
    a[0] += v;
    a[1] += 1;
    acc.set(k, a);
  }
  return new Map([...acc].map(([k, [s, n]]) => [k, s / n]));
}

async function goldMonthlyHistory() {
  const csv = await get("https://raw.githubusercontent.com/datasets/gold-prices/main/data/monthly.csv");
  const m = new Map();
  for (const line of csv.trim().split("\n").slice(1)) {
    const [d, v] = line.split(",");
    if (Number.isFinite(Number(v))) m.set(d, Number(v));
  }
  return m;
}

async function gpr() {
  const buf = await get("https://www.matteoiacoviello.com/gpr_files/data_gpr_export.xls", "buffer");
  const wb = XLSX.read(buf, { cellDates: true });
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
  const m = new Map();
  for (const r of rows) {
    if (!(r.month instanceof Date) || !Number.isFinite(r.GPR)) continue;
    // add 12h so timezone conversion never shifts the month
    const d = new Date(r.month.getTime() + 12 * 3600 * 1000);
    m.set(d.toISOString().slice(0, 7), r.GPR);
  }
  return m;
}

// World Gold Council, Gold Demand Trends: net purchases by central banks and
// other official institutions, tonnes per year. Updated by hand once a year.
const CENTRAL_BANK_TONNES = [
  [2010, 79], [2011, 481], [2012, 569], [2013, 629], [2014, 601], [2015, 580],
  [2016, 395], [2017, 379], [2018, 656], [2019, 650], [2020, 255], [2021, 463],
  [2022, 1082], [2023, 1037], [2024, 1045], [2025, 863],
];

// ---------- helpers ----------

const round = (v, d = 2) => (v == null || !Number.isFinite(v) ? null : Number(v.toFixed(d)));
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a) => {
  const m = mean(a);
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1));
};
function corr(xs, ys) {
  const p = [];
  for (let i = 0; i < xs.length; i++) if (xs[i] != null && ys[i] != null) p.push([xs[i], ys[i]]);
  if (p.length < 24) return null;
  const mx = mean(p.map((q) => q[0]));
  const my = mean(p.map((q) => q[1]));
  let sxy = 0, sxx = 0, syy = 0;
  for (const [x, y] of p) {
    sxy += (x - mx) * (y - my);
    sxx += (x - mx) ** 2;
    syy += (y - my) ** 2;
  }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}
// change over `lag` months: 'pct' -> percent change, 'diff' -> simple difference
function change(values, lag, kind) {
  return values.map((v, i) => {
    const p = values[i - lag];
    if (v == null || p == null) return null;
    return kind === "pct" ? (p > 0 ? (v / p - 1) * 100 : null) : v - p;
  });
}
function monthRange(start, end) {
  const out = [];
  let [y, m] = start.split("-").map(Number);
  for (;;) {
    const k = `${y}-${String(m).padStart(2, "0")}`;
    out.push(k);
    if (k === end) break;
    if (++m > 12) { m = 1; y++; }
  }
  return out;
}
const align = (map, months) => months.map((k) => map.get(k) ?? null);
function forwardFill(arr, limit) {
  let last = null, age = 0;
  return arr.map((v) => {
    if (v != null) { last = v; age = 0; return v; }
    age++;
    return last != null && age <= limit ? last : null;
  });
}

// ---------- factor definitions ----------
// change: how a "move" in the factor is measured (pct = % change, diff = point change)

const FACTORS = [
  // Rates & the Fed
  { id: "real-yield", name: "Real interest rates", series: "10-year TIPS yield", category: "Rates & the Fed", unit: "%", change: "diff", decimals: 2, src: "FRED DFII10", load: () => fred("DFII10"),
    theory: "inverse",
    why: "Gold pays no interest. When inflation-adjusted yields on safe bonds rise, holding gold costs more in missed income; when they fall or go negative, gold looks better. This was the single most reliable driver of gold from 2003 to 2021." },
  { id: "treasury-10y", name: "10-year Treasury yield", series: "10-year Treasury yield", category: "Rates & the Fed", unit: "%", change: "diff", decimals: 2, src: "FRED DGS10", load: () => fred("DGS10"),
    theory: "inverse",
    why: "The headline borrowing rate for the US government. Higher yields make bonds a stronger competitor to gold. It matters less than the real yield, because part of any move is just inflation expectations." },
  { id: "fed-funds", name: "Fed policy rate", series: "Effective federal funds rate", category: "Rates & the Fed", unit: "%", change: "diff", decimals: 2, src: "FRED FEDFUNDS", load: () => fred("FEDFUNDS"),
    theory: "inverse",
    why: "The Federal Reserve's overnight rate sets the tone for every other rate. Gold has tended to do well once a cutting cycle begins and to struggle while the Fed is hiking quickly." },
  { id: "fed-balance-sheet", name: "Fed balance sheet", series: "Federal Reserve total assets", category: "Rates & the Fed", unit: "$tn", change: "pct", decimals: 2, scale: 1e-6, src: "FRED WALCL", load: () => fred("WALCL"),
    theory: "direct",
    why: "When the Fed buys bonds with newly created money (quantitative easing), its balance sheet grows. Investors often buy gold as protection against the currency debasement they fear will follow." },

  // Dollar & money
  { id: "dollar", name: "US dollar strength", series: "Broad trade-weighted dollar index", category: "Dollar & money", unit: "index", change: "pct", decimals: 1, src: "FRED DTWEXBGS, TWEXBMTH", load: dollar,
    theory: "inverse",
    why: "Gold is priced in dollars worldwide. A stronger dollar makes gold more expensive for everyone paying in other currencies, which cools demand. A weaker dollar does the opposite." },
  { id: "m2", name: "Money supply", series: "US M2 money stock", category: "Dollar & money", unit: "$tn", change: "pct", decimals: 2, scale: 1e-3, src: "FRED M2SL", load: () => fred("M2SL"),
    theory: "direct",
    why: "The total amount of dollars in circulation and in bank accounts. Over decades, gold's price has roughly kept pace with the growth in money. More dollars chasing a nearly fixed stock of gold." },
  { id: "federal-debt", name: "US federal debt", series: "Total public debt", category: "Dollar & money", unit: "$tn", change: "pct", decimals: 2, scale: 1e-6, src: "FRED GFDEBTN", load: () => fredQuarterly("GFDEBTN"), fill: 5,
    theory: "direct",
    why: "A rising debt pile raises doubts about how it will be repaid: by higher taxes, by inflation, or by a weaker dollar. Gold is the classic hedge against the last two." },

  // Inflation
  { id: "inflation", name: "Inflation", series: "US CPI, year-over-year", category: "Inflation", unit: "%", change: "diff", decimals: 1, src: "FRED CPIAUCSL", load: cpiYoY,
    theory: "direct",
    why: "Gold's oldest job is to hold its value while paper money loses purchasing power. The link is strongest when inflation surprises people and weakest when central banks respond with sharp rate hikes." },
  { id: "inflation-expectations", name: "Inflation expectations", series: "10-year breakeven inflation rate", category: "Inflation", unit: "%", change: "diff", decimals: 2, src: "FRED T10YIE", load: () => fred("T10YIE"),
    theory: "direct",
    why: "What bond investors expect inflation to average over the next ten years. Markets move on expectations, so this often leads gold more than reported inflation does." },
  { id: "oil", name: "Crude oil", series: "WTI crude oil spot price", category: "Inflation", unit: "$/bbl", change: "pct", decimals: 2, src: "FRED WTISPLC", load: () => fred("WTISPLC"),
    theory: "direct",
    why: "Oil feeds into the price of almost everything, so oil spikes raise inflation fears. Oil shocks also tend to arrive with geopolitical trouble, which sends investors toward gold." },

  // Fear & uncertainty
  { id: "vix", name: "Stock market fear", series: "VIX volatility index", category: "Fear & uncertainty", unit: "index", change: "diff", decimals: 1, src: "FRED VIXCLS", load: () => fred("VIXCLS"),
    theory: "direct",
    why: "The VIX measures how much turbulence traders expect in US stocks. Gold is a safe haven, but in a true panic investors sometimes sell gold too in order to raise cash, so the link is weaker than most people assume." },
  { id: "geopolitical-risk", name: "Geopolitical risk", series: "Caldara-Iacoviello GPR index", category: "Fear & uncertainty", unit: "index", change: "diff", decimals: 0, src: "Caldara & Iacoviello", load: gpr,
    theory: "direct",
    why: "An index built from newspaper coverage of wars, terrorism and international tension. Gold usually jumps when a crisis breaks, though the bump often fades unless the event changes the economic picture." },
  { id: "policy-uncertainty", name: "Economic policy uncertainty", series: "US Economic Policy Uncertainty index", category: "Fear & uncertainty", unit: "index", change: "diff", decimals: 0, src: "FRED USEPUINDXM", load: () => fred("USEPUINDXM"),
    theory: "direct",
    why: "Tracks how often the news mentions uncertainty about taxes, spending, trade and regulation. When the rules of the game are unclear, investors hold more gold." },
  { id: "credit-spreads", name: "Credit stress", series: "Baa corporate bond spread over Treasuries", category: "Fear & uncertainty", unit: "pts", change: "diff", decimals: 2, src: "FRED BAA10Y", load: () => fred("BAA10Y"),
    theory: "direct",
    why: "The extra yield investors demand to lend to companies instead of the government. A widening spread signals worry about defaults and the financial system, the kind of worry gold is bought to insure against." },
  { id: "unemployment", name: "Unemployment", series: "US unemployment rate", category: "Fear & uncertainty", unit: "%", change: "diff", decimals: 1, src: "FRED UNRATE", load: () => fred("UNRATE"),
    theory: "direct",
    why: "Rising unemployment means a weakening economy, which pushes the Fed to cut rates and print money. Gold tends to benefit from the policy response more than from the job losses themselves." },

  // Markets
  { id: "sp500", name: "US stocks", series: "S&P 500 index", category: "Other markets", unit: "index", change: "pct", decimals: 0, src: "Yahoo Finance ^GSPC", load: async () => monthlyAvg((await yahoo("^GSPC", "1d")).rows),
    theory: "mixed",
    why: "Stocks compete with gold for investors' money. Over long stretches the two move almost independently, which is exactly why gold is used to diversify a stock portfolio." },
  { id: "silver", name: "Silver", series: "Silver futures price", category: "Other markets", unit: "$/oz", change: "pct", decimals: 2, src: "Yahoo Finance SI=F", load: async () => monthlyAvg((await yahoo("SI=F", "1d")).rows),
    theory: "direct",
    why: "Gold's closest relative. The two metals rise and fall together, with silver moving more sharply in both directions. Silver confirms a gold trend more than it causes one." },
  { id: "copper", name: "Copper", series: "Global copper price", category: "Other markets", unit: "$/t", change: "pct", decimals: 0, src: "FRED PCOPPUSDM", load: () => fred("PCOPPUSDM"),
    theory: "direct",
    why: "Copper tracks global industrial growth, especially in China and India, the two biggest buyers of gold jewellery. A booming commodity cycle tends to lift all metals together." },
  { id: "bitcoin", name: "Bitcoin", series: "Bitcoin price", category: "Other markets", unit: "$", change: "pct", decimals: 0, src: "Yahoo Finance BTC-USD", load: async () => monthlyAvg((await yahoo("BTC-USD", "1d")).rows),
    theory: "mixed",
    why: "Often called digital gold, Bitcoin appeals to some of the same buyers who distrust paper money. In practice it has traded more like a high-risk tech stock than like a safe haven." },
];

async function dollar() {
  const [neu, old] = await Promise.all([fred("DTWEXBGS"), fred("TWEXBMTH")]);
  // splice the discontinued goods-only index onto the current broad index
  const k = "2006-01";
  const ratio = neu.get(k) / old.get(k);
  const m = new Map(neu);
  for (const [d, v] of old) if (d < k) m.set(d, v * ratio);
  return m;
}
async function cpiYoY() {
  const cpi = await fred("CPIAUCSL");
  const m = new Map();
  for (const [d, v] of cpi) {
    const prev = cpi.get(`${Number(d.slice(0, 4)) - 1}${d.slice(4)}`);
    if (prev) m.set(d, (v / prev - 1) * 100);
  }
  return m;
}

// ---------- build ----------

async function main() {
  console.log("Fetching gold…");
  const [hist, daily, cpi, usrec] = await Promise.all([
    goldMonthlyHistory(),
    yahoo("GC=F", "1d", "2000-08-01"),
    fred("CPIAUCSL"),
    fred("USREC"),
  ]);

  // Monthly gold: published monthly averages, extended with futures for any
  // month the history file does not yet cover.
  const dailyMonthly = monthlyAvg(daily.rows);
  const goldMap = new Map(hist);
  for (const [k, v] of dailyMonthly) if (!goldMap.has(k) && k > "2020-01") goldMap.set(k, v);

  const lastDaily = daily.rows[daily.rows.length - 1];
  const endMonth = lastDaily[0].slice(0, 7);
  const [ey, em] = endMonth.split("-").map(Number);
  // one extra year before the window so year-over-year changes exist from month one
  const padStart = `${ey - YEARS - 1}-${String(em).padStart(2, "0")}`;
  const allMonths = monthRange(padStart, endMonth);
  const off = 12;
  const months = allMonths.slice(off);

  const goldAll = align(goldMap, allMonths);
  if (goldAll.some((v) => v == null)) throw new Error("gap in monthly gold series");
  const goldYoY = change(goldAll, 12, "pct");

  // Inflation-adjusted gold in today's dollars
  const cpiAll = forwardFill(align(cpi, allMonths), 3);
  const cpiLast = cpiAll.filter((v) => v != null).at(-1);
  const goldReal = goldAll.map((g, i) => (cpiAll[i] ? (g * cpiLast) / cpiAll[i] : null));

  const factors = [];
  for (const f of FACTORS) {
    console.log(`Fetching ${f.name}…`);
    const map = await f.load();
    let vals = align(map, allMonths).map((v) => (v == null ? null : v * (f.scale ?? 1)));
    vals = forwardFill(vals, f.fill ?? 0);
    const yoy = change(vals, 12, f.change);

    const span = (from) => [goldYoY.slice(from), yoy.slice(from)];
    const corrAll = corr(...span(off));
    const corr10 = corr(...span(allMonths.length - 120));

    // gold's average 12-month return when the factor rose vs fell over the same 12 months
    const up = [], down = [];
    for (let i = off; i < allMonths.length; i++) {
      if (yoy[i] == null || goldYoY[i] == null) continue;
      (yoy[i] > 0 ? up : down).push(goldYoY[i]);
    }

    // where it stands now: latest 6-month move versus its own history
    const ch6 = change(vals, 6, f.change);
    const hist6 = ch6.slice(off).filter((v) => v != null);
    let li = vals.length - 1;
    while (li > 0 && vals[li] == null) li--;
    const z = ch6[li] != null && hist6.length > 24 ? (ch6[li] - mean(hist6)) / sd(hist6) : null;
    const dir = corrAll == null || Math.abs(corrAll) < 0.15 ? 0 : Math.sign(corrAll);
    const push = z == null ? 0 : dir * z;
    const signal = dir === 0 || z == null ? "mixed" : push > 0.5 ? "tailwind" : push < -0.5 ? "headwind" : "neutral";
    const first = vals.findIndex((v, i) => i >= off && v != null);

    factors.push({
      id: f.id, name: f.name, series: f.series, category: f.category, unit: f.unit,
      change: f.change, decimals: f.decimals, source: f.src, theory: f.theory, why: f.why,
      values: vals.slice(off).map((v) => round(v, Math.max(f.decimals, 2))),
      stats: {
        corrAll: round(corrAll), corr10: round(corr10),
        goldWhenUp: up.length >= 12 ? round(mean(up), 1) : null,
        goldWhenDown: down.length >= 12 ? round(mean(down), 1) : null,
        monthsUp: up.length, monthsDown: down.length,
        latest: round(vals[li], Math.max(f.decimals, 2)), latestMonth: allMonths[li],
        change6: round(ch6[li], 2), change12: round(yoy[li], 2), z: round(z),
        signal, since: allMonths[first],
      },
    });
  }

  // Central banks (annual): compare each year's buying with gold's gain that year
  const yearAvg = (y) => {
    const v = allMonths.map((k, i) => (k.startsWith(String(y)) ? goldAll[i] : null)).filter((x) => x != null);
    return v.length ? mean(v) : null;
  };
  const cb = CENTRAL_BANK_TONNES.map(([y, t]) => ({ year: y, tonnes: t, gold: round(yearAvg(y), 0) }));
  const cbMedian = [...cb.map((c) => c.tonnes)].sort((a, b) => a - b)[Math.floor(cb.length / 2)];

  // ---------- outlook: what gold's own 30-year history implies ----------
  const win = goldAll.slice(off - 1);
  const logRet = win.slice(1).map((v, i) => Math.log(v / win[i]));
  const mu = mean(logRet), sigma = sd(logRet);
  const last = lastDaily[1];
  const Z = { p10: -1.2816, p25: -0.6745, p50: 0, p75: 0.6745, p90: 1.2816 };
  const cone = [];
  for (let m = 0; m <= 24; m++) {
    const row = { m };
    for (const [k, z] of Object.entries(Z)) row[k] = round(last * Math.exp(mu * m + z * sigma * Math.sqrt(m)), 0);
    cone.push(row);
  }
  const yoyWin = goldYoY.slice(off).filter((v) => v != null).sort((a, b) => a - b);
  const q = (p) => yoyWin[Math.min(yoyWin.length - 1, Math.floor(p * yoyWin.length))];
  const history12 = {
    windows: yoyWin.length,
    shareUp: round((yoyWin.filter((v) => v > 0).length / yoyWin.length) * 100, 0),
    median: round(q(0.5), 1), worst: round(yoyWin[0], 1), best: round(yoyWin.at(-1), 1),
    p10: round(q(0.1), 1), p90: round(q(0.9), 1),
  };

  // ---------- headline numbers ----------
  const g = goldAll.slice(off);
  const athI = g.indexOf(Math.max(...g));
  const dailyAth = daily.rows.reduce((a, r) => (r[1] > a[1] ? r : a));
  const fiveYearsAgo = `${ey - 5}-${String(em).padStart(2, "0")}`;
  const report = {
    generatedAt: new Date().toISOString(),
    months,
    gold: g.map((v) => round(v, 1)),
    goldReal: goldReal.slice(off).map((v) => round(v, 0)),
    recession: align(usrec, months).map((v) => (v ? 1 : 0)),
    daily: daily.rows.filter((r) => r[0] >= fiveYearsAgo).map(([d, v]) => [d, round(v, 1)]),
    headline: {
      last: round(last, 1), lastDate: lastDaily[0],
      prev: round(daily.rows.at(-2)[1], 1),
      start: round(g[0], 1), startMonth: months[0],
      cagr: round((Math.pow(last / g[0], 1 / YEARS) - 1) * 100, 1),
      athMonthly: round(g[athI], 0), athMonth: months[athI],
      athDaily: round(dailyAth[1], 0), athDate: dailyAth[0],
      realStart: round(goldReal[off], 0),
    },
    factors,
    centralBanks: { rows: cb, median: cbMedian, source: "World Gold Council, Gold Demand Trends" },
    outlook: { mu: round(mu * 100, 3), sigma: round(sigma * 100, 2), last: round(last, 0), cone, history12 },
  };

  const out = join(ROOT, "data", "report.json");
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(report));
  console.log(`Wrote ${out}: ${months[0]} → ${months.at(-1)}, ${factors.length + 1} factors, gold $${last}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
