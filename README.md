# Price Rule Playground

An interactive teaching simulator for a stock-price RPA bot, Steps 1 to 10. Step through an
animated flowchart that checks the config file, opens the page, reads the company dropdown, takes
three readings per company, applies Rule B (one alert for Exenon UI Pharma below the threshold) and
Rule C (BUY, SELL or HOLD from the Reading 3 price), writes one row per reading to the results sheet
and prints a summary. Exceptions EX-01 to EX-10 show the moment they happen, and each has a scenario
button.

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
