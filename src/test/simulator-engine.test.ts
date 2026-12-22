import { describe, expect, it } from "vitest";

import {
  DEFAULT_CONFIG,
  PRESETS,
  advance,
  applyPreset,
  createInitialState,
  parsePrice,
  runToEnd,
  type SimConfig,
} from "@/lib/simulator/engine";

function preset(id: string): SimConfig {
  const p = PRESETS.find((x) => x.id === id);
  if (!p) throw new Error(`missing preset ${id}`);
  return applyPreset(DEFAULT_CONFIG, p);
}
const alerts = (c: SimConfig) => runToEnd(c).rows.map((r) => r.alertSent);

describe("Rule B / C simulator", () => {
  it("default run: config passes, one notification on Reading 1, then BUY from 68 vs 75", () => {
    const s = runToEnd(DEFAULT_CONFIG);
    expect(s.configOk).toBe(true);
    expect(s.exception).toBeNull();
    expect(s.notifications).toHaveLength(1);
    expect(s.notifications[0]?.reading).toBe(1);
    expect(s.rows.map((r) => r.alertSent)).toEqual([true, false, false]);
    expect(s.rows.map((r) => r.attempts)).toEqual([1, 1, 1]);
    expect(s.latestValid).toBe(68);
    expect(s.decision).toBe("BUY");
  });

  it("attaches the decision only to the Reading 3 row", () => {
    expect(runToEnd(DEFAULT_CONFIG).rows.map((r) => r.decision)).toEqual([null, null, "BUY"]);
  });

  it("exactly $70 is not below the threshold; 69.99 is", () => {
    const s = runToEnd(preset("boundary"));
    expect(s.rows.map((r) => r.belowThreshold)).toEqual([false, true, false]);
    expect(s.rows.map((r) => r.alertSent)).toEqual([false, true, false]);
  });

  it("sends only one notification when every reading is below threshold", () => {
    const s = runToEnd(preset("repeated"));
    expect(s.notifications).toHaveLength(1);
    expect(s.runAlertSent).toBe(true);
  });

  it("never alerts for a non-target company", () => {
    expect(alerts(preset("non-target"))).toEqual([false, false, false]);
    expect(runToEnd(preset("non-target")).decision).toBe("HOLD");
  });

  it("sends nothing when the alert was already sent before the run", () => {
    const s = runToEnd({ ...DEFAULT_CONFIG, initialAlertSent: true });
    expect(s.notifications).toHaveLength(0);
    expect(s.rows.map((r) => r.alertSent)).toEqual([false, false, false]);
  });

  it("missing rule gives UNMATCHED_COMPANY with an error naming the company", () => {
    const s = runToEnd(preset("missing-rule"));
    expect(s.decision).toBe("UNMATCHED_COMPANY");
    expect(s.rows[2]).toMatchObject({
      decision: "UNMATCHED_COMPANY",
      error: "Unmatched: no rule for Exenon UI Pharma",
    });
  });

  it("a rule that exists goes straight to the comparison, with no separate valid-reading check", () => {
    const nodes = runToEnd(DEFAULT_CONFIG).visitedNodes;
    const i = nodes.indexOf("ruleExists");
    expect(nodes[i + 1]).toBe("compare");
  });

  it("cannot force the last invalid reading through when no reading was valid", () => {
    const c: SimConfig = { ...DEFAULT_CONFIG, readings: ["", "", ""] };
    let s = createInitialState(c);
    // Force readings 1 and 2 through, then try Reading 3.
    for (let i = 0; i < 100; i++) {
      if (s.current === "valid" && s.reading === 3) break;
      const forceYes = s.current === "valid";
      const r = advance(s, c, forceYes ? { choice: "yes", allowOverride: true } : {});
      if (!r.ok) throw new Error(r.reason);
      s = r.state;
    }
    expect(s.current).toBe("valid");
    expect(s.latestValid).toBeNull();
    expect(advance(s, c, { choice: "yes", allowOverride: true }).ok).toBe(false);
  });

  it("above expected is SELL and equal is HOLD", () => {
    expect(runToEnd({ ...DEFAULT_CONFIG, readings: ["80", "80", "80"] }).decision).toBe("SELL");
    expect(runToEnd({ ...DEFAULT_CONFIG, readings: ["75", "75", "75"] }).decision).toBe("HOLD");
  });

  it("treats blank, text, non-finite, zero and negative values as invalid prices", () => {
    expect(parsePrice("")).toBeNull();
    expect(parsePrice("abc")).toBeNull();
    expect(parsePrice("Infinity")).toBeNull();
    expect(parsePrice("0")).toBeNull();
    expect(parsePrice("-5")).toBeNull();
    expect(parsePrice(" 69.99 ")).toBe(69.99);
  });

  it("rejects a branch that contradicts the data unless override is on", () => {
    let s = createInitialState(DEFAULT_CONFIG);
    while (s.current !== "valid") {
      const r = advance(s, DEFAULT_CONFIG);
      if (!r.ok) throw new Error(r.reason);
      s = r.state;
    }
    expect(advance(s, DEFAULT_CONFIG, { choice: "no" }).ok).toBe(false);
    const forced = advance(s, DEFAULT_CONFIG, { choice: "no", allowOverride: true });
    expect(forced.ok && forced.state.lastBranch?.forced).toBe(true);
  });
});

