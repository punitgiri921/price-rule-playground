# Price Rule Playground

An interactive teaching simulator for Step 7 of a stock-price RPA workflow (Rule B / C).
Step through an animated flowchart that validates three price readings, retries once,
sends at most one alert and reaches a simulated BUY, SELL or HOLD label.

Simulation only, not financial advice. Everything runs in the browser.

Originally built in Lovable, then moved to a plain Vite + React + Tailwind build so it can be
hosted as a static site on GitHub Pages.

## Run locally

```sh
npm ci
npm run dev
```

## Test and build

```sh
npm test
npm run build   # static site in dist/
```

## Deploy

`.github/workflows/deploy-pages.yml` tests and builds on every push to `main` and, once the
repository is public and GitHub Pages is set to "GitHub Actions", publishes `dist/` to
`https://<user>.github.io/price-rule-playground/`.
