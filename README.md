# Price Rule Playground

An interactive teaching simulator for a stock-price RPA bot, Steps 1 to 10. You step through an
animated flowchart that checks the config file, opens the page, reads the company dropdown, takes
three readings for each company, applies Rule B (a crossing alert email for the alert company) and
Rule C (BUY, SELL or HOLD from the Reading 3 price), writes one row per reading to the results sheet
and prints a summary. Exceptions EX-01 to EX-12 (there is no EX-10) show the moment they happen,
and each has a scenario button.

Live: https://punitgiri921.github.io/price-rule-playground/

Simulation only, not financial advice. Everything runs in the browser: no real page, file, mail
server or trading system is touched, and no email is really sent.

Originally built in Lovable, then moved to a plain Vite + React + Tailwind build so it can be
hosted as a static site on GitHub Pages. Changes are made here on GitHub, not in Lovable.

## What a run does

1. **Startup (EX-07).** The config file is checked before the browser opens: the file is readable,
   the settings are valid and every expected price is above zero. Any problem stops the run with
   exit code 1.
2. **Open the page (Steps 3, 1, 4).** Open the page and check that Last Updated is changing
   (EX-01, retried per config). Read the company dropdown, skipping the placeholder (EX-02 if it is
   missing or empty). Then check that the config's alert company is one of the dropdown names
   (EX-11 if not).
3. **For each company (Steps 5 to 9).** Select the company and click Search once (EX-03 if its name
   isn't shown within 10 s, retried per config; the company gets one FAILED row and the next
   company runs). Take 3 readings, one interval apart, each with its price and Last Updated time:
   - An invalid price (blank, text, zero or negative) is retried per config, then becomes
     PRICE_ERROR (EX-04). The next reading still runs.
   - A Last Updated time that hasn't changed since the previous reading is STALE (EX-05).
     Reading 1 always counts as changed.
   - Rule B runs on every good reading, and Rule C on Reading 3.
   - Each row is appended to results.xlsx and saved straight away (EX-08 if the file is locked).
4. **Finish (Step 10).** Print a summary (rows written, emails sent, exceptions, each company's
   decision) and close the browser in a `finally` block, even after an error (EX-09).

One company failing never stops the others. Only EX-01, EX-02, EX-07 and EX-09 stop the run.

## Config settings

| Setting | Default | Notes |
| --- | --- | --- |
| Threshold | `70` | Rule B's line, above zero |
| Interval | `4` s | Time between readings, above zero (the simulator never really waits) |
| Retries | `1` | Whole number from 0 to 5, used by every retry step except EX-08 |
| Output path | `output/results.xlsx` | Must end in `results.xlsx` |
| Expected prices | Exenon UI Pharma 75, Company B 50, Company C 40 | Rule C, one per company, above zero |
| Alert company | `Exenon UI Pharma` | Rule B only runs for this name; EX-11 if it isn't in the dropdown |
| Email recipients | `alerts@example.com` | Placeholder |
| Email sender | `pricebot@example.com` | Placeholder |
| Email subject prefix | `[Price bot]` | Put in front of every alert subject |

The 3 companies in the dropdown are Exenon UI Pharma, Company B and Company C. They can be renamed,
added or removed under Inputs.

## Rule B: crossing alerts

The bot remembers which side of the threshold the alert company's last good price was on.

- Below means strictly under the threshold; exactly $70 counts as above.
- The first good reading sets the starting side, and sends an email only if it is already below.
- After that, an email goes out on every crossing: "fell below" when the side changes to below,
  "rose above" when it changes back. Staying on the same side sends nothing.
- PRICE_ERROR and STALE readings are skipped, so the next good reading is compared with the last
  good one.
- Each email holds the company, the last good and new prices, the direction, the time and the RunID.
  The Emails panel shows every email the run would send.
- An email that fails is EX-12: log ERROR, AlertSent = FAILED, and the run goes on.
- If the alert company isn't in the dropdown (EX-11), Rule B is skipped for the whole run:
  BelowThreshold and AlertSent stay blank, readings and decisions still run, and the summary says
  "Alert check skipped: alert company not found".

Example: $71, $69, $75 sends no email at $71, "fell below" at $69 and "rose above" at $75.

## Rule C: decision on Reading 3

