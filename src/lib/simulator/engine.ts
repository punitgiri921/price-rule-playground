// Pure, browser-only simulation of the whole price bot process (Steps 1 to 10).
// Nothing here talks to a real site, file, mail server or trading system.

export const TARGET_COMPANY = "Exenon UI Pharma";

export type NodeId =
  // Startup: check the config file before the browser opens (EX-07)
  | "begin"
  | "cfgExists"
  | "settingsValid"
  | "pricesValid"
  | "cfgOk"
  | "cfgError"
  // Open the page, check it updates, read the dropdown (Steps 3, 1, 4)
  | "openPage"
  | "pageOk"
  | "pageRetry"
  | "pageFail"
  | "readDropdown"
  | "hasCompanies"
  | "ddFail"
  // Alert company check, right after the dropdown is read (EX-11)
  | "alertCoOk"
  | "alertSkip"
  // Company loop (Step 5)
  | "companyStart"
  | "unexpected"
  | "nameShown"
  | "nameRetry"
  | "companyFailed"
  // Readings (Step 6)
  | "readingStart"
  | "priceValid"
  | "priceRetry"
  | "priceError"
  | "lutChanged"
  | "stale"
  // Rule B (Step 7)
  | "ruleB"
  | "skipAlert"
  | "crossed"
  | "noCross"
  | "sendEmail"
  | "emailOk"
  | "emailFail"
  // Rule C (Step 7)
  | "isR3"
  | "r3Ok"
  | "noDecision"
  | "ruleExists"
  | "noRule"
  | "compare"
  | "buy"
  | "sell"
  | "hold"
  // Save and loop (Steps 8, 9)
  | "writeRow"
  | "saved"
  | "backup"
  | "moreReadings"
  | "moreCompanies"
  // Finish (Step 10)
  | "summary"
  | "close"
  | "end";

export type Choice = "yes" | "no" | "below" | "above" | "equal";
export type Decision = "BUY" | "SELL" | "HOLD" | "EXPECTED_PRICE_NOT_FOUND" | "NO_DECISION";
/** Which side of the threshold a good price is on. Exactly the threshold counts as ABOVE. */
export type Side = "BELOW" | "ABOVE";
/** DOWN = fell below the threshold, UP = rose above it. */
export type Direction = "DOWN" | "UP";
export type RowStatus = "PENDING" | "OK" | "PRICE_ERROR" | "STALE" | "FAILED" | "NOT_PROCESSED";
/** How a simulated page action behaves: works, fails on the first try only, or always fails. */
export type FailMode = "ok" | "once" | "always";
export type ExCode =
  | "EX-01"
  | "EX-02"
  | "EX-03"
  | "EX-04"
  | "EX-05"
  | "EX-06"
  | "EX-07"
  | "EX-08"
  | "EX-09"
  | "EX-11"
  | "EX-12";

export interface CompanyInput {
  id: string;
  name: string;
  /** What happens when the company is selected and Search is clicked (EX-03). */
  search: FailMode;
  /** First attempt for each reading. */
  readings: [string, string, string];
  /** Value read on every retry of that reading; only used when the first attempt is invalid. */
  retries: [string, string, string];
  /** Whether the page's Last Updated time changed before this reading. Reading 1 always counts as changed. */
  refreshed: [boolean, boolean, boolean];
}

export interface Rule {
  id: string;
  company: string;
  expected: string;
}

export interface SimConfig {
  /** Simulates whether the config file exists and can be read. No real file is checked. */
  configExists: boolean;
  /** Kept as typed text so invalid values can be simulated. */
  threshold: string;
  intervalSec: string;
  retries: string;
  outputPath: string;
  /** Expected price per company, from the config file. */
  rules: Rule[];
  /** Whether the page loads and its Last Updated time changes (EX-01). */
  page: FailMode;
  /** Whether the company dropdown is found on the page (EX-02). */
  dropdownFound: boolean;
  /** Companies in the dropdown, in order. The placeholder option is never listed. */
  companies: CompanyInput[];
  /** Results file is open in Excel and can't be saved (EX-08). */
  fileLocked: boolean;
  /** Company number (1-based) at which an unexpected error happens (EX-09); 0 means never. */
  unexpectedAt: number;
  /** Alert company from the config file. Rule B only runs for it; not in the dropdown is EX-11. */
  alertCompany: string;
  /** Email settings from the config file. No real mail is sent. */
  emailTo: string;
  emailFrom: string;
  emailSubjectPrefix: string;
  /** Simulates the mail server refusing every email (EX-12). */
  emailFails: boolean;
}

export interface OutputRow {
  key: string;
  companyIndex: number;
  company: string;
  /** null for a FAILED company row. */
  readingNo: number | null;
  attempts: number;
  /** Raw values read, one per attempt. */
  values: string[];
  price: number | null;
  lastUpdated: string;
  capturedAt: string;
  belowThreshold: boolean | null;
  /** true = an email went out on this reading, "FAILED" = EX-12, null = blank. */
  alertSent: boolean | "FAILED" | null;
  decision: Decision | null;
  status: RowStatus;
  error: string;
  /** Where the row was saved, or null when not saved (yet). */
  saved: "results" | "backup" | null;
  forced: boolean;
}

export interface ExceptionEvent {
  code: ExCode;
  step: number;
  company: string | null;
  readingNo: number | null;
  text: string;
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
  /** Short place tag such as CFG, PAGE or C1·R2. */
  where: string;
  type: "node" | "branch";
  node: NodeId;
  text: string;
  answer: Choice | null;
  forced: boolean;
  code: ExCode | null;
}

export interface SimEmail {
  company: string;
  reading: number;
  direction: Direction;
  price: number;
  /** Last good price before this one, or null on the first good reading. */
  previousPrice: number | null;
  threshold: number;
  time: string;
  runId: string;
  to: string;
  from: string;
  subject: string;
  body: string;
  status: "SENDING" | "SENT" | "FAILED";
}

