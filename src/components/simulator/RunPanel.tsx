import { BellRing, OctagonAlert } from "lucide-react";

import {
  currentRaw,
  fmtMoney,
  isConfigCheck,
  parsePrice,
  showRaw,
  type Decision,
  type ReadingRow,
  type SimConfig,
  type SimState,
} from "@/lib/simulator/engine";
import { cn } from "@/lib/utils";

import { CHOICE_LABEL, NODE_TITLE, choiceTone } from "./labels";

function yesNo(v: boolean | null) {
  if (v === null) return <span className="text-muted-foreground">—</span>;
  return <span className={cn("font-semibold", v ? "text-yes" : "text-muted-foreground")}>{v ? "Yes" : "No"}</span>;
}

export function DecisionBadge({ decision, large }: { decision: Decision | null; large?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border font-mono font-semibold",
        large ? "px-3 py-1 text-base" : "px-1.5 py-0.5 text-[11px]",
        decision === null && "border-dashed text-muted-foreground",
        decision === "NO_RULE" || decision === "NO_DECISION"
          ? "border-warn/40 bg-warn-soft text-warn"
          : decision !== null && "border-primary/30 bg-primary-soft text-primary",
      )}
    >
      {decision ?? "pending"}
    </span>
  );
}

function Stat({ label, children, testId }: { label: string; children: React.ReactNode; testId?: string }) {
  return (
    <div className="rounded-md border bg-card px-3 py-2">
      <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="mt-0.5 font-mono text-sm font-semibold" data-testid={testId}>
        {children}
      </dd>
    </div>
  );
}

function Attempts({ row }: { row: ReadingRow }) {
  if (row.attempts === 0) return <span className="text-muted-foreground">—</span>;
  const list = [row.attempt1, ...(row.attempts === 2 ? [row.attempt2 ?? ""] : [])];
  return (
    <span className="block space-y-0.5 font-mono text-[11px] whitespace-nowrap">
      {list.map((raw, i) => {
        const ok = parsePrice(raw) !== null;
        // A forced branch can accept or reject a value against the data, so show the real check only.
        return (
          <span key={i} className="block">
            <span className="text-muted-foreground">#{i + 1}</span> {showRaw(raw)}{" "}
            <span className={cn("font-semibold", ok ? "text-yes" : "text-no")}>{ok ? "valid" : "invalid"}</span>
          </span>
        );
      })}
    </span>
  );
}

