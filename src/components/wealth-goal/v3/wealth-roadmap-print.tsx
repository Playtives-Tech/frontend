import type { SavedFreedomPlan } from '@/lib/services/freedom-plan-service';
import Image from 'next/image';
import { formatNaira } from '@/components/ownership/formatters';
import { mixCategories, splitBudget } from './wealth-plan-model';

const money = (minor: number | null | undefined) =>
  minor == null ? 'Awaiting assumptions' : formatNaira(minor / 100);

export function WealthRoadmapPrint({ saved }: { saved: SavedFreedomPlan }): React.JSX.Element {
  const output = saved.savedOutputs;
  const monthly = output.plannedMonthlyMinorUnits;
  const split = splitBudget(monthly, saved.draft.accumulation);
  const yearsToShow =
    output.arrivalMonths == null
      ? Math.min(20, output.annualSchedule.length)
      : Math.max(1, Math.ceil(output.arrivalMonths / 12));
  const date = output.arrivalMonths == null ? null : new Date(saved.updatedAt);
  if (date) date.setMonth(date.getMonth() + output.arrivalMonths!);
  const targetDate = date
    ? new Intl.DateTimeFormat('en-NG', { month: 'long', year: 'numeric' }).format(date)
    : 'Awaiting assumptions';
  return (
    <article
      data-freedom-print
      className="mx-auto max-w-3xl rounded-2xl border border-border bg-background p-6 shadow-sm sm:p-10 print:border-0 print:p-0 print:shadow-none"
    >
      <header className="border-b border-border pb-6">
        <Image src="/playtives-logo-dark.png" alt="Playtives" width={160} height={38} className="h-9 w-auto object-contain" />
        <h1 className="mt-2 text-2xl font-bold">My Wealth Plan</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Private financial roadmap · Saved {new Date(saved.updatedAt).toLocaleDateString('en-NG')}{' '}
          · Version {saved.version}
        </p>
      </header>
      <section className="mt-7">
        <h2 className="text-base font-bold">My destination</h2>
        <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <Item label="Monthly passive income goal" value={money(output.goalMinorUnits)} />
          <Item label="Required wealth" value={money(output.freedomNumberMinorUnits)} />
          <Item label="Estimated achievement" value={targetDate} />
        </div>
      </section>
      <section className="mt-7 border-t border-border pt-5">
        <h2 className="text-base font-bold">Where I start</h2>
        <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <Item
            label="Active Playtives capital at save"
            value={money(output.productivePortfolioMinorUnits)}
          />
          <Item
            label="Outside investments · self reported"
            value={money(saved.draft.v3?.externalMinorUnits)}
          />
          <Item
            label="Combined starting wealth"
            value={money(output.v3?.currentWealthMinorUnits)}
          />
        </div>
      </section>
      <section className="mt-7 border-t border-border pt-5">
        <h2 className="text-base font-bold">My investment commitment</h2>
        <div className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
          <Item label="Daily equivalent" value={money(Math.round((monthly * 12) / 365))} />
          <Item label="Weekly equivalent" value={money(Math.round((monthly * 12) / 52))} />
          <Item label="Monthly plan" value={money(monthly)} />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Daily and weekly figures are budgeting equivalents. Projections use end-of-month
          contributions.
        </p>
      </section>
      <section className="mt-7 border-t border-border pt-5">
        <h2 className="text-base font-bold">How I plan to invest</h2>
        <div className="mt-2 divide-y divide-border">
          {mixCategories
            .filter((row) => (saved.draft.accumulation[row.id] ?? 0) > 0)
            .map((row) => (
              <div key={row.id} className="grid grid-cols-2 gap-2 py-2 text-xs sm:grid-cols-4">
                <span className="font-semibold">{row.label}</span>
                <span>{saved.draft.accumulation[row.id]}% allocation</span>
                <span>{money(split[row.id])} monthly</span>
                <span>
                  {saved.draft.v3?.annualReturns[row.id] == null
                    ? 'Return unset'
                    : `${saved.draft.v3.annualReturns[row.id]}% annual return`}
                </span>
              </div>
            ))}
        </div>
      </section>
      <section className="mt-7 border-t border-border pt-5">
        <h2 className="text-base font-bold">My annual wealth milestones</h2>
        {output.annualSchedule.length ? (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {output.annualSchedule.slice(0, yearsToShow).map((row) => (
              <div
                key={row.year}
                className="flex break-inside-avoid justify-between gap-3 rounded-lg border border-border p-2 text-xs"
              >
                <span>Year {row.year}</span>
                <strong className="break-all text-right">
                  {money(row.endingBalanceMinorUnits)}
                </strong>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">
            Annual milestones need annual return assumptions for the selected investments.
          </p>
        )}
        {output.arrivalMonths == null ? (
          <p className="mt-2 text-xs text-muted-foreground">
            No estimated achievement date is available yet. Milestones shown are illustrative.
          </p>
        ) : null}
      </section>
      <section className="mt-7 border-t border-border pt-5">
        <h2 className="text-base font-bold">Actions I can take</h2>
        <ul className="mt-3 space-y-2 text-xs">
          <li>□ Every month: invest towards the monthly commitment and review category amounts.</li>
          <li>
            □ Every quarter: compare actual capital and contributions with the plan; adjust if
            needed.
          </li>
          <li>□ Every year: review the next milestone, assumptions and investment mix.</li>
        </ul>
      </section>
      <section className="mt-7 border-t border-border pt-5 text-xs leading-5 text-muted-foreground">
        <h2 className="font-bold text-foreground">Assumptions and risk</h2>
        <p className="mt-2">
          Estimated annual wealth-building return:{' '}
          {output.v3?.estimatedAnnualGrowthPercent == null
            ? 'Unset'
            : `${output.v3.estimatedAnnualGrowthPercent}%`}
          . Annual spendable cash income assumption:{' '}
          {saved.draft.v3?.annualCashIncomePercent == null
            ? 'Unset'
            : `${saved.draft.v3.annualCashIncomePercent}%`}
          . Cash received: {saved.draft.v3?.cashWithdrawalPercent}%.
        </p>
        <p className="mt-2">
          Growth is different from spendable cash income. Projections assume monthly rebalancing,
          reinvestment and continuing contributions. They are illustrative, not guaranteed. Capital
          is at risk. Inflation, fees and taxes may change real outcomes. This plan does not execute
          investments.
        </p>
      </section>
    </article>
  );
}

function Item({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 break-words font-bold tabular-nums">{value}</p>
    </div>
  );
}
