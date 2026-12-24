import { alertCompanyOf, fmtMoney, intervalOf, retriesOf, thresholdOf, type SimConfig } from "@/lib/simulator/engine";

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="font-semibold">{title}</h3>
      <ol className="mt-1.5 list-decimal space-y-1.5 pl-5 text-muted-foreground">{children}</ol>
    </div>
  );
}

const B = ({ children }: { children: React.ReactNode }) => <span className="text-foreground">{children}</span>;

export function Guide({ config }: { config: SimConfig }) {
  const threshold = thresholdOf(config);
  const thr = threshold === null ? "the threshold" : fmtMoney(threshold);
  const retries = retriesOf(config);
  const tries = retries === null ? "the configured number of" : String(retries);
  const interval = intervalOf(config);
  const alertCo = alertCompanyOf(config) || "(blank)";
  return (
    <div className="space-y-4 text-sm leading-relaxed">
      <Block title="1 · Before the browser opens — config check (EX-07)">
        <li>
          <B>Config file</B> must exist and be readable (a switch here; no real file is checked).
        </li>
        <li>
          <B>Settings:</B> interval above 0 (default 4 s), retries a whole number from 0 to 5 (default 1), threshold above
          0 and an output path ending in results.xlsx.
        </li>
        <li>
          <B>Expected prices:</B> every company row needs a name and a price above 0.
        </li>
        <li>Any problem stops the bot at once with exit code 1. Nothing is read.</li>
      </Block>

      <Block title="2 · Open the page and read the dropdown (Steps 3, 1, 4)">
        <li>
          <B>Open the page</B>, then check it loaded and its Last Updated time is changing. If not, wait 5 s and retry{" "}
          {tries} time(s). Still failing: EX-01, screenshot, close the browser, stop.
        </li>
        <li>
          <B>Read the dropdown</B>, skipping the "Select company" placeholder. No dropdown or no real company: EX-02, stop.
        </li>
        <li>
          <B>Check the alert company</B> from the config file ("{alertCo}") against the dropdown names. No match: EX-11,
          log ERROR naming the config value, and skip Rule B for the whole run (BelowThreshold and AlertSent blank).
          Readings and decisions still run for every company, and the summary says "Alert check skipped: alert company
          not found".
        </li>
      </Block>

      <Block title="3 · For each company (Steps 5–9)">
        <li>
          <B>Select the company and click Search once.</B> If its name is not shown within 10 s, select and search again
          ({tries} retry). Still not shown: EX-03, one FAILED row, then the next company. One company failing never stops
          the others.
        </li>
        <li>
          <B>Take 3 readings</B>, {interval === null ? "the interval" : `${interval} s`} apart. For each: read the price and
          Last Updated. An invalid price is retried {tries} time(s); still invalid is EX-04, Status PRICE_ERROR, and the
          next reading still runs.
        </li>
        <li>
          <B>Last Updated unchanged</B> since the previous reading is EX-05, Status STALE. Reading 1 always counts as
          changed.
        </li>
        <li>PRICE_ERROR and STALE readings give no alert and no decision.</li>
      </Block>

      <Block title="Rule B — crossing alerts for the alert company">
        <li>
          The bot remembers which side of {thr} the last good price of "{alertCo}" was on. Below means under {thr};
          exactly {thr} counts as above.
        </li>
        <li>Reading 1 (the first good reading) sets the starting side, and sends an email only if it is already below.</li>
        <li>
          After that, an email goes out on every crossing: "fell below" when the side changes to below, "rose above" when it
          changes back. Same side: no email. For example $71, $69, $75 sends "fell below" then "rose above".
        </li>
        <li>PRICE_ERROR and STALE readings are skipped, so the next good reading is compared with the last good one.</li>
        <li>
          Each email holds the company, the last good and new prices, the direction, the time and the RunID, and goes to the
          recipients in the config file. Nothing is really sent here.
        </li>
        <li>An email that fails is EX-12: log ERROR, AlertSent = FAILED, and the run goes on.</li>
        <li>BelowThreshold is only filled for the alert company.</li>
      </Block>

      <Block title="Rule C — after Reading 3">
        <li>Rule C uses the Reading 3 price. If Reading 3 is PRICE_ERROR or STALE, the decision is NO_DECISION.</li>
        <li>
          No expected price for the company in the config file, for example when the name in the search box and the config
          don't match: EX-06, EXPECTED_PRICE_NOT_FOUND. Nothing is guessed and the run goes on.
        </li>
        <li>Otherwise: below expected → BUY, above → SELL, equal → HOLD.</li>
      </Block>

      <Block title="Save, loop and finish (Steps 8–10)">
        <li>
          <B>One row per reading</B> is appended to results.xlsx and saved straight away. If the file is open in Excel:
          retry 3 times, 5 s apart, then save to results_backup_&lt;RunID&gt;.xlsx (EX-08).
        </li>
        <li>
          <B>At the end</B> print a summary (rows, emails, decisions) and close the browser in a finally block.
        </li>
        <li>An unexpected error is EX-09: screenshot, log, close the browser, exit code 1.</li>
      </Block>

      <div>
        <h3 className="font-semibold">Status and decision values</h3>
        <p className="mt-1.5 text-muted-foreground">
          Status: OK, PRICE_ERROR, STALE, FAILED, NOT_PROCESSED (only when EX-09 stops the run part way). Decision: BUY,
          SELL, HOLD, EXPECTED_PRICE_NOT_FOUND, NO_DECISION. AlertSent: Yes, No, FAILED or blank.
        </p>
      </div>

      <div>
        <h3 className="font-semibold">Stepping and overrides</h3>
        <p className="mt-1.5 text-muted-foreground">
          At each diamond, pick the branch yourself or press Next step to follow the data. Answers that contradict the data
          are locked unless "Override for teaching" is on; forced branches are labelled everywhere. Config checks, retry
          counts and loop counts can never be forced.
        </p>
      </div>
      <p className="rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-xs text-warn">
        Teaching simulator only. BUY, SELL and HOLD are rule labels, not financial advice, and nothing is sent, traded or
        read from a real website or file.
      </p>
    </div>
  );
}
