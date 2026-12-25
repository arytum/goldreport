# Tummala Gold

A live gold price tracker and a plain-English report on what has driven gold over the last 30 years. Deployed at [gold.tummala.net](https://gold.tummala.net).

- Live price and a 1M to 30Y price chart, with an inflation-adjusted view
- 20 factors (rates, dollar, inflation, fear, other markets, central bank buying), each charted against gold with its historical link and a verdict for today
- A statistical outlook: the range of prices that would be normal over the next 24 months

## Develop

```bash
npm install
npm run dev
```

## Data

`npm run data` rebuilds `data/report.json` from FRED, Yahoo Finance, the DataHub gold-prices dataset and the Caldara-Iacoviello geopolitical risk index. No API keys are needed. A GitHub Action (`.github/workflows/refresh-data.yml`) runs it every weekday and commits the result, which triggers a new Vercel deploy.

Central bank purchases are annual figures from the World Gold Council and are updated by hand in `scripts/build-data.mjs`.

The live price comes from `/api/spot`, which is cached for five minutes.

Nothing in this project is investment advice.
