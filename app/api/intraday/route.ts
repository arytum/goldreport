// Intraday gold futures prices for the 1D and 1W views of the tracker.
const DAY = 86400;

export async function GET(request: Request) {
  const range = new URL(request.url).searchParams.get("range") === "1w" ? "1w" : "1d";
  try {
    const now = Math.floor(Date.now() / 1000);
    // 1D asks for a few days so a weekend or holiday still returns a full session
    const [lookback, interval, keep] = range === "1w" ? [8 * DAY, "30m", 7 * DAY] : [5 * DAY, "5m", DAY];
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/GC=F?period1=${now - lookback}&period2=${now + 3600}&interval=${interval}`,
      { headers: { "User-Agent": "Mozilla/5.0 (compatible; goldreport/1.0)" }, cache: "no-store", signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) throw new Error(String(res.status));
    const r = (await res.json()).chart.result[0];
    const ts: number[] = r.timestamp;
    const close: (number | null)[] = r.indicators.quote[0].close;
    const all: [number, number][] = [];
    ts.forEach((t, i) => {
      const v = close[i];
      if (v != null) all.push([t * 1000, Math.round(v * 10) / 10]);
    });
    if (all.length < 2) throw new Error("no data");
    const cut = all[all.length - 1][0] - keep * 1000;
    const points = all.filter(([t]) => t >= cut);
    return Response.json({ range, points }, { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" } });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 502, headers: { "Cache-Control": "public, s-maxage=30" } });
  }
}
