import { Mail, MailX, OctagonAlert, TriangleAlert } from "lucide-react";

import {
  STOP_CODES,
  backupPath,
  currentCompany,
  currentRaw,
  fmtMoney,
  isConfigCheck,
  retriesOf,
  showRaw,
  summarize,
  thresholdOf,
  type Decision,
  type OutputRow,
  type RowStatus,
  type SimConfig,
  type SimState,
} from "@/lib/simulator/engine";
import { cn } from "@/lib/utils";

import { CHOICE_LABEL, NODE_TITLE, choiceTone } from "./labels";

function yesNo(v: boolean | "FAILED" | null) {
  if (v === null) return <span className="text-muted-foreground">—</span>;
  if (v === "FAILED") return <span className="font-mono font-semibold text-no">FAILED</span>;
  return <span className={cn("font-semibold", v ? "text-yes" : "text-muted-foreground")}>{v ? "Yes" : "No"}</span>;
}

export function DecisionBadge({ decision, large }: { decision: Decision | null; large?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border font-mono font-semibold whitespace-nowrap",
        large ? "px-3 py-1 text-base" : "px-1.5 py-0.5 text-[11px]",
        decision === null && "border-dashed text-muted-foreground",
        decision === "EXPECTED_PRICE_NOT_FOUND" || decision === "NO_DECISION"
          ? "border-warn/40 bg-warn-soft text-warn"
          : decision !== null && "border-primary/30 bg-primary-soft text-primary",
      )}
    >
      {decision ?? "pending"}
    </span>
  );
}

function StatusText({ status }: { status: RowStatus }) {
  return (
    <span
      className={cn(
        "font-mono font-semibold whitespace-nowrap",
        status === "OK" && "text-yes",
        (status === "PRICE_ERROR" || status === "FAILED") && "text-no",
        status === "STALE" && "text-warn",
        (status === "PENDING" || status === "NOT_PROCESSED") && "font-normal text-muted-foreground",
      )}
    >
      {status === "PENDING" ? "pending" : status}
    </span>
  );
}

function Stat({ label, children, testId }: { label: string; children: React.ReactNode; testId?: string }) {
  return (
    <div className="min-w-0 rounded-md border bg-card px-3 py-2">
      <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="mt-0.5 truncate font-mono text-sm font-semibold" data-testid={testId}>
        {children}
      </dd>
    </div>
  );
}

const COLUMNS = [
  "RunID",
  "Company",
  "ReadingNo",
  "Price",
  "LastUpdated",
  "CapturedAt",
  "BelowThreshold",
  "AlertSent",
  "Decision",
  "Status",
  "Error",
];

function PriceCell({ row }: { row: OutputRow }) {
  if (row.status === "NOT_PROCESSED" || row.status === "FAILED") return <span className="text-muted-foreground">—</span>;
  if (row.price !== null) return <>{fmtMoney(row.price)}</>;
  const last = row.values[row.values.length - 1];
  return <span className="text-muted-foreground">{last === undefined ? "—" : showRaw(last)}</span>;
}

