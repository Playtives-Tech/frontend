'use client';

import Link from 'next/link';
import { IconArrowRight, IconPrinter } from '@tabler/icons-react';
import { formatNaira } from '@/components/ownership/formatters';
import type { SavedFreedomPlan } from '@/lib/services/freedom-plan-service';
import type { Portfolio } from '@/lib/services/portfolio-service';
import { mixCategories, splitBudget } from './wealth-plan-model';
import { ShareGoalCard } from './share-goal-card';

const money = (minor: number) => formatNaira(minor / 100);

function targetDate(months: number | null, from: Date): string {
  if (months === null) return 'Awaiting approved assumptions';
  const date = new Date(from);
  date.setMonth(date.getMonth() + months);
  return new Intl.DateTimeFormat('en-NG', { month: 'long', year: 'numeric' }).format(date);
}

function completedMonths(from: Date, until: Date): number {
  const months =
    (until.getFullYear() - from.getFullYear()) * 12 + until.getMonth() - from.getMonth();
  return Math.max(0, months - (until.getDate() < from.getDate() ? 1 : 0));
}

export function SavedWealthTracker({
  saved,
  portfolio,
  name,
  onEdit,
}: {
  saved: SavedFreedomPlan;
  portfolio: Portfolio;
  name: string;
  onEdit: () => void;
}): React.JSX.Element {
  const output = saved.savedOutputs;
  const external = saved.draft.v3?.externalMinorUnits ?? 0;
  const current = portfolio.productivePortfolioMinorUnits + external;
  const monthlyTarget = output.plannedMonthlyMinorUnits;
  const invested = portfolio.investedThisMonthMinorUnits;
  const remaining = invested == null ? null : Math.max(0, monthlyTarget - invested);
  const planned = splitBudget(monthlyTarget, saved.draft.accumulation);
  const actual = portfolio.investedThisMonthByCategoryMinorUnits;
  const verifiedPercent =
    monthlyTarget > 0 && invested != null
      ? Math.min(100, Math.round((invested / monthlyTarget) * 100))
      : 0;
  const elapsedMonths = completedMonths(new Date(saved.updatedAt), new Date());
  const completedYears = Math.min(Math.floor(elapsedMonths / 12), output.annualSchedule.length);
  const projected =
    completedYears === 0
      ? (output.v3?.currentWealthMinorUnits ?? current)
      : (output.annualSchedule[completedYears - 1]?.endingBalanceMinorUnits ?? current);
  const nextMilestone = output.annualSchedule[completedYears];
  const nextAction =
    monthlyTarget <= 0
      ? 'Edit your plan to set a monthly investment commitment.'
      : remaining == null
        ? 'Monthly investment activity is unavailable. Review your Wallet and portfolio.'
        : remaining > 0
          ? `Review how to cover the remaining ${money(remaining)} this month.`
          : 'Monthly commitment met. Review your mix and next milestone.';

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-brand/20 bg-brand/5 p-5 sm:p-7">
        <p className="text-xs font-bold uppercase tracking-widest text-brand">This month</p>
        <h2 className="mt-2 text-xl font-bold">Keep your plan moving</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <Stat label="Investment target" value={money(monthlyTarget)} />
          <Stat
            label="Invested this month"
            value={invested == null ? 'Unavailable' : money(invested)}
          />
          <Stat
            label="Not yet verified"
            value={remaining == null ? 'Unavailable' : money(remaining)}
          />
        </div>
        <div
          role="progressbar"
          aria-label="Verified investment progress this month"
          aria-valuenow={verifiedPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-4 h-2 overflow-hidden rounded-full bg-brand/10"
        >
          <div className="h-full rounded-full bg-brand" style={{ width: `${verifiedPercent}%` }} />
        </div>
        <p className="mt-4 text-sm font-medium">{nextAction}</p>
        <Link
          href="/discover"
          className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"
        >
          Explore opportunities <IconArrowRight size={16} />
        </Link>
        <p className="mt-2 text-xs text-muted-foreground">
          Verified activity counts eligible wallet-funded Playtives purchases and Collective
          contributions. Outside investments are unverified here, so the remaining amount may
          include investments you made elsewhere.
        </p>
      </section>

      <section className="rounded-2xl border border-border bg-background p-5 sm:p-7">
        <h2 className="text-lg font-bold">My investment mix this month</h2>
        <div className="mt-3 divide-y divide-border">
          {mixCategories
            .filter((category) => (saved.draft.accumulation[category.id] ?? 0) > 0)
            .map((category) => {
              const categoryActual =
                category.id === 'funding' ||
                category.id === 'ownership' ||
                category.id === 'collective'
                  ? actual?.[category.id]
                  : undefined;
              return (
                <div key={category.id} className="py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{category.label}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {categoryActual == null
                        ? `${money(planned[category.id] ?? 0)} planned · not tracked here`
                        : `${money(categoryActual)} of ${money(planned[category.id] ?? 0)}`}
                    </span>
                  </div>
                  {categoryActual != null && (planned[category.id] ?? 0) > 0 ? (
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-brand/10">
                      <div
                        className="h-full rounded-full bg-brand"
                        style={{
                          width: `${Math.min(100, (categoryActual / (planned[category.id] ?? 1)) * 100)}%`,
                        }}
                      />
                    </div>
                  ) : null}
                </div>
              );
            })}
        </div>
        <p className="text-xs text-muted-foreground">
          The mix is a plan, not an automatic investment instruction. External holdings are self
          reported.
        </p>
      </section>

      <section className="rounded-2xl border border-border bg-background p-5 sm:p-7">
        <h2 className="text-lg font-bold">Wealth Goal Progress</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Stat label="Current wealth" value={money(current)} />
          <Stat
            label="Projected wealth at last completed plan year"
            value={
              output.v3?.estimatedAnnualGrowthPercent == null
                ? 'Awaiting assumptions'
                : money(projected)
            }
          />
          <Stat
            label="Next annual milestone"
            value={
              nextMilestone ? money(nextMilestone.endingBalanceMinorUnits) : 'Awaiting assumptions'
            }
          />
          <Stat
            label="Estimated achievement"
            value={targetDate(output.arrivalMonths, new Date(saved.updatedAt))}
          />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Current wealth combines live active Playtives capital with {money(external)} of
          self-reported outside investments. Projection follows the saved plan and does not
          automatically change its assumptions.
        </p>
      </section>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white"
        >
          Edit plan <IconArrowRight size={16} />
        </button>
        <Link
          href="/financial-freedom/print"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold"
        >
          <IconPrinter size={16} /> Download plan
        </Link>
        <ShareGoalCard
          name={name}
          goalMinorUnits={output.goalMinorUnits}
          targetMinorUnits={output.freedomNumberMinorUnits}
        />
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <div className="min-w-0 rounded-xl bg-muted/30 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 break-words text-lg font-bold tabular-nums">{value}</p>
    </div>
  );
}
