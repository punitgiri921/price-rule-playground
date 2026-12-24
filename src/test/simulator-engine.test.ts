import { describe, expect, it } from "vitest";

import {
  DEFAULT_CONFIG,
  advance,
  createInitialState,
  defaultConfig,
  parsePrice,
  presetConfig,
  runToEnd,
  summarize,
  type SimConfig,
  type SimState,
} from "@/lib/simulator/engine";

const DATE = new Date(2026, 11, 23);
const run = (c: SimConfig) => runToEnd(c, DATE);
const rowsOf = (s: SimState, company: string) => s.rows.filter((r) => r.company === company);
const codes = (s: SimState) => s.exceptions.map((e) => e.code);

/** Steps on the computed branches until `stop` is true. */
function stepUntil(c: SimConfig, stop: (s: SimState) => boolean): SimState {
  let s = createInitialState(c, DATE);
  for (let i = 0; i < 2000 && !stop(s); i++) {
    const r = advance(s, c);
    if (!r.ok) throw new Error(r.reason);
    s = r.state;
  }
  return s;
}

describe("default run over 3 companies", () => {
  const s = run(DEFAULT_CONFIG);

  it("checks the config, opens the page, reads the dropdown and checks the alert company before the first company", () => {
    expect(s.visitedNodes.slice(0, 12)).toEqual([
      "begin",
      "cfgExists",
      "settingsValid",
      "pricesValid",
      "cfgOk",
      "openPage",
      "pageOk",
      "readDropdown",
      "hasCompanies",
      "alertCoOk",
      "companyStart",
      "nameShown",
    ]);
  });

  it("writes 3 rows per company with all Step 8 columns filled", () => {
    expect(s.rows).toHaveLength(9);
    expect(s.rows.every((r) => r.saved === "results" && r.status === "OK")).toBe(true);
    expect(s.rows.map((r) => r.readingNo)).toEqual([1, 2, 3, 1, 2, 3, 1, 2, 3]);
    expect(s.runId).toBe("RUN-20261223-0930");
    for (const r of s.rows) {
      expect(r.lastUpdated).toMatch(/^\d\d:\d\d:\d\d$/);
      expect(r.capturedAt).toMatch(/^\d\d:\d\d:\d\d$/);
    }
  });

  it("decides on Reading 3 only: BUY, SELL and HOLD", () => {
    expect(s.rows.map((r) => r.decision)).toEqual([null, null, "BUY", null, null, "SELL", null, null, "HOLD"]);
  });

  it("emails Exenon on every $70 crossing (65, 72, 68) and fills BelowThreshold for Exenon only", () => {
    expect(s.emails.map((e) => [e.reading, e.direction, e.status])).toEqual([
      [1, "DOWN", "SENT"],
      [2, "UP", "SENT"],
      [3, "DOWN", "SENT"],
    ]);
    expect(rowsOf(s, "Exenon UI Pharma").map((r) => r.alertSent)).toEqual([true, true, true]);
    expect(rowsOf(s, "Exenon UI Pharma").map((r) => r.belowThreshold)).toEqual([true, false, true]);
    expect(rowsOf(s, "Company C").map((r) => r.belowThreshold)).toEqual([null, null, null]);
  });

  it("ends with a summary, closes the browser and exits with code 0", () => {
    expect(s.visitedNodes.slice(-3)).toEqual(["summary", "close", "end"]);
    expect(s.exitCode).toBe(0);
    expect(s.stopped).toBeNull();
    expect(summarize(s)).toMatchObject({ rowsWritten: 9, alerts: 3, emailsFailed: 0, alertCheckSkipped: false });
  });

  it("uses the interval between readings of one company", () => {
    const secs = rowsOf(s, "Exenon UI Pharma").map((r) => {
      const [h = 0, m = 0, x = 0] = r.capturedAt.split(":").map(Number);
      return h * 3600 + m * 60 + x;
    });
    expect((secs[1] ?? 0) - (secs[0] ?? 0)).toBe(4);
    expect((secs[2] ?? 0) - (secs[1] ?? 0)).toBe(4);
  });
});

