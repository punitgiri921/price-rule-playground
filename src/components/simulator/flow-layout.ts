import { fmtMoney, type NodeId } from "@/lib/simulator/engine";

/** Top of section 2 (open the page and read the dropdown). */
export const PAGE_Y = 500;
/** Top of section 3 (the company loop, readings, rules, saving and finish). */
export const LOOP_Y = 1100;
export const FLOW_W = 920;
/** Extra room in section 3 for the crossing email steps; everything from Rule C down moves by this much. */
const EMAIL_D = 130;
export const FLOW_H = LOOP_Y + 2300 + EMAIL_D;

const CLOSE_Y = LOOP_Y + 2170 + EMAIL_D;
const END_Y = LOOP_Y + 2260 + EMAIL_D;

/** Moves a section-3 y value that sits below the email steps. */
const lower = (y: number): number => (y >= 980 ? y + EMAIL_D : y);

export interface FlowNode {
  id: NodeId;
  shape: "pill" | "rect" | "diamond" | "outcome";
  cx: number;
  cy: number;
  w: number;
  h: number;
  lines: string[];
  tone?: "pass" | "fail";
}

export interface FlowEdge {
  id: string;
  points: [number, number][];
  tone: "neutral" | "yes" | "no";
  label: string | null;
  lx: number;
  ly: number;
}

export interface FlowContext {
  companyNo: number;
  companyTotal: number;
  reading: number;
  threshold: number | null;
}

type N = Omit<FlowNode, "cy"> & { cy: number };

const shift = (nodes: N[], dy: number): FlowNode[] => nodes.map((n) => ({ ...n, cy: n.cy + dy }));

