'use client';

import { useState } from 'react';
import { IconInfoCircle, IconMinus, IconPlus, IconRefresh } from '@tabler/icons-react';
import { formatNaira } from '@/components/ownership/formatters';
import type { PlanOutputs } from '@/lib/services/freedom-plan-service';
import type { WealthPlanConfig } from '@/lib/services/wealth-plan-config-service';
import type { PlannerDraft } from '../planner-model';
import { mixCategories, rebalanceMix, splitBudget } from './wealth-plan-model';
import { WealthChart } from './wealth-chart';
import { ScenarioCheck } from './scenario-check';
import { ExtraContributions } from './extra-contributions';

type Props = {
  draft: PlannerDraft;
  update: (draft: PlannerDraft) => void;
  outputs: PlanOutputs | null;
  currentWealthMinorUnits: number;
  recentWalletEarningsMinorUnits?: number;
  config?: WealthPlanConfig['settings'];
  migratedFromLegacy?: boolean;
};

const money = (minor: number | null | undefined): string =>
  minor == null ? 'Awaiting assumptions' : formatNaira(minor / 100);

function Panel({
  title,
  children,
  id,
}: {
  title: string;
  children: React.ReactNode;
  id?: string;
}): React.JSX.Element {
  return (
    <section
      id={id}
      className="rounded-2xl border border-border bg-background p-5 shadow-sm sm:p-7"
    >
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

export function WealthPlan({
  draft,
  update,
  outputs,
  currentWealthMinorUnits,
  recentWalletEarningsMinorUnits,
  config,
  migratedFromLegacy,
}: Props): React.JSX.Element {
  const [advanced, setAdvanced] = useState(false);
  const v3 = draft.v3!;
  const budgetMinor =
    outputs?.plannedMonthlyMinorUnits ?? Math.round(Number(draft.monthlyBudget || 0) * 100);
  const split = splitBudget(Math.max(0, budgetMinor), draft.accumulation);
  const target = outputs?.freedomNumberMinorUnits;
  const zeroSpendableRate = v3.annualCashIncomePercent === 0 || v3.cashWithdrawalPercent === 0;
  const progress = outputs?.capitalProgressPercent;
  const annualGrowth = outputs?.v3?.estimatedAnnualGrowthPercent;
  const mixTotal = mixCategories.reduce((sum, item) => sum + (draft.accumulation[item.id] ?? 0), 0);
  const contributionStep = config?.contributionStep ?? 10000;
  const frequency = v3.contributionFrequency ?? 'monthly';
  const frequencyRatio = frequency === 'daily' ? 12 / 365 : frequency === 'weekly' ? 12 / 52 : 1;
  const frequencyBudget = Math.round(Number(draft.monthlyBudget || 0) * frequencyRatio * 100) / 100;
  const displayedCategories = config
    ? config.categories
        .filter((item) => item.enabled || (draft.accumulation[item.id] ?? 0) > 0)
        .map((item) => ({
          ...mixCategories.find((category) => category.id === item.id)!,
          label: item.displayName,
        }))
    : [...mixCategories];

  function changeMix(id: string, value: number): void {
    update({ ...draft, accumulation: rebalanceMix(draft.accumulation, id, value) });
  }

  function changeRate(id: string, value: string): void {
    update({
      ...draft,
      v3: {
        ...v3,
        annualReturns: { ...v3.annualReturns, [id]: value === '' ? null : Number(value) },
      },
    });
  }

  return (
    <div className="flex flex-col gap-5">
      {migratedFromLegacy ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-950">
          Your earlier goal, budget, timeline and allocation were brought forward. The old monthly
          yield remains in your saved history; enter an annual cash income assumption only if you
          want a new target estimate.
        </p>
      ) : null}
      <Panel title="1. My destination">
        <p className="mt-1 text-sm text-muted-foreground">
          The monthly income I want, and the capital it could require.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Metric
            label="Monthly passive income goal"
            value={formatNaira(Number(draft.monthlyGoal || 0))}
          />
          <Metric
            label="How much wealth I need"
            value={
              target == null && zeroSpendableRate
                ? 'No finite target at 0% cash income'
                : money(target)
            }
          />
        </div>
        {target ? (
          <p className="mt-4 text-xs text-muted-foreground">
            This target assumes a future income-producing portfolio earns{' '}
            {v3.annualCashIncomePercent}% annual cash income, with {v3.cashWithdrawalPercent}%
            received. It is separate from wealth-building growth.
          </p>
        ) : null}
      </Panel>
      <Panel title="2. Where I am today">
        <p className="mt-1 text-sm text-muted-foreground">
          My verified Playtives capital and self-reported outside investments.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Metric label="My current wealth" value={money(currentWealthMinorUnits)} />
          <Metric label="Outside Playtives · self reported" value={money(v3.externalMinorUnits)} />
        </div>
        {target ? (
          <>
            <div className="mt-5 flex justify-between text-xs">
              <span>Capital progress</span>
              <span>{progress?.toFixed(1) ?? '0'}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-brand/10">
              <div
                className="h-full rounded-full bg-brand"
                style={{ width: `${progress ?? 0}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Capital progress compares current wealth with the target. It does not measure income
              already earned.
            </p>
          </>
        ) : (
          <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
            <IconInfoCircle size={15} className="mt-0.5 shrink-0" />{' '}
            {zeroSpendableRate
              ? 'A portfolio with no spendable cash income cannot meet a positive monthly income goal.'
              : 'Required wealth appears when an approved annual cash income assumption is available, or when you enter your own illustration in Advanced settings.'}
          </p>
        )}
        <div className="mt-5 border-t border-border pt-4">
          <p className="text-xs text-muted-foreground">
            Credited monthly distributions · last 30 days
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums">
            {recentWalletEarningsMinorUnits == null
              ? 'Unavailable'
              : money(recentWalletEarningsMinorUnits)}
          </p>
          {recentWalletEarningsMinorUnits != null && Number(draft.monthlyGoal) > 0 ? (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-brand/10">
              <div
                className="h-full rounded-full bg-brand/70"
                style={{
                  width: `${Math.min(100, (recentWalletEarningsMinorUnits / (Number(draft.monthlyGoal) * 100)) * 100)}%`,
                }}
              />
            </div>
          ) : null}
          <p className="mt-2 text-xs text-muted-foreground">
            Shown separately from capital progress. Excludes principal, rollovers, maturity profit
            and investments outside Playtives.
          </p>
        </div>
      </Panel>

      <div className="order-3">
        <Panel title="3. My commitment">
          <div className="mt-4 inline-flex rounded-xl bg-muted/50 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => update({ ...draft, mode: 'budget' })}
              className={`rounded-lg px-4 py-2 ${draft.mode === 'budget' ? 'bg-brand text-white' : ''}`}
            >
              Set my budget
            </button>
            <button
              type="button"
              onClick={() => update({ ...draft, mode: 'timeline' })}
              className={`rounded-lg px-4 py-2 ${draft.mode === 'timeline' ? 'bg-brand text-white' : ''}`}
            >
              Set my timeline
            </button>
          </div>
          {draft.mode === 'budget' ? (
            <div className="mt-5">
              <div className="flex flex-wrap gap-2" aria-label="Investment budget frequency">
                {(['daily', 'weekly', 'monthly'] as const).map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={frequency === item}
                    onClick={() => update({ ...draft, v3: { ...v3, contributionFrequency: item } })}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold capitalize ${frequency === item ? 'border-brand bg-brand/10 text-brand' : 'border-border'}`}
                  >
                    {item}
                  </button>
                ))}
              </div>
              <label htmlFor="monthly-budget" className="mt-4 block text-xs font-semibold">
                {frequency[0].toUpperCase() + frequency.slice(1)} investment budget
              </label>
              <div className="mt-2 flex max-w-sm items-center gap-2">
                <button
                  type="button"
                  aria-label={`Decrease budget by ${formatNaira(contributionStep)}`}
                  onClick={() =>
                    update({
                      ...draft,
                      monthlyBudget: String(
                        Math.max(0, Number(draft.monthlyBudget || 0) - contributionStep),
                      ),
                    })
                  }
                  className="grid size-11 shrink-0 place-items-center rounded-xl border border-border"
                >
                  <IconMinus size={17} />
                </button>
                <div className="flex h-11 min-w-0 flex-1 items-center rounded-xl border border-border px-3">
                  <span>₦</span>
                  <input
                    id="monthly-budget"
                    type="number"
                    min="0"
                    value={frequencyBudget}
                    onChange={(event) =>
                      update({
                        ...draft,
                        monthlyBudget: String(
                          Math.round((Number(event.target.value || 0) / frequencyRatio) * 100) /
                            100,
                        ),
                      })
                    }
                    className="w-full bg-transparent px-2 text-sm font-semibold outline-none"
                  />
                </div>
                <button
                  type="button"
                  aria-label={`Increase budget by ${formatNaira(contributionStep)}`}
                  onClick={() =>
                    update({
                      ...draft,
                      monthlyBudget: String(Number(draft.monthlyBudget || 0) + contributionStep),
                    })
                  }
                  className="grid size-11 shrink-0 place-items-center rounded-xl border border-border"
                >
                  <IconPlus size={17} />
                </button>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Daily {money(Math.round((budgetMinor * 12) / 365))} · Weekly{' '}
                {money(Math.round((budgetMinor * 12) / 52))} · Monthly {money(budgetMinor)}. Budget
                equivalents only; the projection uses monthly contributions.
              </p>
            </div>
          ) : (
            <div className="mt-5">
              <label htmlFor="target-years" className="text-xs font-semibold">
                Target timeline in years
              </label>
              <input
                id="target-years"
                type="number"
                min="1"
                max={config?.maxYears ?? 50}
                value={draft.years}
                onChange={(event) => update({ ...draft, years: event.target.value })}
                className="mt-2 block h-11 w-32 rounded-xl border border-border bg-transparent px-3 text-sm font-semibold"
              />
              <p className="mt-3 text-xs text-muted-foreground">
                Estimated monthly contribution: {money(outputs?.requiredMonthlyMinorUnits)}
              </p>
            </div>
          )}
          <div className="mt-5 rounded-xl bg-brand/5 p-4">
            <p className="text-xs text-muted-foreground">When could I achieve my Wealth Goal?</p>
            <p className="mt-1 text-lg font-bold">
              {outputs?.arrivalMonths == null
                ? 'Awaiting assumptions or beyond the planning horizon'
                : outputs.arrivalMonths === 0
                  ? 'Capital target reached'
                  : `${Math.floor(outputs.arrivalMonths / 12)} years, ${outputs.arrivalMonths % 12} months`}
            </p>
          </div>
        </Panel>
      </div>

      <div className="order-6">
        <Panel title="5. My wealth journey">
          {outputs?.annualSchedule?.length ? (
            <>
              <WealthChart
                schedule={outputs.annualSchedule.slice(
                  0,
                  outputs.arrivalMonths == null
                    ? 20
                    : Math.max(1, Math.ceil(outputs.arrivalMonths / 12)),
                )}
                startingMinorUnits={currentWealthMinorUnits}
              />
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {outputs.annualSchedule
                  .slice(
                    0,
                    outputs.arrivalMonths == null
                      ? 20
                      : Math.max(1, Math.ceil(outputs.arrivalMonths / 12)),
                  )
                  .map((row) => {
                    const year = row.year;
                    const invested =
                      currentWealthMinorUnits +
                      outputs.annualSchedule
                        .slice(0, year)
                        .reduce(
                          (sum, item) =>
                            sum + item.contributionsMinorUnits + item.lumpSumsMinorUnits,
                          0,
                        );
                    return (
                      <div key={year} className="min-w-0 rounded-xl bg-muted/30 p-3">
                        <p className="text-xs text-muted-foreground">
                          In {year} {year === 1 ? 'year' : 'years'}
                        </p>
                        <p className="mt-1 break-words text-base font-bold tabular-nums">
                          {money(row?.endingBalanceMinorUnits)}
                        </p>
                        <p className="mt-1 break-words text-xs text-muted-foreground">
                          Capital + contributions: {money(invested)}
                        </p>
                        <p className="break-words text-xs text-muted-foreground">
                          Illustrative growth:{' '}
                          {money((row?.endingBalanceMinorUnits ?? 0) - invested)}
                        </p>
                      </div>
                    );
                  })}
              </div>
            </>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              Growth projections will appear after annual return assumptions are entered for the
              selected investments.
            </p>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Illustration assumes monthly rebalancing, reinvestment while building wealth,
            end-of-month contributions, and contributions continuing through each year shown.
          </p>
        </Panel>
      </div>

      <div className="order-5">
        <Panel id="investment-mix" title="4. How I will invest">
          <p className="mt-1 text-sm text-muted-foreground">
            How I plan to invest each month. These choices do not move money.
          </p>
          <p className="mt-4 text-xs text-muted-foreground">
            Estimated annual wealth-building return
          </p>
          <p className="mt-1 break-words text-2xl font-bold tabular-nums text-brand">
            {annualGrowth == null ? 'Awaiting assumptions' : `${annualGrowth.toFixed(2)}%`}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Growth depends on the return assumptions below. Spendable cash income is separate.
          </p>
          <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-muted">
            {displayedCategories.map((item, index) => (
              <div
                key={item.id}
                style={{
                  width: `${draft.accumulation[item.id] ?? 0}%`,
                  backgroundColor: ['#247b5b', '#51a678', '#a6c77b', '#e0bb62', '#7caeb2'][index],
                }}
              />
            ))}
          </div>
          <div className="mt-5 divide-y divide-border">
            {displayedCategories
              .filter((item) => item.id !== 'savings' || (draft.accumulation.savings ?? 0) > 0)
              .map((item) => (
                <div
                  key={item.id}
                  className="grid items-center gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
                >
                  <div>
                    <p className="text-sm font-semibold">
                      {item.label}{' '}
                      {item.external ? (
                        <span className="text-xs font-normal text-muted-foreground">
                          · outside Playtives
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {money(split[item.id])} per month
                    </p>
                  </div>
                  <div className="flex items-center gap-1 sm:order-3">
                    <button
                      type="button"
                      aria-label={`Reduce ${item.label} allocation`}
                      onClick={() => changeMix(item.id, (draft.accumulation[item.id] ?? 0) - 1)}
                      className="grid size-8 place-items-center rounded-lg border border-border"
                    >
                      <IconMinus size={14} />
                    </button>
                    <input
                      aria-label={`${item.label} allocation percent`}
                      type="number"
                      min="0"
                      max="100"
                      value={draft.accumulation[item.id] ?? 0}
                      onChange={(event) => changeMix(item.id, Number(event.target.value))}
                      className="h-8 w-14 rounded-lg border border-border bg-transparent text-center text-xs font-semibold"
                    />
                    <span className="text-xs">%</span>
                    <button
                      type="button"
                      aria-label={`Increase ${item.label} allocation`}
                      onClick={() => changeMix(item.id, (draft.accumulation[item.id] ?? 0) + 1)}
                      className="grid size-8 place-items-center rounded-lg border border-border"
                    >
                      <IconPlus size={14} />
                    </button>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground sm:order-2">
                    Annual return{' '}
                    <input
                      aria-label={`${item.label} estimated annual return percent`}
                      type="number"
                      min="-99"
                      max="50"
                      step="0.01"
                      placeholder="Unset"
                      value={v3.annualReturns[item.id] ?? ''}
                      onChange={(event) => changeRate(item.id, event.target.value)}
                      className="h-9 w-20 rounded-lg border border-border bg-transparent px-2 text-xs"
                    />
                    %
                  </label>
                  {v3.annualReturns[item.id] != null &&
                  v3.annualReturns[item.id]! > (config?.warningReturnPercent ?? 25) ? (
                    <p className="text-xs text-amber-800 sm:col-span-3">
                      Elevated return assumption. This is speculative and may not be achieved.
                    </p>
                  ) : null}
                </div>
              ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-semibold">Total allocation: {mixTotal}%</span>
            <div className="flex gap-3">
              {(draft.accumulation.savings ?? 0) === 0 &&
              (config?.categories.find((item) => item.id === 'savings')?.enabled ?? true) ? (
                <button
                  type="button"
                  onClick={() => changeMix('savings', 10)}
                  className="font-semibold text-brand"
                >
                  + Add Savings & Fixed Income
                </button>
              ) : null}
              <button
                type="button"
                onClick={() =>
                  update({
                    ...draft,
                    accumulation: config
                      ? Object.fromEntries(
                          config.categories
                            .filter((item) => item.defaultAllocation > 0)
                            .map((item) => [item.id, item.defaultAllocation]),
                        )
                      : { funding: 25, ownership: 25, stocks: 25, collective: 25 },
                  })
                }
                className="inline-flex items-center gap-1 font-semibold text-brand"
              >
                <IconRefresh size={14} /> Reset mix
              </button>
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Changing an allocation rebalances the other active categories. Categories set to zero
            stay at zero. Return inputs are your own illustrations until approved rates are
            configured.
          </p>
        </Panel>
      </div>

      <div className="order-7">
        <Panel title="Advanced settings">
          <button
            type="button"
            aria-expanded={advanced}
            onClick={() => setAdvanced(!advanced)}
            className="mt-3 text-sm font-semibold text-brand"
          >
            {advanced ? 'Hide settings ↑' : 'Show settings ↓'}
          </button>
          {advanced ? (
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <label className="block text-xs font-semibold">
                Annual cash income assumption (%)
                <input
                  type="number"
                  min="0"
                  max="50"
                  step="0.01"
                  placeholder="Unset"
                  value={v3.annualCashIncomePercent ?? ''}
                  onChange={(event) =>
                    update({
                      ...draft,
                      v3: {
                        ...v3,
                        annualCashIncomePercent:
                          event.target.value === '' ? null : Number(event.target.value),
                      },
                    })
                  }
                  className="mt-2 h-11 w-full rounded-xl border border-border bg-transparent px-3 text-sm"
                />
                <span className="mt-1 block font-normal text-muted-foreground">
                  Cash available for distribution, distinct from capital growth.
                </span>
              </label>
              <label className="block text-xs font-semibold">
                Cash earnings to receive (%)
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={v3.cashWithdrawalPercent}
                  onChange={(event) =>
                    update({
                      ...draft,
                      v3: { ...v3, cashWithdrawalPercent: Number(event.target.value) },
                    })
                  }
                  className="mt-2 h-11 w-full rounded-xl border border-border bg-transparent px-3 text-sm"
                />
                <span className="mt-1 block font-normal text-muted-foreground">
                  The rest is assumed reinvested in this illustration.
                </span>
              </label>
              <label className="block text-xs font-semibold">
                Annual contribution increase (%)
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={draft.annualIncreasePercent}
                  onChange={(event) =>
                    update({ ...draft, annualIncreasePercent: event.target.value })
                  }
                  className="mt-2 h-11 w-full rounded-xl border border-border bg-transparent px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold">
                One-time starting contribution (₦)
                <input
                  type="number"
                  min="0"
                  value={draft.lumpSum}
                  onChange={(event) => update({ ...draft, lumpSum: event.target.value })}
                  className="mt-2 h-11 w-full rounded-xl border border-border bg-transparent px-3 text-sm"
                />
              </label>
              <div className="sm:col-span-2">
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={draft.inflationChoice === 'include'}
                    onChange={(event) =>
                      update({
                        ...draft,
                        inflationChoice: event.target.checked ? 'include' : 'exclude',
                        inflationPercent: event.target.checked
                          ? draft.inflationPercent || '0'
                          : '0',
                      })
                    }
                  />{' '}
                  Adjust my future wealth target for inflation
                </label>
                {draft.inflationChoice === 'include' ? (
                  <label className="mt-3 block max-w-xs text-xs font-semibold">
                    Annual inflation illustration (%)
                    <input
                      type="number"
                      min="-99"
                      max="50"
                      step="0.01"
                      value={draft.inflationPercent}
                      onChange={(event) =>
                        update({ ...draft, inflationPercent: event.target.value })
                      }
                      className="mt-2 h-11 w-full rounded-xl border border-border bg-transparent px-3 text-sm"
                    />
                  </label>
                ) : null}
                <p className="mt-2 text-xs text-muted-foreground">
                  Today&apos;s target: {money(target)} ·{' '}
                  {draft.inflationChoice === 'include'
                    ? `Future target after ${draft.years} years: ${money(outputs?.futureFreedomNumberMinorUnits)}`
                    : 'Projections are nominal; future purchasing power may differ.'}
                </p>
              </div>
              <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground sm:col-span-2">
                <IconInfoCircle size={15} className="mt-0.5 shrink-0" /> Required wealth = annual
                income goal ÷ (annual cash income rate × share received). Growth return does not
                automatically count as spendable income.
              </p>
              <ScenarioCheck draft={draft} baseline={outputs} />
              <ExtraContributions draft={draft} update={update} />
            </div>
          ) : null}
        </Panel>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <div className="min-w-0 rounded-xl bg-muted/30 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 break-words text-lg font-bold tabular-nums">{value}</p>
    </div>
  );
}