describe("Rule B: crossing alerts", () => {
  const exenon = "Exenon UI Pharma";

  it("71, 69, 75: no email at $71, 'fell below' at $69, 'rose above' at $75", () => {
    const s = run(presetConfig("crosses-twice"));
    expect(rowsOf(s, exenon).map((r) => r.alertSent)).toEqual([false, true, true]);
    expect(rowsOf(s, exenon).map((r) => r.belowThreshold)).toEqual([false, true, false]);
    expect(s.emails).toHaveLength(2);
    expect(s.emails[0]).toMatchObject({ direction: "DOWN", previousPrice: 71, price: 69, reading: 2, runId: s.runId });
    expect(s.emails[1]).toMatchObject({ direction: "UP", previousPrice: 69, price: 75, reading: 3 });
    expect(s.emails[0]?.subject).toBe("[Price bot] Exenon UI Pharma fell below $70.00");
    expect(s.emails[1]?.subject).toBe("[Price bot] Exenon UI Pharma rose above $70.00");
    expect(s.emails[1]?.body).toContain("RUN-20261223-0930");
    expect(s.emails[0]?.to).toBe("alerts@example.com");
    expect(rowsOf(s, exenon)[2]?.decision).toBe("HOLD");
  });

  it("exactly $70 counts as above: 70, 69.99, 70 sends 'below' then 'above'", () => {
    const s = run(presetConfig("boundary"));
    const ex = rowsOf(s, exenon);
    expect(ex.map((r) => r.belowThreshold)).toEqual([false, true, false]);
    expect(ex.map((r) => r.alertSent)).toEqual([false, true, true]);
    expect(s.emails.map((e) => e.direction)).toEqual(["DOWN", "UP"]);
  });

  it("Reading 1 below sends one email; staying below sends no repeats", () => {
    const s = run(presetConfig("stays-below"));
    expect(s.emails).toHaveLength(1);
    expect(s.emails[0]).toMatchObject({ reading: 1, direction: "DOWN", previousPrice: null });
    expect(rowsOf(s, exenon).map((r) => r.alertSent)).toEqual([true, false, false]);
  });

  it("PRICE_ERROR is skipped: the next good reading is compared with the last good one", () => {
    const same = run(presetConfig("price-error"));
    expect(same.emails).toHaveLength(1);
    expect(rowsOf(same, exenon)[2]?.alertSent).toBe(false);
    const c = presetConfig("price-error");
    const crossed = run({ ...c, companies: c.companies.map((x, i) => (i === 0 ? { ...x, readings: ["65", "", "75"] as [string, string, string] } : x)) });
    expect(crossed.emails.map((e) => [e.reading, e.direction, e.previousPrice])).toEqual([
      [1, "DOWN", null],
      [3, "UP", 65],
    ]);
  });

  it("STALE is skipped by the alert check", () => {
    const c = defaultConfig();
    const s = run({
      ...c,
      companies: c.companies.map((x, i) =>
        i === 0 ? { ...x, readings: ["65", "75", "68"] as [string, string, string], refreshed: [true, false, true] as [boolean, boolean, boolean] } : x,
      ),
    });
    expect(rowsOf(s, exenon).map((r) => r.status)).toEqual(["OK", "STALE", "OK"]);
    expect(s.emails).toHaveLength(1);
  });

  it("never emails another company, even below the threshold", () => {
    const s = run(presetConfig("default"));
    expect(rowsOf(s, "Company C").every((r) => r.alertSent === false)).toBe(true);
    expect(s.emails.every((e) => e.company === exenon)).toBe(true);
  });

  it("EX-12: a failed email is AlertSent = FAILED and the run goes on", () => {
    const s = run(presetConfig("email-failed"));
    expect(rowsOf(s, exenon).map((r) => r.alertSent)).toEqual(["FAILED", "FAILED", "FAILED"]);
    expect(rowsOf(s, exenon)[0]?.error).toContain("EX-12");
    expect(codes(s).filter((c) => c === "EX-12")).toHaveLength(3);
    expect(s.emails.every((e) => e.status === "FAILED")).toBe(true);
    expect(s.rows).toHaveLength(9);
    expect(s.exitCode).toBe(0);
    expect(summarize(s)).toMatchObject({ alerts: 0, emailsFailed: 3 });
  });

  it("EX-11: an alert company missing from the dropdown skips Rule B for the whole run", () => {
    const s = run(presetConfig("alert-company-missing"));
    expect(codes(s)).toEqual(["EX-11"]);
    expect(s.exceptions[0]?.text).toContain('"Exenon Pharma"');
    expect(s.visitedNodes).toContain("alertSkip");
    expect(s.emails).toHaveLength(0);
    expect(s.rows.every((r) => r.belowThreshold === null && r.alertSent === null)).toBe(true);
    expect(s.rows.map((r) => r.decision)).toEqual([null, null, "BUY", null, null, "SELL", null, null, "HOLD"]);
    expect(s.exitCode).toBe(0);
    expect(summarize(s).alertCheckSkipped).toBe(true);
    expect(s.log.find((l) => l.node === "summary")?.text).toContain("Alert check skipped: alert company not found");
  });
});

