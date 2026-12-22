import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Lock, Pause, Play, RotateCcw, ShieldAlert } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DEFAULT_CONFIG,
  PRESETS,
  advance,
  applyPreset,
  choicesFor,
  createInitialState,
  evaluate,
  forceBlockedReason,
  isDecisionNode,
  thresholdOf,
  type Choice,
  type SimConfig,
  type SimState,
} from "@/lib/simulator/engine";
import { cn } from "@/lib/utils";

import { Flowchart } from "./Flowchart";
import { Guide } from "./Guide";
import { InputsPanel } from "./InputsPanel";
import { DecisionBadge, RunPanel } from "./RunPanel";
import { CHOICE_LABEL, NODE_TITLE, choiceTone } from "./labels";

const SPEEDS: Record<string, { label: string; ms: number }> = {
  slow: { label: "Slow", ms: 1500 },
  normal: { label: "Normal", ms: 850 },
  fast: { label: "Fast", ms: 350 },
};

function presetMatches(config: SimConfig, id: string): boolean {
  const p = PRESETS.find((x) => x.id === id);
  if (!p) return false;
  const key = (c: SimConfig) =>
    JSON.stringify([
      c.company,
      c.readings,
      c.retries,
      c.threshold,
      c.configExists,
      c.initialAlertSent,
      c.rules.map((r) => [r.company, r.expected]),
    ]);
  return key(config) === key(applyPreset(config, p));
}

