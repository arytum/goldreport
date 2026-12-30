import { Change } from "@/components/Change";
import { report, type Signal } from "@/lib/data";
import { dayLabel, linkWords, monthLabel, pct, signed, ts, usd } from "@/lib/format";
import { PriceTracker } from "@/components/PriceTracker";
import { Factors } from "@/components/Factors";
import { Logo } from "@/components/Logo";
import { ConeChart } from "@/components/ConeChart";

const NAV = [
  ["Price", "#price"],
  ["Summary", "#summary"],
  ["History", "#history"],
  ["Drivers", "#drivers"],
  ["Factors", "#factors"],
  ["Outlook", "#outlook"],
  ["Sources", "#sources"],
] as const;

// The five chapters of the last 30 years. Prices are filled in from the data.
const ERAS = [
  { from: null, to: "2001-04", title: "The unloved metal", text: "Stocks were booming, the dollar was strong and inflation was tame. Central banks, including the Bank of England, were selling their gold. Prices sank to a 20-year low." },
  { from: "2001-04", to: "2011-09", title: "The great bull run", text: "A falling dollar, the launch of gold ETFs in 2004, surging demand from China and India, then the 2008 financial crisis and money-printing by the Fed. Gold rose year after year for a decade." },
  { from: "2011-09", to: "2015-12", title: "The hangover", text: "The crisis faded, the Fed signalled an end to stimulus, real interest rates rose and the dollar strengthened. Gold lost more than a third of its value." },
  { from: "2015-12", to: "2020-08", title: "Rates fall below zero", text: "Real interest rates slid back below zero, then the pandemic brought the largest stimulus in history. Gold set a new record above $2,000." },
  { from: "2020-08", to: "2022-10", title: "The rate shock", text: "Inflation hit 40-year highs, but the Fed's fastest rate hikes in decades and a soaring dollar outweighed it. Gold drifted lower, a reminder that inflation alone does not lift gold." },
  { from: "2022-10", to: "ATH", title: "Central banks take over", text: "After Russia's reserves were frozen, central banks bought gold at more than twice their earlier pace. Gold broke its old link to interest rates and roughly tripled." },
  { from: "ATH", to: null, title: "The correction", text: "From its record, gold has given back a large share of the gains as real interest rates and the dollar turned higher again." },
] as const;