export function RunPanel({ state, config }: { state: SimState; config: SimConfig }) {
  const branch = state.lastBranch;
  const events = [...state.log].reverse();
  return (
    <div className="space-y-5">
      {state.exception && (
        <section
          role="alert"
          data-testid="business-exception"
          className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 rounded-md border border-no/50 bg-no-soft px-3 py-2.5 text-sm"
        >
          <OctagonAlert className="mt-0.5 size-4 shrink-0 text-no" />
          <div className="min-w-0">
            <p className="font-semibold text-no">{state.exception}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {state.configOk === false
                ? "The program stopped before Reading 1. No reading was processed and Rule B and Rule C did not run."
                : "The run was terminated. Later readings were not processed and Rule C did not run."}
            </p>
          </div>
        </section>
      )}

      <section>
        <h3 className="mb-2 text-sm font-semibold">Current variables</h3>
        <dl className="grid grid-cols-2 gap-2">
          <Stat label="Config validation" testId="var-config">
            <span
              className={cn(
                state.configOk === true && "text-yes",
                state.configOk === false && "text-no",
                state.configOk === null && "font-normal text-muted-foreground",
              )}
            >
              {state.configOk === null ? "pending" : state.configOk ? "PASS" : "FAIL"}
            </span>
          </Stat>
          <Stat label="Reading" testId="var-reading">
            {state.reading === 0 ? "—" : `${state.reading} of 3`}
          </Stat>
          <Stat label="Current price">
            {state.reading === 0 ? "—" : showRaw(currentRaw(state, config))}
          </Stat>
          <Stat label="Attempt" testId="var-attempt">
            {state.reading === 0 ? "—" : `${state.attempt} of 2`}
          </Stat>
          <Stat label="latest_valid_price" testId="var-latest">
            {fmtMoney(state.latestValid)}
          </Stat>
          <Stat label="Run-level AlertSent" testId="var-alert">
            <span className={state.runAlertSent ? "text-yes" : undefined}>{state.runAlertSent ? "Yes" : "No"}</span>
          </Stat>
          <Stat label="Notifications sent" testId="var-notifications">
            {state.notifications.length}
          </Stat>
          <Stat label="Decision">
            {state.exception ? (
              <span className="text-no">none — exception</span>
            ) : (
              <DecisionBadge decision={state.decision} />
            )}
          </Stat>
        </dl>
        <div className="mt-2 rounded-md border bg-card px-3 py-2 text-xs">
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Last branch</p>
          {branch ? (
            <p className="mt-1 leading-relaxed">
              <span className="font-medium">{NODE_TITLE[branch.node]}</span>{" "}
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary-foreground",
                  choiceTone(branch.answer) === "yes" && "bg-yes",
                  choiceTone(branch.answer) === "no" && "bg-no",
                  choiceTone(branch.answer) === "neutral" && "bg-foreground/70",
                )}
              >
                {CHOICE_LABEL[branch.answer]}
              </span>
              {branch.forced && (
                <span className="ml-1 rounded bg-warn-soft px-1.5 py-0.5 text-[11px] font-semibold text-warn">
                  FORCED
                </span>
              )}
              <span className="mt-1 block text-muted-foreground">{branch.reason}</span>
            </p>
          ) : (
            <p className="mt-1 text-muted-foreground">No decision taken yet.</p>
          )}
        </div>
      </section>

      {state.notifications.length > 0 && (
        <section className="space-y-1.5">
          {state.notifications.map((n, i) => (
            <div
              key={i}
              className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 rounded-md border border-yes/40 bg-yes-soft px-3 py-2 text-xs"
            >
              <BellRing className="mt-0.5 size-4 shrink-0 text-yes" />
              <p className="min-w-0">
                <span className="font-semibold">Simulated notification</span> — {n.text}
              </p>
            </div>
          ))}
        </section>
      )}

      <section>
        <h3 className="mb-2 text-sm font-semibold">Output rows</h3>
        <div className="overflow-x-auto rounded-md border bg-card">
          <table className="w-full min-w-[560px] text-left text-xs" data-testid="output-rows">
            <thead className="bg-muted text-[11px] text-muted-foreground">
              <tr>
                {["No", "Attempts", "Price", "Status", "Below thr.", "AlertSent", "Decision", "Error"].map((h) => (
                  <th key={h} className="px-1.5 py-1.5 font-medium whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {state.rows.map((row) => {
                const active = !state.done && row.readingNo === state.reading;
                const shown = row.attempts === 2 ? (row.attempt2 ?? "") : row.attempt1;
                const n = row.price ?? (row.status === "PENDING" ? parsePrice(shown) : null);
                return (
                  <tr key={row.readingNo} className={cn("border-t", active && "bg-primary-soft")}>
                    <td className="px-2 py-1.5 font-mono font-semibold">{row.readingNo}</td>
                    <td className="px-2 py-1.5">
                      <Attempts row={row} />
                    </td>
                    <td className="px-2 py-1.5 font-mono whitespace-nowrap">
                      {row.status === "NOT_PROCESSED" ? (
                        <span className="text-muted-foreground">—</span>
                      ) : n !== null ? (
                        fmtMoney(n)
                      ) : (
                        showRaw(shown)
                      )}
                    </td>
                    <td className="px-2 py-1.5 whitespace-nowrap">
                      <span
                        className={cn(
                          "font-mono font-semibold",
                          row.status === "VALID" && "text-yes",
                          row.status === "PRICE_ERROR" && "text-no",
                          (row.status === "PENDING" || row.status === "NOT_PROCESSED") &&
                            "font-normal text-muted-foreground",
                        )}
                      >
                        {row.status === "PENDING"
                          ? "pending"
                          : row.status === "NOT_PROCESSED"
                            ? "not processed"
                            : row.status}
                        {row.status === "VALID" && row.attempts === 2 && (
                          <span className="font-sans font-normal text-muted-foreground"> on attempt 2</span>
                        )}
                      </span>
                      {row.forced && <span className="ml-1 text-[10px] font-semibold text-warn">forced</span>}
                    </td>
                    <td className="px-2 py-1.5">{yesNo(row.belowThreshold)}</td>
                    <td className="px-2 py-1.5">{yesNo(row.alertSent)}</td>
                    <td className="px-2 py-1.5">
                      {row.decision ? <DecisionBadge decision={row.decision} /> : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-2 py-1.5 font-mono text-[11px] text-no">{row.error || <span className="text-muted-foreground">—</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">Two different AlertSent values:</span> the{" "}
          <em>run-level</em> flag remembers that an alert went out at any point in this run and never
          resets between readings. The <em>AlertSent column</em> only says whether a new notification
          was sent on that specific reading. The decision appears on the Reading 3 row only. Attempts
          shows the first read and, when it was invalid, the single retry.
        </p>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-semibold">Event timeline</h3>
        {events.length === 0 ? (
          <p className="rounded-md border border-dashed px-3 py-3 text-xs text-muted-foreground">
            Nothing yet. Press Next step or Run automatically.
          </p>
        ) : (
          <ol className="max-h-80 space-y-1 overflow-y-auto rounded-md border bg-card p-2" data-testid="timeline">
            {events.map((ev) => (
              <li
                key={ev.id}
                className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 rounded px-1.5 py-1 text-xs odd:bg-muted/60"
              >
                <span className="font-mono text-[11px] text-muted-foreground">
                  {String(ev.step).padStart(2, "0")}·{ev.reading === 0 ? "CFG" : `R${ev.reading}`}
                </span>
                <span className="min-w-0">
                  {ev.type === "branch" && ev.answer ? (
                    <>
                      <span className="font-medium">{NODE_TITLE[ev.node]}</span>{" "}
                      <span
                        className={cn(
                          "font-mono font-semibold",
                          choiceTone(ev.answer) === "yes" && "text-yes",
                          choiceTone(ev.answer) === "no" && "text-no",
                        )}
                      >
                        → {CHOICE_LABEL[ev.answer]}
                        {isConfigCheck(ev.node) && (ev.answer === "yes" ? " · PASS" : " · FAIL")}
                      </span>
                      {ev.forced && <span className="ml-1 font-semibold text-warn">(forced)</span>}
                    </>
                  ) : (
                    <>
                      <span className="font-medium">{NODE_TITLE[ev.node]}</span>
                      <span className="block text-muted-foreground">{ev.text}</span>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