describe("startup configuration validation", () => {
  const stopsBeforeReading1 = (c: SimConfig, reason: string) => {
    const s = runToEnd(c);
    expect(s.configOk).toBe(false);
    expect(s.exception).toContain("Business Exception");
    expect(s.exception).toContain(reason);
    expect(s.visitedNodes).not.toContain("start");
    expect(s.visitedNodes).not.toContain("ruleB");
    expect(s.visitedNodes).not.toContain("ruleExists");
    expect(s.rows.map((r) => r.status)).toEqual(["NOT_PROCESSED", "NOT_PROCESSED", "NOT_PROCESSED"]);
    expect(s.notifications).toHaveLength(0);
    expect(s.decision).toBeNull();
  };

  it("validates the configuration before Reading 1 starts", () => {
    const nodes = runToEnd(DEFAULT_CONFIG).visitedNodes;
    expect(nodes.slice(0, 6)).toEqual(["begin", "cfgExists", "thrValid", "rulesValid", "cfgOk", "start"]);
  });

  it("missing config stops the run before Reading 1", () => {
    stopsBeforeReading1(preset("config-missing"), "Config file is missing");
  });

  it("threshold must be present, numeric, finite and greater than zero", () => {
    stopsBeforeReading1(preset("bad-threshold"), "Threshold");
    for (const threshold of ["", "abc", "-1", "Infinity"])
      stopsBeforeReading1({ ...DEFAULT_CONFIG, threshold }, "Threshold");
  });

  it("every expected price must be valid, even for a company that is not selected", () => {
    stopsBeforeReading1(preset("bad-expected"), "Expected price");
    stopsBeforeReading1(
      {
        ...DEFAULT_CONFIG,
        rules: [...DEFAULT_CONFIG.rules, { id: "x", company: "Other company", expected: "0" }],
      },
      'Expected price for "Other company"',
    );
  });

  it("rule company names must be non-empty and unique", () => {
    const rule = DEFAULT_CONFIG.rules[0];
    if (!rule) throw new Error("missing default rule");
    stopsBeforeReading1({ ...DEFAULT_CONFIG, rules: [rule, { ...rule, id: "dup" }] }, "more than one rule");
    stopsBeforeReading1({ ...DEFAULT_CONFIG, rules: [{ ...rule, company: " " }] }, "empty company name");
  });

  it("a broken configuration cannot be forced through with the override", () => {
    const c = preset("config-missing");
    let s = createInitialState(c);
    while (s.current !== "cfgExists") {
      const r = advance(s, c);
      if (!r.ok) throw new Error(r.reason);
      s = r.state;
    }
    expect(advance(s, c, { choice: "yes", allowOverride: true }).ok).toBe(false);
  });
});

describe("retry an invalid reading exactly once", () => {
  it("first attempt invalid, retry valid: the run continues with the retry value", () => {
    const s = runToEnd(preset("retry-ok"));
    expect(s.exception).toBeNull();
    expect(s.rows[1]).toMatchObject({ status: "VALID", attempts: 2, price: 68, error: "" });
    expect(s.rows.map((r) => r.attempts)).toEqual([1, 2, 1]);
    expect(s.decision).toBe("BUY");
  });

  it("Rule C uses a retry value from Reading 3", () => {
    const s = runToEnd(preset("retry-r3"));
    expect(s.latestValid).toBe(68);
    expect(s.rows[2]).toMatchObject({ status: "VALID", attempts: 2, decision: "BUY" });
  });

  it("Rule B runs on the retry value, only after it passed validation", () => {
    const s = runToEnd({ ...DEFAULT_CONFIG, readings: ["", "72", "71"], retries: ["65", "", ""] });
    expect(s.notifications).toHaveLength(1);
    expect(s.rows[0]).toMatchObject({ attempts: 2, belowThreshold: true, alertSent: true });
    expect(s.runAlertSent).toBe(true);
  });

  it("both attempts invalid: Business Exception, later readings and Rule C do not run", () => {
    const s = runToEnd(preset("retry-fail"));
    expect(s.exception).toBe("Business Exception: Reading 2 remained invalid after 1 retry");
    expect(s.rows[1]).toMatchObject({ status: "PRICE_ERROR", attempts: 2, alertSent: false });
    expect(s.rows[1]?.error).toContain("PRICE_ERROR");
    expect(s.rows[2]).toMatchObject({ status: "NOT_PROCESSED", attempts: 0, decision: null });
    expect(s.latestValid).toBe(65);
    expect(s.decision).toBeNull();
    expect(s.visitedNodes).not.toContain("ruleExists");
    expect(s.visitedNodes.filter((n) => n === "start")).toHaveLength(2);
  });

  it("a valid first attempt ignores the retry value", () => {
    const s = runToEnd({ ...DEFAULT_CONFIG, retries: ["1", "2", "3"] });
    expect(s.rows.map((r) => r.price)).toEqual([65, 72, 68]);
    expect(s.rows.map((r) => r.attempts)).toEqual([1, 1, 1]);
  });

  it("all readings invalid stops at Reading 1 with no alert", () => {
    const s = runToEnd(preset("all-invalid"));
    expect(s.exception).toBe("Business Exception: Reading 1 remained invalid after 1 retry");
    expect(s.notifications).toHaveLength(0);
    expect(s.latestValid).toBeNull();
  });
});
