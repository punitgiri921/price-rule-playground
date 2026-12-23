import { EXCEPTIONS, type SimState } from "@/lib/simulator/engine";
import { cn } from "@/lib/utils";

export function ExceptionsPanel({ state }: { state: SimState }) {
  const fired = new Map<string, number>();
  for (const ev of state.exceptions) fired.set(ev.code, (fired.get(ev.code) ?? 0) + 1);
  return (
    <div className="space-y-5">
      <section>
        <h3 className="mb-1 text-sm font-semibold">This run</h3>
        {state.exceptions.length === 0 ? (
          <p className="rounded-md border border-dashed px-3 py-3 text-xs text-muted-foreground">
            No exceptions yet. Each one shows here, in the event log and in the Error column the moment it happens.
          </p>
        ) : (
          <ol className="space-y-1.5" data-testid="exceptions-fired">
            {state.exceptions.map((ev, i) => {
              const info = EXCEPTIONS.find((x) => x.code === ev.code);
              return (
                <li
                  key={i}
                  className={cn(
                    "rounded-md border px-3 py-2 text-xs",
                    info?.stops ? "border-no/40 bg-no-soft" : "border-warn/40 bg-warn-soft",
                  )}
                >
                  <span className={cn("font-mono font-semibold", info?.stops ? "text-no" : "text-warn")}>{ev.code}</span>{" "}
                  <span className="font-medium">{info?.title}</span>
                  <span className="ml-1 font-mono text-[11px] text-muted-foreground">step {ev.step}</span>
                  <span className="mt-0.5 block text-muted-foreground">{ev.text}</span>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section>
        <h3 className="mb-1 text-sm font-semibold">All exceptions</h3>
        <p className="mb-2 text-xs text-muted-foreground">
          Red codes stop the run with exit code 1. The others are recorded and the run carries on. Each code has a scenario
          button above to try it.
        </p>
        <ul className="space-y-2">
          {EXCEPTIONS.map((x) => {
            const count = fired.get(x.code) ?? 0;
            return (
              <li
                key={x.code}
                data-testid={`ex-${x.code}`}
                className={cn("rounded-md border bg-card px-3 py-2 text-xs", count > 0 && "ring-2 ring-primary/40")}
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className={cn("font-mono font-semibold", x.stops ? "text-no" : "text-warn")}>{x.code}</span>
                  <span className="font-semibold">{x.title}</span>
                  <span className="text-[11px] text-muted-foreground">{x.priority}</span>
                  {count > 0 && (
                    <span className="ml-auto rounded bg-primary-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary">
                      fired {count}×
                    </span>
                  )}
                </div>
                <dl className="mt-1.5 grid grid-cols-[84px_minmax(0,1fr)] gap-x-2 gap-y-1 text-muted-foreground">
                  <dt className="font-medium text-foreground">Detected</dt>
                  <dd>{x.detected}</dd>
                  <dt className="font-medium text-foreground">Bot does</dt>
                  <dd>{x.action}</dd>
                  <dt className="font-medium text-foreground">Recorded</dt>
                  <dd>{x.recorded}</dd>
                </dl>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
