import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  TARGET_COMPANY,
  configProblem,
  expectedPrice,
  fmtMoney,
  parsePrice,
  type SimConfig,
} from "@/lib/simulator/engine";
import { cn } from "@/lib/utils";

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2.5">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function CompanyNameField({
  name,
  taken,
  onRename,
}: {
  name: string;
  taken: (candidate: string) => boolean;
  onRename: (next: string) => void;
}) {
  const [draft, setDraft] = useState(name);
  useEffect(() => setDraft(name), [name]);
  const commit = () => {
    const next = draft.trim();
    if (next === "" || next === name || taken(next)) setDraft(name);
    else onRename(next);
  };
  return (
    <Input
      value={draft}
      aria-label={`Company name ${name}`}
      onChange={(ev) => setDraft(ev.target.value)}
      onBlur={commit}
      onKeyDown={(ev) => {
        if (ev.key === "Enter") ev.currentTarget.blur();
      }}
      className="h-8 text-sm"
    />
  );
}

function NumberField({
  id,
  value,
  onCommit,
  min,
  step,
}: {
  id: string;
  value: number;
  onCommit: (n: number) => void;
  min: number;
  step: string;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  return (
    <Input
      id={id}
      type="number"
      inputMode="decimal"
      min={min}
      step={step}
      value={draft}
      onChange={(ev) => {
        setDraft(ev.target.value);
        const n = Number(ev.target.value);
        if (ev.target.value.trim() !== "" && Number.isFinite(n) && n >= min) onCommit(n);
      }}
      onBlur={() => setDraft(String(value))}
      className="h-9 font-mono"
    />
  );
}

export function InputsPanel({ config, onChange }: { config: SimConfig; onChange: (next: SimConfig) => void }) {
  const [newCompany, setNewCompany] = useState("");
  const expected = expectedPrice(config);
  const problem = configProblem(config);
  const hasRule = config.rules.some((r) => r.company === config.company);
  const withoutRule = config.companies.filter((c) => !config.rules.some((r) => r.company === c));

  const addCompany = () => {
    const name = newCompany.trim();
    if (name === "" || config.companies.includes(name)) return;
    onChange({ ...config, companies: [...config.companies, name], company: name });
    setNewCompany("");
  };
  const renameCompany = (from: string, to: string) =>
    onChange({
      ...config,
      companies: config.companies.map((c) => (c === from ? to : c)),
      company: config.company === from ? to : config.company,
      rules: config.rules.map((r) => (r.company === from ? { ...r, company: to } : r)),
    });
  const removeCompany = (name: string) => {
    const companies = config.companies.filter((c) => c !== name);
    onChange({
      ...config,
      companies,
      company: config.company === name ? (companies[0] ?? "") : config.company,
    });
  };

  return (
    <div className="space-y-6">
      <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
        Changing any input restarts the run from Reading 1.
      </p>

      <Section
        title="Startup configuration"
        hint="Checked once, before Reading 1. Any failure stops the run with a Business Exception."
      >
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border bg-card px-3 py-2.5">
          <div className="min-w-0">
            <Label htmlFor="config-exists" className="text-sm">
              Config file exists
            </Label>
            <p className="text-xs text-muted-foreground">
              Simulated — no real file is checked. Turn off to test a missing config.
            </p>
          </div>
          <Switch
            id="config-exists"
            checked={config.configExists}
            onCheckedChange={(configExists) => onChange({ ...config, configExists })}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="threshold" className="text-xs">
            Alert threshold ($)
          </Label>
          <Input
            id="threshold"
            value={config.threshold}
            inputMode="decimal"
            placeholder="blank"
            onChange={(ev) => onChange({ ...config, threshold: ev.target.value })}
            className={cn("h-9 font-mono", parsePrice(config.threshold) === null && "border-no")}
          />
          <p className="text-xs text-muted-foreground">
            Must be a number above zero. Try blank, 0 or text to test an invalid threshold.
          </p>
        </div>
        <p
          data-testid="config-status"
          className={cn(
            "rounded-md border px-3 py-2 text-xs font-medium",
            problem === null ? "border-yes/40 bg-yes-soft text-yes" : "border-no/40 bg-no-soft text-no",
          )}
        >
          {problem === null ? "Configuration will pass startup validation." : `Will fail at startup: ${problem}.`}
        </p>
      </Section>

      <Section title="Company" hint={`Rule B only matches the exact name "${TARGET_COMPANY}".`}>
        <Label htmlFor="company" className="sr-only">
          Company
        </Label>
        <Select value={config.company} onValueChange={(company) => onChange({ ...config, company })}>
          <SelectTrigger id="company" aria-label="Company">
            <SelectValue placeholder="Choose a company" />
          </SelectTrigger>
          <SelectContent>
            {config.companies.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <details className="rounded-md border bg-card px-3 py-2">
          <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
            Add or edit company names
          </summary>
          <div className="mt-2 space-y-2">
            {config.companies.map((c) => (
              <div key={c} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                <CompanyNameField
                  name={c}
                  taken={(n) => config.companies.includes(n)}
                  onRename={(to) => renameCompany(c, to)}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  aria-label={`Remove company ${c}`}
                  disabled={config.companies.length <= 1}
                  onClick={() => removeCompany(c)}
                >
                  <Trash2 />
                </Button>
              </div>
            ))}
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <Input
                value={newCompany}
                placeholder="New company name"
                aria-label="New company name"
                onChange={(ev) => setNewCompany(ev.target.value)}
                onKeyDown={(ev) => {
                  if (ev.key === "Enter") addCompany();
                }}
                className="h-8 text-sm"
              />
              <Button variant="secondary" size="sm" className="h-8" onClick={addCompany}>
                <Plus /> Add
              </Button>
            </div>
          </div>
        </details>
      </Section>

      <Section
        title="Price readings"
        hint="A valid price is a number above zero. If the first value is invalid, the reading is retried once with the retry value; a valid first value ignores it."
      >
        <div className="grid grid-cols-3 gap-2">
          {config.readings.map((raw, i) => {
            const valid = parsePrice(raw) !== null;
            return (
              <div key={i} className="space-y-1">
                <Label htmlFor={`reading-${i + 1}`} className="text-xs">
                  Reading {i + 1}
                </Label>
                <Input
                  id={`reading-${i + 1}`}
                  value={raw}
                  inputMode="decimal"
                  placeholder="blank"
                  onChange={(ev) => {
                    const readings: [string, string, string] = [...config.readings];
                    readings[i] = ev.target.value;
                    onChange({ ...config, readings });
                  }}
                  className={cn("h-9 font-mono", !valid && "border-no")}
                />
                <p className={cn("text-[11px] font-medium", valid ? "text-yes" : "text-no")}>
                  {valid ? "Valid" : "Invalid"}
                </p>
                <Label htmlFor={`retry-${i + 1}`} className="text-xs text-muted-foreground">
                  Retry value {i + 1}
                </Label>
                <Input
                  id={`retry-${i + 1}`}
                  value={config.retries[i] ?? ""}
                  inputMode="decimal"
                  placeholder="blank"
                  onChange={(ev) => {
                    const retries: [string, string, string] = [...config.retries];
                    retries[i] = ev.target.value;
                    onChange({ ...config, retries });
                  }}
                  className={cn(
                    "h-9 font-mono",
                    valid && "opacity-60",
                    !valid && parsePrice(config.retries[i] ?? "") === null && "border-no",
                  )}
                />
                <p
                  className={cn(
                    "text-[11px] font-medium",
                    valid
                      ? "text-muted-foreground"
                      : parsePrice(config.retries[i] ?? "") !== null
                        ? "text-yes"
                        : "text-no",
                  )}
                >
                  {valid
                    ? "Ignored"
                    : parsePrice(config.retries[i] ?? "") !== null
                      ? "Retry valid"
                      : "Retry invalid → stop"}
                </p>
              </div>
            );
          })}
        </div>
      </Section>

      <Section
        title="Expected price rules (Rule C)"
        hint="Remove a company's rule to test UNMATCHED_COMPANY. An expected price that is blank, text or not above zero fails startup validation."
      >
        <div className="space-y-2">
          {config.rules.length === 0 && (
            <p className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
              No rules. Every company ends in UNMATCHED_COMPANY.
            </p>
          )}
          {config.rules.map((rule) => (
            <div key={rule.id} className="grid grid-cols-[minmax(0,1fr)_84px_auto] items-center gap-2">
              <Select
                value={rule.company}
                onValueChange={(company) =>
                  onChange({
                    ...config,
                    rules: config.rules.map((r) => (r.id === rule.id ? { ...r, company } : r)),
                  })
                }
              >
                <SelectTrigger className="h-9" aria-label="Rule company">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[...new Set([rule.company, ...config.companies])].map((c) => (
                    <SelectItem
                      key={c}
                      value={c}
                      disabled={c !== rule.company && config.rules.some((r) => r.company === c)}
                    >
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                value={rule.expected}
                inputMode="decimal"
                aria-label={`Expected price for ${rule.company}`}
                onChange={(ev) =>
                  onChange({
                    ...config,
                    rules: config.rules.map((r) =>
                      r.id === rule.id ? { ...r, expected: ev.target.value } : r,
                    ),
                  })
                }
                className={cn("h-9 font-mono", parsePrice(rule.expected) === null && "border-no")}
              />
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                aria-label={`Remove rule for ${rule.company}`}
                onClick={() => onChange({ ...config, rules: config.rules.filter((r) => r.id !== rule.id) })}
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <p className="min-w-0 text-xs text-muted-foreground">
              {config.company}:{" "}
              <span className={cn("font-medium", expected === null ? "text-no" : "text-foreground")}>
                {expected !== null
                  ? `expected ${fmtMoney(expected)}`
                  : hasRule
                    ? "invalid expected price → Business Exception"
                    : "no rule → UNMATCHED_COMPANY"}
              </span>
            </p>
            <Button
              variant="secondary"
              size="sm"
              disabled={withoutRule.length === 0}
              onClick={() => {
                const company = withoutRule.includes(config.company) ? config.company : withoutRule[0];
                if (!company) return;
                onChange({
                  ...config,
                  rules: [...config.rules, { id: `rule-${Date.now()}`, company, expected: "75" }],
                });
              }}
            >
              <Plus /> Add rule
            </Button>
          </div>
        </div>
      </Section>

      <Section title="Settings">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="interval" className="text-xs">
              Interval (seconds)
            </Label>
            <NumberField
              id="interval"
              value={config.intervalSec}
              min={1}
              step="1"
              onCommit={(intervalSec) => onChange({ ...config, intervalSec })}
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          The interval is shown for reference only — the simulator never waits between readings.
        </p>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border bg-card px-3 py-2.5">
          <div className="min-w-0">
            <Label htmlFor="already-sent" className="text-sm">
              Simulate alert already sent
            </Label>
            <p className="text-xs text-muted-foreground">Run-level AlertSent starts as Yes.</p>
          </div>
          <Switch
            id="already-sent"
            checked={config.initialAlertSent}
            onCheckedChange={(initialAlertSent) => onChange({ ...config, initialAlertSent })}
          />
        </div>
      </Section>
    </div>
  );
}
