'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { IconArrowLeft, IconPrinter } from '@tabler/icons-react';
import { getFreedomPlan } from '@/lib/services/freedom-plan-service';
import { formatNaira } from '@/components/ownership/formatters';

function money(minorUnits: number | null): string {
  return minorUnits === null ? 'No finite target' : formatNaira(minorUnits / 100);
}

export function PrintableFreedomPlan(): React.JSX.Element {
  const plan = useQuery({ queryKey: ['freedom-plan'], queryFn: getFreedomPlan });
  const saved = plan.data;
  const output = saved?.savedOutputs;

  return (
    <div className="app-background min-h-dvh px-4 py-8 sm:px-6">
      <style>{`@media print {
        @page { size: A4; margin: 16mm; }
        body * { visibility: hidden !important; }
        [data-freedom-print], [data-freedom-print] * { visibility: visible !important; }
        [data-freedom-print] { position: absolute; inset: 0 auto auto 0; width: 100%; padding: 0 !important; border: 0 !important; box-shadow: none !important; color: #17231f !important; background: white !important; }
      }`}</style>
      <div className="mx-auto mb-5 flex max-w-3xl flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/financial-freedom/download"
          className="inline-flex items-center gap-2 text-sm font-semibold text-brand"
        >
          <IconArrowLeft className="size-4" /> Back to planner
        </Link>
        {output ? (
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white"
          >
            <IconPrinter className="size-4" /> Print or save as PDF
          </button>
        ) : null}
      </div>
      {plan.isPending ? <p className="mx-auto max-w-3xl text-sm">Loading saved plan…</p> : null}
      {plan.isError ? (
        <div className="mx-auto max-w-3xl text-sm">
          Plan unavailable.{' '}
          <button
            type="button"
            className="font-semibold text-brand underline"
            onClick={() => void plan.refetch()}
          >
            Try again
          </button>
        </div>
      ) : null}
      {!plan.isPending && !plan.isError && !output ? (
        <p className="mx-auto max-w-3xl text-sm">Save your plan before printing it.</p>
      ) : null}
      {output && saved ? (
        <article
          data-freedom-print
          className="mx-auto max-w-3xl rounded-2xl border border-border bg-background p-7 shadow-sm sm:p-10"
        >
          <div className="flex items-start justify-between gap-4 border-b border-border pb-6">
            <div>
              <p className="font-wordmark text-xl font-bold text-brand">playtives</p>
              <h1 className="mt-3 text-2xl font-bold">Financial Freedom Plan</h1>
              <p className="mt-1 text-xs text-muted-foreground">
                Private planning copy · Version {saved.version}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Saved {new Date(saved.updatedAt).toLocaleDateString()} · NGN
              </p>
            </div>
            <span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">
              {saved.status === 'ACTIVE' ? 'Active plan' : 'Draft plan'}
            </span>
          </div>
          <section className="mt-7">
            <h2 className="text-base font-bold">Goal and assumptions</h2>
            <dl className="mt-3 grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
              <Row label="Monthly income goal" value={money(output.goalMinorUnits)} />
              <Row label="Freedom Number today" value={money(output.freedomNumberMinorUnits)} />
              <Row
                label="Net cash yield"
                value={`${output.monthlyYieldPercent.toFixed(2)}% monthly`}
              />
              <Row label="Time horizon" value={`${saved.draft.years} years`} />
              <Row label="Annual growth illustration" value={`${saved.draft.growthPercent}%`} />
              <Row
                label="Inflation"
                value={
                  saved.draft.inflationChoice === 'include'
                    ? `${saved.draft.inflationPercent}% included`
                    : saved.draft.inflationChoice === 'exclude'
                      ? 'Excluded by choice'
                      : 'Choice pending'
                }
              />
            </dl>
          </section>
          <section className="mt-8 border-t border-border pt-6">
            <h2 className="text-base font-bold">Contribution plan</h2>
            <dl className="mt-3 grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
              <Row
                label="Eligible deployed capital at save"
                value={money(output.productivePortfolioMinorUnits)}
              />
              <Row
                label="Monthly contribution illustration"
                value={money(output.plannedMonthlyMinorUnits)}
              />
              <Row
                label="Future capital target"
                value={
                  output.futureFreedomNumberMinorUnits === null
                    ? 'Pending inflation choice or yield'
                    : money(output.futureFreedomNumberMinorUnits)
                }
              />
              <Row
                label="Estimated first target month"
                value={
                  output.arrivalMonths === null
                    ? 'Not reached within 50 years'
                    : output.arrivalMonths === 0
                      ? 'Capital target met at save'
                      : `${output.arrivalMonths} months`
                }
              />
            </dl>
          </section>
          <section className="mt-8 border-t border-border pt-6">
            <h2 className="text-base font-bold">Allocation and scenarios</h2>
            <div className="mt-3 grid gap-5 text-xs sm:grid-cols-2">
              <div>
                <h3 className="font-semibold">Accumulation allocation</h3>
                <Allocation rows={saved.draft.accumulation} />
              </div>
              <div>
                <h3 className="font-semibold">Income allocation</h3>
                <Allocation rows={saved.draft.income} />
              </div>
            </div>
            {output.scenarios.length ? (
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                {output.scenarios.map((scenario) => (
                  <div key={scenario.id} className="rounded-lg border border-border p-3 text-xs">
                    <p className="capitalize text-muted-foreground">
                      {scenario.id === 'slower'
                        ? 'Lower growth'
                        : scenario.id === 'steady'
                          ? 'Higher contribution'
                          : 'Current plan'}
                    </p>
                    <p className="mt-1 font-semibold tabular-nums">
                      {money(scenario.projectedMinorUnits)}
                    </p>
                    <p className="mt-1 text-muted-foreground">{scenario.growthPercent}% growth</p>
                  </div>
                ))}
              </div>
            ) : null}
          </section>
          {output.annualSchedule?.length ? (
            <section className="mt-8 border-t border-border pt-6">
              <h2 className="text-base font-bold">Annual contribution schedule</h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[30rem] text-left text-[11px]">
                  <thead>
                    <tr className="text-muted-foreground">
                      <th className="py-2">Year</th>
                      <th>Contributions</th>
                      <th>Lump sums</th>
                      <th>Growth</th>
                      <th>Ending capital</th>
                    </tr>
                  </thead>
                  <tbody>
                    {output.annualSchedule.map((row) => (
                      <tr key={row.year} className="border-t border-border">
                        <td className="py-1.5">{row.year}</td>
                        <td>{money(row.contributionsMinorUnits)}</td>
                        <td>{money(row.lumpSumsMinorUnits)}</td>
                        <td>{money(row.growthMinorUnits)}</td>
                        <td className="font-semibold">{money(row.endingBalanceMinorUnits)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
          <section className="mt-8 border-t border-border pt-6 text-xs leading-5 text-muted-foreground">
            <p>
              Illustrative planning figures, not expected or guaranteed returns. Returns vary and
              you can lose money. Not personal investment advice.
            </p>
            <p className="mt-2">
              This is a private copy of the saved plan. It is not a wallet statement or proof of
              future income.
            </p>
          </section>
        </article>
      ) : null}
    </div>
  );
}

function Allocation({ rows }: { rows: Record<string, number> }): React.JSX.Element {
  const entries = Object.entries(rows).filter(([, value]) => value > 0);
  return entries.length ? (
    <dl className="mt-2 space-y-1">
      {entries.map(([category, percent]) => (
        <div key={category} className="flex justify-between gap-2">
          <dt className="capitalize">{category}</dt>
          <dd className="font-semibold tabular-nums">{percent}%</dd>
        </div>
      ))}
    </dl>
  ) : (
    <p className="mt-2 text-muted-foreground">Unconfigured</p>
  );
}

function Row({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
