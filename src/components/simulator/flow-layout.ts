import { fmtMoney, type NodeId } from "@/lib/simulator/engine";

/** Height of the startup (configuration validation) section above the reading loop. */
export const LOOP_Y = 500;
export const FLOW_W = 820;
export const FLOW_H = 1285 + LOOP_Y;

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

export function buildNodes(reading: number, threshold: number | null): FlowNode[] {
  const current = Math.max(reading, 1);
  const nextReading = Math.min(current + 1, 3);
  const startup: FlowNode[] = [
    { id: "begin", shape: "pill", cx: 410, cy: 40, w: 220, h: 44, lines: ["Program start"] },
    {
      id: "cfgExists",
      shape: "diamond",
      cx: 410,
      cy: 130,
      w: 260,
      h: 84,
      lines: ["Config file exists", "and is readable?"],
    },
    { id: "thrValid", shape: "diamond", cx: 410, cy: 245, w: 230, h: 84, lines: ["Threshold price", "valid?"] },
    {
      id: "rulesValid",
      shape: "diamond",
      cx: 410,
      cy: 360,
      w: 260,
      h: 90,
      lines: ["Expected prices", "and rules valid?"],
    },
    {
      id: "cfgOk",
      shape: "rect",
      cx: 410,
      cy: 460,
      w: 240,
      h: 44,
      lines: ["Config validation passed"],
      tone: "pass",
    },
    {
      id: "cfgError",
      shape: "outcome",
      cx: 690,
      cy: 245,
      w: 190,
      h: 60,
      lines: ["BUSINESS EXCEPTION", "Invalid configuration"],
      tone: "fail",
    },
  ];
  const loop: FlowNode[] = [
    { id: "start", shape: "pill", cx: 410, cy: 40, w: 220, h: 44, lines: [`Start Reading ${current}`] },
    { id: "valid", shape: "diamond", cx: 410, cy: 135, w: 220, h: 84, lines: ["Price valid?", "(attempt 1)"] },
    {
      id: "priceError",
      shape: "rect",
      cx: 140,
      cy: 135,
      w: 200,
      h: 68,
      lines: ["Log PRICE_ERROR", "Attempt 1 failed", "Retry once (attempt 2)"],
    },
    { id: "retryValid", shape: "diamond", cx: 140, cy: 240, w: 200, h: 84, lines: ["Retry valid?"] },
    {
      id: "readExc",
      shape: "outcome",
      cx: 140,
      cy: 350,
      w: 200,
      h: 60,
      lines: ["BUSINESS EXCEPTION", "Invalid after 1 retry"],
      tone: "fail",
    },
    { id: "update", shape: "rect", cx: 410, cy: 240, w: 230, h: 48, lines: ["Update latest_valid_price"] },
    {
      id: "ruleB",
      shape: "diamond",
      cx: 410,
      cy: 350,
      w: 280,
      h: 110,
      lines: [
        "Company is",
        "Exenon UI Pharma AND",
        threshold === null ? "price < threshold?" : `price < ${fmtMoney(threshold)}?`,
      ],
    },
    { id: "skipAlert", shape: "rect", cx: 690, cy: 350, w: 150, h: 48, lines: ["Skip alert"] },
    {
      id: "alertSent",
      shape: "diamond",
      cx: 410,
      cy: 490,
      w: 250,
      h: 96,
      lines: ["Run-level AlertSent", "already Yes?"],
    },
    { id: "skipDup", shape: "rect", cx: 690, cy: 490, w: 150, h: 48, lines: ["Skip duplicate", "alert"] },
    {
      id: "notify",
      shape: "rect",
      cx: 410,
      cy: 605,
      w: 250,
      h: 56,
      lines: ["Notify user once (simulated)", "Set run-level AlertSent = Yes"],
    },
    { id: "isR3", shape: "diamond", cx: 410, cy: 725, w: 220, h: 84, lines: ["Is this Reading 3?"] },
    {
      id: "next",
      shape: "rect",
      cx: 152,
      cy: 725,
      w: 166,
      h: 48,
      lines: ["Next reading", `(Reading ${nextReading})`],
    },
    {
      id: "ruleExists",
      shape: "diamond",
      cx: 410,
      cy: 845,
      w: 250,
      h: 96,
      lines: ["Expected price", "exists in rules?"],
    },
    { id: "noRule", shape: "outcome", cx: 690, cy: 845, w: 130, h: 44, lines: ["NO_RULE"] },
    { id: "anyValid", shape: "diamond", cx: 410, cy: 970, w: 230, h: 90, lines: ["Any valid reading?"] },
    { id: "noDecision", shape: "outcome", cx: 690, cy: 970, w: 150, h: 44, lines: ["NO_DECISION"] },
    {
      id: "compare",
      shape: "rect",
      cx: 410,
      cy: 1080,
      w: 260,
      h: 56,
      lines: ["Compare latest valid price", "with expected price"],
    },
    { id: "buy", shape: "outcome", cx: 230, cy: 1170, w: 120, h: 44, lines: ["BUY"] },
    { id: "hold", shape: "outcome", cx: 410, cy: 1170, w: 120, h: 44, lines: ["HOLD"] },
    { id: "sell", shape: "outcome", cx: 590, cy: 1170, w: 120, h: 44, lines: ["SELL"] },
    { id: "end", shape: "pill", cx: 410, cy: 1245, w: 220, h: 44, lines: ["End · show result"] },
  ];
  return [...startup, ...loop.map((n) => ({ ...n, cy: n.cy + LOOP_Y }))];
}