export function buildNodes(ctx: FlowContext): FlowNode[] {
  const companyNo = Math.max(ctx.companyNo, 1);
  const total = Math.max(ctx.companyTotal, 1);
  const reading = Math.min(Math.max(ctx.reading, 1), 3);

  const startup: N[] = [
    { id: "begin", shape: "pill", cx: 450, cy: 40, w: 220, h: 44, lines: ["Program start"] },
    { id: "cfgExists", shape: "diamond", cx: 450, cy: 130, w: 260, h: 84, lines: ["Config file exists", "and is readable?"] },
    {
      id: "settingsValid",
      shape: "diamond",
      cx: 450,
      cy: 250,
      w: 300,
      h: 104,
      lines: ["Interval, retries,", "threshold and output", "path valid?"],
    },
    { id: "pricesValid", shape: "diamond", cx: 450, cy: 375, w: 280, h: 90, lines: ["Expected prices", "in config valid?"] },
    { id: "cfgOk", shape: "rect", cx: 450, cy: 465, w: 240, h: 44, lines: ["Config check passed"], tone: "pass" },
    {
      id: "cfgError",
      shape: "outcome",
      cx: 750,
      cy: 250,
      w: 190,
      h: 60,
      lines: ["EX-07 · BAD CONFIG", "Stop, exit code 1"],
      tone: "fail",
    },
  ];

  const page: N[] = [
    { id: "openPage", shape: "rect", cx: 450, cy: 40, w: 260, h: 48, lines: ["Open browser and page", "(Step 3)"] },
    {
      id: "pageOk",
      shape: "diamond",
      cx: 450,
      cy: 150,
      w: 280,
      h: 96,
      lines: ["Page loaded and", "Last Updated changing?"],
    },
    { id: "pageRetry", shape: "diamond", cx: 750, cy: 150, w: 170, h: 80, lines: ["Retries left?"] },
    {
      id: "pageFail",
      shape: "outcome",
      cx: 750,
      cy: 265,
      w: 200,
      h: 60,
      lines: ["EX-01 · PAGE DOWN", "Screenshot, stop"],
      tone: "fail",
    },
    { id: "readDropdown", shape: "rect", cx: 450, cy: 265, w: 260, h: 48, lines: ["Read dropdown options", "(skip placeholder)"] },
    { id: "hasCompanies", shape: "diamond", cx: 450, cy: 370, w: 250, h: 84, lines: ["At least 1", "company found?"] },
    {
      id: "ddFail",
      shape: "outcome",
      cx: 750,
      cy: 370,
      w: 200,
      h: 60,
      lines: ["EX-02 · NO DROPDOWN", "Screenshot, stop"],
      tone: "fail",
    },
    {
      id: "alertCoOk",
      shape: "diamond",
      cx: 450,
      cy: 480,
      w: 270,
      h: 90,
      lines: ["Alert company from", "config in dropdown?"],
    },
    {
      id: "alertSkip",
      shape: "rect",
      cx: 750,
      cy: 480,
      w: 220,
      h: 56,
      lines: ["EX-11 · Alert company not", "found: skip alert check"],
    },
  ];

  const loop: N[] = [
    {
      id: "companyStart",
      shape: "pill",
      cx: 450,
      cy: 40,
      w: 320,
      h: 44,
      lines: [`Company ${companyNo} of ${total}: select + Search`],
    },
    {
      id: "unexpected",
      shape: "outcome",
      cx: 760,
      cy: 40,
      w: 180,
      h: 60,
      lines: ["EX-09 · UNEXPECTED", "Screenshot, log"],
      tone: "fail",
    },
    { id: "nameShown", shape: "diamond", cx: 450, cy: 140, w: 270, h: 90, lines: ["Company name shown", "within 10 s?"] },
    { id: "nameRetry", shape: "diamond", cx: 190, cy: 140, w: 170, h: 80, lines: ["Retries left?"] },
    {
      id: "companyFailed",
      shape: "rect",
      cx: 190,
      cy: 245,
      w: 210,
      h: 56,
      lines: ["EX-03 · Company FAILED", "write row, next company"],
    },
    {
      id: "readingStart",
      shape: "pill",
      cx: 450,
      cy: 330,
      w: 300,
      h: 44,
      lines: [`Reading ${reading} of 3: price + Last Updated`],
    },
    { id: "priceValid", shape: "diamond", cx: 450, cy: 430, w: 220, h: 84, lines: ["Price valid?"] },
    { id: "priceRetry", shape: "diamond", cx: 730, cy: 430, w: 170, h: 80, lines: ["Retries left?"] },
    {
      id: "priceError",
      shape: "rect",
      cx: 730,
      cy: 540,
      w: 210,
      h: 56,
      lines: ["EX-04 · PRICE_ERROR", "no alert, no decision"],
    },
    {
      id: "lutChanged",
      shape: "diamond",
      cx: 450,
      cy: 560,
      w: 270,
      h: 96,
      lines: ["Last Updated changed", "since last reading?"],
    },
    { id: "stale", shape: "rect", cx: 170, cy: 560, w: 190, h: 56, lines: ["EX-05 · STALE", "log WARNING"] },
    { id: "ruleB", shape: "diamond", cx: 450, cy: 690, w: 260, h: 96, lines: ["Is this the", "alert company?"] },
    { id: "skipAlert", shape: "rect", cx: 720, cy: 690, w: 150, h: 48, lines: ["Skip alert"] },
    { id: "isR3", shape: "diamond", cx: 450, cy: 1050, w: 220, h: 84, lines: ["Is this Reading 3?"] },
    { id: "r3Ok", shape: "diamond", cx: 450, cy: 1165, w: 250, h: 90, lines: ["Reading 3", "status OK?"] },
    { id: "noDecision", shape: "outcome", cx: 190, cy: 1165, w: 170, h: 44, lines: ["NO_DECISION"] },
    {
      id: "ruleExists",
      shape: "diamond",
      cx: 450,
      cy: 1285,
      w: 280,
      h: 96,
      lines: ["Company has expected", "price in config?"],
    },
    { id: "noRule", shape: "outcome", cx: 740, cy: 1285, w: 200, h: 60, lines: ["EX-06 · Expected", "price not found"] },
    {
      id: "compare",
      shape: "rect",
      cx: 450,
      cy: 1395,
      w: 260,
      h: 56,
      lines: ["Compare Reading 3 price", "with expected price"],
    },
    { id: "buy", shape: "outcome", cx: 270, cy: 1485, w: 120, h: 44, lines: ["BUY"] },
    { id: "hold", shape: "outcome", cx: 450, cy: 1485, w: 120, h: 44, lines: ["HOLD"] },
    { id: "sell", shape: "outcome", cx: 630, cy: 1485, w: 120, h: 44, lines: ["SELL"] },
    {
      id: "writeRow",
      shape: "rect",
      cx: 450,
      cy: 1580,
      w: 280,
      h: 56,
      lines: ["Append row to results.xlsx", "and save (Step 8)"],
    },
    { id: "saved", shape: "diamond", cx: 450, cy: 1690, w: 220, h: 84, lines: ["File saved?"] },
    {
      id: "backup",
      shape: "rect",
      cx: 740,
      cy: 1690,
      w: 230,
      h: 56,
      lines: ["EX-08 · retry 3× 5 s, then", "save results_backup"],
    },
    {
      id: "moreReadings",
      shape: "diamond",
      cx: 450,
      cy: 1820,
      w: 270,
      h: 90,
      lines: ["More readings for", "this company?"],
    },
    { id: "moreCompanies", shape: "diamond", cx: 450, cy: 1960, w: 240, h: 90, lines: ["More companies?"] },
    {
      id: "summary",
      shape: "rect",
      cx: 450,
      cy: 2075,
      w: 290,
      h: 56,
      lines: ["Print summary: rows, alerts,", "decisions (Step 10)"],
    },
    { id: "close", shape: "rect", cx: 450, cy: 2170, w: 260, h: 48, lines: ["Close browser (finally)"] },
    { id: "end", shape: "pill", cx: 450, cy: 2260, w: 220, h: 44, lines: ["End · exit code"] },
  ];

  const thr = ctx.threshold === null ? "threshold" : fmtMoney(ctx.threshold);
  // Crossing email steps, already in their final place.
  const email: N[] = [
    {
      id: "crossed",
      shape: "diamond",
      cx: 450,
      cy: 820,
      w: 270,
      h: 104,
      lines: [`Price crossed ${thr}`, "since last good", "reading?"],
    },
    { id: "noCross", shape: "rect", cx: 700, cy: 820, w: 160, h: 56, lines: ["No crossing,", "no email"] },
    {
      id: "sendEmail",
      shape: "rect",
      cx: 450,
      cy: 935,
      w: 280,
      h: 56,
      lines: ["Send crossing email", "(simulated): down or up"],
    },
    { id: "emailOk", shape: "diamond", cx: 450, cy: 1055, w: 220, h: 84, lines: ["Email sent?"] },
    {
      id: "emailFail",
      shape: "rect",
      cx: 700,
      cy: 1055,
      w: 180,
      h: 56,
      lines: ["EX-12 · Email failed", "AlertSent = FAILED"],
    },
  ];
  const loopPlaced = [...loop.map((n) => ({ ...n, cy: lower(n.cy) })), ...email];

  return [...shift(startup, 0), ...shift(page, PAGE_Y), ...shift(loopPlaced, LOOP_Y)];
}