export default function Page() {
  const { months, gold, goldReal, recession, daily, headline: h, factors, centralBanks, outlook } = report;

  // ---- headline numbers
  const priceOn = (daysAgo: number) => {
    const cut = ts(h.lastDate) - daysAgo * 86400000;
    let v = daily[0][1];
    for (const [d, p] of daily) { if (ts(d) <= cut) v = p; else break; }
    return v;
  };
  const tiles = [
    { label: "1 month", base: priceOn(30) },
    { label: "1 year", base: priceOn(365) },
    { label: "5 years", base: daily[0][1] },
    { label: "30 years", base: h.start },
  ].map((t) => ({ ...t, v: (h.last / t.base - 1) * 100, d: h.last - t.base }));
  const fromAth = (h.last / h.athDaily - 1) * 100;
  const multiple = h.last / h.start;
  const realMultiple = h.last / h.realStart;

  // ---- scoreboard
  const cbLast = centralBanks.rows[centralBanks.rows.length - 1];
  const cbSignal: Signal = cbLast.tonnes > centralBanks.median * 1.1 ? "tailwind" : cbLast.tonnes < centralBanks.median * 0.7 ? "headwind" : "neutral";
  const board = [
    ...factors.map((f) => ({ id: f.id, name: f.name, signal: f.stats.signal })),
    { id: "central-banks", name: "Central bank buying", signal: cbSignal },
  ];
  const tail = board.filter((b) => b.signal === "tailwind");
  const head = board.filter((b) => b.signal === "headwind");
  const rest = board.filter((b) => b.signal === "neutral" || b.signal === "mixed");
  const lean = head.length > tail.length + 1 ? "against" : tail.length > head.length + 1 ? "for" : "balanced";

  // ---- ranking by strength of link
  const ranked = factors.filter((f) => f.stats.corrAll != null).sort((a, b) => Math.abs(b.stats.corrAll!) - Math.abs(a.stats.corrAll!));
  const drivers = ranked.filter((f) => f.id !== "silver" && f.id !== "copper");
  const weakest = ranked.filter((f) => ["vix", "geopolitical-risk", "sp500", "inflation"].includes(f.id));
  const get = (id: string) => factors.find((f) => f.id === id)!;
  const ry = get("real-yield"), usdF = get("dollar");

  // ---- eras
  const idx = (m: string | null, fallback: number) => (m == null ? fallback : m === "ATH" ? months.indexOf(h.athMonth) : months.indexOf(m));
  const eras = ERAS.map((e) => {
    const a = idx(e.from, 0), b = idx(e.to, months.length - 1);
    const end = e.to == null ? h.last : gold[b];
    return { ...e, a: months[a], b: months[b], start: gold[a], end, change: (end / gold[a] - 1) * 100 };
  });

  // ---- outlook
  const hist = months.slice(-25).map((m, i) => ({ label: monthLabel(m), v: gold.slice(-25)[i] }));
  hist[hist.length - 1] = { label: "Today", v: h.last };
  const [ly, lm] = months[months.length - 1].split("-").map(Number);
  const futureLabels = outlook.cone.map((c) => {
    const t = ly * 12 + (lm - 1) + c.m;
    return monthLabel(`${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`);
  });
  const h12 = outlook.history12;
  const updated = new Date(report.generatedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-page/90 backdrop-blur">
        <div className="mx-auto flex h-[52px] max-w-6xl items-center gap-5 px-4 sm:px-6">
          <a href="#top" className="flex shrink-0 items-center gap-2">
            <Logo className="size-7" />
            <span className="leading-tight">
              <span className="block text-[15px] font-semibold tracking-tight">Tummala Gold</span>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-ink-3">Gold Price Report</span>
            </span>
          </a>
          <nav aria-label="Sections" className="no-scrollbar -mr-4 flex flex-1 gap-1 overflow-x-auto pr-4 sm:justify-end">
            {NAV.map(([label, href]) => (
              <a key={href} href={href} className="shrink-0 rounded-full px-2.5 py-1.5 text-[14px] text-ink-2 hover:bg-mute-bg hover:text-ink">{label}</a>
            ))}
          </nav>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        {/* ---------- Price ---------- */}
        <section id="price" className="pt-8 sm:pt-12">
          <PriceTracker months={months} gold={gold} goldReal={goldReal} recession={recession} daily={daily}
            last={h.last} prev={h.prev} lastDate={h.lastDate} athDaily={h.athDaily} athDate={h.athDate} />
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {tiles.map((t) => (
              <div key={t.label} className="rounded-2xl border border-line bg-surface p-4">
                <dt className="text-[12px] font-medium uppercase tracking-wider text-ink-3">{t.label}</dt>
                <dd><Change percent={t.v} amount={t.d} digits={Math.abs(t.v) >= 100 ? 0 : 1} className={`tnum mt-1 text-[22px] font-semibold ${t.v >= 0 ? "text-good" : "text-bad"}`} /></dd>
              </div>
            ))}
            <div className="rounded-2xl border border-line bg-surface p-4">
              <dt className="text-[12px] font-medium uppercase tracking-wider text-ink-3">Record high</dt>
              <dd className="tnum mt-1 text-[22px] font-semibold">{usd(h.athDaily)}</dd>
              <dd className="text-[12px] text-ink-2">{dayLabel(h.athDate)}</dd>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-4">
              <dt className="text-[12px] font-medium uppercase tracking-wider text-ink-3">From record</dt>
              <dd><Change percent={fromAth} amount={h.last - h.athDaily} className={`tnum mt-1 text-[22px] font-semibold ${fromAth >= -0.5 ? "text-good" : "text-bad"}`} /></dd>
              <dd className="text-[12px] text-ink-2">below the peak</dd>
            </div>
          </dl>
        </section>

        {/* ---------- Summary ---------- */}
        <section id="summary" className="mt-16 sm:mt-20">
          <Kicker>The short version</Kicker>
          <H2>Thirty years of gold, and what actually moves it</H2>
          <Lede>
            This report tracks the gold price since {monthLabel(h.startMonth)} and tests it against {factors.length + 1} things people say drive it.
            Each one gets a chart, a plain explanation and a verdict on whether it is helping or hurting gold today.
          </Lede>
          <ol className="mt-8 grid gap-4 md:grid-cols-2">
            <Takeaway n={1} title={`Gold is up ${multiple.toFixed(1)} times in 30 years`}>
              From {usd(h.start)} to {usd(h.last)}, an average of {h.cagr}% a year. After inflation it is still up {realMultiple.toFixed(1)} times, so it has
              done far more than just hold its value.
            </Takeaway>
            <Takeaway n={2} title="The dollar and real interest rates matter most">
              Of the true drivers, the strongest links are with {drivers[0].name} ({signed(drivers[0].stats.corrAll!)}) and {drivers[1].name.toLowerCase()} ({signed(drivers[1].stats.corrAll!)}). In years the dollar fell, gold averaged {pct(usdF.stats.goldWhenDown!)}; in years it rose, just {pct(usdF.stats.goldWhenUp!)}.
            </Takeaway>
            <Takeaway n={3} title="Fear moves gold less than you would think">
              {weakest.map((f) => `${f.name} (${signed(f.stats.corrAll!)})`).join(", ").replace(/, ([^,]*)$/, " and $1")} show almost no consistent link over 30 years.
              Crises cause short spikes; money and rates set the trend.
            </Takeaway>
            <Takeaway n={4} title={lean === "against" ? "Right now, more factors lean against gold" : lean === "for" ? "Right now, more factors lean in gold's favour" : "Right now, the picture is balanced"}>
              {head.length} of {board.length} factors are weighing on gold and {tail.length} {tail.length === 1 ? "is" : "are"} supporting it. Gold is {pct(fromAth, 0).replace("−", "")} below
              its {dayLabel(h.athDate)} record of {usd(h.athDaily)}, with real interest rates at {ry.stats.latest.toFixed(2)}%.
            </Takeaway>
          </ol>
        </section>

        {/* ---------- History ---------- */}
        <section id="history" className="mt-16 sm:mt-20">
          <Kicker>History</Kicker>
          <H2>The last 30 years in seven chapters</H2>
          <div className="mt-6 overflow-hidden rounded-2xl border border-line bg-surface">
            {eras.map((e, i) => (
              <div key={e.title} className={`grid gap-x-6 gap-y-1 p-4 sm:grid-cols-[170px_1fr_auto] sm:items-baseline sm:p-5 ${i ? "border-t border-line" : ""}`}>
                <div className="tnum text-[13px] text-ink-2">{monthLabel(e.a)} to {e.to == null ? "today" : monthLabel(e.b)}</div>
                <div>
                  <h3 className="text-[17px] font-semibold">{e.title}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-ink-2">{e.text}</p>
                </div>
                <div className="mt-1 flex items-baseline gap-2 sm:mt-0 sm:block sm:text-right">
                  <Change percent={e.change} amount={e.end - e.start} digits={0} className={`tnum text-[19px] font-semibold ${e.change >= 0 ? "text-good" : "text-bad"}`} />
                  <div className="tnum text-[13px] whitespace-nowrap text-ink-2">{usd(e.start)} → {usd(e.end)}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ---------- Drivers ---------- */}
        <section id="drivers" className="mt-16 sm:mt-20">
          <Kicker>Drivers</Kicker>
          <H2>Which factors have the strongest link to gold?</H2>
          <Lede>
            Each bar compares 12-month moves in a factor with 12-month moves in gold since {monthLabel(h.startMonth)}. A score of +1 would mean they always
            move together, −1 that they always move in opposite directions, and 0 that there is no pattern.
          </Lede>
          <div className="mt-6 rounded-2xl border border-line bg-surface p-4 sm:p-6">
            <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px] text-ink-2">
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: "var(--neg)" }} /> Moves against gold</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: "var(--pos)" }} /> Moves with gold</span>
            </div>
            <ul>
              {ranked.map((f) => {
                const r = f.stats.corrAll!;
                const w = Math.abs(r) * 50;
                return (
                  <li key={f.id}>
                    <a href={`#f-${f.id}`} className="group grid grid-cols-[minmax(0,1fr)_84px_44px] items-center gap-3 rounded-lg px-1 py-2 hover:bg-mute-bg sm:grid-cols-[220px_1fr_150px]">
                      <span className="text-[14px] leading-snug font-medium group-hover:underline sm:truncate sm:text-[15px]">{f.name}</span>
                      <span className="relative block h-4" aria-hidden>
                        <span className="absolute inset-y-0 left-1/2 w-px bg-[var(--axis)]" />
                        <span
                          className="absolute inset-y-0.5"
                          style={r >= 0
                            ? { left: "50%", width: `${w}%`, background: "var(--pos)", borderRadius: "0 4px 4px 0" }
                            : { right: "50%", width: `${w}%`, background: "var(--neg)", borderRadius: "4px 0 0 4px" }}
                        />
                      </span>
                      <span className="tnum text-right text-[14px] sm:text-left">
                        <span className="font-semibold">{signed(r)}</span>
                        <span className="ml-2 hidden text-ink-2 sm:inline">{linkWords(r).strength}</span>
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 border-t border-line pt-4 text-[13px] leading-relaxed text-ink-2">
              A link is not proof of cause. Silver and copper rise with gold mostly because the same forces move all metals. Central bank buying is reported
              yearly, so it is covered in its own chart below. Tap any row to jump to its chart.
            </p>
          </div>

          <h3 className="mt-10 font-display text-[24px] font-medium">Where each factor stands today</h3>
          <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-ink-2">
            A factor counts as supporting gold when its move over the last six months is unusually large for it and points in the direction that has
            historically gone with higher gold prices.
          </p>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <Board title="Supporting gold" signal="tailwind" items={tail} />
            <Board title="Weighing on gold" signal="headwind" items={head} />
            <Board title="Neutral or no reliable link" signal="neutral" items={rest} />
          </div>
        </section>

        {/* ---------- Factors ---------- */}
        <section id="factors" className="mt-16 sm:mt-20">
          <Kicker>Factors</Kicker>
          <H2>{factors.length + 1} factors, each charted against gold</H2>
          <Lede>
            Every card shows gold on top and the factor underneath on the same timeline, so you can see when they moved together. Shaded bands are US
            recessions. Drag across any chart to read both values for a given month.
          </Lede>
          <div className="mt-6">
            <Factors months={months} gold={gold} recession={recession} factors={factors} centralBanks={centralBanks} cbSignal={cbSignal} />
          </div>
        </section>

        {/* ---------- Outlook ---------- */}
        <section id="outlook" className="mt-16 sm:mt-20">
          <Kicker>Outlook</Kicker>
          <H2>Where could gold go from here?</H2>
          <Lede>
            Nobody can predict the gold price. What the data can show is the range of outcomes that would be normal, based on how much gold has moved
            from month to month over the last 30 years.
          </Lede>
          <div className="mt-6 rounded-2xl border border-line bg-surface p-4 sm:p-6">
            <ConeChart history={hist} cone={outlook.cone} futureLabels={futureLabels} />
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
              <h3 className="text-[17px] font-semibold">The range in numbers</h3>
              <table className="tnum mt-3 w-full text-[14px]">
                <thead>
                  <tr className="text-left text-[12px] uppercase tracking-wider text-ink-3">
                    <th className="py-2 font-medium">Horizon</th>
                    <th className="py-2 text-right font-medium">Low end</th>
                    <th className="py-2 text-right font-medium">Midpoint</th>
                    <th className="py-2 text-right font-medium">High end</th>
                  </tr>
                </thead>
                <tbody>
                  {[6, 12, 24].map((m) => {
                    const c = outlook.cone[m];
                    return (
                      <tr key={m} className="border-t border-line">
                        <th scope="row" className="py-2.5 text-left font-medium">{m} months <span className="block text-[12px] font-normal text-ink-2 sm:inline">{futureLabels[m]}</span></th>
                        <td className="py-2.5 text-right">{usd(c.p10)}</td>
                        <td className="py-2.5 text-right font-semibold">{usd(c.p50)}</td>
                        <td className="py-2.5 text-right">{usd(c.p90)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="mt-3 text-[13px] leading-relaxed text-ink-2">
                Low and high ends mark the range that would contain 8 out of 10 outcomes if the future behaves like the past. One time in ten gold would
                end up below the low end, and one time in ten above the high end.
              </p>
            </div>

            <div className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
              <h3 className="text-[17px] font-semibold">What history says about any 12 months</h3>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4">
                <Fact label="Gold was higher a year later" value={`${h12.shareUp}%`} sub={`of ${h12.windows} rolling 12-month periods`} />
                <Fact label="Typical year" value={pct(h12.median)} sub="median 12-month change" />
                <Fact label="Best 12 months" value={pct(h12.best)} sub="largest gain on record here" />
                <Fact label="Worst 12 months" value={pct(h12.worst)} sub="largest loss on record here" />
              </dl>
              <p className="mt-4 border-t border-line pt-4 text-[14px] leading-relaxed text-ink-2">
                <strong className="font-semibold text-ink">The current tilt:</strong>{" "}
                {lean === "against"
                  ? `with ${head.length} factors weighing on gold and ${tail.length} supporting it, conditions point toward the lower half of the range until that changes. Watch real interest rates and the dollar: gold's strongest years came when both were falling.`
                  : lean === "for"
                    ? `with ${tail.length} factors supporting gold and ${head.length} weighing on it, conditions point toward the upper half of the range. Watch real interest rates and the dollar: a sharp rise in either has ended past rallies.`
                    : `factors supporting gold (${tail.length}) and weighing on it (${head.length}) are roughly even, so there is no strong lean either way. Watch real interest rates and the dollar for the next signal.`}
              </p>
            </div>
          </div>
          <p className="mt-4 rounded-xl bg-mute-bg p-4 text-[13px] leading-relaxed text-ink-2">
            This is a statistical illustration, not a forecast and not investment advice. It assumes gold keeps its 30-year average drift ({(outlook.mu * 12).toFixed(1)}% a
            year) and its usual monthly swings ({outlook.sigma.toFixed(1)}%), and it knows nothing about future events. Real markets produce larger surprises than this
            kind of model allows.
          </p>
        </section>

        {/* ---------- Sources ---------- */}
        <section id="sources" className="mt-16 sm:mt-20">
          <Kicker>Sources and method</Kicker>
          <H2>How this report is built</H2>
          <div className="mt-6 grid gap-5 text-[15px] leading-relaxed text-ink-2 md:grid-cols-2">
            <div className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
              <h3 className="text-[17px] font-semibold text-ink">Data</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5">
                <li><strong className="font-semibold text-ink">Gold price:</strong> monthly averages from the public gold-prices dataset on DataHub; daily and live prices are COMEX gold futures from Yahoo Finance.</li>
                <li><strong className="font-semibold text-ink">Economic series:</strong> FRED, the Federal Reserve Bank of St. Louis database (interest rates, dollar index, CPI, money supply, debt, VIX, oil, copper, policy uncertainty, unemployment, recession dates).</li>
                <li><strong className="font-semibold text-ink">Stocks, silver, Bitcoin:</strong> Yahoo Finance.</li>
                <li><strong className="font-semibold text-ink">Geopolitical risk:</strong> the index by Dario Caldara and Matteo Iacoviello.</li>
                <li><strong className="font-semibold text-ink">Central bank buying:</strong> World Gold Council, Gold Demand Trends.</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
              <h3 className="text-[17px] font-semibold text-ink">Method</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5">
                <li><strong className="font-semibold text-ink">Link to gold</strong> is the correlation between 12-month changes in the factor and 12-month percentage changes in gold, using monthly data.</li>
                <li><strong className="font-semibold text-ink">Today&rsquo;s verdict</strong> compares each factor&rsquo;s latest six-month move with its own history. Moves larger than half a standard deviation count; smaller ones are neutral. Factors with a link weaker than 0.15 get no verdict.</li>
                <li><strong className="font-semibold text-ink">The outlook</strong> projects gold&rsquo;s average monthly change and its variability forward, assuming returns follow a bell curve.</li>
                <li>Some series start later than 1996: inflation-protected bonds in 2003, silver futures in 2000, Bitcoin in 2014.</li>
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto max-w-6xl px-4 py-8 text-[13px] leading-relaxed text-ink-2 sm:px-6">
          <div className="mb-3 flex items-center gap-2 text-ink"><Logo className="size-5" /><span className="text-[14px] font-semibold tracking-tight">Tummala Gold</span></div>
          <p>Data last updated {updated}. Prices refresh every few minutes while markets are open; the report data refreshes each weekday.</p>
          <p className="mt-1">For information only. Nothing here is investment advice.</p>
        </div>
      </footer>
    </>
  );
}

function Kicker({ children }: { children: React.ReactNode }) {
  return <div className="text-[13px] font-semibold uppercase tracking-[0.14em] text-gold-ink">{children}</div>;
}
function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-2 max-w-3xl font-display text-[32px] leading-[1.1] font-medium tracking-tight text-balance sm:text-[42px]">{children}</h2>;
}
function Lede({ children }: { children: React.ReactNode }) {
  return <p className="mt-4 max-w-3xl text-[17px] leading-relaxed text-ink-2">{children}</p>;
}
function Takeaway({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <span className="font-display text-[34px] leading-none font-medium text-gold">{n}</span>
      <div>
        <h3 className="text-[17px] leading-snug font-semibold">{title}</h3>
        <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2">{children}</p>
      </div>
    </li>
  );
}
function Fact({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div>
      <dt className="text-[12px] font-medium uppercase tracking-wider text-ink-3">{label}</dt>
      <dd className="tnum mt-0.5 text-[22px] font-semibold">{value}</dd>
      <dd className="text-[12px] text-ink-2">{sub}</dd>
    </div>
  );
}
function Board({ title, signal, items }: { title: string; signal: Signal; items: { id: string; name: string; signal: Signal }[] }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-[15px] font-semibold">{title}</h4>
        <span className="tnum font-display text-[28px] leading-none font-medium">{items.length}</span>
      </div>
      <ul className="mt-3 flex flex-wrap gap-1.5">
        {items.length === 0 && <li className="text-[14px] text-ink-2">None right now.</li>}
        {items.map((it) => (
          <li key={it.id}>
            <a href={`#f-${it.id}`} className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[13px] hover:bg-mute-bg">
              <span aria-hidden className={`text-[9px] ${signal === "tailwind" ? "text-good" : signal === "headwind" ? "text-bad" : "text-ink-3"}`}>
                {it.signal === "tailwind" ? "▲" : it.signal === "headwind" ? "▼" : it.signal === "neutral" ? "●" : "○"}
              </span>
              {it.name}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
