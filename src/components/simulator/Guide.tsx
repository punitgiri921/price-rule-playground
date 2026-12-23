import { TARGET_COMPANY, fmtMoney, intervalOf, retriesOf, thresholdOf, type SimConfig } from "@/lib/simulator/engine";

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

      <Block title="Rule B — after every good reading">
        <li>
          If the company is exactly "{TARGET_COMPANY}" and the price is strictly below {thr}, notify at that moment
          (console + log + AlertSent = Yes). Exactly {thr} is not below.
        </li>
        <li>Only one notification per run. Later readings below the threshold are EX-10: AlertSent = No.</li>
        <li>BelowThreshold is only filled for {TARGET_COMPANY}.</li>
      </Block>

      <Block title="Rule C — after Reading 3">
        <li>Rule C uses the Reading 3 price. If Reading 3 is PRICE_ERROR or STALE, the decision is NO_DECISION.</li>
        <li>No expected price for the company in the config file: EX-06, UNMATCHED_COMPANY. Nothing is guessed.</li>
        <li>Otherwise: below expected → BUY, above → SELL, equal → HOLD.</li>
      </Block>

      <Block title="Save, loop and finish (Steps 8–10)">
        <li>
          <B>One row per reading</B> is appended to results.xlsx and saved straight away. If the file is open in Excel:
          retry 3 times, 5 s apart, then save to results_backup_&lt;RunID&gt;.xlsx (EX-08).
        </li>
        <li>
          <B>At the end</B> print a summary (rows, notifications, decisions) and close the browser in a finally block.
        </li>
        <li>An unexpected error is EX-09: screenshot, log, close the browser, exit code 1.</li>
      </Block>

      <div>
        <h3 className="font-semibold">Status and decision values</h3>
        <p className="mt-1.5 text-muted-foreground">
          Status: OK, PRICE_ERROR, STALE, FAILED, NOT_PROCESSED (only when EX-09 stops the run part way). Decision: BUY,
          SELL, HOLD, UNMATCHED_COMPANY, NO_DECISION.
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
