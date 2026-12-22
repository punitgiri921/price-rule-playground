import { TARGET_COMPANY, fmtMoney, thresholdOf, type SimConfig } from "@/lib/simulator/engine";

export function Guide({ config }: { config: SimConfig }) {
  const threshold = thresholdOf(config);
  const thresholdText = threshold === null ? "the threshold" : fmtMoney(threshold);
  return (
    <div className="space-y-4 text-sm leading-relaxed">
      <div>
        <h3 className="font-semibold">At program start — validate the configuration</h3>
        <ol className="mt-1.5 list-decimal space-y-1.5 pl-5 text-muted-foreground">
          <li>
            <span className="text-foreground">Config file.</span> The configuration must exist and be
            readable. Here that is a switch under Inputs &amp; rules — no real file is checked.
          </li>
          <li>
            <span className="text-foreground">Threshold.</span> Must be present, numeric, finite and
            greater than zero.
          </li>
          <li>
            <span className="text-foreground">Rules table.</span> Company names must be non-empty and
            unique, and every expected price present, numeric, finite and greater than zero.
          </li>
          <li>
            Any failure stops the program with a Business Exception before Reading 1. No reading is
            processed and Rule B and Rule C never run.
          </li>
        </ol>
      </div>
      <div>
        <h3 className="font-semibold">For every reading (1, 2 and 3)</h3>
        <ol className="mt-1.5 list-decimal space-y-1.5 pl-5 text-muted-foreground">
          <li>
            <span className="text-foreground">Validate attempt 1.</span> A price is valid only if it
            is present, numeric, finite and greater than zero.
          </li>
          <li>
            <span className="text-foreground">Retry exactly once.</span> If attempt 1 is invalid,
            PRICE_ERROR is logged and the same reading is read again. A valid retry becomes the
            reading's price and the flow continues as normal.
          </li>
          <li>
            <span className="text-foreground">Still invalid → stop.</span> If the retry is also
            invalid, the whole run ends with a Business Exception. Later readings are not processed,
            Rule C does not run and latest_valid_price keeps its previous value.
          </li>
          <li>
            <span className="text-foreground">Remember.</span> A valid price becomes the new
            latest_valid_price.
          </li>
          <li>
            <span className="text-foreground">Rule B — alert once.</span> Only after the reading has
            passed validation: if the company is exactly "{TARGET_COMPANY}" and the price is strictly
            below {thresholdText}, a notification is sent — but only if the run-level AlertSent flag
            is still No. Exactly {thresholdText} does not count as below.
          </li>
        </ol>
      </div>
      <div>
        <h3 className="font-semibold">After Reading 3 only — Rule C</h3>
        <ol className="mt-1.5 list-decimal space-y-1.5 pl-5 text-muted-foreground">
          <li>
            No expected price for the company → UNMATCHED_COMPANY, with the error "Unmatched: no rule
            for &lt;company&gt;". Nothing is guessed.
          </li>
          <li>
            Compare latest_valid_price with the expected price: below → BUY, above → SELL, equal →
            HOLD.
          </li>
          <li>
            There is no separate "any valid reading?" check. Reaching Rule C already means every
            reading was valid, because a reading that stays invalid after its retry ends the run first.
          </li>
        </ol>
      </div>
      <div>
        <h3 className="font-semibold">Two AlertSent values</h3>
        <p className="mt-1.5 text-muted-foreground">
          The run-level flag stays Yes for the rest of the run once an alert is sent. The AlertSent
          column on each output row is Yes only on the reading where a notification was actually sent.
        </p>
      </div>
      <div>
        <h3 className="font-semibold">Stepping and overrides</h3>
        <p className="mt-1.5 text-muted-foreground">
          At each diamond, pick the branch yourself or press Next step to follow the data. Answers that
          contradict the data are locked unless "Override for teaching" is on; forced branches are
          labelled as forced everywhere. A broken configuration can never be forced through.
        </p>
      </div>
      <p className="rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-xs text-warn">
        Teaching simulator only. BUY, SELL and HOLD are rule labels, not financial advice, and nothing
        is sent, traded or read from a real website or file.
      </p>
    </div>
  );
}