const e = (
  id: string,
  points: [number, number][],
  tone: FlowEdge["tone"] = "neutral",
  label: string | null = null,
  lx = 0,
  ly = 0,
): FlowEdge => ({ id, points, tone, label, lx, ly });

const END_Y = 1245 + LOOP_Y;

const STARTUP_EDGES: FlowEdge[] = [
  e("begin->cfgExists", [[410, 62], [410, 86]]),
  e("cfgExists->thrValid", [[410, 172], [410, 201]], "yes", "YES", 440, 187),
  e("cfgExists->cfgError", [[540, 130], [690, 130], [690, 213]], "no", "NO", 600, 113),
  e("thrValid->rulesValid", [[410, 287], [410, 313]], "yes", "YES", 440, 300),
  e("thrValid->cfgError", [[525, 245], [593, 245]], "no", "NO", 559, 228),
  e("rulesValid->cfgOk", [[410, 405], [410, 436]], "yes", "YES", 440, 421),
  e("rulesValid->cfgError", [[540, 360], [690, 360], [690, 277]], "no", "NO", 600, 343),
  e("cfgOk->start", [[410, 482], [410, 516]]),
  e("cfgError->end", [[785, 245], [808, 245], [808, END_Y], [522, END_Y]]),
];

// Written relative to the top of the reading loop, then shifted down by LOOP_Y.
const LOOP_EDGES: FlowEdge[] = [
  e("start->valid", [[410, 62], [410, 91]]),
  e("valid->priceError", [[300, 135], [242, 135]], "no", "NO", 272, 118),
  e("valid->update", [[410, 177], [410, 214]], "yes", "YES", 440, 194),
  e("priceError->retryValid", [[140, 169], [140, 196]]),
  e("retryValid->update", [[240, 240], [293, 240]], "yes", "YES", 266, 223),
  e("retryValid->readExc", [[140, 282], [140, 318]], "no", "NO", 168, 299),
  e("readExc->end", [[140, 380], [140, 398], [42, 398], [42, 1245], [298, 1245]]),
  e("update->ruleB", [[410, 264], [410, 293]]),
  e("ruleB->skipAlert", [[550, 350], [613, 350]], "no", "NO", 582, 333),
  e("ruleB->alertSent", [[410, 405], [410, 440]], "yes", "YES", 440, 421),
  e("alertSent->skipDup", [[535, 490], [613, 490]], "yes", "YES", 574, 473),
  e("alertSent->notify", [[410, 538], [410, 575]], "no", "NO", 436, 555),
  e("notify->isR3", [[410, 633], [410, 681]]),
  e("skipDup->isR3", [[690, 514], [690, 660], [410, 660], [410, 681]]),
  e("skipAlert->isR3", [[765, 350], [795, 350], [795, 660], [410, 660], [410, 681]]),
  e("isR3->next", [[300, 725], [237, 725]], "no", "NO", 269, 708),
  e("next->start", [[69, 725], [14, 725], [14, 40], [298, 40]]),
  e("isR3->ruleExists", [[410, 767], [410, 795]], "yes", "YES", 440, 781),
  e("ruleExists->noRule", [[535, 845], [623, 845]], "no", "NO", 579, 828),
  e("ruleExists->anyValid", [[410, 893], [410, 923]], "yes", "YES", 440, 908),
  e("anyValid->noDecision", [[525, 970], [613, 970]], "no", "NO", 569, 953),
  e("anyValid->compare", [[410, 1015], [410, 1050]], "yes", "YES", 440, 1032),
  e("compare->buy", [[330, 1108], [330, 1128], [230, 1128], [230, 1146]], "neutral", "BELOW", 268, 1128),
  e("compare->hold", [[410, 1108], [410, 1146]], "neutral", "EQUAL", 410, 1128),
  e("compare->sell", [[490, 1108], [490, 1128], [590, 1128], [590, 1146]], "neutral", "ABOVE", 552, 1128),
  e("buy->end", [[230, 1192], [230, 1245], [298, 1245]]),
  e("hold->end", [[410, 1192], [410, 1221]]),
  e("sell->end", [[590, 1192], [590, 1245], [522, 1245]]),
  e("noDecision->end", [[690, 992], [690, 1245], [522, 1245]]),
  e("noRule->end", [[755, 845], [795, 845], [795, 1245], [522, 1245]]),
];

export const FLOW_EDGES: FlowEdge[] = [
  ...STARTUP_EDGES,
  ...LOOP_EDGES.map((edge) => ({
    ...edge,
    points: edge.points.map(([x, y]): [number, number] => [x, y + LOOP_Y]),
    ly: edge.ly + LOOP_Y,
  })),
];

export function edgePath(points: [number, number][]): string {
  return points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`).join(" ");
}