export interface SimState {
  current: NodeId | null;
  runId: string;
  /** Index into the dropdown list, or -1 before the company loop. */
  companyIndex: number;
  /** 1–3 while a reading is in progress, 0 otherwise. */
  reading: number;
  /** Attempt number of the current reading (1 = first read). */
  attempt: number;
  pageAttempt: number;
  searchAttempt: number;
  /** Companies read from the dropdown, or null before Step 4. */
  dropdown: string[] | null;
  configOk: boolean | null;
  /** The exception that stopped the run, if any. */
  stopped: ExCode | null;
  exitCode: number | null;
  /** Simulated seconds since 09:30:00. */
  clock: number;
  /** "results" until the file is found locked, then "backup". */
  saveTarget: "results" | "backup";
  /** null until the alert company is checked, false when EX-11 skips Rule B for the run. */
  alertCheck: boolean | null;
  /** Side of the threshold of the last good alert-company price, remembered between readings. */
  lastSide: Side | null;
  lastGoodPrice: number | null;
  rows: OutputRow[];
  /** Row being built, or -1. */
  rowIndex: number;
  exceptions: ExceptionEvent[];
  emails: SimEmail[];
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

const BRANCH: Partial<Record<NodeId, Partial<Record<Choice, NodeId>>>> = {
  cfgExists: { yes: "settingsValid", no: "cfgError" },
  settingsValid: { yes: "pricesValid", no: "cfgError" },
  pricesValid: { yes: "cfgOk", no: "cfgError" },
  pageOk: { yes: "readDropdown", no: "pageRetry" },
  pageRetry: { yes: "openPage", no: "pageFail" },
  hasCompanies: { yes: "alertCoOk", no: "ddFail" },
  alertCoOk: { yes: "companyStart", no: "alertSkip" },
  nameShown: { yes: "readingStart", no: "nameRetry" },
  nameRetry: { yes: "companyStart", no: "companyFailed" },
  priceValid: { yes: "lutChanged", no: "priceRetry" },
  priceRetry: { yes: "readingStart", no: "priceError" },
  lutChanged: { yes: "ruleB", no: "stale" },
  ruleB: { yes: "crossed", no: "skipAlert" },
  crossed: { yes: "sendEmail", no: "noCross" },
  emailOk: { yes: "isR3", no: "emailFail" },
  isR3: { yes: "r3Ok", no: "writeRow" },
  r3Ok: { yes: "ruleExists", no: "noDecision" },
  ruleExists: { yes: "compare", no: "noRule" },
  compare: { below: "buy", above: "sell", equal: "hold" },
  saved: { yes: "moreReadings", no: "backup" },
  moreReadings: { yes: "readingStart", no: "moreCompanies" },
  moreCompanies: { yes: "companyStart", no: "summary" },
};

const NEXT: Partial<Record<NodeId, NodeId>> = {
  begin: "cfgExists",
  cfgOk: "openPage",
  cfgError: "end",
  openPage: "pageOk",
  pageFail: "close",
  readDropdown: "hasCompanies",
  ddFail: "close",
  alertSkip: "companyStart",
  unexpected: "close",
  companyFailed: "moreCompanies",
  readingStart: "priceValid",
  priceError: "isR3",
  stale: "isR3",
  skipAlert: "isR3",
  noCross: "isR3",
  sendEmail: "emailOk",
  emailFail: "isR3",
  noDecision: "writeRow",
  noRule: "writeRow",
  buy: "writeRow",
  sell: "writeRow",
  hold: "writeRow",
  writeRow: "saved",
  backup: "moreReadings",
  summary: "close",
  close: "end",
};

const CONFIG_CHECKS: NodeId[] = ["cfgExists", "settingsValid", "pricesValid"];

/** Branches a learner may force with "Override for teaching". The rest follow counts, retries and the config. */
const FORCEABLE: NodeId[] = ["pageOk", "nameShown", "priceValid", "lutChanged", "ruleB", "crossed", "emailOk", "saved"];

export const STOP_CODES: ExCode[] = ["EX-01", "EX-02", "EX-07", "EX-09"];

export interface ExceptionInfo {
  code: ExCode;
  title: string;
  detected: string;
  action: string;
  recorded: string;
  priority: "High" | "Medium";
  stops: boolean;
}

export const EXCEPTIONS: ExceptionInfo[] = [
  {
    code: "EX-01",
    title: "Page not working",
    detected: "Page or dropdown not loaded within 60 s, or Last Updated not changing.",
    action: "Retry (config retries, 5 s apart); still failing: screenshot, close browser, stop.",
    recorded: "Log ERROR + screenshot; exit code 1.",
    priority: "High",
    stops: true,
  },
  {
    code: "EX-02",
    title: "Dropdown missing or no companies",
    detected: "Dropdown not found, or only the placeholder option.",
    action: "No retry (the page changed): screenshot, close browser, stop.",
    recorded: "Log ERROR naming the selector; exit code 1.",
    priority: "High",
    stops: true,
  },
  {
    code: "EX-03",
    title: "Company not shown after Search",
    detected: "Company name not shown within 10 s.",
    action: "Select + Search again (config retries); still wrong: mark FAILED, go to the next company.",
    recorded: "One row, Status = FAILED, ReadingNo blank.",
    priority: "Medium",
    stops: false,
  },
  {
    code: "EX-04",
    title: "Price blank, NaN or not a number",
    detected: "Price text can't be converted to a number above zero.",
    action: "Retry (config retries); still invalid: continue with the next reading.",
    recorded: "Status = PRICE_ERROR; no alert and no decision from this reading.",
    priority: "High",
    stops: false,
  },
  {
    code: "EX-05",
    title: "Price not refreshed",
    detected: "Last Updated is the same as the previous reading.",
    action: "Continue (no extra waiting).",
    recorded: "Status = STALE; log WARNING; no alert and no decision from this reading.",
    priority: "Medium",
    stops: false,
  },
  {
    code: "EX-06",
    title: "Expected price not found",
    detected:
      "No expected price in the config file for the company in the search box, for example when the two names don't match.",
    action: "No decision guessed for that company; the run goes on.",
    recorded: 'Decision = EXPECTED_PRICE_NOT_FOUND; log WARNING; Error "No expected price for <company> in the config file".',
    priority: "Medium",
    stops: false,
  },
  {
    code: "EX-07",
    title: "Config file missing or invalid",
    detected:
      "Checked before the browser opens: file readable, interval > 0, retries 0–5, threshold > 0, output path ends in results.xlsx, every expected price > 0.",
    action: "Stop at once (fail fast).",
    recorded: "Clear message in console and log; exit code 1.",
    priority: "High",
    stops: true,
  },
  {
    code: "EX-08",
    title: "Results file open in Excel",
    detected: "Saving raises a permission error.",
    action: "Retry 3 times, 5 s apart; then save to results_backup_<RunID>.xlsx.",
    recorded: "Log WARNING with the backup path.",
    priority: "Medium",
    stops: false,
  },
  {
    code: "EX-09",
    title: "Unexpected error",
    detected: "Any other exception.",
    action: "Screenshot, log the full error, close the browser in finally.",
    recorded: "Exit code 1; readings not reached are NOT_PROCESSED.",
    priority: "Medium",
    stops: true,
  },
  {
    code: "EX-11",
    title: "Alert company not found",
    detected: "Right after Step 4 reads the dropdown: the config's alert company matches no dropdown name.",
    action: "Skip Rule B for the whole run. Readings and decisions still run for every company.",
    recorded:
      'Log ERROR naming the config value; BelowThreshold and AlertSent blank; summary says "Alert check skipped: alert company not found".',
    priority: "High",
    stops: false,
  },
  {
    code: "EX-12",
    title: "Email failed",
    detected: "Sending the crossing email raises an error.",
    action: "No retry; the run goes on.",
    recorded: "Log ERROR; AlertSent = FAILED on that row.",
    priority: "High",
    stops: false,
  },
];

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
  if (!/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(t) || !Number.isFinite(Number(t))) return `"${t}" is not a finite number`;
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

export function intervalOf(config: SimConfig): number | null {
  return parsePrice(config.intervalSec);
}

/** Retries allowed after the first try: a whole number from 0 to 5, or null when invalid. */
export function retriesOf(config: SimConfig): number | null {
  const t = config.retries.trim();
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n <= 5 ? n : null;
}

/** Path of the backup file used when the results file is locked. */
export function backupPath(config: SimConfig, runId: string): string {
  const path = config.outputPath.trim();
  const slash = path.lastIndexOf("/");
  const dir = slash >= 0 ? path.slice(0, slash + 1) : "";
  return `${dir}results_backup_${runId}.xlsx`;
}

export function alertCompanyOf(config: SimConfig): string {
  return config.alertCompany.trim();
}

/** BELOW when strictly under the threshold; exactly the threshold counts as ABOVE. */
export function sideOf(price: number, threshold: number): Side {
  return price < threshold ? "BELOW" : "ABOVE";
}

/** First problem with interval, retries, threshold or output path, or null. */
export function settingsProblem(config: SimConfig): string | null {
  if (intervalOf(config) === null) return `Interval is invalid: ${describeInvalid(config.intervalSec)}`;
  if (retriesOf(config) === null) return `Retries must be a whole number from 0 to 5, got "${config.retries.trim()}"`;
  if (thresholdOf(config) === null) return `Threshold price is invalid: ${describeInvalid(config.threshold)}`;
  if (!/(^|\/)results\.xlsx$/i.test(config.outputPath.trim()))
    return `Output path must end in results.xlsx, got "${config.outputPath.trim()}"`;
  return null;
}

/** First problem in the expected prices, or null when they are usable. */
export function rulesProblem(config: SimConfig): string | null {
  const seen = new Set<string>();
  for (const [i, rule] of config.rules.entries()) {
    const name = rule.company.trim();
    if (name === "") return `Expected price row ${i + 1} has an empty company name`;
    if (seen.has(name)) return `Company "${name}" has more than one expected price`;
    seen.add(name);
    if (parsePrice(rule.expected) === null)
      return `Expected price for "${name}" is invalid: ${describeInvalid(rule.expected)}`;
  }
  return null;
}

/** First config problem, in the order the flow checks them, or null. */
export function configProblem(config: SimConfig): string | null {
  if (!config.configExists) return "Config file is missing or cannot be read";
  return settingsProblem(config) ?? rulesProblem(config);
}

/** Expected price for a company, or null when the config has no usable row for it. */
export function expectedFor(config: SimConfig, company: string): number | null {
  const rule = config.rules.find((r) => r.company.trim() === company.trim());
  return rule ? parsePrice(rule.expected) : null;
}

function works(mode: FailMode, attempt: number): boolean {
  return mode === "ok" || (mode === "once" && attempt >= 2);
}

function tries(n: number): string {
  return `${n} tr${n === 1 ? "y" : "ies"}`;
}

const START_SEC = 9 * 3600 + 30 * 60;

/** Simulated wall-clock time, HH:MM:SS, starting at 09:30:00. */
export function clockText(sec: number): string {
  const t = START_SEC + Math.max(0, Math.floor(sec));
  const parts = [Math.floor(t / 3600) % 24, Math.floor((t % 3600) / 60), t % 60];
  return parts.map((n) => String(n).padStart(2, "0")).join(":");
}

export function makeRunId(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `RUN-${y}${m}${d}-0930`;
}

export function createInitialState(_config: SimConfig, runDate: Date = new Date()): SimState {
  return {
    current: null,
    runId: makeRunId(runDate),
    companyIndex: -1,
    reading: 0,
    attempt: 1,
    pageAttempt: 0,
    searchAttempt: 0,
    dropdown: null,
    configOk: null,
    stopped: null,
    exitCode: null,
    clock: 0,
    saveTarget: "results",
    alertCheck: null,
    lastSide: null,
    lastGoodPrice: null,
    rows: [],
    rowIndex: -1,
    exceptions: [],
    emails: [],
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

export function currentCompany(state: SimState, config: SimConfig): CompanyInput | null {
  const name = state.dropdown?.[state.companyIndex];
  if (name === undefined) return null;
  return config.companies.find((c) => c.name === name) ?? null;
}

export function currentRow(state: SimState): OutputRow | null {
  return state.rows[state.rowIndex] ?? null;
}

/** The raw value of the attempt currently being processed. */
export function currentRaw(state: SimState, config: SimConfig): string {
  const company = currentCompany(state, config);
  if (!company || state.reading === 0) return "";
  const source = state.attempt >= 2 ? company.retries : company.readings;
  return source[state.reading - 1] ?? "";
}

/** Short place tag for the log. */
export function whereTag(state: SimState): string {
  const finishing = state.current === "summary" || state.current === "close" || state.current === "end";
  if (state.companyIndex >= 0 && !finishing)
    return state.reading > 0 ? `C${state.companyIndex + 1}·R${state.reading}` : `C${state.companyIndex + 1}`;
  if (finishing) return "END";
  return state.configOk === true ? "PAGE" : "CFG";
}

function retriesLeft(used: number, allowed: number, what: string): { answer: Choice; reason: string } {
  return used < allowed
    ? { answer: "yes", reason: `${what}: ${used} of ${allowed} retries used, so try again.` }
    : { answer: "no", reason: `${what}: all ${allowed} retries used.` };
}

/** What the data says at a decision node, and why. */
export function evaluate(node: NodeId, state: SimState, config: SimConfig): { answer: Choice; reason: string } | null {
  const threshold = thresholdOf(config);
  const retries = retriesOf(config) ?? 0;
  const company = currentCompany(state, config);
  const row = currentRow(state);
  switch (node) {
    case "cfgExists":
      return config.configExists
        ? { answer: "yes", reason: "The config file is there and readable (simulated — no real file is checked)." }
        : { answer: "no", reason: "The config file is missing or unreadable (simulated)." };
    case "settingsValid": {
      const p = settingsProblem(config);
      return p === null
        ? {
            answer: "yes",
            reason: `Interval ${intervalOf(config)} s, retries ${retries}, threshold ${fmtMoney(threshold)} and output path ${config.outputPath.trim()} are all valid.`,
          }
        : { answer: "no", reason: `${p}.` };
    }
    case "pricesValid": {
      const p = rulesProblem(config);
      return p === null
        ? {
            answer: "yes",
            reason: `${config.rules.length} expected price(s): names are filled in and unique, every price is above zero.`,
          }
        : { answer: "no", reason: `${p}.` };
    }
    case "pageOk":
      return works(config.page, state.pageAttempt)
        ? { answer: "yes", reason: `Try ${state.pageAttempt}: the page loaded and Last Updated is changing.` }
        : { answer: "no", reason: `Try ${state.pageAttempt}: the page did not load or Last Updated is not changing.` };
    case "pageRetry":
      return retriesLeft(state.pageAttempt - 1, retries, "Page");
    case "hasCompanies": {
      const list = state.dropdown ?? [];
      if (!config.dropdownFound) return { answer: "no", reason: "The dropdown was not found on the page." };
      return list.length > 0
        ? { answer: "yes", reason: `${list.length} company(ies) found, not counting the placeholder.` }
        : { answer: "no", reason: "Only the placeholder option is in the dropdown." };
    }
    case "alertCoOk": {
      const target = alertCompanyOf(config);
      if (target === "") return { answer: "no", reason: "The alert company in the config file is blank." };
      return (state.dropdown ?? []).includes(target)
        ? { answer: "yes", reason: `"${target}" from the config file is in the dropdown.` }
        : { answer: "no", reason: `"${target}" from the config file matches no dropdown name.` };
    }
    case "nameShown":
      if (!company) return null;
      return works(company.search, state.searchAttempt)
        ? { answer: "yes", reason: `Try ${state.searchAttempt}: "${company.name}" is shown and the price updated.` }
        : { answer: "no", reason: `Try ${state.searchAttempt}: "${company.name}" was not shown within 10 s.` };
    case "nameRetry":
      return retriesLeft(state.searchAttempt - 1, retries, "Select + Search");
    case "priceValid": {
      const raw = currentRaw(state, config);
      return parsePrice(raw) !== null
        ? { answer: "yes", reason: `Attempt ${state.attempt}: "${showRaw(raw)}" is a number above zero.` }
        : { answer: "no", reason: `Attempt ${state.attempt}: ${describeInvalid(raw)}.` };
    }
    case "priceRetry":
      return retriesLeft(state.attempt - 1, retries, `Reading ${state.reading}`);
    case "lutChanged": {
      if (state.reading === 1)
        return { answer: "yes", reason: "Reading 1 has no earlier reading to compare, so it counts as changed." };
      const changed = company?.refreshed[state.reading - 1] ?? true;
      return changed
        ? { answer: "yes", reason: `Last Updated ${row?.lastUpdated ?? ""} is newer than the previous reading.` }
        : { answer: "no", reason: `Last Updated ${row?.lastUpdated ?? ""} is the same as the previous reading.` };
    }
    case "ruleB": {
      const name = company?.name ?? "";
      const target = alertCompanyOf(config);
      if (state.alertCheck === false)
        return { answer: "no", reason: "The alert check is skipped for this run (EX-11)." };
      return name === target
        ? { answer: "yes", reason: `"${name}" is the alert company, so check for a crossing.` }
        : { answer: "no", reason: `"${name}" is not the alert company "${target}".` };
    }
    case "crossed": {
      const price = row?.price ?? null;
      if (price === null || threshold === null) return { answer: "no", reason: "There is no price to compare." };
      const side = sideOf(price, threshold);
      const t = fmtMoney(threshold);
      const where = side === "BELOW" ? `below ${t}` : price === threshold ? `exactly ${t}, which counts as above` : `above ${t}`;
      if (state.lastSide === null)
        return side === "BELOW"
          ? { answer: "yes", reason: `First good reading: ${fmtMoney(price)} is ${where}, so email that it is below.` }
          : { answer: "no", reason: `First good reading: ${fmtMoney(price)} is ${where}. This sets the starting side; no email.` };
      if (side !== state.lastSide)
        return {
          answer: "yes",
          reason: `Crossed ${side === "BELOW" ? "down" : "up"}: last good price ${fmtMoney(state.lastGoodPrice)} was ${state.lastSide.toLowerCase()} ${t}, now ${fmtMoney(price)} is ${where}.`,
        };
      return {
        answer: "no",
        reason: `Still on the same side: last good price ${fmtMoney(state.lastGoodPrice)}, now ${fmtMoney(price)} is ${where}.`,
      };
    }
    case "emailOk":
      return config.emailFails
        ? { answer: "no", reason: "The mail server refused the email (simulated)." }
        : { answer: "yes", reason: "The email was accepted (simulated; no real mail is sent)." };
    case "isR3":
      return state.reading === 3
        ? { answer: "yes", reason: "This is Reading 3, so Rule C runs now." }
        : { answer: "no", reason: `This is Reading ${state.reading}; Rule C waits for Reading 3.` };
    case "r3Ok":
      return row?.status === "OK"
        ? { answer: "yes", reason: "Reading 3 has Status OK, so its price can be used." }
        : { answer: "no", reason: `Reading 3 has Status ${row?.status ?? "?"}, so there is no price to decide on.` };
    case "ruleExists": {
      const name = company?.name ?? "";
      const exp = expectedFor(config, name);
      return exp !== null
        ? { answer: "yes", reason: `The config file has ${name} at ${fmtMoney(exp)}.` }
        : { answer: "no", reason: `The config file has no expected price for "${name}". Nothing is guessed.` };
    }
    case "compare": {
      const exp = expectedFor(config, company?.name ?? "");
      const price = row?.price ?? null;
      if (exp === null || price === null) return null;
      if (price < exp) return { answer: "below", reason: `${fmtMoney(price)} is below ${fmtMoney(exp)}.` };
      if (price > exp) return { answer: "above", reason: `${fmtMoney(price)} is above ${fmtMoney(exp)}.` };
      return { answer: "equal", reason: `${fmtMoney(price)} equals ${fmtMoney(exp)}.` };
    }
    case "saved":
      return config.fileLocked && state.saveTarget === "results"
        ? { answer: "no", reason: "results.xlsx is open in Excel, so saving raised a permission error." }
        : {
            answer: "yes",
            reason: state.saveTarget === "backup" ? "Saved to the backup file." : `Saved to ${config.outputPath.trim()}.`,
          };
    case "moreReadings":
      return state.reading < 3
        ? { answer: "yes", reason: `Reading ${state.reading} done; Reading ${state.reading + 1} is next.` }
        : { answer: "no", reason: "All 3 readings are done for this company." };
    case "moreCompanies": {
      const total = state.dropdown?.length ?? 0;
      return state.companyIndex + 1 < total
        ? { answer: "yes", reason: `Company ${state.companyIndex + 1} of ${total} done; the next one starts.` }
        : { answer: "no", reason: `All ${total} companies are done.` };
    }
    default:
      return null;
  }
}

/** Forced branches that would leave the flow with nothing sensible to work on stay blocked. */
export function forceBlockedReason(node: NodeId, choice: Choice, _state: SimState, _config: SimConfig): string | null {
  if (isConfigCheck(node)) return "A broken configuration cannot be forced through. Fix it under Inputs & rules.";
  if (!FORCEABLE.includes(node)) return "This branch follows counts, retries and the config, so it can't be forced.";
  if (node === "priceValid" && choice === "yes")
    return "There is no valid price to use, so this reading can't be forced through as valid.";
  return null;
}

function patchRow(state: SimState, patch: Partial<OutputRow>): OutputRow[] {
  return state.rows.map((r, i) => (i === state.rowIndex ? { ...r, ...patch } : r));
}

function blankRow(companyIndex: number, company: string, readingNo: number | null): OutputRow {
  return {
    key: `${companyIndex}-${readingNo ?? "x"}`,
    companyIndex,
    company,
    readingNo,
    attempts: 0,
    values: [],
    price: null,
    lastUpdated: "",
    capturedAt: "",
    belowThreshold: null,
    alertSent: null,
    decision: null,
    status: "PENDING",
    error: "",
    saved: null,
    forced: false,
  };
}

function addException(s: SimState, code: ExCode, text: string, company: string | null, readingNo: number | null): SimState {
  return { ...s, exceptions: [...s.exceptions, { code, step: s.step, company, readingNo, text }] };
}

function joinError(a: string, b: string): string {
  return a === "" ? b : `${a}; ${b}`;
}

const DECISION_OF: Partial<Record<NodeId, Decision>> = {
  buy: "BUY",
  sell: "SELL",
  hold: "HOLD",
  noRule: "EXPECTED_PRICE_NOT_FOUND",
  noDecision: "NO_DECISION",
};

/** Rows for readings that never ran because the run stopped. */
function markNotProcessed(s: SimState): OutputRow[] {
  const list = s.dropdown ?? [];
  const rows = s.rows.map((r) => (r.status === "PENDING" ? { ...r, status: "NOT_PROCESSED" as const } : r));
  const have = new Set(rows.map((r) => r.key));
  for (let c = Math.max(s.companyIndex, 0); c < list.length; c++) {
    for (let r = 1; r <= 3; r++) {
      const row = blankRow(c, list[c] ?? "", r);
      if (!have.has(row.key)) rows.push({ ...row, status: "NOT_PROCESSED" });
    }
  }
  return rows;
}

export interface RunSummary {
  rowsWritten: number;
  toBackup: number;
  /** Emails that went out. */
  alerts: number;
  emailsFailed: number;
  alertCheckSkipped: boolean;
  exceptions: number;
  perCompany: { company: string; decision: Decision | null; status: "done" | "FAILED" | "NOT_PROCESSED" | "not reached" }[];
}

export function summarize(state: SimState): RunSummary {
  const list = state.dropdown ?? [];
  return {
    rowsWritten: state.rows.filter((r) => r.saved !== null).length,
    toBackup: state.rows.filter((r) => r.saved === "backup").length,
    alerts: state.emails.filter((e) => e.status === "SENT").length,
    emailsFailed: state.emails.filter((e) => e.status === "FAILED").length,
    alertCheckSkipped: state.alertCheck === false,
    exceptions: state.exceptions.length,
    perCompany: list.map((company, i) => {
      const rows = state.rows.filter((r) => r.companyIndex === i);
      const last = rows.find((r) => r.readingNo === 3);
      const status = rows.some((r) => r.status === "FAILED")
        ? "FAILED"
        : rows.length === 0
          ? "not reached"
          : rows.every((r) => r.status === "NOT_PROCESSED")
            ? "NOT_PROCESSED"
            : "done";
      return { company, decision: last?.decision ?? null, status };
    }),
  };
}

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

  const threshold = thresholdOf(config);
  const retries = retriesOf(config) ?? 0;
  const interval = intervalOf(config) ?? 4;
  const name = () => currentCompany(s, config)?.name ?? s.dropdown?.[s.companyIndex] ?? "";
  let note = "";
  let code: ExCode | null = null;

  switch (node) {
    case "begin":
      note = "Program start. The config file is checked before the browser opens.";
      break;
    case "cfgExists":
      note = "Config check 1 of 3: is the config file there and readable? (Simulated — no real file.)";
      break;
    case "settingsValid":
      note = "Config check 2 of 3: are interval, retries, threshold and output path valid?";
      break;
    case "pricesValid":
      note = "Config check 3 of 3: does every company row have a name and an expected price above zero?";
      break;
    case "cfgOk":
      s = { ...s, configOk: true };
      note = "Config check passed. The browser opens next.";
      break;
    case "cfgError": {
      const reason = configProblem(config) ?? "Config check forced to fail (teaching override)";
      code = "EX-07";
      s = addException({ ...s, configOk: false, stopped: "EX-07", exitCode: 1 }, "EX-07", reason, null, null);
      note = `EX-07 · ${reason}. The bot stops before the browser opens. Exit code 1.`;
      break;
    }
    case "openPage": {
      const retry = from === "pageRetry";
      s = { ...s, pageAttempt: s.pageAttempt + 1, clock: s.clock + (retry ? 5 : 2) };
      note = retry
        ? `EX-01 retry ${s.pageAttempt - 1} of ${retries}: waited 5 s and opened the page again.`
        : "Step 3: start the browser and open the page URL from the config file.";
      break;
    }
    case "pageOk":
      note = "Step 1, after opening: did the page load, and is Last Updated changing?";
      break;
    case "pageRetry":
      note = `Page check failed. Retries in config: ${retries}.`;
      break;
    case "pageFail": {
      const text = `Page not working after ${tries(s.pageAttempt)}`;
      code = "EX-01";
      s = addException({ ...s, stopped: "EX-01", exitCode: 1 }, "EX-01", text, null, null);
      note = `EX-01 · ${text}. Screenshot, log ERROR, close the browser and stop. Exit code 1.`;
      break;
    }
    case "readDropdown": {
      const names = config.dropdownFound ? config.companies.map((c) => c.name) : [];
      s = { ...s, dropdown: names };
      note = config.dropdownFound
        ? `Step 4: read the dropdown options, skipping the placeholder: ${names.length === 0 ? "none" : names.join(", ")}.`
        : "Step 4: look for the company dropdown.";
      break;
    }
    case "hasCompanies":
      note = "Is there at least 1 real company, not counting the placeholder?";
      break;
    case "alertCoOk":
      note = `Is the alert company from the config file, "${alertCompanyOf(config)}", one of the dropdown names?`;
      break;
    case "alertSkip": {
      const value = alertCompanyOf(config);
      const text =
        value === "" ? "Alert company in the config file is blank" : `Alert company "${value}" from the config file is not in the dropdown`;
      code = "EX-11";
      s = addException({ ...s, alertCheck: false }, "EX-11", text, null, null);
      note = `EX-11 · ${text}. Log ERROR. Rule B is skipped for the whole run, so BelowThreshold and AlertSent stay blank. Readings and decisions still run for every company.`;
      break;
    }
    case "ddFail": {
      const text = config.dropdownFound ? "Dropdown has only the placeholder option" : "Dropdown not found (page changed)";
      code = "EX-02";
      s = addException({ ...s, stopped: "EX-02", exitCode: 1 }, "EX-02", text, null, null);
      note = `EX-02 · ${text}. No retry: screenshot, log ERROR, close the browser and stop. Exit code 1.`;
      break;
    }
    case "companyStart": {
      const index = from === "nameRetry" ? s.companyIndex : from === "moreCompanies" ? s.companyIndex + 1 : 0;
      const attempt = from === "nameRetry" ? s.searchAttempt + 1 : 1;
      s = {
        ...s,
        alertCheck: s.alertCheck ?? true,
        companyIndex: index,
        searchAttempt: attempt,
        reading: 0,
        attempt: 1,
        rowIndex: -1,
        clock: s.clock + 1,
      };
      note =
        attempt === 1
          ? `Step 5: company ${index + 1} of ${s.dropdown?.length ?? 0}, "${name()}". Select it and click Search once.`
          : `EX-03 retry ${attempt - 1} of ${retries}: select "${name()}" and click Search again.`;
      break;
    }
    case "unexpected": {
      const text = `Unexpected error while selecting "${name()}"`;
      code = "EX-09";
      s = addException({ ...s, stopped: "EX-09", exitCode: 1 }, "EX-09", text, name(), null);
      s = { ...s, rows: markNotProcessed(s), rowIndex: -1 };
      note = `EX-09 · ${text}. Screenshot, log the full error, close the browser in finally. Readings not reached are NOT_PROCESSED. Exit code 1.`;
      break;
    }
    case "nameShown": {
      const company = currentCompany(s, config);
      const ok = company ? works(company.search, s.searchAttempt) : false;
      s = { ...s, clock: s.clock + (ok ? 3 : 10) };
      note = "Wait until the company name shows and the price updates (up to 10 s). Search is not clicked again during the readings.";
      break;
    }
    case "nameRetry":
      note = `Company name not shown. Retries in config: ${retries}.`;
      break;
    case "companyFailed": {
      const company = name();
      const text = `"${company}" not shown after ${tries(s.searchAttempt)}`;
      code = "EX-03";
      s = addException(s, "EX-03", text, company, null);
      let target = s.saveTarget;
      if (config.fileLocked && target === "results") {
        target = "backup";
        s = addException(s, "EX-08", `results.xlsx locked; saved to ${backupPath(config, s.runId)}`, company, null);
      }
      const row: OutputRow = {
        ...blankRow(s.companyIndex, company, null),
        capturedAt: clockText(s.clock),
        status: "FAILED",
        error: `EX-03 Company not shown after ${tries(s.searchAttempt)}`,
        saved: target,
      };
      s = { ...s, saveTarget: target, rows: [...s.rows, row], rowIndex: s.rows.length };
      note = `EX-03 · ${text}. One FAILED row is written and the bot moves on to the next company.`;
      break;
    }
    case "readingStart": {
      const reading = from === "nameShown" ? 1 : from === "moreReadings" ? s.reading + 1 : s.reading;
      const attempt = from === "priceRetry" ? s.attempt + 1 : 1;
      const clock = s.clock + (attempt > 1 ? 1 : reading > 1 ? interval : 0);
      s = { ...s, reading, attempt, clock };
      const company = currentCompany(s, config);
      if (attempt === 1) s = { ...s, rows: [...s.rows, blankRow(s.companyIndex, name(), reading)], rowIndex: s.rows.length };
      const raw = currentRaw(s, config);
      const changed = reading === 1 || (company?.refreshed[reading - 1] ?? true);
      const prevRow = s.rows.find((r) => r.companyIndex === s.companyIndex && r.readingNo === reading - 1);
      const lastUpdated = changed || !prevRow?.lastUpdated ? clockText(clock - 1) : prevRow.lastUpdated;
      const row = currentRow(s);
      s = {
        ...s,
        rows: patchRow(s, { attempts: attempt, values: [...(row?.values ?? []), raw], capturedAt: clockText(clock), lastUpdated }),
      };
      note =
        attempt === 1
          ? `Step 6: Reading ${reading} of 3 for ${name()}${reading > 1 ? ` after the ${interval} s interval` : ""}: price ${showRaw(raw)}, Last Updated ${lastUpdated}.`
          : `EX-04 retry ${attempt - 1} of ${retries}: read Reading ${reading} again: ${showRaw(raw)}.`;
      break;
    }
    case "priceValid":
      note = "Is the price a number above zero? (Take the number only, without $.)";
      break;
    case "priceRetry":
      note = `Price invalid. Retries in config: ${retries}.`;
      break;
    case "priceError": {
      const last = currentRaw(s, config);
      const text = `Reading ${s.reading} for ${name()}: ${describeInvalid(last)} after ${tries(s.attempt)}`;
      code = "EX-04";
      s = addException(s, "EX-04", text, name(), s.reading);
      s = {
        ...s,
        rows: patchRow(s, {
          status: "PRICE_ERROR",
          price: null,
          belowThreshold: null,
          alertSent: s.alertCheck === false ? null : false,
          error: `EX-04 Price ${showRaw(last)} after ${tries(s.attempt)}`,
        }),
      };
      note = `EX-04 · ${text}. Status PRICE_ERROR, no alert and no decision from this reading. The alert check skips it, so the next good reading is compared with the last good one. The run continues.`;
      break;
    }
    case "lutChanged":
      note = "Has the Last Updated time changed since the previous reading?";
      break;
    case "stale": {
      const row = currentRow(s);
      const text = `Reading ${s.reading} for ${name()}: Last Updated still ${row?.lastUpdated ?? ""}`;
      code = "EX-05";
      s = addException(s, "EX-05", text, name(), s.reading);
      s = {
        ...s,
        rows: patchRow(s, {
          status: "STALE",
          price: parsePrice(currentRaw(s, config)),
          belowThreshold: null,
          alertSent: s.alertCheck === false ? null : false,
          error: `EX-05 Last Updated unchanged (${row?.lastUpdated ?? ""})`,
        }),
      };
      note = `EX-05 · ${text}. Status STALE, log WARNING, no alert and no decision from this reading. The alert check skips it. No extra waiting.`;
      break;
    }
    case "ruleB": {
      const price = parsePrice(currentRaw(s, config));
      const target = alertCompanyOf(config);
      const isTarget = name() === target && s.alertCheck !== false;
      s = {
        ...s,
        rows: patchRow(s, {
          status: "OK",
          price,
          belowThreshold: isTarget && price !== null && threshold !== null ? price < threshold : null,
        }),
      };
      note =
        s.alertCheck === false
          ? "Rule B: the alert check is skipped for this run (EX-11)."
          : `Rule B: is this "${target}", the alert company from the config file? BelowThreshold is only filled for it.`;
      break;
    }
    case "skipAlert":
      s = { ...s, rows: patchRow(s, { alertSent: s.alertCheck === false ? null : false }) };
      note =
        s.alertCheck === false
          ? "Alert check skipped (EX-11): BelowThreshold and AlertSent stay blank."
          : "Not the alert company, so no alert. AlertSent = No on this row.";
      break;
    case "crossed":
      note = `Has the price crossed ${fmtMoney(threshold)} since the last good reading? Remembered side: ${s.lastSide ?? "none yet"}.`;
      break;
    case "noCross": {
      const price = currentRow(s)?.price ?? null;
      const side = price !== null && threshold !== null ? sideOf(price, threshold) : s.lastSide;
      const first = s.lastSide === null;
      s = { ...s, lastSide: side, lastGoodPrice: price ?? s.lastGoodPrice, rows: patchRow(s, { alertSent: false }) };
      note = first
        ? `No email. Starting side set to ${side ?? "?"}. AlertSent = No.`
        : `No crossing, so no email. Remembered side stays ${side ?? "?"}. AlertSent = No.`;
      break;
    }
    case "sendEmail": {
      const price = currentRow(s)?.price ?? 0;
      const thr = threshold ?? 0;
      const direction: Direction = sideOf(price, thr) === "BELOW" ? "DOWN" : "UP";
      const verb = direction === "DOWN" ? "fell below" : "rose above";
      const time = clockText(s.clock);
      const prev = s.lastGoodPrice;
      const subject = `${config.emailSubjectPrefix.trim()} ${name()} ${verb} ${fmtMoney(thr)}`.trim();
      const body = `${name()} ${verb} ${fmtMoney(thr)}: ${prev === null ? "first reading" : `was ${fmtMoney(prev)}`}, now ${fmtMoney(price)} at ${time} (Reading ${s.reading}). Run ${s.runId}.`;
      const email: SimEmail = {
        company: name(),
        reading: s.reading,
        direction,
        price,
        previousPrice: prev,
        threshold: thr,
        time,
        runId: s.runId,
        to: config.emailTo.trim(),
        from: config.emailFrom.trim(),
        subject,
        body,
        status: "SENDING",
      };
      s = { ...s, lastSide: sideOf(price, thr), lastGoodPrice: price, emails: [...s.emails, email] };
      note = `Send the crossing email (simulated, no real mail): "${subject}". Remembered side is now ${s.lastSide}.`;
      break;
    }
    case "emailOk":
      note = "Did the email go out?";
      break;
    case "emailFail": {
      const email = s.emails[s.emails.length - 1];
      const text = `Email to ${email?.to || "(no recipients)"} about ${name()} failed (Reading ${s.reading})`;
      code = "EX-12";
      s = addException(s, "EX-12", text, name(), s.reading);
      const row = currentRow(s);
      s = {
        ...s,
        emails: s.emails.map((x, i) => (i === s.emails.length - 1 ? { ...x, status: "FAILED" as const } : x)),
        rows: patchRow(s, { alertSent: "FAILED", error: joinError(row?.error ?? "", "EX-12 Email failed") }),
      };
      note = `EX-12 · ${text}. Log ERROR, AlertSent = FAILED. The run goes on.`;
      break;
    }
    case "isR3":
      if (from === "emailOk") {
        s = {
          ...s,
          emails: s.emails.map((x, i) => (i === s.emails.length - 1 ? { ...x, status: "SENT" as const } : x)),
          rows: patchRow(s, { alertSent: true }),
        };
        note = "Email sent (simulated). AlertSent = Yes on this row. Rule C only runs after Reading 3.";
      } else note = "Rule C only runs after Reading 3.";
      break;
    case "r3Ok":
      note = "Rule C uses the Reading 3 price, so Reading 3 must have Status OK.";
      break;
    case "noDecision": {
      const row = currentRow(s);
      s = {
        ...s,
        rows: patchRow(s, { decision: "NO_DECISION", error: joinError(row?.error ?? "", `No decision: Reading 3 is ${row?.status ?? ""}`) }),
      };
      note = `Decision = NO_DECISION. Reading 3 is ${row?.status ?? ""}, so there is no price to compare.`;
      break;
    }
    case "ruleExists":
      note = `Rule C: look up the expected price for "${name()}" in the config file.`;
      break;
    case "noRule":
      code = "EX-06";
      s = addException(s, "EX-06", `No expected price for ${name()} in the config file`, name(), 3);
      s = {
        ...s,
        rows: patchRow(s, {
          decision: "EXPECTED_PRICE_NOT_FOUND",
          error: `EX-06 No expected price for ${name()} in the config file`,
        }),
      };
      note = `EX-06 · Decision = EXPECTED_PRICE_NOT_FOUND. The config file has no expected price for ${name()}, so nothing is guessed. The run goes on.`;
      break;
    case "compare":
      note = `Compare the Reading 3 price ${fmtMoney(currentRow(s)?.price ?? null)} with the expected price ${fmtMoney(expectedFor(config, name()))}.`;
      break;
    case "buy":
    case "sell":
    case "hold": {
      const decision = DECISION_OF[node] ?? null;
      s = { ...s, rows: patchRow(s, { decision }) };
      note = `Decision = ${decision ?? ""} (simulated rule label only).`;
      break;
    }
    case "writeRow":
      note = `Step 8: append this row to ${s.saveTarget === "backup" ? backupPath(config, s.runId) : config.outputPath.trim()} and save straight away.`;
      break;
    case "saved":
      note = "Did the save work?";
      break;
    case "backup": {
      const path = backupPath(config, s.runId);
      code = "EX-08";
      s = addException(s, "EX-08", `results.xlsx locked; saved to ${path}`, name(), s.reading);
      s = { ...s, saveTarget: "backup", clock: s.clock + 15, rows: patchRow(s, { saved: "backup" }) };
      note = `EX-08 · results.xlsx is open in Excel. Retried 3 times, 5 s apart, then saved to ${path}. Log WARNING. Later rows go to the backup file.`;
      break;
    }
    case "moreReadings":
      if (from === "saved") s = { ...s, rows: patchRow(s, { saved: s.saveTarget }) };
      note = "Step 9: more readings for this company?";
      break;
    case "moreCompanies":
      note = "Step 9: more companies in the list? One company failing does not stop the others.";
      break;
    case "summary": {
      const sum = summarize(s);
      const decisions = sum.perCompany.map((p) => `${p.company}: ${p.decision ?? p.status}`).join(", ");
      const failed = sum.emailsFailed > 0 ? ` (${sum.emailsFailed} failed)` : "";
      const skipped = sum.alertCheckSkipped ? " Alert check skipped: alert company not found." : "";
      note = `Step 10: summary — ${sum.rowsWritten} row(s) written${sum.toBackup > 0 ? ` (${sum.toBackup} to the backup file)` : ""}, ${sum.alerts} email(s) sent${failed}, ${sum.exceptions} exception(s).${skipped} ${decisions}.`;
      break;
    }
    case "close":
      note = "Close the browser in a finally block, so it closes even after an error.";
      break;
    case "end": {
      const exitCode = s.exitCode ?? 0;
      s = { ...s, done: true, exitCode, reading: 0 };
      note = s.stopped
        ? `Run stopped by ${s.stopped}. Exit code ${exitCode}.`
        : `Run complete. Exit code 0. ${summarize(s).alerts} email(s) sent, ${summarize(s).rowsWritten} row(s) written.`;
      break;
    }
  }

  return {
    ...s,
    note,
    log: [
      ...s.log,
      { id: s.log.length, step: s.step, where: whereTag(s), type: "node", node, text: note, answer: null, forced: false, code },
    ],
  };
}

function dynamicNext(state: SimState, config: SimConfig): NodeId | null {
  if (state.current === "companyStart") {
    const trigger = config.unexpectedAt > 0 && config.unexpectedAt === state.companyIndex + 1 && state.searchAttempt === 1;
    return trigger ? "unexpected" : "nameShown";
  }
  return state.current ? (NEXT[state.current] ?? null) : null;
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
    const reason = forced ? `Forced branch (teaching override). The data says ${ev.answer.toUpperCase()}: ${ev.reason}` : ev.reason;
    const withBranch: SimState = {
      ...state,
      step,
      rows: forced && state.rowIndex >= 0 ? patchRow(state, { forced: true }) : state.rows,
      lastBranch: { node: current, answer: choice, reason, forced },
      log: [
        ...state.log,
        { id: state.log.length, step, where: whereTag(state), type: "branch", node: current, text: reason, answer: choice, forced, code: null },
      ],
    };
    return { ok: true, state: enter(withBranch, target, config) };
  }

  const target = dynamicNext(state, config);
  if (!target) return { ok: false, reason: "The run is complete. Reset to start again." };
  return { ok: true, state: enter({ ...state, step }, target, config) };
}

/** Runs the whole flow on the computed branches only. */
export function runToEnd(config: SimConfig, runDate: Date = new Date()): SimState {
  let s = createInitialState(config, runDate);
  for (let i = 0; i < 2000 && !s.done; i++) {
    const r = advance(s, config);
    if (!r.ok) break;
    s = r.state;
  }
  return s;
}

function company(
  id: string,
  name: string,
  readings: [string, string, string],
  extra: Partial<Omit<CompanyInput, "id" | "name" | "readings">> = {},
): CompanyInput {
  return { id, name, search: "ok", readings, retries: ["", "", ""], refreshed: [true, true, true], ...extra };
}

function defaultCompanies(): CompanyInput[] {
  return [
    company("c1", TARGET_COMPANY, ["65", "72", "68"]),
    company("c2", "Company B", ["50", "52", "55"]),
    company("c3", "Company C", ["40", "41", "40"]),
  ];
}

function defaultRules(): Rule[] {
  return [
    { id: "rule-c1", company: TARGET_COMPANY, expected: "75" },
    { id: "rule-c2", company: "Company B", expected: "50" },
    { id: "rule-c3", company: "Company C", expected: "40" },
  ];
}

export function defaultConfig(): SimConfig {
  return {
    configExists: true,
    threshold: "70",
    intervalSec: "4",
    retries: "1",
    outputPath: "output/results.xlsx",
    rules: defaultRules(),
    page: "ok",
    dropdownFound: true,
    companies: defaultCompanies(),
    fileLocked: false,
    unexpectedAt: 0,
    alertCompany: TARGET_COMPANY,
    emailTo: "alerts@example.com",
    emailFrom: "pricebot@example.com",
    emailSubjectPrefix: "[Price bot]",
    emailFails: false,
  };
}

export const DEFAULT_CONFIG: SimConfig = defaultConfig();

export function newCompany(name: string): CompanyInput {
  return company(`c-${Date.now()}-${Math.round(Math.random() * 1e6)}`, name, ["60", "60", "60"]);
}

export interface Preset {
  id: string;
  label: string;
  hint: string;
  build: () => SimConfig;
}

function withCompany(c: SimConfig, index: number, patch: Partial<CompanyInput>): SimConfig {
  return { ...c, companies: c.companies.map((x, i) => (i === index ? { ...x, ...patch } : x)) };
}

export const PRESETS: Preset[] = [
  {
    id: "default",
    label: "Default run",
    hint: "Exenon 65, 72, 68 — an email on each $70 crossing (3), then BUY, SELL and HOLD",
    build: defaultConfig,
  },
  {
    id: "crosses-twice",
    label: "Crosses twice",
    hint: "Exenon 71, 69, 75 — no email at $71, 'fell below' at $69, 'rose above' at $75",
    build: () => withCompany(defaultConfig(), 0, { readings: ["71", "69", "75"] }),
  },
  {
    id: "boundary",
    label: "Threshold boundary",
    hint: "Exenon 70, 69.99, 70 — exactly $70 counts as above, so 'below' then 'above'",
    build: () => withCompany(defaultConfig(), 0, { readings: ["70", "69.99", "70"] }),
  },
  {
    id: "stays-below",
    label: "Stays below",
    hint: "Exenon 65, 64, 63 — one email on Reading 1, then no repeats",
    build: () => withCompany(defaultConfig(), 0, { readings: ["65", "64", "63"] }),
  },
  {
    id: "retry-ok",
    label: "Retry succeeds",
    hint: "Exenon Reading 2 blank, retry 68 — Status OK on attempt 2",
    build: () => withCompany(defaultConfig(), 0, { readings: ["65", "", "68"], retries: ["", "68", ""] }),
  },
  {
    id: "price-error",
    label: "Price error (EX-04)",
    hint: "Exenon Reading 2 blank twice — PRICE_ERROR is skipped by the alert check, Reading 3 still runs",
    build: () => withCompany(defaultConfig(), 0, { readings: ["65", "", "68"] }),
  },
  {
    id: "r3-bad",
    label: "Bad Reading 3",
    hint: "Exenon Reading 3 NaN twice — NO_DECISION",
    build: () => withCompany(defaultConfig(), 0, { readings: ["65", "72", "NaN"] }),
  },
  {
    id: "stale",
    label: "Stale price (EX-05)",
    hint: "Company B Reading 2 not refreshed — STALE, run continues",
    build: () => withCompany(defaultConfig(), 1, { refreshed: [true, false, true] }),
  },
  {
    id: "company-failed",
    label: "Company not shown (EX-03)",
    hint: "Company B never shows after Search — FAILED, Company C still runs",
    build: () => withCompany(defaultConfig(), 1, { search: "always" }),
  },
  {
    id: "expected-missing",
    label: "Expected price not found (EX-06)",
    hint: "Company C missing from the config file — EXPECTED_PRICE_NOT_FOUND, run goes on",
    build: () => ({ ...defaultConfig(), rules: defaultRules().filter((r) => r.company !== "Company C") }),
  },
  {
    id: "alert-company-missing",
    label: "Alert company not found (EX-11)",
    hint: "Config says 'Exenon Pharma', which isn't in the dropdown — no alert check, decisions still run",
    build: () => ({ ...defaultConfig(), alertCompany: "Exenon Pharma" }),
  },
  {
    id: "email-failed",
    label: "Email failed (EX-12)",
    hint: "Mail server refuses the email — AlertSent = FAILED, run goes on",
    build: () => ({ ...defaultConfig(), emailFails: true }),
  },
  {
    id: "file-locked",
    label: "File locked (EX-08)",
    hint: "results.xlsx open in Excel — rows go to the backup file",
    build: () => ({ ...defaultConfig(), fileLocked: true }),
  },
  {
    id: "page-down",
    label: "Page down (EX-01)",
    hint: "Page never loads — retry once, then stop with exit code 1",
    build: () => ({ ...defaultConfig(), page: "always" }),
  },
  {
    id: "dropdown-missing",
    label: "Dropdown missing (EX-02)",
    hint: "Dropdown not found — stop with exit code 1",
    build: () => ({ ...defaultConfig(), dropdownFound: false }),
  },
  {
    id: "bad-config",
    label: "Bad config (EX-07)",
    hint: "Threshold 0 — stops before the browser opens",
    build: () => ({ ...defaultConfig(), threshold: "0" }),
  },
  {
    id: "unexpected",
    label: "Unexpected error (EX-09)",
    hint: "Error while selecting Company 2 — close browser, exit code 1",
    build: () => ({ ...defaultConfig(), unexpectedAt: 2 }),
  },
];

export function presetConfig(id: string): SimConfig {
  const p = PRESETS.find((x) => x.id === id);
  if (!p) throw new Error(`missing preset ${id}`);
  return p.build();
}
