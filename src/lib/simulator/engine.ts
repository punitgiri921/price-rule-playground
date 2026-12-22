// Pure, browser-only simulation of "Step 7: Apply Rule B / C".
// Nothing here talks to a real site, file, notification service or trading system.

export const TARGET_COMPANY = "Exenon UI Pharma";

export type NodeId =
  | "begin"
  | "cfgExists"
  | "thrValid"
  | "rulesValid"
  | "cfgOk"
  | "cfgError"
  | "start"
  | "valid"
  | "priceError"
  | "retryValid"
  | "readExc"
  | "update"
  | "ruleB"
  | "skipAlert"
  | "alertSent"
  | "skipDup"
  | "notify"
  | "isR3"
  | "next"
  | "ruleExists"
  | "noRule"
  | "anyValid"
  | "noDecision"
  | "compare"
  | "buy"
  | "sell"
  | "hold"
  | "end";

export type Choice = "yes" | "no" | "below" | "above" | "equal";
export type Decision = "BUY" | "SELL" | "HOLD" | "NO_RULE" | "NO_DECISION";

export interface Rule {
  id: string;
  company: string;
  expected: string;
}

export interface SimConfig {
  /** Simulates whether the configuration source exists and can be read. No real file is checked. */
  configExists: boolean;
  companies: string[];
  company: string;
  /** First attempt for each reading. */
  readings: [string, string, string];
  /** Second attempt for each reading; only used when the first attempt is invalid. */
  retries: [string, string, string];
  rules: Rule[];
  /** Kept as typed text so an invalid threshold can be simulated. */
  threshold: string;
  initialAlertSent: boolean;
  intervalSec: number;
}

export interface ReadingRow {
  readingNo: number;
  attempt1: string;
  attempt2: string | null;
  attempts: 0 | 1 | 2;
  price: number | null;
  status: "PENDING" | "VALID" | "PRICE_ERROR" | "NOT_PROCESSED";
  belowThreshold: boolean | null;
  alertSent: boolean | null;
  decision: Decision | null;
  error: string;
  forced: boolean;
}

export interface BranchInfo {
  node: NodeId;
  answer: Choice;
  reason: string;
  forced: boolean;
}

export interface LogEvent {
  id: number;
  step: number;
  /** 0 while the startup configuration check is running. */
  reading: number;
  type: "node" | "branch";
  node: NodeId;
  text: string;
  answer: Choice | null;
  forced: boolean;
}

export interface SimNotification {
  reading: number;
  text: string;
}

export interface SimState {
  current: NodeId | null;
  /** 0 during startup configuration validation, then 1–3. */
  reading: number;
  attempt: 1 | 2;
  configOk: boolean | null;
  exception: string | null;
  latestValid: number | null;
  runAlertSent: boolean;
  rows: ReadingRow[];
  decision: Decision | null;
  notifications: SimNotification[];
  log: LogEvent[];
  visitedEdges: string[];
  visitedNodes: NodeId[];
  lastEdge: string | null;
  lastBranch: BranchInfo | null;
  note: string;
  step: number;
  done: boolean;
}

export type AdvanceResult = { ok: true; state: SimState } | { ok: false; reason: string };

const NEXT: Partial<Record<NodeId, NodeId>> = {
  begin: "cfgExists",
  cfgOk: "start",
  cfgError: "end",
  start: "valid",
  priceError: "retryValid",
  readExc: "end",
  update: "ruleB",
  skipAlert: "isR3",
  skipDup: "isR3",
  notify: "isR3",
  next: "start",
  noRule: "end",
  noDecision: "end",
  buy: "end",
  sell: "end",
  hold: "end",
};