export function RunPanel({ state, config }: { state: SimState; config: SimConfig }) {
  const branch = state.lastBranch;
  const events = [...state.log].reverse();
  const company = currentCompany(state, config);
  const total = state.dropdown?.length ?? config.companies.length;
  const retries = retriesOf(config) ?? 0;
  const summary = summarize(state);
  const showSummary = state.done && state.configOk === true && state.dropdown !== null && state.dropdown.length > 0;
  return (
    <div className="space-y-5">
      {state.stopped && (
        <section
          role="alert"
          data-testid="run-stopped"
          className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 rounded-md border border-no/50 bg-no-soft px-3 py-2.5 text-sm"
        >
          <OctagonAlert className="mt-0.5 size-4 shrink-0 text-no" />
          <div className="min-w-0">
            <p className="font-semibold text-no">
              {state.stopped} · {state.exceptions.find((x) => x.code === state.stopped)?.text}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {state.stopped === "EX-07"
                ? "The bot stopped before the browser opened. Exit code 1."
                : "The bot took a screenshot, logged the error, closed the browser and stopped. Exit code 1."}
            </p>
          </div>
        </section>
      )}

      <section>
        <h3 className="mb-2 text-sm font-semibold">Current variables</h3>
        <dl className="grid grid-cols-2 gap-2">
          <Stat label="Config check" testId="var-config">
            <span
              className={cn(
                state.configOk === true && "text-yes",
                state.configOk === false && "text-no",
                state.configOk === null && "font-normal text-muted-foreground",
              )}
            >
              {state.configOk === null ? "pending" : state.configOk ? "PASS" : "FAIL · EX-07"}
            </span>
          </Stat>
          <Stat label="Company" testId="var-company">
            {state.companyIndex < 0 ? "—" : `${state.companyIndex + 1} of ${total} · ${company?.name ?? ""}`}
          </Stat>
          <Stat label="Reading" testId="var-reading">
            {state.reading === 0 ? "—" : `${state.reading} of 3 · try ${state.attempt} of ${retries + 1}`}
          </Stat>
          <Stat label="Current price">{state.reading === 0 ? "—" : showRaw(currentRaw(state, config))}</Stat>
          <Stat label="Alert check · last side" testId="var-alert">
            {state.alertCheck === false ? (
              <span className="text-no">SKIPPED · EX-11</span>
            ) : state.lastSide === null ? (
              <span className="font-normal text-muted-foreground">none yet</span>
            ) : (
              <>
                {state.lastSide} · {fmtMoney(state.lastGoodPrice)}
              </>
            )}
          </Stat>
          <Stat label="Emails sent" testId="var-emails">
            {summary.alerts}
            {summary.emailsFailed > 0 && <span className="text-no"> · {summary.emailsFailed} failed</span>}
          </Stat>
          <Stat label="Exceptions" testId="var-exceptions">
            <span className={state.exceptions.length > 0 ? "text-warn" : undefined}>{state.exceptions.length}</span>
          </Stat>
          <Stat label="Exit code" testId="var-exit">
            {state.exitCode === null ? (
              <span className="font-normal text-muted-foreground">running</span>
            ) : (
              <span className={state.exitCode === 0 ? "text-yes" : "text-no"}>{state.exitCode}</span>
            )}
          </Stat>
        </dl>
        <p className="mt-2 truncate rounded-md border bg-card px-3 py-2 font-mono text-[11px] text-muted-foreground">
          Saving to:{" "}
          <span className={cn("font-semibold", state.saveTarget === "backup" ? "text-warn" : "text-foreground")}>
            {state.saveTarget === "backup" ? backupPath(config, state.runId) : config.outputPath.trim()}
          </span>
        </p>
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
                <span className="ml-1 rounded bg-warn-soft px-1.5 py-0.5 text-[11px] font-semibold text-warn">FORCED</span>
              )}
              <span className="mt-1 block text-muted-foreground">{branch.reason}</span>
            </p>
          ) : (
            <p className="mt-1 text-muted-foreground">No decision taken yet.</p>
          )}
        </div>
      </section>

      <section data-testid="emails">
        <h3 className="mb-2 text-sm font-semibold">Emails this run (simulated)</h3>
        {state.alertCheck === false ? (
          <p className="rounded-md border border-no/40 bg-no-soft px-3 py-2 text-xs text-no">
            Alert check skipped: alert company not found (EX-11). No emails this run.
          </p>
        ) : state.emails.length === 0 ? (
          <p className="rounded-md border border-dashed px-3 py-3 text-xs text-muted-foreground">
            No emails yet. {config.alertCompany.trim() || "The alert company"} gets one each time its price crosses{" "}
            {fmtMoney(thresholdOf(config))}, down or up. Nothing is really sent.
          </p>
        ) : (
          <ol className="space-y-1.5">
            {state.emails.map((m, i) => (
              <li
                key={i}
                className={cn(
                  "grid grid-cols-[auto_minmax(0,1fr)] gap-2 rounded-md border px-3 py-2 text-xs",
                  m.status === "FAILED" ? "border-no/40 bg-no-soft" : "border-yes/40 bg-yes-soft",
                )}
              >
                {m.status === "FAILED" ? (
                  <MailX className="mt-0.5 size-4 shrink-0 text-no" />
                ) : (
                  <Mail className="mt-0.5 size-4 shrink-0 text-yes" />
                )}
                <div className="min-w-0">
                  <p className="font-semibold">
                    {m.subject}{" "}
                    <span
                      className={cn(
                        "ml-1 font-mono text-[10px]",
                        m.status === "FAILED" ? "text-no" : m.status === "SENT" ? "text-yes" : "text-muted-foreground",
                      )}
                    >
                      {m.status === "FAILED" ? "FAILED · EX-12" : m.status === "SENT" ? "SENT" : "sending"}
                    </span>
                  </p>
                  <p className="mt-0.5 text-muted-foreground">{m.body}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                    {m.direction === "DOWN" ? "Down" : "Up"} · {m.previousPrice === null ? "—" : fmtMoney(m.previousPrice)} →{" "}
                    {fmtMoney(m.price)} · {m.time} · {m.runId} · to {m.to || "(none)"} · from {m.from || "(none)"}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {showSummary && (
        <section data-testid="summary" className="rounded-md border bg-card px-3 py-2.5 text-xs">
          <h3 className="text-sm font-semibold">Summary (Step 10)</h3>
          <p className="mt-1 text-muted-foreground">
            {summary.rowsWritten} row(s) written{summary.toBackup > 0 ? `, ${summary.toBackup} to the backup file` : ""} ·{" "}
            {summary.alerts} email(s) sent{summary.emailsFailed > 0 ? `, ${summary.emailsFailed} failed` : ""} ·{" "}
            {summary.exceptions} exception(s) · exit code {state.exitCode}
          </p>
          {summary.alertCheckSkipped && (
            <p className="mt-1 font-semibold text-no">Alert check skipped: alert company not found</p>
          )}
          <ul className="mt-1.5 space-y-1">
            {summary.perCompany.map((p) => (
              <li key={p.company} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                <span className="truncate">{p.company}</span>
                {p.decision ? (
                  <DecisionBadge decision={p.decision} />
                ) : (
                  <span
                    className={cn("font-mono text-[11px] font-semibold", p.status === "FAILED" ? "text-no" : "text-muted-foreground")}
                  >
                    {p.status}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3 className="mb-2 text-sm font-semibold">Results sheet (Step 8)</h3>
        <div className="overflow-x-auto rounded-md border bg-card">
          <table className="w-full min-w-[980px] text-left text-xs" data-testid="output-rows">
            <thead className="bg-muted text-[11px] text-muted-foreground">
              <tr>
                {COLUMNS.map((h) => (
                  <th key={h} className="px-1.5 py-1.5 font-medium whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {state.rows.length === 0 && (
                <tr>
                  <td colSpan={COLUMNS.length} className="px-2 py-3 text-center text-muted-foreground">
                    No rows yet.
                  </td>
                </tr>
              )}
              {state.rows.map((row, i) => (
                <tr
                  key={row.key}
                  className={cn(
                    "border-t",
                    !state.done && i === state.rowIndex && "bg-primary-soft",
                    row.status === "NOT_PROCESSED" && "opacity-60",
                  )}
                >
                  <td className="px-1.5 py-1.5 font-mono text-[10px] whitespace-nowrap text-muted-foreground">{state.runId}</td>
                  <td className="max-w-[130px] truncate px-1.5 py-1.5" title={row.company}>
                    {row.company}
                  </td>
                  <td className="px-1.5 py-1.5 font-mono">{row.readingNo ?? <span className="text-muted-foreground">—</span>}</td>
                  <td className="px-1.5 py-1.5 font-mono whitespace-nowrap">
                    <PriceCell row={row} />
                    {row.attempts > 1 && <span className="block text-[10px] text-muted-foreground">try {row.attempts}</span>}
                  </td>
                  <td className="px-1.5 py-1.5 font-mono">{row.lastUpdated || <span className="text-muted-foreground">—</span>}</td>
                  <td className="px-1.5 py-1.5 font-mono">{row.capturedAt || <span className="text-muted-foreground">—</span>}</td>
                  <td className="px-1.5 py-1.5">{yesNo(row.belowThreshold)}</td>
                  <td className="px-1.5 py-1.5">{yesNo(row.alertSent)}</td>
                  <td className="px-1.5 py-1.5">
                    {row.decision ? <DecisionBadge decision={row.decision} /> : <span className="text-muted-foreground">—</span>}
                  </td>
                  <td className="px-1.5 py-1.5">
                    <StatusText status={row.status} />
                    {row.saved === "backup" && <span className="block text-[10px] font-semibold text-warn">in backup</span>}
                    {row.forced && <span className="block text-[10px] font-semibold text-warn">forced</span>}
                  </td>
                  <td className="min-w-[160px] px-1.5 py-1.5 font-mono text-[11px] text-no">
                    {row.error || <span className="text-muted-foreground">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          One row per reading, saved straight away. BelowThreshold is only filled for the alert company. AlertSent is Yes
          on each row where a crossing email went out and FAILED when the email failed (EX-12). BelowThreshold Yes with
          AlertSent Yes is a "fell below" email; BelowThreshold No with AlertSent Yes is a "rose above" email. Both stay
          blank when EX-11 skips the alert check. The decision appears on the Reading 3 row. A company that is never shown
          gets one FAILED row with no ReadingNo.
        </p>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-semibold">Event log</h3>
        {events.length === 0 ? (
          <p className="rounded-md border border-dashed px-3 py-3 text-xs text-muted-foreground">
            Nothing yet. Press Next step or Run automatically.
          </p>
        ) : (
          <ol className="max-h-80 space-y-1 overflow-y-auto rounded-md border bg-card p-2" data-testid="timeline">
            {events.map((ev) => (
              <li key={ev.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 rounded px-1.5 py-1 text-xs odd:bg-muted/60">
                <span className="font-mono text-[11px] text-muted-foreground">
                  {String(ev.step).padStart(2, "0")}·{ev.where}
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
                      <span className="font-medium">
                        {ev.code && (
                          <span
                            className={cn(
                              "mr-1 inline-flex items-center gap-0.5 rounded px-1 font-mono text-[10px] font-semibold",
                              STOP_CODES.includes(ev.code) ? "bg-no-soft text-no" : "bg-warn-soft text-warn",
                            )}
                          >
                            <TriangleAlert className="size-3" />
                            {ev.code}
                          </span>
                        )}
                        {NODE_TITLE[ev.node]}
                      </span>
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
