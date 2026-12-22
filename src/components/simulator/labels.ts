import type { Choice, NodeId } from "@/lib/simulator/engine";

export const NODE_TITLE: Record<NodeId, string> = {
  begin: "Program start",
  cfgExists: "Config file exists and is readable?",
  thrValid: "Threshold price valid?",
  rulesValid: "Expected prices and rules valid?",
  cfgOk: "Config validation passed",
  cfgError: "Business Exception · invalid configuration",
  start: "Start reading",
  valid: "Price valid? (attempt 1)",
  priceError: "Log PRICE_ERROR · retry once",
  retryValid: "Retry valid? (attempt 2)",
  readExc: "Business Exception · invalid after 1 retry",
  update: "Update latest_valid_price",
  ruleB: "Exenon UI Pharma AND price < threshold?",
  skipAlert: "Skip alert",
  alertSent: "Run-level AlertSent already Yes?",
  skipDup: "Skip duplicate alert",
  notify: "Notify user once (simulated)",
  isR3: "Is this Reading 3?",
  next: "Next reading",
  ruleExists: "Expected price exists in rules?",
  noRule: "NO_RULE",
  anyValid: "Any valid reading?",
  noDecision: "NO_DECISION",
  compare: "Compare latest valid price with expected price",
  buy: "BUY",
  sell: "SELL",
  hold: "HOLD",
  end: "End · show result",
};

export const CHOICE_LABEL: Record<Choice, string> = {
  yes: "YES",
  no: "NO",
  below: "BELOW",
  above: "ABOVE",
  equal: "EQUAL",
};

export function choiceTone(choice: Choice): "yes" | "no" | "neutral" {
  return choice === "yes" ? "yes" : choice === "no" ? "no" : "neutral";
}