describe("readings: retry, PRICE_ERROR and STALE", () => {
  it("a valid retry gives Status OK on attempt 2", () => {
    const s = run(presetConfig("retry-ok"));
    expect(rowsOf(s, "Exenon UI Pharma")[1]).toMatchObject({ status: "OK", attempts: 2, price: 68, error: "" });
  });

  it("EX-04: invalid after the retry is PRICE_ERROR, and the run carries on", () => {
    const s = run(presetConfig("price-error"));
    const ex = rowsOf(s, "Exenon UI Pharma");
    expect(ex[1]).toMatchObject({ status: "PRICE_ERROR", attempts: 2, alertSent: false, price: null });
    expect(ex[1]?.error).toContain("EX-04");
    expect(ex[2]).toMatchObject({ status: "OK", decision: "BUY" });
    expect(s.rows).toHaveLength(9);
    expect(s.exitCode).toBe(0);
  });

  it("retries follow the config count", () => {
    expect(rowsOf(run({ ...presetConfig("price-error"), retries: "3" }), "Exenon UI Pharma")[1]?.attempts).toBe(4);
    expect(rowsOf(run({ ...presetConfig("price-error"), retries: "0" }), "Exenon UI Pharma")[1]?.attempts).toBe(1);
  });

  it("a bad Reading 3 gives NO_DECISION", () => {
    const s = run(presetConfig("r3-bad"));
    expect(rowsOf(s, "Exenon UI Pharma")[2]).toMatchObject({ status: "PRICE_ERROR", decision: "NO_DECISION" });
  });

  it("EX-05: an unchanged Last Updated is STALE with no alert", () => {
    const s = run(presetConfig("stale"));
    const b = rowsOf(s, "Company B");
    expect(b[1]).toMatchObject({ status: "STALE", alertSent: false });
    expect(b[1]?.lastUpdated).toBe(b[0]?.lastUpdated);
    expect(b[2]?.decision).toBe("SELL");
    expect(codes(s)).toContain("EX-05");
  });

  it("a STALE Reading 3 gives NO_DECISION", () => {
    const c = presetConfig("stale");
    const s = run({
      ...c,
      companies: c.companies.map((x, i) => (i === 1 ? { ...x, refreshed: [true, true, false] as [boolean, boolean, boolean] } : x)),
    });
    expect(rowsOf(s, "Company B")[2]).toMatchObject({ status: "STALE", decision: "NO_DECISION" });
  });

  it("treats blank, text, non-finite, zero and negative values as invalid prices", () => {
    for (const v of ["", "abc", "NaN", "Infinity", "0", "-5"]) expect(parsePrice(v)).toBeNull();
    expect(parsePrice(" 69.99 ")).toBe(69.99);
  });
});

describe("companies", () => {
  it("EX-03: a company that never shows is FAILED and the next company still runs", () => {
    const s = run(presetConfig("company-failed"));
    const b = rowsOf(s, "Company B");
    expect(b).toHaveLength(1);
    expect(b[0]).toMatchObject({ status: "FAILED", readingNo: null, saved: "results" });
    expect(rowsOf(s, "Company C")).toHaveLength(3);
    expect(s.exitCode).toBe(0);
  });

  it("a company shown on the retry is read normally", () => {
    const c = defaultConfig();
    const s = run({ ...c, companies: c.companies.map((x, i) => (i === 1 ? { ...x, search: "once" as const } : x)) });
    expect(rowsOf(s, "Company B")).toHaveLength(3);
    expect(codes(s)).not.toContain("EX-03");
  });

  it("EX-06: a dropdown company with no expected price is EXPECTED_PRICE_NOT_FOUND and the run goes on", () => {
    const s = run(presetConfig("expected-missing"));
    expect(rowsOf(s, "Company C")[2]).toMatchObject({
      decision: "EXPECTED_PRICE_NOT_FOUND",
      error: "EX-06 No expected price for Company C in the config file",
    });
    expect(s.exceptions.find((e) => e.code === "EX-06")?.text).toBe("No expected price for Company C in the config file");
    expect(s.exitCode).toBe(0);
  });
});