const e = (
  id: string,
  points: [number, number][],
  tone: FlowEdge["tone"] = "neutral",
  label: string | null = null,
  lx = 0,
  ly = 0,
): FlowEdge => ({ id, points, tone, label, lx, ly });

const STARTUP_EDGES: FlowEdge[] = [
  e("begin->cfgExists", [[450, 62], [450, 86]]),
  e("cfgExists->settingsValid", [[450, 172], [450, 196]], "yes", "YES", 480, 185),
  e("cfgExists->cfgError", [[580, 130], [750, 130], [750, 218]], "no", "NO", 640, 113),
  e("settingsValid->pricesValid", [[450, 302], [450, 328]], "yes", "YES", 480, 315),
  e("settingsValid->cfgError", [[600, 250], [653, 250]], "no", "NO", 627, 233),
  e("pricesValid->cfgOk", [[450, 420], [450, 441]], "yes", "YES", 480, 430),
  e("pricesValid->cfgError", [[590, 375], [750, 375], [750, 282]], "no", "NO", 640, 358),
  e("cfgOk->openPage", [[450, 487], [450, PAGE_Y + 14]]),
  e("cfgError->end", [[845, 250], [905, 250], [905, END_Y], [562, END_Y]]),
];

// Section 2, relative to PAGE_Y.
const PAGE_EDGES: FlowEdge[] = [
  e("openPage->pageOk", [[450, 64], [450, 100]]),
  e("pageOk->readDropdown", [[450, 198], [450, 239]], "yes", "YES", 480, 218),
  e("pageOk->pageRetry", [[590, 150], [663, 150]], "no", "NO", 627, 133),
  e("pageRetry->openPage", [[750, 110], [750, 40], [582, 40]], "yes", "RETRY", 750, 75),
  e("pageRetry->pageFail", [[750, 190], [750, 233]], "no", "NO", 778, 212),
  e("pageFail->close", [[850, 265], [885, 265], [885, CLOSE_Y - PAGE_Y], [582, CLOSE_Y - PAGE_Y]]),
  e("readDropdown->hasCompanies", [[450, 289], [450, 326]]),
  e("hasCompanies->alertCoOk", [[450, 412], [450, 433]], "yes", "YES", 480, 422),
  e("alertCoOk->companyStart", [[450, 525], [450, LOOP_Y - PAGE_Y + 16]], "yes", "YES", 480, 552),
  e("alertCoOk->alertSkip", [[585, 480], [638, 480]], "no", "NO", 612, 463),
  e("alertSkip->companyStart", [[750, 508], [750, 575], [450, 575], [450, LOOP_Y - PAGE_Y + 16]]),
  e("hasCompanies->ddFail", [[575, 370], [648, 370]], "no", "NO", 612, 353),
  e("ddFail->close", [[850, 370], [885, 370], [885, CLOSE_Y - PAGE_Y], [582, CLOSE_Y - PAGE_Y]]),
];