const BRANCH: Partial<Record<NodeId, Partial<Record<Choice, NodeId>>>> = {
  cfgExists: { yes: "thrValid", no: "cfgError" },
  thrValid: { yes: "rulesValid", no: "cfgError" },
  rulesValid: { yes: "cfgOk", no: "cfgError" },
  valid: { yes: "update", no: "priceError" },
  retryValid: { yes: "update", no: "readExc" },
  ruleB: { yes: "alertSent", no: "skipAlert" },
  alertSent: { yes: "skipDup", no: "notify" },
  isR3: { yes: "ruleExists", no: "next" },
  ruleExists: { yes: "anyValid", no: "noRule" },
  anyValid: { yes: "compare", no: "noDecision" },
  compare: { below: "buy", above: "sell", equal: "hold" },
};

const CONFIG_CHECKS: NodeId[] = ["cfgExists", "thrValid", "rulesValid"];

export function isConfigCheck(node: NodeId): boolean {
  return CONFIG_CHECKS.includes(node);
}

export function isDecisionNode(node: NodeId | null): boolean {
  return node !== null && BRANCH[node] !== undefined;
}

export function choicesFor(node: NodeId): Choice[] {
  const b = BRANCH[node];
  return b ? (Object.keys(b) as Choice[]) : [];
}