describe("saving", () => {
  it("EX-08: a locked results file sends rows to the backup file", () => {
    const s = run(presetConfig("file-locked"));
    expect(s.rows.every((r) => r.saved === "backup")).toBe(true);
    expect(codes(s).filter((c) => c === "EX-08")).toHaveLength(1);
    expect(s.exceptions.find((e) => e.code === "EX-08")?.text).toContain("output/results_backup_RUN-20261223-0930.xlsx");
  });
});

describe("run-stopping exceptions", () => {
  it("EX-07: a bad config stops before the browser opens, exit code 1", () => {
    const s = run(presetConfig("bad-config"));
    expect(s.stopped).toBe("EX-07");
    expect(s.exitCode).toBe(1);
    expect(s.visitedNodes).not.toContain("openPage");
    expect(s.rows).toHaveLength(0);
  });

  it("EX-07 checks interval, retries, output path and every expected price", () => {
    const base = defaultConfig();
    for (const c of [
      { ...base, intervalSec: "0" },
      { ...base, retries: "-1" },
      { ...base, retries: "1.5" },
      { ...base, outputPath: "output/report.xlsx" },
      { ...base, configExists: false },
      { ...base, rules: base.rules.map((r, i) => (i === 2 ? { ...r, expected: "abc" } : r)) },
    ])
      expect(run(c).stopped).toBe("EX-07");
  });

  it("EX-01: a page that never works is retried, then stops with exit code 1", () => {
    const s = run(presetConfig("page-down"));
    expect(s.stopped).toBe("EX-01");
    expect(s.pageAttempt).toBe(2);
    expect(s.visitedNodes.slice(-2)).toEqual(["close", "end"]);
    expect(s.exitCode).toBe(1);
  });

  it("a page that works on the retry carries on", () => {
    const s = run({ ...defaultConfig(), page: "once" });
    expect(s.stopped).toBeNull();
    expect(s.rows).toHaveLength(9);
  });

  it("EX-02: a missing dropdown stops with exit code 1", () => {
    const s = run(presetConfig("dropdown-missing"));
    expect(s.stopped).toBe("EX-02");
    expect(s.exitCode).toBe(1);
    expect(run({ ...defaultConfig(), companies: [] }).stopped).toBe("EX-02");
  });

  it("EX-09: an unexpected error closes the browser; readings not reached are NOT_PROCESSED", () => {
    const s = run(presetConfig("unexpected"));
    expect(s.stopped).toBe("EX-09");
    expect(rowsOf(s, "Exenon UI Pharma").every((r) => r.status === "OK")).toBe(true);
    expect(rowsOf(s, "Company B").map((r) => r.status)).toEqual(["NOT_PROCESSED", "NOT_PROCESSED", "NOT_PROCESSED"]);
    expect(rowsOf(s, "Company C")).toHaveLength(3);
    expect(s.visitedNodes.slice(-2)).toEqual(["close", "end"]);
  });
});

describe("teaching override", () => {
  it("rejects a branch that contradicts the data unless override is on", () => {
    const s = stepUntil(DEFAULT_CONFIG, (x) => x.current === "priceValid");
    expect(advance(s, DEFAULT_CONFIG, { choice: "no" }).ok).toBe(false);
    const forced = advance(s, DEFAULT_CONFIG, { choice: "no", allowOverride: true });
    expect(forced.ok && forced.state.lastBranch?.forced).toBe(true);
  });

  it("an invalid price can't be forced through as valid", () => {
    const c = presetConfig("price-error");
    const s = stepUntil(c, (x) => x.current === "priceValid" && x.reading === 2);
    expect(advance(s, c, { choice: "yes", allowOverride: true }).ok).toBe(false);
  });

  it("a broken config can't be forced through", () => {
    const c = presetConfig("bad-config");
    const s = stepUntil(c, (x) => x.current === "settingsValid");
    expect(advance(s, c, { choice: "yes", allowOverride: true }).ok).toBe(false);
  });

  it("loop counts can't be forced", () => {
    const s = stepUntil(DEFAULT_CONFIG, (x) => x.current === "moreReadings");
    expect(advance(s, DEFAULT_CONFIG, { choice: "no", allowOverride: true }).ok).toBe(false);
  });
});
