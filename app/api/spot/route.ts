// Latest gold futures price (COMEX front month) for the live tracker.
export async function GET() {
  try {
    const res = await fetch("https://query1.finance.yahoo.com/v8/finance/chart/GC=F?range=5d&interval=1d", {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; goldreport/1.0)" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(String(res.status));
    const json = await res.json();
    const r = json.chart.result[0];
    const closes: number[] = (r.indicators.quote[0].close as (number | null)[]).filter((v): v is number => v != null);
    const price: number = r.meta.regularMarketPrice;
    const time: number = r.meta.regularMarketTime;
    // previous session's close: the last close that is not today's
    const prev = closes.length > 1 ? closes[closes.length - 2] : (r.meta.chartPreviousClose as number);
    if (!Number.isFinite(price)) throw new Error("no price");
    return Response.json(
      { price, prev, time: time * 1000 },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
    );
  } catch {
    return Response.json({ error: "unavailable" }, { status: 502, headers: { "Cache-Control": "public, s-maxage=60" } });
  }
}