// Section 3, relative to LOOP_Y.
const JUNCTION_RULES = 990;
const LOOP_EDGES: FlowEdge[] = [
  e("companyStart->nameShown", [[450, 62], [450, 93]]),
  e("companyStart->unexpected", [[610, 40], [668, 40]], "no", "ERROR", 639, 23),
  e("unexpected->close", [[850, 40], [865, 40], [865, 2170], [582, 2170]]),
  e("nameShown->readingStart", [[450, 185], [450, 306]], "yes", "YES", 480, 245),
  e("nameShown->nameRetry", [[315, 140], [277, 140]], "no", "NO", 296, 123),
  e("nameRetry->companyStart", [[190, 100], [190, 40], [288, 40]], "yes", "RETRY", 190, 70),
  e("nameRetry->companyFailed", [[190, 180], [190, 215]], "no", "NO", 218, 197),
  e("companyFailed->moreCompanies", [[85, 245], [34, 245], [34, 1895], [450, 1895], [450, 1913]]),
  e("readingStart->priceValid", [[450, 352], [450, 386]]),
  e("priceValid->lutChanged", [[450, 472], [450, 510]], "yes", "YES", 480, 490),
  e("priceValid->priceRetry", [[560, 430], [643, 430]], "no", "NO", 600, 413),
  e("priceRetry->readingStart", [[730, 390], [730, 330], [602, 330]], "yes", "RETRY", 730, 360),
  e("priceRetry->priceError", [[730, 470], [730, 510]], "no", "NO", 758, 490),
  e("priceError->isR3", [[835, 540], [850, 540], [850, JUNCTION_RULES], [450, JUNCTION_RULES], [450, 1006]]),
  e("lutChanged->ruleB", [[450, 608], [450, 633]], "yes", "YES", 480, 620),
  e("lutChanged->stale", [[315, 560], [267, 560]], "no", "NO", 291, 543),
  e("stale->isR3", [[170, 588], [170, JUNCTION_RULES], [450, JUNCTION_RULES], [450, 1006]]),
  e("ruleB->skipAlert", [[580, 690], [643, 690]], "no", "NO", 612, 673),
  e("skipAlert->isR3", [[795, 690], [810, 690], [810, JUNCTION_RULES], [450, JUNCTION_RULES], [450, 1006]]),
  e("isR3->r3Ok", [[450, 1092], [450, 1118]], "yes", "YES", 480, 1105),
  e("isR3->writeRow", [[560, 1050], [850, 1050], [850, 1580], [592, 1580]], "no", "NO", 600, 1033),
  e("r3Ok->ruleExists", [[450, 1210], [450, 1235]], "yes", "YES", 480, 1222),
  e("r3Ok->noDecision", [[325, 1165], [277, 1165]], "no", "NO", 301, 1148),
  e("noDecision->writeRow", [[190, 1187], [190, 1580], [308, 1580]]),
  e("ruleExists->compare", [[450, 1333], [450, 1365]], "yes", "YES", 480, 1349),
  e("ruleExists->noRule", [[590, 1285], [638, 1285]], "no", "NO", 614, 1268),
  e("noRule->writeRow", [[740, 1315], [740, 1580], [592, 1580]]),
  e("compare->buy", [[370, 1423], [370, 1443], [270, 1443], [270, 1461]], "neutral", "BELOW", 318, 1443),
  e("compare->hold", [[450, 1423], [450, 1461]], "neutral", "EQUAL", 450, 1443),
  e("compare->sell", [[530, 1423], [530, 1443], [630, 1443], [630, 1461]], "neutral", "ABOVE", 582, 1443),
  e("buy->writeRow", [[270, 1507], [270, 1580], [308, 1580]]),
  e("hold->writeRow", [[450, 1507], [450, 1550]]),
  e("sell->writeRow", [[630, 1507], [630, 1580], [592, 1580]]),
  e("writeRow->saved", [[450, 1608], [450, 1646]]),
  e("saved->moreReadings", [[450, 1732], [450, 1773]], "yes", "YES", 480, 1750),
  e("saved->backup", [[560, 1690], [623, 1690]], "no", "NO", 591, 1673),
  e("backup->moreReadings", [[740, 1718], [740, 1760], [450, 1760], [450, 1773]]),
  e("moreReadings->readingStart", [[315, 1820], [54, 1820], [54, 330], [298, 330]], "yes", "YES", 280, 1803),
  e("moreReadings->moreCompanies", [[450, 1865], [450, 1913]], "no", "NO", 476, 1885),
  e("moreCompanies->companyStart", [[330, 1960], [14, 1960], [14, 2], [450, 2], [450, 16]], "yes", "YES", 300, 1943),
  e("moreCompanies->summary", [[450, 2005], [450, 2045]], "no", "NO", 476, 2025),
  e("summary->close", [[450, 2103], [450, 2144]]),
  e("close->end", [[450, 2194], [450, 2236]]),
];