- Reading 3 must have Status OK. If it is PRICE_ERROR or STALE, the decision is NO_DECISION.
- No expected price for the company in the config file (for example, the name in the search box
  doesn't match the config) is EX-06: the decision is EXPECTED_PRICE_NOT_FOUND, the Error column
  says "EX-06 No expected price for <company> in the config file", and the run goes on.
- Otherwise: below the expected price is BUY, above is SELL, equal is HOLD.

## Results sheet

One row per reading, saved straight away:

`RunID`, `Company`, `ReadingNo`, `Price`, `LastUpdated`, `CapturedAt`, `BelowThreshold`,
`AlertSent`, `Decision`, `Status`, `Error`

- **Status** describes the reading: OK, PRICE_ERROR, STALE, FAILED (a company that was never shown,
  one row with no ReadingNo) or NOT_PROCESSED (readings not reached after EX-09). EX-06 doesn't
  change Status; it shows in Decision and Error.
- **Decision** is on the Reading 3 row only: BUY, SELL, HOLD, EXPECTED_PRICE_NOT_FOUND or
  NO_DECISION.
- **BelowThreshold** is filled for the alert company only.
- **AlertSent** is Yes where a crossing email went out, No where none was due, FAILED for EX-12,
  and blank when EX-11 skips the alert check. BelowThreshold Yes with AlertSent Yes is a
  "fell below" email; BelowThreshold No with AlertSent Yes is a "rose above" email.

## Exceptions

| Code | What goes wrong | What the bot does | Run |
| --- | --- | --- | --- |
| EX-01 | Page won't load or Last Updated isn't changing | Retry per config, then screenshot and close the browser | Stops, exit code 1 |
| EX-02 | Dropdown missing or only the placeholder | No retry: screenshot, close the browser | Stops, exit code 1 |
| EX-03 | Company not shown within 10 s after Search | Retry per config, then one FAILED row | Next company |
| EX-04 | Price blank, not a number, or not above zero | Retry per config, then PRICE_ERROR, no alert or decision | Next reading |
| EX-05 | Last Updated same as the previous reading | STALE, log WARNING, no alert or decision | Next reading |
| EX-06 | Expected price not found for the company | Decision = EXPECTED_PRICE_NOT_FOUND, log WARNING | Carries on |
| EX-07 | Config file missing or invalid | Stop before the browser opens | Stops, exit code 1 |
| EX-08 | results.xlsx open in Excel | 3 tries, 5 s apart, then `results_backup_<RunID>.xlsx` | Carries on |
| EX-09 | Any other error | Screenshot, log, close the browser in `finally`; later readings NOT_PROCESSED | Stops, exit code 1 |
| EX-11 | Alert company not in the dropdown | Log ERROR, skip Rule B for the run | Carries on |
| EX-12 | Crossing email fails to send | Log ERROR, AlertSent = FAILED | Carries on |

EX-10 (one alert per run) was removed when Rule B changed to crossing alerts.

## Scenario buttons

| Button | What it shows |
| --- | --- |
| Default run | Exenon 65, 72, 68: three crossing emails, then BUY, SELL and HOLD |
| Crosses twice | Exenon 71, 69, 75: no email at $71, "fell below" at $69, "rose above" at $75 |
| Threshold boundary | Exenon 70, 69.99, 70: exactly $70 counts as above |
| Stays below | Exenon 65, 64, 63: one email on Reading 1, no repeats |
| Retry succeeds | Exenon Reading 2 blank, retry 68: OK on attempt 2 |
| Price error (EX-04) | Exenon Reading 2 blank twice: PRICE_ERROR, Reading 3 still runs |
| Bad Reading 3 | Exenon Reading 3 NaN twice: NO_DECISION |
| Stale price (EX-05) | Company B Reading 2 not refreshed: STALE |
| Company not shown (EX-03) | Company B never shows: FAILED row, Company C still runs |
| Expected price not found (EX-06) | Company C missing from the config: EXPECTED_PRICE_NOT_FOUND |
| Alert company not found (EX-11) | Config says "Exenon Pharma": no alerts, decisions still run |
| Email failed (EX-12) | Mail server refuses every email: AlertSent = FAILED |
| File locked (EX-08) | Rows go to the backup file |
| Page down (EX-01) | Retry once, then stop with exit code 1 |
| Dropdown missing (EX-02) | Stop with exit code 1 |
| Bad config (EX-07) | Threshold 0: stops before the browser opens |
| Unexpected error (EX-09) | Error while selecting Company 2: close the browser, exit code 1 |

Press Next step to move one box at a time, or Run automatically. At each diamond you can pick the
branch yourself; answers that contradict the data are locked unless "Override for teaching" is on.
Config checks, retry counts and loop counts can never be forced.

## Run locally

```sh
npm ci
npm run dev
```

## Test and build

```sh
npm test            # Vitest, engine tests in src/test/simulator-engine.test.ts
npm run typecheck   # tsc --noEmit
npm run build       # static site in dist/
```

The rules live in `src/lib/simulator/engine.ts` (no UI code). The flowchart layout is in
`src/components/simulator/flow-layout.ts`.

## Deploy

`.github/workflows/deploy-pages.yml` tests and builds on every push to `main` and publishes `dist/`
to GitHub Pages.