export function Simulator() {
  const [config, setConfig] = useState<SimConfig>(DEFAULT_CONFIG);
  const [history, setHistory] = useState<SimState[]>(() => [createInitialState(DEFAULT_CONFIG)]);
  const [running, setRunning] = useState(false);
  const [override, setOverride] = useState(false);
  const [speed, setSpeed] = useState("normal");
  const [tab, setTab] = useState("run");

  const state = history[history.length - 1] ?? createInitialState(config);
  const node = state.current;
  const atDecision = isDecisionNode(node);
  const computed = node && atDecision ? evaluate(node, state, config) : null;

  const reset = useCallback((next: SimConfig) => {
    setRunning(false);
    setHistory([createInitialState(next)]);
  }, []);

  const changeConfig = (next: SimConfig) => {
    setConfig(next);
    reset(next);
  };

  const step = useCallback(
    (choice?: Choice) => {
      setHistory((h) => {
        const last = h[h.length - 1];
        if (!last) return h;
        const result = advance(last, config, choice ? { choice, allowOverride: override } : {});
        return result.ok ? [...h, result.state] : h;
      });
    },
    [config, override],
  );

  // Auto-run: accelerated, never waits the real interval.
  useEffect(() => {
    if (!running) return;
    if (state.done) {
      setRunning(false);
      return;
    }
    const id = window.setTimeout(() => step(), SPEEDS[speed]?.ms ?? 850);
    return () => window.clearTimeout(id);
  }, [running, state.done, state.step, speed, step]);

  // Show a simulated notification once per new alert.
  const shown = useRef(0);
  useEffect(() => {
    const count = state.notifications.length;
    if (count > shown.current) {
      const latest = state.notifications[count - 1];
      if (latest) toast.success("Simulated notification", { description: latest.text });
    }
    shown.current = count;
  }, [state.notifications]);

  // Announce a Business Exception once when it happens.
  const announced = useRef<string | null>(null);
  useEffect(() => {
    if (state.exception && state.exception !== announced.current)
      toast.error("Run terminated", { description: state.exception });
    announced.current = state.exception;
  }, [state.exception]);

  const activePreset = PRESETS.find((p) => presetMatches(config, p.id));

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-3 px-4 py-4 sm:px-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div className="min-w-0">
            <p className="font-mono text-xs font-medium tracking-wider text-primary uppercase">
              Step 7 · Apply Rule B / C
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">RPA Rule Flow Simulator</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Check the configuration, then walk through three stock-price readings and watch how the
              retry, the alert rule and the final decision rule are applied.
            </p>
          </div>
          <p className="inline-flex items-center gap-1.5 justify-self-start rounded-full border border-warn/40 bg-warn-soft px-3 py-1 text-xs font-medium text-warn md:justify-self-end">
            <ShieldAlert className="size-3.5 shrink-0" /> Simulation only — not financial advice
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-[1400px] px-4 pt-4 sm:px-6">
        <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">Scenarios</p>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              title={p.hint}
              aria-pressed={activePreset?.id === p.id}
              onClick={() => changeConfig(applyPreset(config, p))}
              className={cn(
                "shrink-0 cursor-pointer rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                activePreset?.id === p.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card hover:border-primary/50 hover:bg-accent",
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {activePreset ? activePreset.hint : "Custom inputs"}
        </p>
      </div>

      <div className="sticky top-0 z-30 mt-3 border-y bg-card/95 backdrop-blur-sm">
        <div className="mx-auto max-w-[1400px] space-y-2.5 px-4 py-2.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => reset(config)}>
              <RotateCcw /> Reset run
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={history.length <= 1}
              onClick={() => {
                setRunning(false);
                setHistory((h) => (h.length > 1 ? h.slice(0, -1) : h));
              }}
            >
              <ChevronLeft /> Previous step
            </Button>
            <Button
              size="sm"
              disabled={state.done}
              onClick={() => {
                setRunning(false);
                step();
              }}
            >
              Next step <ChevronRight />
            </Button>
            {running ? (
              <Button variant="secondary" size="sm" onClick={() => setRunning(false)}>
                <Pause /> Pause
              </Button>
            ) : (
              <Button variant="secondary" size="sm" disabled={state.done} onClick={() => setRunning(true)}>
                <Play /> Run automatically
              </Button>
            )}
            <Select value={speed} onValueChange={setSpeed}>
              <SelectTrigger className="h-8 w-[104px] text-xs" aria-label="Auto-run speed">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(SPEEDS).map(([key, s]) => (
                  <SelectItem key={key} value={key}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex items-center gap-2 sm:ml-auto">
              <Switch id="override" checked={override} onCheckedChange={setOverride} />
              <Label htmlFor="override" className="text-xs">
                Override for teaching
              </Label>
            </div>
          </div>

          <div
            className={cn(
              "grid grid-cols-[minmax(0,1fr)] items-center gap-2 rounded-lg border px-3 py-2 md:grid-cols-[minmax(0,1fr)_auto]",
              state.done
                ? state.exception
                  ? "border-no/50 bg-no-soft"
                  : "border-primary/40 bg-primary-soft"
                : "bg-background",
            )}
            data-testid="current-step"
            aria-live="polite"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                {node === null
                  ? "Ready"
                  : state.done
                    ? state.exception
                      ? "Run terminated"
                      : "Final outcome"
                    : `Step ${state.step} · ${state.reading === 0 ? "Startup check" : `Reading ${state.reading} of 3 · attempt ${state.attempt}`} · ${atDecision ? "decision" : "action"}`}
              </p>
              <p className="text-sm font-semibold">
                {node === null ? "Press Next step or Run automatically to begin." : NODE_TITLE[node]}
              </p>
              {node !== null && (
                <p className="text-xs text-muted-foreground">
                  {atDecision && computed
                    ? `Data says ${CHOICE_LABEL[computed.answer]}: ${computed.reason}`
                    : state.note}
                </p>
              )}
            </div>

            {state.done &&
              (state.exception ? (
                <span className="inline-flex items-center rounded-md border border-no/50 bg-card px-3 py-1 font-mono text-sm font-semibold text-no">
                  BUSINESS EXCEPTION
                </span>
              ) : (
                <DecisionBadge decision={state.decision} large />
              ))}

            {node !== null && atDecision && computed && !running && (
              <div className="flex flex-wrap items-center gap-2">
                {choicesFor(node).map((choice) => {
                  const matches = choice === computed.answer;
                  const blocked = matches ? null : forceBlockedReason(node, choice, state, config);
                  const locked = !matches && (!override || blocked !== null);
                  const tone = choiceTone(choice);
                  return (
                    <Button
                      key={choice}
                      size="sm"
                      variant="outline"
                      disabled={locked}
                      title={
                        locked
                          ? (blocked ?? "Contradicts the data. Turn on Override for teaching to force it.")
                          : undefined
                      }
                      onClick={() => step(choice)}
                      className={cn(
                        "font-mono font-semibold",
                        tone === "yes" && "border-yes text-yes hover:bg-yes-soft hover:text-yes",
                        tone === "no" && "border-no text-no hover:bg-no-soft hover:text-no",
                        !matches && !locked && "border-warn bg-warn-soft text-warn hover:bg-warn-soft hover:text-warn",
                      )}
                    >
                      {locked && <Lock />}
                      {!matches && !locked ? `Force ${CHOICE_LABEL[choice]}` : CHOICE_LABEL[choice]}
                    </Button>
                  );
                })}
              </div>
            )}
          </div>
          {state.lastBranch?.forced && (
            <p className="text-xs font-medium text-warn">
              Forced branch in use — this run no longer follows the real business data.
            </p>
          )}
        </div>
      </div>

      <main className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_470px] lg:items-start">
        <section className="rounded-xl border bg-card p-3 shadow-panel sm:p-4" aria-label="Flowchart">
          <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">Flowchart</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1 w-5 rounded bg-yes" /> YES path
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1 w-5 rounded bg-no" /> NO path
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1 w-5 rounded bg-primary" /> Active step
            </span>
          </div>
          <Flowchart state={state} threshold={thresholdOf(config)} />
        </section>

        <aside className="rounded-xl border bg-card shadow-panel lg:sticky lg:top-[150px] lg:max-h-[calc(100vh-166px)] lg:overflow-y-auto">
          <Tabs value={tab} onValueChange={setTab}>
            <div className="sticky top-0 z-10 border-b bg-card p-3">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="run">Live run</TabsTrigger>
                <TabsTrigger value="inputs">Inputs &amp; rules</TabsTrigger>
                <TabsTrigger value="guide">How it works</TabsTrigger>
              </TabsList>
            </div>
            <div className="p-4">
              <TabsContent value="run" className="mt-0">
                <RunPanel state={state} config={config} />
              </TabsContent>
              <TabsContent value="inputs" className="mt-0">
                <InputsPanel config={config} onChange={changeConfig} />
              </TabsContent>
              <TabsContent value="guide" className="mt-0">
                <h2 className="mb-3 text-base font-semibold">How the logic works</h2>
                <Guide config={config} />
              </TabsContent>
            </div>
          </Tabs>
        </aside>
      </main>
    </div>
  );
}