// Crossing email edges, in final section-3 coordinates (not moved by lower()).
const J = JUNCTION_RULES + EMAIL_D;
const EMAIL_EDGES: FlowEdge[] = [
  e("ruleB->crossed", [[450, 738], [450, 766]], "yes", "YES", 480, 752),
  e("crossed->noCross", [[585, 820], [618, 820]], "no", "NO", 601, 803),
  e("noCross->isR3", [[780, 820], [810, 820], [810, J], [450, J], [450, 1006 + EMAIL_D]]),
  e("crossed->sendEmail", [[450, 872], [450, 905]], "yes", "YES", 480, 888),
  e("sendEmail->emailOk", [[450, 963], [450, 1011]]),
  e("emailOk->isR3", [[450, 1097], [450, 1006 + EMAIL_D]], "yes", "YES", 480, 1106),
  e("emailOk->emailFail", [[560, 1055], [608, 1055]], "no", "NO", 584, 1038),
  e("emailFail->isR3", [[700, 1083], [700, J], [450, J], [450, 1006 + EMAIL_D]]),
];

const lowerEdges = (edges: FlowEdge[]): FlowEdge[] =>
  edges.map((edge) => ({
    ...edge,
    points: edge.points.map(([x, y]): [number, number] => [x, lower(y)]),
    ly: lower(edge.ly),
  }));

const offset = (edges: FlowEdge[], dy: number): FlowEdge[] =>
  edges.map((edge) => ({
    ...edge,
    points: edge.points.map(([x, y]): [number, number] => [x, y + dy]),
    ly: edge.ly + dy,
  }));

export const FLOW_EDGES: FlowEdge[] = [...STARTUP_EDGES, ...offset(PAGE_EDGES, PAGE_Y), ...offset([...lowerEdges(LOOP_EDGES), ...EMAIL_EDGES], LOOP_Y)];

export const SECTION_LABELS: { text: string; x: number; y: number }[] = [
  { text: "1 · STARTUP — CHECK THE CONFIG FILE (EX-07)", x: 24, y: 24 },
  { text: "2 · OPEN THE PAGE, READ THE DROPDOWN (STEPS 3, 1, 4)", x: 24, y: PAGE_Y + 6 },
  { text: "3 · FOR EACH COMPANY (STEP 5)", x: 24, y: LOOP_Y - 14 },
  { text: "4 · EACH READING (STEP 6), CROSSING ALERT", x: 560, y: LOOP_Y + 300 },
  { text: "5 · RULE C AFTER READING 3", x: 570, y: LOOP_Y + 1120 + EMAIL_D },
  { text: "6 · SAVE AND LOOP (STEPS 8, 9)", x: 70, y: LOOP_Y + 1665 + EMAIL_D },
  { text: "7 · FINISH (STEP 10)", x: 620, y: LOOP_Y + 2080 + EMAIL_D },
];

export function edgePath(points: [number, number][]): string {
  return points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`).join(" ");
}