/** A price is valid only when it is present, numeric, finite and greater than zero. */
export function parsePrice(raw: string): number | null {
  const t = raw.trim();
  if (t === "") return null;
  if (!/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Why a raw value is not a valid price. */
export function describeInvalid(raw: string): string {
  const t = raw.trim();
  if (t === "") return "the value is blank";
  if (!/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(t) || !Number.isFinite(Number(t)))
    return `"${t}" is not a finite number`;
  return `"${t}" is not greater than zero`;
}

export function fmtMoney(n: number | null): string {
  return n === null ? "—" : `$${n.toFixed(2)}`;
}

export function showRaw(raw: string): string {
  return raw.trim() === "" ? "(blank)" : raw.trim();
}

export function thresholdOf(config: SimConfig): number | null {
  return parsePrice(config.threshold);
}

/** First problem in the rules table, or null when it is usable. An empty table is usable. */
export function rulesProblem(config: SimConfig): string | null {
  const seen = new Set<string>();
  for (const [i, rule] of config.rules.entries()) {
    const name = rule.company.trim();
    if (name === "") return `Rule ${i + 1} has an empty company name`;
    if (seen.has(name)) return `Company "${name}" has more than one rule`;
    seen.add(name);
    if (parsePrice(rule.expected) === null)
      return `Expected price for "${name}" is invalid: ${describeInvalid(rule.expected)}`;
  }
  return null;
}

/** First startup configuration problem, in the order the flow checks them, or null. */
export function configProblem(config: SimConfig): string | null {
  if (!config.configExists) return "Config file is missing or cannot be read";
  if (thresholdOf(config) === null)
    return `Threshold price is invalid: ${describeInvalid(config.threshold)}`;
  return rulesProblem(config);
}

/** Expected price for the selected company, or null when no usable rule exists. */
export function expectedPrice(config: SimConfig): number | null {
  const rule = config.rules.find((r) => r.company === config.company);
  return rule ? parsePrice(rule.expected) : null;
}

export function createInitialState(config: SimConfig): SimState {
  return {
    current: null,
    reading: 0,
    attempt: 1,
    configOk: null,
    exception: null,
    latestValid: null,
    runAlertSent: config.initialAlertSent,
    rows: config.readings.map((attempt1, i) => ({
      readingNo: i + 1,
      attempt1,
      attempt2: null,
      attempts: 0,
      price: null,
      status: "PENDING",
      belowThreshold: null,
      alertSent: null,
      decision: null,
      error: "",
      forced: false,
    })),
    decision: null,
    notifications: [],
    log: [],
    visitedEdges: [],
    visitedNodes: [],
    lastEdge: null,
    lastBranch: null,
    note: "",
    step: 0,
    done: false,
  };
}

/** The raw value of the attempt currently being processed. */
export function currentRaw(state: SimState, config: SimConfig): string {
  const source = state.attempt === 2 ? config.retries : config.readings;
  return source[state.reading - 1] ?? "";
}

function validity(raw: string, label: string): { answer: Choice; reason: string } {
  return parsePrice(raw) !== null
    ? {
        answer: "yes",
        reason: `${label}: "${showRaw(raw)}" is present, numeric, finite and greater than zero.`,
      }
    : { answer: "no", reason: `${label}: ${describeInvalid(raw)}.` };
}

/** What the data says at a decision node, and why. */
export function evaluate(
  node: NodeId,
  state: SimState,
  config: SimConfig,
): { answer: Choice; reason: string } | null {
  const price = parsePrice(currentRaw(state, config));
  const threshold = thresholdOf(config);
  switch (node) {
    case "cfgExists":
      return config.configExists
        ? {
            answer: "yes",
            reason: "The configuration source is available and readable (simulated — no real file is checked).",
          }
        : { answer: "no", reason: "The configuration source is missing or unreadable (simulated)." };
    case "thrValid":
      return threshold !== null
        ? {
            answer: "yes",
            reason: `Threshold ${fmtMoney(threshold)} is present, numeric, finite and greater than zero.`,
          }
        : { answer: "no", reason: `Threshold is invalid: ${describeInvalid(config.threshold)}.` };
    case "rulesValid": {
      const problem = rulesProblem(config);
      return problem === null
        ? {
            answer: "yes",
            reason: `${config.rules.length} rule(s) checked: company names are non-empty and unique, and every expected price is a finite number above zero.`,
          }
        : { answer: "no", reason: `${problem}.` };
    }
    case "valid":
      return validity(config.readings[state.reading - 1] ?? "", "Attempt 1");
    case "retryValid":
      return validity(config.retries[state.reading - 1] ?? "", "Attempt 2 (retry)");
    case "ruleB": {
      const isTarget = config.company === TARGET_COMPANY;
      if (!isTarget)
        return {
          answer: "no",
          reason: `Company "${config.company}" is not exactly "${TARGET_COMPANY}".`,
        };
      if (price === null) return { answer: "no", reason: "There is no numeric price to compare." };
      if (threshold === null) return { answer: "no", reason: "There is no usable threshold." };
      if (price < threshold)
        return {
          answer: "yes",
          reason: `Company matches and ${fmtMoney(price)} is strictly below ${fmtMoney(threshold)}.`,
        };
      return {
        answer: "no",
        reason:
          price === threshold
            ? `${fmtMoney(price)} equals the threshold — exactly ${fmtMoney(threshold)} is not below it.`
            : `${fmtMoney(price)} is not below ${fmtMoney(threshold)}.`,
      };
    }
    case "alertSent":
      return state.runAlertSent
        ? { answer: "yes", reason: "An alert was already sent earlier in this run." }
        : { answer: "no", reason: "No alert has been sent in this run yet." };
    case "isR3":
      return state.reading === 3
        ? { answer: "yes", reason: "This is Reading 3 — Rule C runs now." }
        : { answer: "no", reason: `This is Reading ${state.reading} — Rule C waits for Reading 3.` };
    case "ruleExists": {
      const exp = expectedPrice(config);
      return exp !== null
        ? { answer: "yes", reason: `Rule found: ${config.company} expected price ${fmtMoney(exp)}.` }
        : { answer: "no", reason: `No expected price rule for "${config.company}". Do not guess.` };
    }
    case "anyValid":
      return state.latestValid !== null
        ? { answer: "yes", reason: `latest_valid_price is ${fmtMoney(state.latestValid)}.` }
        : { answer: "no", reason: "None of the three readings was valid." };
    case "compare": {
      const exp = expectedPrice(config);
      const latest = state.latestValid;
      if (exp === null || latest === null) return null;
      if (latest < exp)
        return { answer: "below", reason: `${fmtMoney(latest)} is below ${fmtMoney(exp)}.` };
      if (latest > exp)
        return { answer: "above", reason: `${fmtMoney(latest)} is above ${fmtMoney(exp)}.` };
      return { answer: "equal", reason: `${fmtMoney(latest)} equals ${fmtMoney(exp)}.` };
    }
    default:
      return null;
  }
}

/** Forced branches that would leave the flow with nothing to work on stay blocked. */
export function forceBlockedReason(
  node: NodeId,
  choice: Choice,
  state: SimState,
  config: SimConfig,
): string | null {
  if (isConfigCheck(node) && choice === "yes")
    return "A broken configuration cannot be forced through. Fix it under Inputs & rules.";
  if (node === "isR3" && choice === "no" && state.reading >= 3)
    return "There is no Reading 4 to move on to.";
  if (node === "ruleExists" && choice === "yes" && expectedPrice(config) === null)
    return "There is no expected price to compare against.";
  if (node === "anyValid" && choice === "yes" && state.latestValid === null)
    return "There is no valid price to compare.";
  return null;
}

function patchRow(state: SimState, patch: Partial<ReadingRow>): ReadingRow[] {
  return state.rows.map((r, i) => (i === state.reading - 1 ? { ...r, ...patch } : r));
}

/** Readings that will never run because the program terminated. */
function markUnprocessed(rows: ReadingRow[]): ReadingRow[] {
  return rows.map((r) => (r.status === "PENDING" ? { ...r, status: "NOT_PROCESSED" } : r));
}

const DECISION_OF: Partial<Record<NodeId, Decision>> = {
  buy: "BUY",
  sell: "SELL",
  hold: "HOLD",
  noRule: "NO_RULE",
  noDecision: "NO_DECISION",
};

function enter(prev: SimState, node: NodeId, config: SimConfig): SimState {
  const from = prev.current;
  const edge = from ? `${from}->${node}` : null;
  let s: SimState = {
    ...prev,
    current: node,
    lastEdge: edge,
    visitedEdges: edge ? [...prev.visitedEdges, edge] : prev.visitedEdges,
    visitedNodes: [...prev.visitedNodes, node],
  };
  if (node === "start") s = { ...s, reading: from === "next" ? s.reading + 1 : 1, attempt: 1 };

  const threshold = thresholdOf(config);
  let note = "";

  switch (node) {
    case "begin":
      note = "Program start. The configuration is validated before any reading is processed.";
      break;
    case "cfgExists":
      note = "Startup check 1 of 3: does the configuration source exist and can it be read? (Simulated — no real file.)";
      break;
    case "thrValid":
      note = "Startup check 2 of 3: is the threshold price present, numeric, finite and greater than zero?";
      break;
    case "rulesValid":
      note = "Startup check 3 of 3: are all rule company names non-empty and unique, and every expected price a finite number above zero?";
      break;
    case "cfgOk":
      s = { ...s, configOk: true };
      note = "Configuration validation PASSED. Reading 1 can start.";
      break;
    case "cfgError": {
      const computed = configProblem(config);
      const reason =
        from === "cfgExists" && !config.configExists
          ? "Config file is missing or cannot be read"
          : from === "thrValid" && threshold === null
            ? `Threshold price is invalid: ${describeInvalid(config.threshold)}`
            : from === "rulesValid" && rulesProblem(config) !== null
              ? (rulesProblem(config) ?? "")
              : (computed ?? "Configuration check forced to fail (teaching override)");
      const exception = `Business Exception: ${reason}`;
      s = { ...s, configOk: false, exception, rows: markUnprocessed(s.rows) };
      note = `Configuration validation FAILED. ${exception}. No reading is processed; Rule B and Rule C do not run.`;
      break;
    }
    case "start":
      s = { ...s, rows: patchRow(s, { attempts: 1 }) };
      note = `Reading ${s.reading}, attempt 1 captured: ${showRaw(currentRaw(s, config))}.`;
      break;
    case "valid":
      note = "Attempt 1: is the price present, numeric, finite and greater than zero?";
      break;
    case "priceError": {
      const first = config.readings[s.reading - 1] ?? "";
      const retry = config.retries[s.reading - 1] ?? "";
      s = {
        ...s,
        attempt: 2,
        rows: patchRow(s, { attempts: 2, attempt2: retry, error: "PRICE_ERROR on attempt 1" }),
      };
      note = `PRICE_ERROR: Reading ${s.reading} attempt 1 failed (${describeInvalid(first)}). Retrying once — attempt 2 returned: ${showRaw(retry)}. No alert yet.`;
      break;
    }
    case "retryValid":
      note = "Attempt 2 (the only retry): is the price present, numeric, finite and greater than zero?";
      break;
    case "readExc": {
      const exception = `Business Exception: Reading ${s.reading} remained invalid after 1 retry`;
      s = {
        ...s,
        exception,
        rows: markUnprocessed(
          patchRow(s, {
            status: "PRICE_ERROR",
            price: null,
            belowThreshold: null,
            alertSent: false,
            error: "PRICE_ERROR — invalid after 1 retry",
          }),
        ),
      };
      note = `${exception}. The run terminates: later readings are not processed and Rule C does not run. latest_valid_price stays ${fmtMoney(s.latestValid)}.`;
      break;
    }
    case "update": {
      const price = parsePrice(currentRaw(s, config));
      if (price !== null) {
        s = {
          ...s,
          latestValid: price,
          rows: patchRow(s, {
            status: "VALID",
            price,
            belowThreshold: threshold !== null ? price < threshold : null,
            error: "",
          }),
        };
        note = `Reading ${s.reading} succeeded on attempt ${s.attempt}. latest_valid_price is now ${fmtMoney(price)}.`;
      } else {
        s = { ...s, rows: patchRow(s, { status: "VALID", error: "" }) };
        note = `Forced branch: there is no valid value to store, so latest_valid_price stays ${fmtMoney(s.latestValid)}.`;
      }
      break;
    }
    case "ruleB":
      note = `Rule B: is the company exactly "${TARGET_COMPANY}" AND the price below ${fmtMoney(threshold)}?`;
      break;
    case "skipAlert":
      s = { ...s, rows: patchRow(s, { alertSent: false }) };
      note = "Rule B condition not met — alert skipped. This reading's AlertSent = No.";
      break;
    case "alertSent":
      note = `Run-level AlertSent is currently ${s.runAlertSent ? "Yes" : "No"}.`;
      break;
    case "skipDup":
      s = { ...s, rows: patchRow(s, { alertSent: false }) };
      note =
        "Run-level AlertSent is already Yes — no second notification. This reading's AlertSent = No.";
      break;
    case "notify": {
      const raw = currentRaw(s, config);
      const price = parsePrice(raw);
      const text = `${config.company} price ${price !== null ? fmtMoney(price) : showRaw(raw)} is below ${fmtMoney(threshold)} (Reading ${s.reading}).`;
      s = {
        ...s,
        runAlertSent: true,
        rows: patchRow(s, { alertSent: true }),
        notifications: [...s.notifications, { reading: s.reading, text }],
      };
      note = `Simulated notification sent: ${text} Run-level AlertSent = Yes.`;
      break;
    }
    case "isR3":
      note = "Rule C only runs after Reading 3.";
      break;
    case "next":
      note = `Moving on to Reading ${s.reading + 1}. The ${config.intervalSec}-second interval is skipped in the simulation.`;
      break;
    case "ruleExists":
      note = `Rule C: look up the expected price for "${config.company}".`;
      break;
    case "anyValid":
      note = "Was at least one of the three readings valid?";
      break;
    case "compare":
      note = `Compare latest_valid_price ${fmtMoney(s.latestValid)} with expected price ${fmtMoney(expectedPrice(config))}.`;
      break;
    case "buy":
    case "sell":
    case "hold":
    case "noRule":
    case "noDecision": {
      const decision = DECISION_OF[node] ?? null;
      const error = node === "noRule" ? "No rule" : (s.rows[s.reading - 1]?.error ?? "");
      s = { ...s, decision, rows: patchRow(s, { decision, error }) };
      note =
        node === "noRule"
          ? "Decision = NO_RULE. No expected price exists, so nothing is guessed."
          : node === "noDecision"
            ? "Decision = NO_DECISION. A rule exists but no reading was valid."
            : `Decision = ${decision ?? ""} (simulated rule label only).`;
      break;
    }
    case "end":
      s = { ...s, done: true };
      note = s.exception
        ? `Run terminated. ${s.exception}. No decision. Notifications sent: ${s.notifications.length}.`
        : `Run complete. Decision: ${s.decision ?? "—"}. Notifications sent: ${s.notifications.length}.`;
      break;
  }

  return {
    ...s,
    note,
    log: [
      ...s.log,
      {
        id: s.log.length,
        step: s.step,
        reading: s.reading,
        type: "node",
        node,
        text: note,
        answer: null,
        forced: false,
      },
    ],
  };
}

export function advance(
  state: SimState,
  config: SimConfig,
  opts: { choice?: Choice; allowOverride?: boolean } = {},
): AdvanceResult {
  if (state.done) return { ok: false, reason: "The run is complete. Reset to start again." };
  const step = state.step + 1;
  const current = state.current;
  if (current === null) return { ok: true, state: enter({ ...state, step }, "begin", config) };

  const branches = BRANCH[current];
  if (branches) {
    const ev = evaluate(current, state, config);
    if (!ev) return { ok: false, reason: "This decision cannot be evaluated." };
    const choice = opts.choice ?? ev.answer;
    const target = branches[choice];
    if (!target) return { ok: false, reason: "That is not an option at this decision." };
    const forced = choice !== ev.answer;
    if (forced) {
      if (!opts.allowOverride)
        return {
          ok: false,
          reason: `${choice.toUpperCase()} contradicts the data (${ev.reason}) Enable "Override for teaching" to force it.`,
        };
      const blocked = forceBlockedReason(current, choice, state, config);
      if (blocked) return { ok: false, reason: blocked };
    }
    const reason = forced
      ? `Forced branch (teaching override). The data says ${ev.answer.toUpperCase()}: ${ev.reason}`
      : ev.reason;
    const withBranch: SimState = {
      ...state,
      step,
      rows: forced ? patchRow(state, { forced: true }) : state.rows,
      lastBranch: { node: current, answer: choice, reason, forced },
      log: [
        ...state.log,
        {
          id: state.log.length,
          step,
          reading: state.reading,
          type: "branch",
          node: current,
          text: reason,
          answer: choice,
          forced,
        },
      ],
    };
    return { ok: true, state: enter(withBranch, target, config) };
  }

  const target = NEXT[current];
  if (!target) return { ok: false, reason: "The run is complete. Reset to start again." };
  return { ok: true, state: enter({ ...state, step }, target, config) };
}

/** Runs the whole flow on the computed branches only. */
export function runToEnd(config: SimConfig): SimState {
  let s = createInitialState(config);
  for (let i = 0; i < 300 && !s.done; i++) {
    const r = advance(s, config);
    if (!r.ok) break;
    s = r.state;
  }
  return s;
}

export const DEFAULT_CONFIG: SimConfig = {
  configExists: true,
  companies: [TARGET_COMPANY, "Other company"],
  company: TARGET_COMPANY,
  readings: ["65", "72", "68"],
  retries: ["", "", ""],
  rules: [{ id: "rule-exenon", company: TARGET_COMPANY, expected: "75" }],
  threshold: "70",
  initialAlertSent: false,
  intervalSec: 30,
};

export interface Preset {
  id: string;
  label: string;
  hint: string;
  config: Pick<SimConfig, "company" | "readings" | "rules"> &
    Partial<Pick<SimConfig, "retries" | "threshold" | "configExists">>;
}

const EXENON_RULE: Rule = { id: "rule-exenon", company: TARGET_COMPANY, expected: "75" };

export const PRESETS: Preset[] = [
  {
    id: "default",
    label: "Default",
    hint: "65, 72, 68 — one alert on Reading 1, final BUY",
    config: { company: TARGET_COMPANY, readings: ["65", "72", "68"], rules: [EXENON_RULE] },
  },
  {
    id: "boundary",
    label: "Threshold boundary",
    hint: "70, 69.99, 70 — exactly $70 is not below",
    config: { company: TARGET_COMPANY, readings: ["70", "69.99", "70"], rules: [EXENON_RULE] },
  },
  {
    id: "repeated",
    label: "Repeated below threshold",
    hint: "65, 64, 63 — still only one alert",
    config: { company: TARGET_COMPANY, readings: ["65", "64", "63"], rules: [EXENON_RULE] },
  },
  {
    id: "non-target",
    label: "Non-target company",
    hint: "Other company at 65, 65, 65 — never alerts",
    config: {
      company: "Other company",
      readings: ["65", "65", "65"],
      rules: [EXENON_RULE, { id: "rule-other", company: "Other company", expected: "65" }],
    },
  },
  {
    id: "retry-ok",
    label: "Retry succeeds",
    hint: "Reading 2 blank, retry 68 — run continues on attempt 2",
    config: {
      company: TARGET_COMPANY,
      readings: ["65", "", "68"],
      retries: ["", "68", ""],
      rules: [EXENON_RULE],
    },
  },
  {
    id: "retry-r3",
    label: "Retry on Reading 3",
    hint: "65, 72, invalid then retry 68 — Rule C uses the retry value",
    config: {
      company: TARGET_COMPANY,
      readings: ["65", "72", "N/A"],
      retries: ["", "", "68"],
      rules: [EXENON_RULE],
    },
  },
  {
    id: "retry-fail",
    label: "Both attempts invalid",
    hint: "Reading 2 blank twice — Business Exception, Reading 3 not processed",
    config: {
      company: TARGET_COMPANY,
      readings: ["65", "", "68"],
      retries: ["", "", ""],
      rules: [EXENON_RULE],
    },
  },
  {
    id: "all-invalid",
    label: "All invalid",
    hint: "Reading 1 fails twice — Business Exception straight away",
    config: { company: TARGET_COMPANY, readings: ["", "N/A", "abc"], rules: [EXENON_RULE] },
  },
  {
    id: "missing-rule",
    label: "Missing rule",
    hint: "No expected price — NO_RULE",
    config: { company: TARGET_COMPANY, readings: ["65", "72", "68"], rules: [] },
  },
  {
    id: "config-missing",
    label: "Config missing",
    hint: "Config file not found — stops before Reading 1",
    config: {
      company: TARGET_COMPANY,
      readings: ["65", "72", "68"],
      rules: [EXENON_RULE],
      configExists: false,
    },
  },
  {
    id: "bad-threshold",
    label: "Invalid threshold",
    hint: "Threshold 0 — stops before Reading 1",
    config: {
      company: TARGET_COMPANY,
      readings: ["65", "72", "68"],
      rules: [EXENON_RULE],
      threshold: "0",
    },
  },
  {
    id: "bad-expected",
    label: "Invalid expected price",
    hint: "Expected price \"abc\" — stops before Reading 1",
    config: {
      company: TARGET_COMPANY,
      readings: ["65", "72", "68"],
      rules: [{ ...EXENON_RULE, expected: "abc" }],
    },
  },
];

export function applyPreset(base: SimConfig, preset: Preset): SimConfig {
  const companies = base.companies.includes(preset.config.company)
    ? base.companies
    : [...base.companies, preset.config.company];
  return {
    ...base,
    company: preset.config.company,
    readings: preset.config.readings,
    retries: preset.config.retries ?? ["", "", ""],
    threshold: preset.config.threshold ?? DEFAULT_CONFIG.threshold,
    configExists: preset.config.configExists ?? true,
    companies,
    rules: preset.config.rules.map((r) => ({ ...r })),
    initialAlertSent: false,
  };
}
