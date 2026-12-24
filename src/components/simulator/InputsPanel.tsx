import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  alertCompanyOf,
  configProblem,
  expectedFor,
  fmtMoney,
  newCompany,
  parsePrice,
  type CompanyInput,
  type FailMode,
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

function SwitchRow({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border bg-card px-3 py-2.5">
      <div className="min-w-0">
        <Label htmlFor={id} className="text-sm">
          {label}
        </Label>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function TextField({
  id,
  label,
  value,
  valid,
  onChange,
  mono = true,
}: {
  id: string;
  label: string;
  value: string;
  valid: boolean;
  onChange: (v: string) => void;
  mono?: boolean;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <Input
        id={id}
        value={value}
        placeholder="blank"
        onChange={(ev) => onChange(ev.target.value)}
        className={cn("h-9", mono && "font-mono", !valid && "border-no")}
      />
    </div>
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
      className="h-8 text-sm font-semibold"
    />
  );
}

const FAIL_LABEL: Record<FailMode, string> = { ok: "Works", once: "Fails once", always: "Always fails" };

function FailSelect({ id, value, onChange, label }: { id: string; value: FailMode; onChange: (v: FailMode) => void; label: string }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as FailMode)}>
      <SelectTrigger id={id} className="h-8 text-xs" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {(Object.keys(FAIL_LABEL) as FailMode[]).map((m) => (
          <SelectItem key={m} value={m}>
            {FAIL_LABEL[m]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function CompanyCard({
  company,
  index,
  config,
  onChange,
  onRename,
  onRemove,
}: {
  company: CompanyInput;
  index: number;
  config: SimConfig;
  onChange: (next: CompanyInput) => void;
  onRename: (to: string) => void;
  onRemove: () => void;
}) {
  const exp = expectedFor(config, company.name);
  const setTuple = <K extends "readings" | "retries" | "refreshed">(key: K, i: number, v: CompanyInput[K][number]) => {
    const next = [...company[key]] as CompanyInput[K];
    next[i] = v;
    onChange({ ...company, [key]: next });
  };
  return (
    <div className="space-y-2 rounded-md border bg-card p-3">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
        <span className="font-mono text-xs text-muted-foreground">{index + 1}.</span>
        <CompanyNameField
          name={company.name}
          taken={(n) => config.companies.some((c) => c.name === n)}
          onRename={onRename}
        />
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Remove company ${company.name}`} onClick={onRemove}>
          <Trash2 />
        </Button>
      </div>
      <p className="text-[11px] text-muted-foreground">
        {company.name === alertCompanyOf(config)
          ? "Alert company: an email on each threshold crossing. "
          : "No alerts for this company. "}
        {exp === null ? (
          <span className="font-medium text-warn">No expected price → EXPECTED_PRICE_NOT_FOUND</span>
        ) : (
          <>Expected {fmtMoney(exp)}</>
        )}
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)_130px] items-center gap-2">
        <Label htmlFor={`search-${company.id}`} className="text-xs">
          Select + Search (EX-03)
        </Label>
        <FailSelect
          id={`search-${company.id}`}
          label={`Search for ${company.name}`}
          value={company.search}
          onChange={(search) => onChange({ ...company, search })}
        />
      </div>
      <div className="grid grid-cols-3 gap-2">
        {company.readings.map((raw, i) => {
          const valid = parsePrice(raw) !== null;
          const retry = company.retries[i] ?? "";
          return (
            <div key={i} className="space-y-1">
              <Label htmlFor={`r-${company.id}-${i}`} className="text-xs">
                Reading {i + 1}
              </Label>
              <Input
                id={`r-${company.id}-${i}`}
                value={raw}
                placeholder="blank"
                onChange={(ev) => setTuple("readings", i, ev.target.value)}
                className={cn("h-8 font-mono text-xs", !valid && "border-no")}
              />
              <Input
                aria-label={`Retry value ${i + 1} for ${company.name}`}
                value={retry}
                placeholder="retry value"
                onChange={(ev) => setTuple("retries", i, ev.target.value)}
                className={cn("h-8 font-mono text-xs", valid && "opacity-50", !valid && parsePrice(retry) === null && "border-no")}
              />
              <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <input
                  type="checkbox"
                  className="size-3.5 accent-current"
                  disabled={i === 0}
                  checked={i === 0 || (company.refreshed[i] ?? true)}
                  onChange={(ev) => setTuple("refreshed", i, ev.target.checked)}
                />
                {i === 0 ? "Refreshed (always)" : "Page refreshed"}
              </label>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function InputsPanel({ config, onChange }: { config: SimConfig; onChange: (next: SimConfig) => void }) {
  const [newName, setNewName] = useState("");
  const problem = configProblem(config);
  const names = config.companies.map((c) => c.name);
  const withoutRule = names.filter((c) => !config.rules.some((r) => r.company === c));

  const setCompany = (id: string, next: CompanyInput) =>
    onChange({ ...config, companies: config.companies.map((c) => (c.id === id ? next : c)) });
  const renameCompany = (from: string, to: string) =>
    onChange({
      ...config,
      companies: config.companies.map((c) => (c.name === from ? { ...c, name: to } : c)),
      rules: config.rules.map((r) => (r.company === from ? { ...r, company: to } : r)),
      alertCompany: alertCompanyOf(config) === from ? to : config.alertCompany,
    });
  const addCompany = () => {
    const name = newName.trim();
    if (name === "" || names.includes(name)) return;
    onChange({ ...config, companies: [...config.companies, newCompany(name)] });
    setNewName("");
  };

  return (
    <div className="space-y-6">
      <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
        Changing any input restarts the run from the beginning.
      </p>

      <Section title="Config file (EX-07)" hint="Checked once, before the browser opens. Any problem stops the run.">
        <SwitchRow
          id="config-exists"
          label="Config file exists"
          hint="Simulated — no real file is checked."
          checked={config.configExists}
          onChange={(configExists) => onChange({ ...config, configExists })}
        />
        <div className="grid grid-cols-2 gap-2">
          <TextField
            id="threshold"
            label="Alert threshold ($)"
            value={config.threshold}
            valid={parsePrice(config.threshold) !== null}
            onChange={(threshold) => onChange({ ...config, threshold })}
          />
          <TextField
            id="interval"
            label="Interval (seconds)"
            value={config.intervalSec}
            valid={parsePrice(config.intervalSec) !== null}
            onChange={(intervalSec) => onChange({ ...config, intervalSec })}
          />
          <TextField
            id="retries"
            label="Retries (0–5)"
            value={config.retries}
            valid={/^\s*[0-5]\s*$/.test(config.retries)}
            onChange={(retries) => onChange({ ...config, retries })}
          />
          <TextField
            id="output"
            label="Output path"
            value={config.outputPath}
            valid={/(^|\/)results\.xlsx$/i.test(config.outputPath.trim())}
            onChange={(outputPath) => onChange({ ...config, outputPath })}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          The simulator never really waits; the interval only moves the CapturedAt clock.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <div className="col-span-2">
            <TextField
              id="alert-company"
              label="Alert company (EX-11 if not in the dropdown)"
              value={config.alertCompany}
              valid={config.companies.some((c) => c.name === alertCompanyOf(config))}
              mono={false}
              onChange={(alertCompany) => onChange({ ...config, alertCompany })}
            />
          </div>
          <TextField
            id="email-to"
            label="Email recipients"
            value={config.emailTo}
            valid
            onChange={(emailTo) => onChange({ ...config, emailTo })}
          />
          <TextField
            id="email-from"
            label="Email sender"
            value={config.emailFrom}
            valid
            onChange={(emailFrom) => onChange({ ...config, emailFrom })}
          />
          <div className="col-span-2">
            <TextField
              id="email-subject"
              label="Email subject prefix"
              value={config.emailSubjectPrefix}
              valid
              onChange={(emailSubjectPrefix) => onChange({ ...config, emailSubjectPrefix })}
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">No real email is sent. Each email shows in the Run tab.</p>
        <p
          data-testid="config-status"
          className={cn(
            "rounded-md border px-3 py-2 text-xs font-medium",
            problem === null ? "border-yes/40 bg-yes-soft text-yes" : "border-no/40 bg-no-soft text-no",
          )}
        >
          {problem === null ? "Config will pass the startup check." : `EX-07 at startup: ${problem}.`}
        </p>
      </Section>

      <Section
        title="Expected prices in the config file (Rule C)"
        hint="A dropdown company with no row here ends in EXPECTED_PRICE_NOT_FOUND (EX-06). An invalid price fails the config check."
      >
        <div className="space-y-2">
          {config.rules.length === 0 && (
            <p className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
              No expected prices. Every company ends in EXPECTED_PRICE_NOT_FOUND.
            </p>
          )}
          {config.rules.map((rule) => (
            <div key={rule.id} className="grid grid-cols-[minmax(0,1fr)_84px_auto] items-center gap-2">
              <Select
                value={rule.company}
                onValueChange={(company) =>
                  onChange({ ...config, rules: config.rules.map((r) => (r.id === rule.id ? { ...r, company } : r)) })
                }
              >
                <SelectTrigger className="h-9" aria-label="Rule company">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[...new Set([rule.company, ...names])].map((c) => (
                    <SelectItem key={c} value={c} disabled={c !== rule.company && config.rules.some((r) => r.company === c)}>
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
                    rules: config.rules.map((r) => (r.id === rule.id ? { ...r, expected: ev.target.value } : r)),
                  })
                }
                className={cn("h-9 font-mono", parsePrice(rule.expected) === null && "border-no")}
              />
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                aria-label={`Remove expected price for ${rule.company}`}
                onClick={() => onChange({ ...config, rules: config.rules.filter((r) => r.id !== rule.id) })}
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          <Button
            variant="secondary"
            size="sm"
            disabled={withoutRule.length === 0}
            onClick={() => {
              const company = withoutRule[0];
              if (!company) return;
              onChange({ ...config, rules: [...config.rules, { id: `rule-${Date.now()}`, company, expected: "60" }] });
            }}
          >
            <Plus /> Add expected price
          </Button>
        </div>
      </Section>

      <Section title="Web page (EX-01, EX-02)">
        <div className="grid grid-cols-[minmax(0,1fr)_130px] items-center gap-2 rounded-md border bg-card px-3 py-2.5">
          <div className="min-w-0">
            <Label htmlFor="page-mode" className="text-sm">
              Page loads and updates
            </Label>
            <p className="text-xs text-muted-foreground">"Fails once" works on the retry if retries is 1 or more.</p>
          </div>
          <FailSelect id="page-mode" label="Page loads" value={config.page} onChange={(page) => onChange({ ...config, page })} />
        </div>
        <SwitchRow
          id="dropdown-found"
          label="Dropdown found"
          hint="Turn off to simulate the page changing."
          checked={config.dropdownFound}
          onChange={(dropdownFound) => onChange({ ...config, dropdownFound })}
        />
      </Section>

      <Section
        title="Companies in the dropdown"
        hint={`Read in this order, 3 readings each. Rule B only matches the exact alert company name "${alertCompanyOf(config)}". The retry value is read on every retry of an invalid reading.`}
      >
        <div className="space-y-2">
          {config.companies.length === 0 && (
            <p className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
              Only the placeholder is left, so the run stops with EX-02.
            </p>
          )}
          {config.companies.map((c, i) => (
            <CompanyCard
              key={c.id}
              company={c}
              index={i}
              config={config}
              onChange={(next) => setCompany(c.id, next)}
              onRename={(to) => renameCompany(c.name, to)}
              onRemove={() => onChange({ ...config, companies: config.companies.filter((x) => x.id !== c.id) })}
            />
          ))}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <Input
              value={newName}
              placeholder="New company name"
              aria-label="New company name"
              onChange={(ev) => setNewName(ev.target.value)}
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
      </Section>

      <Section title="Run events">
        <SwitchRow
          id="file-locked"
          label="results.xlsx open in Excel (EX-08)"
          hint="Saving fails; rows go to the backup file."
          checked={config.fileLocked}
          onChange={(fileLocked) => onChange({ ...config, fileLocked })}
        />
        <div className="grid grid-cols-[minmax(0,1fr)_130px] items-center gap-2 rounded-md border bg-card px-3 py-2.5">
          <div className="min-w-0">
            <Label htmlFor="unexpected" className="text-sm">
              Unexpected error (EX-09)
            </Label>
            <p className="text-xs text-muted-foreground">Happens while selecting that company.</p>
          </div>
          <Select
            value={String(config.unexpectedAt)}
            onValueChange={(v) => onChange({ ...config, unexpectedAt: Number(v) })}
          >
            <SelectTrigger id="unexpected" className="h-8 text-xs" aria-label="Unexpected error at">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">Never</SelectItem>
              {config.companies.map((c, i) => (
                <SelectItem key={c.id} value={String(i + 1)}>
                  Company {i + 1}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <SwitchRow
          id="email-fails"
          label="Email fails (EX-12)"
          hint="The mail server refuses every email; AlertSent = FAILED and the run goes on."
          checked={config.emailFails}
          onChange={(emailFails) => onChange({ ...config, emailFails })}
        />
      </Section>
    </div>
  );
}
