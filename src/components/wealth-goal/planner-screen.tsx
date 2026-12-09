'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  IconArrowLeft,
  IconArrowRight,
  IconChartPie,
  IconCircleCheck,
  IconDownload,
  IconInfoCircle,
  IconPrinter,
  IconTargetArrow,
  IconTrash,
  IconTrendingUp,
} from '@tabler/icons-react';
import { getWealthGoal, saveWealthGoal } from '@/lib/services/wealth-goal-service';
import { getPortfolio } from '@/lib/services/portfolio-service';
import {
  calculateFreedomPlan,
  deleteFreedomPlan,
  getFreedomPlan,
  saveFreedomPlan,
  type PlanOutputs,
} from '@/lib/services/freedom-plan-service';
import { useAuthStore } from '@/stores/use-auth-store';
import { notify } from '@/lib/notify';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import { formatCompactNairaMinorUnits, formatNaira } from '@/components/ownership/formatters';
import {
  allocationTotal,
  categories,
  emptyDraft,
  expenseFields,
  numberOrZero,
  plannerSteps,
  type PlannerDraft,
} from './planner-model';
import { ExternalHoldings } from './external-holdings';

const naira = (value: number): string => (Number.isFinite(value) ? formatNaira(value) : '—');
const compact = (value: number): string =>
  Number.isFinite(value) ? formatCompactNairaMinorUnits(value * 100) : '—';
const riskText =
  'Illustrative planning figures, not expected or guaranteed returns. Returns vary and you can lose money. Not personal investment advice.';

function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}): React.JSX.Element {
  return (
    <section
      className={`rounded-2xl border border-border bg-background p-5 shadow-sm sm:p-7 ${className}`}
    >
      {children}
    </section>
  );
}
function LabelValue({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}): React.JSX.Element {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-muted/25 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 break-words text-lg font-bold tabular-nums sm:text-xl" title={value}>
        {value}
      </p>
      {detail ? <p className="mt-1 text-xs text-muted-foreground">{detail}</p> : null}
    </div>
  );
}
function NumberField({
  label,
  value,
  onChange,
  suffix,
  min = 0,
  max,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  suffix?: string;
  min?: number;
  max?: number;
  hint?: string;
}): React.JSX.Element {
  return (
    <label className="block min-w-0 text-xs font-semibold">
      <span>{label}</span>
      <div className="mt-2 flex h-12 items-center rounded-xl border border-border px-3 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15">
        <input
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step="any"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="w-full min-w-0 bg-transparent text-sm font-semibold tabular-nums outline-none"
        />
        <span className="ml-2 shrink-0 text-xs text-muted-foreground">{suffix}</span>
      </div>
      {hint ? (
        <span className="mt-1 block text-[11px] font-normal text-muted-foreground">{hint}</span>
      ) : null}
    </label>
  );
}
function Notice({
  children,
  tone = 'neutral',
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'risk';
}): React.JSX.Element {
  return (
    <div
      className={`flex gap-2 rounded-xl border p-3.5 text-xs leading-5 ${tone === 'risk' ? 'border-amber-300 bg-amber-50 text-amber-950' : 'border-brand/15 bg-brand/5 text-muted-foreground'}`}
    >
      <IconInfoCircle className="mt-0.5 size-4 shrink-0" stroke={1.8} />
      <p>{children}</p>
    </div>
  );
}

export function PlannerScreen({ step }: { step: string }): React.JSX.Element {
  const router = useRouter();
  const queryClient = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  const goalQuery = useQuery({ queryKey: ['wealth-goal'], queryFn: getWealthGoal });
  const planQuery = useQuery({ queryKey: ['freedom-plan'], queryFn: getFreedomPlan });
  const portfolioQuery = useQuery({ queryKey: ['portfolio'], queryFn: getPortfolio });
  const [draft, setDraft] = useState<PlannerDraft>(emptyDraft);
  const [modifiedAt, setModifiedAt] = useState(0);
  const [calculated, setCalculated] = useState<PlanOutputs | null>(null);
  const [calculationError, setCalculationError] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState('');
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [mixPhase, setMixPhase] = useState<'accumulation' | 'income'>('accumulation');
  const index = plannerSteps.findIndex((item) => item.slug === step);
  const current = plannerSteps[index];
  const storageKey = userId ? `playtives-freedom-planner-draft:${userId}` : null;

  useEffect(() => {
    if (!storageKey) return;
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as {
          draft?: Partial<PlannerDraft>;
          updatedAt?: number;
        } & Partial<PlannerDraft>;
        setDraft({ ...emptyDraft, ...(parsed.draft ?? parsed) });
        setModifiedAt(parsed.updatedAt ?? 0);
      }
    } catch {
      /* Ignore malformed local draft. */
    }
    setHydrated(true);
  }, [storageKey]);
  useEffect(() => {
    if (!hydrated || !storageKey) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({ draft, updatedAt: modifiedAt }));
    } catch {
      /* Account copy remains available when browser storage is unavailable. */
    }
  }, [draft, hydrated, modifiedAt, storageKey]);
  useEffect(() => {
    const plan = planQuery.data;
    if (!plan || !hydrated || new Date(plan.updatedAt).getTime() < modifiedAt) return;
    setDraft({ ...emptyDraft, ...plan.draft });
    setModifiedAt(new Date(plan.updatedAt).getTime());
    setCalculated(plan.outputs);
  }, [planQuery.data, hydrated, modifiedAt]);
  useEffect(() => {
    if (!goalQuery.data?.monthlyTargetMinorUnits || !hydrated) return;
    setDraft((value) =>
      value.monthlyGoal
        ? value
        : { ...value, monthlyGoal: String(goalQuery.data!.monthlyTargetMinorUnits! / 100) },
    );
  }, [goalQuery.data, hydrated]);
  useEffect(() => {
    if (!hydrated || numberOrZero(draft.monthlyGoal) < 1) return;
    let cancelled = false;
    setCalculated(null);
    setCalculationError('');
    const timer = window.setTimeout(() => {
      void calculateFreedomPlan(draft)
        .then((result) => {
          if (!cancelled) setCalculated(result);
        })
        .catch((error: unknown) => {
          if (!cancelled)
            setCalculationError(error instanceof Error ? error.message : 'Calculation unavailable');
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [draft, hydrated]);

  function change<K extends keyof PlannerDraft>(key: K, value: PlannerDraft[K]): void {
    setDraft((previous) => ({ ...previous, [key]: value }));
    setModifiedAt(Date.now());
    setMessage('');
  }
  function setAllocation(phase: 'accumulation' | 'income', id: string, value: number): void {
    change(phase, { ...draft[phase], [id]: value });
  }
  async function persistGoal(): Promise<boolean> {
    const monthly = numberOrZero(draft.monthlyGoal);
    if (monthly < 1 || !Number.isSafeInteger(Math.round(monthly * 100))) {
      setMessage('Enter a valid monthly goal of at least ₦1.');
      return false;
    }
    if (goalQuery.data?.monthlyTargetMinorUnits === Math.round(monthly * 100)) return true;
    try {
      const saved = await saveWealthGoal(Math.round(monthly * 100));
      queryClient.setQueryData(['wealth-goal'], saved);
      await queryClient.invalidateQueries({ queryKey: ['portfolio'] });
      return true;
    } catch {
      return false;
    }
  }
  async function saveCurrentPlan(status: 'DRAFT' | 'ACTIVE'): Promise<boolean> {
    setSaving(true);
    try {
      const saved = await saveFreedomPlan(draft, planQuery.data?.version ?? 0, status);
      queryClient.setQueryData(['freedom-plan'], saved);
      setCalculated(saved.outputs);
      setModifiedAt(new Date(saved.updatedAt).getTime());
      const synced = await persistGoal();
      setMessage(synced ? '' : 'Plan saved. The older goal display could not sync yet.');
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Plan could not be saved.');
      void planQuery.refetch();
      return false;
    } finally {
      setSaving(false);
    }
  }
  async function deleteGoal(): Promise<void> {
    setDeleting(true);
    try {
      const result = await deleteFreedomPlan();
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ['freedom-plan'] }),
        queryClient.cancelQueries({ queryKey: ['wealth-goal'] }),
      ]);
      queryClient.setQueryData(['freedom-plan'], null);
      queryClient.setQueryData(['wealth-goal'], result.wealthGoal);
      if (storageKey) {
        try {
          window.localStorage.removeItem(storageKey);
        } catch {
          /* The account copy has already been cleared. */
        }
      }
      setDraft({ ...emptyDraft });
      setModifiedAt(0);
      setCalculated(null);
      setCalculationError('');
      setMessage('');
      setDeleteOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['portfolio'] });
      notify.success('Goal deleted. You can start again.');
      router.replace('/financial-freedom/define');
    } catch (error) {
      notify.error(error instanceof Error ? error.message : 'Goal could not be deleted.');
    } finally {
      setDeleting(false);
    }
  }
  async function advance(): Promise<void> {
    if (index === 3 && draft.inflationChoice === 'unselected') {
      setMessage('Choose whether to include inflation before continuing.');
      return;
    }
    if (
      index === 3 &&
      (Number(draft.growthPercent) < -99 ||
        Number(draft.growthPercent) > 50 ||
        (draft.inflationChoice === 'include' &&
          (draft.inflationPercent === '' ||
            Number(draft.inflationPercent) < -99 ||
            Number(draft.inflationPercent) > 50)))
    ) {
      setMessage('Check the growth and inflation rates before continuing.');
      return;
    }
    if (
      index === 4 &&
      ((allocationTotal(draft.accumulation) !== 0 && allocationTotal(draft.accumulation) !== 100) ||
        (allocationTotal(draft.income) !== 0 && allocationTotal(draft.income) !== 100) ||
        [...Object.values(draft.accumulation), ...Object.values(draft.income)].some(
          (value) => value % 5 !== 0,
        ))
    ) {
      setMessage('Each configured allocation must total 100% in 5% increments.');
      return;
    }
    if (!(await saveCurrentPlan(index >= 6 ? 'ACTIVE' : 'DRAFT'))) return;
    if (index < plannerSteps.length - 1)
      router.push(`/financial-freedom/${plannerSteps[index === 0 ? 2 : index + 1].slug}`);
  }

  const goal = numberOrZero(draft.monthlyGoal);
  const yieldPercent = Number(draft.yieldPercent);
  const validYield = Number.isFinite(yieldPercent) && yieldPercent >= 0 && yieldPercent <= 2;
  const target =
    calculated?.freedomNumberMinorUnits == null ? null : calculated.freedomNumberMinorUnits / 100;
  const years = Math.min(50, Math.max(1, Math.round(numberOrZero(draft.years) || 15)));
  const growth = Math.min(50, Math.max(-99, Number(draft.growthPercent) || 0));
  const inflation =
    draft.inflationChoice === 'include'
      ? Math.min(50, Math.max(-99, numberOrZero(draft.inflationPercent)))
      : 0;
  const starting =
    (calculated?.productivePortfolioMinorUnits ??
      portfolioQuery.data?.productivePortfolioMinorUnits ??
      0) / 100;
  const monthlyBudget = numberOrZero(draft.monthlyBudget);
  const required =
    calculated?.requiredMonthlyMinorUnits == null
      ? null
      : calculated.requiredMonthlyMinorUnits / 100;
  const monthly = calculated
    ? calculated.plannedMonthlyMinorUnits / 100
    : draft.mode === 'budget'
      ? monthlyBudget
      : 0;
  const arrival = calculated?.arrivalMonths ?? null;
  const futureTarget =
    calculated?.futureFreedomNumberMinorUnits == null
      ? null
      : calculated.futureFreedomNumberMinorUnits / 100;
  const progress = calculated?.capitalProgressPercent ?? null;
  const expenses = expenseFields.reduce((sum, [key]) => sum + numberOrZero(draft.expenses[key]), 0);
  const essential = expenseFields
    .filter(([key]) => key !== 'leisure')
    .reduce((sum, [key]) => sum + numberOrZero(draft.expenses[key]), 0);
  const scenarios = (calculated?.scenarios ?? []).map((scenario) => ({
    id: scenario.id,
    label:
      scenario.id === 'base'
        ? 'Current plan'
        : scenario.id === 'slower'
          ? 'Lower growth'
          : 'Higher contribution',
    growth: scenario.growthPercent,
    contribution: scenario.contributionMinorUnits / 100,
    projected: scenario.projectedMinorUnits / 100,
  }));

  if (!current) return <div />;
  return (
    <div className="app-background min-h-dvh px-4 pb-28 pt-5 text-foreground sm:px-7 lg:px-9 lg:pb-12 lg:pt-9">
      <div className="mx-auto max-w-5xl">
        <div className="sticky top-0 z-20 -mx-4 mb-6 border-b border-border bg-background/95 px-4 pb-4 pt-2 shadow-sm backdrop-blur sm:mx-0 sm:rounded-b-2xl sm:border-x sm:px-5 lg:top-4 lg:rounded-2xl lg:border lg:pt-4">
          <Link
            href="/"
            className="inline-flex min-h-9 items-center gap-2 text-xs font-semibold text-brand hover:underline"
          >
            <IconArrowLeft className="size-4" /> Home
          </Link>
          <header className="mt-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] font-bold uppercase tracking-[.16em] text-brand">
                Financial Freedom Planner
              </p>
              <span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">
                {index + 1} of 12
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{current.title}</h1>
            <div className="mt-4 flex gap-1" aria-label={`Step ${index + 1} of 12`}>
              {plannerSteps.map((item, position) => (
                <span
                  key={item.slug}
                  aria-label={`Step ${position + 1}: ${item.title}`}
                  aria-current={position === index ? 'step' : undefined}
                  className={`h-1.5 min-w-0 flex-1 rounded-full transition ${position <= index ? 'bg-brand' : 'bg-brand/15'}`}
                />
              ))}
            </div>
          </header>
        </div>
        {!hydrated || (goalQuery.isPending && planQuery.isPending) ? (
          <Card>
            <p className="text-sm text-muted-foreground">Loading your planner…</p>
          </Card>
        ) : goalQuery.isError && planQuery.isError ? (
          <Card>
            <p className="text-sm">
              Your goal is unavailable.{' '}
              <button
                type="button"
                className="font-semibold text-brand underline"
                onClick={() => void goalQuery.refetch()}
              >
                Try again
              </button>
            </p>
          </Card>
        ) : (
          <>
            {step === 'define' ? (
              <Card>
                <div className="max-w-2xl">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h2 className="text-lg font-bold">
                      What does financial freedom look like to you?
                    </h2>
                    {planQuery.data ||
                    goalQuery.data?.monthlyTargetMinorUnits ||
                    draft.monthlyGoal ? (
                      <button
                        type="button"
                        onClick={() => setDeleteOpen(true)}
                        disabled={saving || deleting}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:opacity-50"
                      >
                        <IconTrash className="size-4" stroke={1.8} aria-hidden="true" />
                        Delete goal
                      </button>
                    ) : null}
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    How much would you like to earn monthly from your investments, so you can choose
                    how you spend your time?
                  </p>
                  <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[100000, 500000, 1500000, 5000000].map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={goal === value}
                        onClick={() => change('monthlyGoal', String(value))}
                        className={`min-h-12 rounded-xl border px-2 text-xs font-semibold tabular-nums ${goal === value ? 'border-brand bg-brand/10 text-brand' : 'border-border hover:border-brand/50'}`}
                      >
                        {naira(value)}
                      </button>
                    ))}
                  </div>
                  <div className="mt-5 max-w-sm">
                    <NumberField
                      label="Custom monthly goal"
                      value={draft.monthlyGoal}
                      onChange={(value) => change('monthlyGoal', value)}
                      suffix="NGN"
                      min={1}
                    />
                  </div>
                  <div className="mt-5">
                    <Notice>
                      These are planning choices, not income promises. Your goal can be changed
                      later.
                    </Notice>
                  </div>
                  <Link
                    href="/financial-freedom/expenses"
                    className="mt-4 inline-flex text-xs font-semibold text-brand underline-offset-2 hover:underline"
                  >
                    Estimate from lifestyle expenses (optional)
                  </Link>
                </div>
              </Card>
            ) : null}

            {step === 'expenses' ? (
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">Estimate your monthly needs</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Optional. Use this to compare your income goal with your lifestyle.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpenseOpen((open) => !open)}
                    className="rounded-lg border border-brand/20 px-3 py-2 text-xs font-semibold text-brand"
                  >
                    {expenseOpen ? 'Hide details' : 'Edit expenses'}
                  </button>
                </div>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  <LabelValue label="Essential expenses" value={naira(essential)} />
                  <LabelValue label="Total lifestyle expenses" value={naira(expenses)} />
                </div>
                {expenseOpen ? (
                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    {expenseFields.map(([key, label]) => (
                      <NumberField
                        key={key}
                        label={label}
                        value={draft.expenses[key] ?? ''}
                        onChange={(value) =>
                          change('expenses', { ...draft.expenses, [key]: value })
                        }
                        suffix="NGN / month"
                      />
                    ))}
                  </div>
                ) : null}
                <div className="mt-5">
                  <button
                    type="button"
                    onClick={() => change('monthlyGoal', String(Math.round(expenses)))}
                    disabled={expenses < 1}
                    className="rounded-xl bg-brand px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-40"
                  >
                    Use {naira(expenses)} as my goal
                  </button>
                </div>
              </Card>
            ) : null}

            {step === 'number' ? (
              <div className="space-y-4">
                <Notice tone="risk">{riskText}</Notice>
                <Card>
                  <p className="text-xs font-semibold uppercase tracking-wider text-brand">
                    Income-only illustration
                  </p>
                  <h2 className="mt-2 text-lg font-bold">Your Freedom Number today</h2>
                  <p className="mt-3 break-words text-3xl font-bold tabular-nums text-brand sm:text-4xl">
                    {target ? compact(target) : 'No finite target at 0% yield'}
                  </p>
                  <div className="mt-6 grid gap-3 sm:grid-cols-3">
                    <LabelValue
                      label="Passive Income Goal"
                      value={naira(goal)}
                      detail="per month"
                    />
                    <LabelValue
                      label={
                        calculated?.yieldSource === 'INCOME_MIX'
                          ? 'Blended net cash yield'
                          : 'Net cash yield'
                      }
                      value={
                        calculated
                          ? `${calculated.monthlyYieldPercent.toFixed(2)}%`
                          : validYield
                            ? `${yieldPercent}%`
                            : 'Invalid'
                      }
                      detail="monthly illustration"
                    />
                    <LabelValue
                      label="Simple annual equivalent"
                      value={
                        calculated ? `${calculated.annualSimpleYieldPercent.toFixed(2)}%` : '—'
                      }
                    />
                  </div>
                  <div className="mt-6 max-w-sm">
                    <NumberField
                      label="Edit net monthly cash yield"
                      value={draft.yieldPercent}
                      onChange={(value) => change('yieldPercent', value)}
                      suffix="% / month"
                      max={2}
                      hint="0–2% illustration. Higher yields require separate review."
                    />
                  </div>
                  {!validYield ? (
                    <p role="alert" className="mt-2 text-xs text-red-600">
                      Enter a yield from 0% to 2%.
                    </p>
                  ) : null}
                </Card>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[0.5, 1, 2].map((rate) => (
                    <LabelValue
                      key={rate}
                      label={`${rate}% monthly illustration`}
                      value={
                        calculated?.yieldComparisons.find((item) => item.ratePercent === rate)
                          ? compact(
                              calculated.yieldComparisons.find((item) => item.ratePercent === rate)!
                                .freedomNumberMinorUnits / 100,
                            )
                          : '—'
                      }
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {step === 'journey' ? (
              <div className="space-y-4">
                <Card>
                  <h2 className="text-lg font-bold">Choose how to plan</h2>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {(['timeline', 'budget'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={draft.mode === mode}
                        onClick={() => change('mode', mode)}
                        className={`rounded-xl px-4 py-2 text-xs font-semibold ${draft.mode === mode ? 'bg-brand text-white' : 'border border-border'}`}
                      >
                        {mode === 'timeline' ? 'By timeline' : 'By monthly budget'}
                      </button>
                    ))}
                  </div>
                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    {draft.mode === 'timeline' ? (
                      <NumberField
                        label="Time to build"
                        value={draft.years}
                        onChange={(value) => change('years', value)}
                        suffix="years"
                        min={1}
                        max={50}
                      />
                    ) : (
                      <NumberField
                        label="Affordable monthly contribution"
                        value={draft.monthlyBudget}
                        onChange={(value) => change('monthlyBudget', value)}
                        suffix="NGN"
                      />
                    )}
                    <NumberField
                      label="Annual portfolio growth illustration"
                      value={draft.growthPercent}
                      onChange={(value) => change('growthPercent', value)}
                      suffix="% / year"
                      min={-99}
                      max={50}
                    />
                  </div>
                  <div className="mt-5">
                    <p className="text-xs font-semibold">Include inflation?</p>
                    <div className="mt-2 flex gap-2">
                      {(['include', 'exclude'] as const).map((choice) => (
                        <button
                          key={choice}
                          type="button"
                          aria-pressed={draft.inflationChoice === choice}
                          onClick={() => change('inflationChoice', choice)}
                          className={`rounded-lg px-4 py-2 text-xs font-semibold ${draft.inflationChoice === choice ? 'bg-brand text-white' : 'border border-border'}`}
                        >
                          {choice === 'include' ? 'Yes' : 'No'}
                        </button>
                      ))}
                    </div>
                  </div>
                  {draft.inflationChoice === 'include' ? (
                    <div className="mt-4 max-w-xs">
                      <NumberField
                        label="Annual inflation illustration"
                        value={draft.inflationPercent}
                        onChange={(value) => change('inflationPercent', value)}
                        suffix="% / year"
                        max={50}
                      />
                    </div>
                  ) : null}
                  <details className="mt-6 rounded-xl border border-border p-4">
                    <summary className="cursor-pointer text-xs font-semibold">
                      Advanced contributions
                    </summary>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <NumberField
                        label="Annual contribution increase"
                        value={draft.annualIncreasePercent}
                        onChange={(value) => change('annualIncreasePercent', value)}
                        suffix="%"
                        max={50}
                      />
                      <NumberField
                        label="One-time lump sum at start"
                        value={draft.lumpSum}
                        onChange={(value) => change('lumpSum', value)}
                        suffix="NGN"
                      />
                    </div>
                    <div className="mt-5 space-y-3 border-t border-border pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold">Dated lump sums</p>
                        <button
                          type="button"
                          onClick={() =>
                            change('lumpSums', [
                              ...(draft.lumpSums ?? []),
                              { month: 1, amount: '' },
                            ])
                          }
                          disabled={(draft.lumpSums?.length ?? 0) >= 24}
                          className="text-xs font-semibold text-brand disabled:opacity-40"
                        >
                          Add month
                        </button>
                      </div>
                      {(draft.lumpSums ?? []).map((entry, entryIndex) => (
                        <div
                          key={entryIndex}
                          className="grid grid-cols-[5rem_1fr_auto] items-end gap-2"
                        >
                          <NumberField
                            label="Month"
                            value={String(entry.month)}
                            onChange={(value) =>
                              change(
                                'lumpSums',
                                (draft.lumpSums ?? []).map((row, index) =>
                                  index === entryIndex ? { ...row, month: Number(value) } : row,
                                ),
                              )
                            }
                            min={1}
                            max={600}
                          />
                          <NumberField
                            label="Amount"
                            value={entry.amount}
                            onChange={(value) =>
                              change(
                                'lumpSums',
                                (draft.lumpSums ?? []).map((row, index) =>
                                  index === entryIndex ? { ...row, amount: value } : row,
                                ),
                              )
                            }
                            suffix="NGN"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              change(
                                'lumpSums',
                                (draft.lumpSums ?? []).filter((_, index) => index !== entryIndex),
                              )
                            }
                            className="min-h-12 text-xs font-semibold text-red-700"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold">Missed contribution months</p>
                        <button
                          type="button"
                          onClick={() => change('missedMonths', [...(draft.missedMonths ?? []), 1])}
                          disabled={(draft.missedMonths?.length ?? 0) >= 60}
                          className="text-xs font-semibold text-brand disabled:opacity-40"
                        >
                          Add month
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(draft.missedMonths ?? []).map((month, missedIndex) => (
                          <div key={missedIndex} className="flex items-end gap-2">
                            <div className="w-24">
                              <NumberField
                                label={`Month ${missedIndex + 1}`}
                                value={String(month)}
                                onChange={(value) =>
                                  change(
                                    'missedMonths',
                                    (draft.missedMonths ?? []).map((item, index) =>
                                      index === missedIndex ? Number(value) : item,
                                    ),
                                  )
                                }
                                min={1}
                                max={600}
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                change(
                                  'missedMonths',
                                  (draft.missedMonths ?? []).filter(
                                    (_, index) => index !== missedIndex,
                                  ),
                                )
                              }
                              className="min-h-12 text-xs font-semibold text-red-700"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </details>
                </Card>
                <div className="grid gap-3 sm:grid-cols-3">
                  <LabelValue label="Verified productive capital" value={compact(starting)} />
                  <LabelValue
                    label={
                      draft.mode === 'timeline'
                        ? 'Required monthly contribution'
                        : 'Your monthly budget'
                    }
                    value={
                      required === null && draft.mode === 'timeline'
                        ? 'Set a positive yield'
                        : compact(monthly)
                    }
                  />
                  <LabelValue
                    label="Estimated first target month"
                    value={
                      arrival === null
                        ? 'Not reached within 50 years'
                        : arrival === 0
                          ? 'Capital target met today'
                          : `${arrival} months`
                    }
                  />
                </div>
                <Notice tone="risk">
                  Growth and inflation are editable illustrations. The timeline is not a forecast.
                  Wallet funds are excluded from deployed capital.
                </Notice>
              </div>
            ) : null}

            {step === 'mix' ? (
              <div className="space-y-4">
                <div
                  role="tablist"
                  aria-label="Allocation phase"
                  className="grid grid-cols-2 gap-2 rounded-2xl border border-border bg-background p-1.5 shadow-sm"
                >
                  {(['accumulation', 'income'] as const).map((phase) => (
                    <button
                      key={phase}
                      id={`mix-tab-${phase}`}
                      type="button"
                      role="tab"
                      aria-selected={mixPhase === phase}
                      aria-controls="mix-panel"
                      onClick={() => setMixPhase(phase)}
                      className={`min-h-12 rounded-xl px-3 text-xs font-semibold transition sm:text-sm ${mixPhase === phase ? 'bg-brand text-white' : 'text-muted-foreground hover:bg-brand/5 hover:text-brand'}`}
                    >
                      {phase === 'accumulation' ? 'Accumulation' : 'Income'}
                      <span className="ml-2 tabular-nums opacity-75">
                        {allocationTotal(draft[phase])}%
                      </span>
                    </button>
                  ))}
                </div>
                <div id="mix-panel" role="tabpanel" aria-labelledby={`mix-tab-${mixPhase}`}>
                  <Card>
                    <div className="flex justify-between gap-2">
                      <h3 className="text-base font-bold capitalize">{mixPhase} allocation</h3>
                      <span
                        className={`text-sm font-bold tabular-nums ${allocationTotal(draft[mixPhase]) > 100 ? 'text-red-600' : 'text-brand'}`}
                      >
                        {allocationTotal(draft[mixPhase])}% / 100%
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {mixPhase === 'accumulation'
                        ? 'Choose how you would split new contributions while building capital.'
                        : 'Choose the mix you would use for future spendable income.'}
                    </p>
                    <div className="mt-5 space-y-3">
                      {categories.map((category) => (
                        <div
                          key={category.id}
                          className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-2 last:border-0"
                        >
                          <div>
                            <p className="text-sm font-semibold">{category.name}</p>
                            <p className="text-[11px] text-muted-foreground">{category.kind}</p>
                          </div>
                          <label className="flex items-center gap-2 text-xs">
                            <span className="sr-only">
                              {category.name} {mixPhase} percent
                            </span>
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="5"
                              value={draft[mixPhase][category.id] ?? 0}
                              onChange={(event) =>
                                setAllocation(
                                  mixPhase,
                                  category.id,
                                  Math.max(0, Math.min(100, Number(event.target.value) || 0)),
                                )
                              }
                              className="h-10 w-16 rounded-lg border border-border px-2 text-right font-semibold tabular-nums"
                            />
                            %
                          </label>
                          {mixPhase === 'income' ? (
                            <label className="flex items-center gap-2 text-xs">
                              <span>Net cash yield</span>
                              <input
                                type="number"
                                min="0"
                                max="2"
                                step="0.05"
                                value={draft.incomeYields?.[category.id] ?? ''}
                                onChange={(event) =>
                                  change('incomeYields', {
                                    ...draft.incomeYields,
                                    [category.id]: event.target.value,
                                  })
                                }
                                className="h-10 w-16 rounded-lg border border-border px-2 text-right font-semibold tabular-nums"
                              />
                              %
                            </label>
                          ) : null}
                        </div>
                      ))}
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">
                      {allocationTotal(draft[mixPhase]) === 0
                        ? 'Unconfigured'
                        : allocationTotal(draft[mixPhase]) === 100
                          ? 'Allocation complete'
                          : allocationTotal(draft[mixPhase]) < 100
                            ? `${100 - allocationTotal(draft[mixPhase])}% remaining`
                            : `${allocationTotal(draft[mixPhase]) - 100}% over`}
                    </p>
                  </Card>
                </div>
                {mixPhase === 'income' && allocationTotal(draft.income) === 100 ? (
                  <Card>
                    <h3 className="text-base font-bold">Income phase result</h3>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <LabelValue
                        label="Blended net cash yield"
                        value={
                          calculated
                            ? `${calculated.monthlyYieldPercent.toFixed(2)}%`
                            : 'Calculating…'
                        }
                      />
                      <LabelValue
                        label="Updated Freedom Number"
                        value={target ? compact(target) : 'No finite income-only target'}
                      />
                    </div>
                    {calculated?.incomeBreakdown.length ? (
                      <div className="mt-4 divide-y divide-border">
                        {calculated.incomeBreakdown
                          .filter((row) => row.capitalMinorUnits > 0)
                          .map((row) => (
                            <div
                              key={row.category}
                              className="flex flex-wrap justify-between gap-2 py-2 text-xs"
                            >
                              <span className="capitalize">{row.category}</span>
                              <span className="tabular-nums">
                                {compact(row.capitalMinorUnits / 100)} capital ·{' '}
                                {compact(row.monthlyEquivalentIncomeMinorUnits / 100)} monthly
                                equivalent
                              </span>
                            </div>
                          ))}
                      </div>
                    ) : null}
                  </Card>
                ) : null}
                {mixPhase === 'accumulation' && calculated?.contributionSplit.length ? (
                  <Card>
                    <h3 className="text-base font-bold">Monthly contribution split</h3>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {calculated.contributionSplit
                        .filter((row) => row.monthlyMinorUnits > 0)
                        .map((row) => (
                          <LabelValue
                            key={row.category}
                            label={row.category}
                            value={compact(row.monthlyMinorUnits / 100)}
                          />
                        ))}
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">
                      Planning amounts only; no purchases or transfers occur.
                    </p>
                  </Card>
                ) : null}
                <Notice tone="risk">
                  Allocations are planning targets. They do not buy, rebalance or guarantee income.
                  Locked Collective profit is not spendable until released.
                </Notice>
              </div>
            ) : null}

            {step === 'compare' ? (
              <div className="space-y-4">
                <Card>
                  <h2 className="text-lg font-bold">Compare possible paths</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    These scenarios change growth or contributions, never your risk level
                    automatically.
                  </p>
                </Card>
                <div className="grid gap-3 md:grid-cols-3">
                  {scenarios.map((scenario) => (
                    <div
                      key={scenario.id}
                      className="rounded-2xl border border-border bg-background p-5 text-left"
                    >
                      <span className="text-xs font-bold text-brand">{scenario.label}</span>
                      <p className="mt-4 text-xs text-muted-foreground">
                        Projected portfolio at {years} years
                      </p>
                      <p className="mt-1 break-words text-xl font-bold tabular-nums">
                        {compact(scenario.projected)}
                      </p>
                      <div className="mt-5 grid grid-cols-2 gap-2 text-xs">
                        <div>
                          Growth <strong className="block">{scenario.growth}%</strong>
                        </div>
                        <div>
                          Monthly{' '}
                          <strong className="block">{compact(scenario.contribution)}</strong>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <Notice tone="risk">
                  {riskText} A lower growth scenario can miss the target even with regular
                  contributions.
                </Notice>
              </div>
            ) : null}

            {step === 'wealth-plan' ? (
              <div className="space-y-4">
                <Card>
                  <div className="flex items-center gap-3">
                    <IconTargetArrow className="size-6 text-brand" stroke={1.8} />
                    <h2 className="text-lg font-bold">Your personalised Wealth Plan</h2>
                  </div>
                  <div className="mt-6 grid gap-3 sm:grid-cols-2">
                    <LabelValue label="Passive Income Goal" value={naira(goal)} detail="monthly" />
                    <LabelValue
                      label="Freedom Number today"
                      value={target ? compact(target) : 'No finite target'}
                    />
                    <LabelValue
                      label="Target portfolio at end of timeline"
                      value={futureTarget ? compact(futureTarget) : '—'}
                    />
                    <LabelValue
                      label="Monthly contribution illustration"
                      value={compact(monthly)}
                    />
                  </div>
                  <div className="mt-5 flex flex-wrap gap-2 text-xs text-muted-foreground">
                    <span className="rounded-full bg-muted px-3 py-1">{years} years</span>
                    <span className="rounded-full bg-muted px-3 py-1">
                      {growth}% growth illustration
                    </span>
                    <span className="rounded-full bg-muted px-3 py-1">
                      {draft.inflationChoice === 'include'
                        ? `${inflation}% inflation`
                        : draft.inflationChoice === 'exclude'
                          ? 'Inflation excluded by choice'
                          : 'Inflation choice pending'}
                    </span>
                  </div>
                </Card>
                <Card>
                  <h3 className="text-base font-bold">Contribution equivalents</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    For budgeting only; these are not payment schedules.
                  </p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <LabelValue label="Monthly" value={compact(monthly)} />
                    <LabelValue label="Weekly" value={compact((monthly * 12) / 52)} />
                    <LabelValue label="Daily" value={compact((monthly * 12) / 365)} />
                  </div>
                  {draft.mode === 'timeline' &&
                  monthlyBudget > 0 &&
                  required !== null &&
                  monthlyBudget < required ? (
                    <p className="mt-4 text-xs text-amber-800">
                      Your stated budget is below this illustration by{' '}
                      {compact(required - monthlyBudget)} per month. Consider a longer timeline,
                      contribution increases, lump sums or an interim goal.
                    </p>
                  ) : null}
                </Card>
                {calculated?.annualSchedule.length ? (
                  <Card>
                    <details>
                      <summary className="cursor-pointer text-sm font-bold">
                        Year-by-year schedule
                      </summary>
                      <div className="mt-4 overflow-x-auto">
                        <table className="w-full min-w-[33rem] text-left text-xs">
                          <thead className="text-muted-foreground">
                            <tr>
                              <th className="py-2">Year</th>
                              <th>Contributions</th>
                              <th>Lump sums</th>
                              <th>Growth illustration</th>
                              <th>Ending capital</th>
                            </tr>
                          </thead>
                          <tbody>
                            {calculated.annualSchedule.map((row) => (
                              <tr key={row.year} className="border-t border-border">
                                <th className="py-2">{row.year}</th>
                                <td>{compact(row.contributionsMinorUnits / 100)}</td>
                                <td>{compact(row.lumpSumsMinorUnits / 100)}</td>
                                <td>{compact(row.growthMinorUnits / 100)}</td>
                                <td className="font-semibold">
                                  {compact(row.endingBalanceMinorUnits / 100)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </details>
                  </Card>
                ) : null}
                <Notice tone="risk">
                  Your plan is saved to your Playtives account when you continue. Figures are
                  recalculated from your current deployed portfolio and stated assumptions.
                </Notice>
              </div>
            ) : null}

            {step === 'dashboard' ? (
              <div className="space-y-4">
                <Card>
                  <h2 className="text-lg font-bold">Your Freedom Journey</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Verified Playtives capital against today’s illustrative target.
                  </p>
                  <div className="mt-6 grid gap-3 sm:grid-cols-3">
                    <LabelValue label="Income goal" value={naira(goal)} detail="monthly" />
                    <LabelValue label="Eligible deployed capital" value={compact(starting)} />
                    <LabelValue
                      label="Today’s capital target"
                      value={target ? compact(target) : '—'}
                    />
                  </div>
                  {target ? (
                    <div className="mt-6">
                      <div className="flex justify-between text-xs font-semibold">
                        <span>Capital progress</span>
                        <span>
                          {progress !== null && progress > 0 && progress < 0.01
                            ? '<0.01%'
                            : `${(progress ?? 0).toFixed(2)}%`}
                        </span>
                      </div>
                      <div
                        role="progressbar"
                        aria-label="Capital progress"
                        aria-valuenow={Math.min(100, progress ?? 0)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="mt-2 h-2 overflow-hidden rounded-full bg-brand/10"
                      >
                        <div
                          className="h-full rounded-full bg-brand"
                          style={{ width: `${Math.min(100, Math.max(0, progress ?? 0))}%` }}
                        />
                      </div>
                    </div>
                  ) : null}
                </Card>
                <div className="grid gap-3 sm:grid-cols-2">
                  <LabelValue
                    label="Awaiting deployment"
                    value={
                      portfolioQuery.data
                        ? compact(portfolioQuery.data.pendingDeploymentMinorUnits / 100)
                        : 'Unavailable'
                    }
                  />
                  <LabelValue
                    label="Available wallet"
                    value={
                      portfolioQuery.data
                        ? compact(portfolioQuery.data.availableWalletMinorUnits / 100)
                        : 'Unavailable'
                    }
                  />
                </div>
                <Notice>
                  Recurring spendable income and income milestones need three complete months of
                  verified distributions. They are not inferred from cumulative returns or one-off
                  payouts.
                </Notice>
                <ExternalHoldings verifiedMinorUnits={calculated?.productivePortfolioMinorUnits} />
              </div>
            ) : null}

            {step === 'next-asset' ? (
              <div className="space-y-4">
                <Card>
                  <h2 className="text-lg font-bold">Set a next asset target</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    A virtual earmark helps you plan. It does not reserve cash or buy an asset.
                  </p>
                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    <label className="block text-xs font-semibold">
                      Asset name
                      <input
                        value={draft.assetName}
                        onChange={(event) => change('assetName', event.target.value)}
                        placeholder="e.g. My next ownership"
                        className="mt-2 h-12 w-full rounded-xl border border-border bg-transparent px-3 text-sm"
                      />
                    </label>
                    <NumberField
                      label="Indicative price"
                      value={draft.assetPrice}
                      onChange={(value) => change('assetPrice', value)}
                      suffix="NGN"
                    />
                    <NumberField
                      label="Virtual earmark"
                      value={draft.assetEarmark}
                      onChange={(value) => change('assetEarmark', value)}
                      suffix="NGN"
                    />
                    <NumberField
                      label="Monthly amount towards this"
                      value={draft.assetMonthly}
                      onChange={(value) => change('assetMonthly', value)}
                      suffix="NGN"
                    />
                  </div>
                  {portfolioQuery.data &&
                  numberOrZero(draft.assetEarmark) >
                    portfolioQuery.data.availableWalletMinorUnits / 100 ? (
                    <p role="alert" className="mt-3 text-xs text-red-600">
                      Earmark exceeds your available wallet balance.
                    </p>
                  ) : null}
                </Card>
                <div className="grid gap-3 sm:grid-cols-3">
                  <LabelValue
                    label="Indicative price"
                    value={naira(numberOrZero(draft.assetPrice))}
                  />
                  <LabelValue
                    label="Remaining gap"
                    value={naira(
                      Math.max(
                        0,
                        numberOrZero(draft.assetPrice) - numberOrZero(draft.assetEarmark),
                      ),
                    )}
                  />
                  <LabelValue
                    label="Time to fund gap"
                    value={
                      numberOrZero(draft.assetMonthly) > 0
                        ? `${Math.ceil(Math.max(0, numberOrZero(draft.assetPrice) - numberOrZero(draft.assetEarmark)) / numberOrZero(draft.assetMonthly))} months`
                        : 'Set monthly amount'
                    }
                  />
                </div>
                <Link
                  href="/discover"
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-brand/20 px-4 text-xs font-semibold text-brand"
                >
                  Browse opportunities <IconArrowRight className="size-4" />
                </Link>
              </div>
            ) : null}

            {step === 'milestones' ? (
              <div className="space-y-4">
                <Card>
                  <h2 className="text-lg font-bold">Capital milestones</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    These track deployed capital. Income milestones require verified recurring
                    distributions and are shown separately.
                  </p>
                  <div className="mt-5 space-y-3">
                    {[1, 5, 10, 25, 50, 75, 100].map((percent) => (
                      <div
                        key={percent}
                        className="flex items-center justify-between gap-3 border-b border-border py-2 last:border-0"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`grid size-8 place-items-center rounded-full ${progress !== null && progress >= percent ? 'bg-brand text-white' : 'bg-brand/10 text-brand'}`}
                          >
                            {progress !== null && progress >= percent ? (
                              <IconCircleCheck className="size-4" />
                            ) : (
                              <IconTargetArrow className="size-4" />
                            )}
                          </span>
                          <span className="text-sm font-semibold">
                            {percent}% of capital target
                          </span>
                        </div>
                        <span className="break-words text-right text-xs tabular-nums text-muted-foreground">
                          {target ? compact((target * percent) / 100) : '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                </Card>
                <Card>
                  <h3 className="text-base font-bold">Your next actions</h3>
                  <div className="mt-4 grid gap-3 md:grid-cols-3">
                    {[
                      {
                        href: '/financial-freedom/journey',
                        label: 'Contribution plan',
                        icon: IconTrendingUp,
                      },
                      {
                        href: '/financial-freedom/mix',
                        label: 'Allocation choices',
                        icon: IconChartPie,
                      },
                      {
                        href: '/financial-freedom/next-asset',
                        label: 'Next asset target',
                        icon: IconTargetArrow,
                      },
                    ].map(({ href, label, icon: Icon }) => (
                      <Link
                        key={href}
                        href={href}
                        className="group flex min-h-20 items-center gap-3 rounded-xl border border-border bg-background p-3 text-left shadow-sm transition-colors hover:border-brand/40 hover:bg-brand/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 sm:p-4"
                      >
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand">
                          <Icon className="size-5" stroke={1.8} aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1 text-sm font-semibold leading-snug text-foreground">
                          {label}
                        </span>
                        <IconArrowRight
                          className="size-4 shrink-0 text-brand transition-transform group-hover:translate-x-0.5"
                          stroke={1.8}
                          aria-hidden="true"
                        />
                      </Link>
                    ))}
                  </div>
                </Card>
                <Notice>
                  Income milestone completion is unavailable until recurring spendable income can be
                  verified. No milestone is awarded from projections.
                </Notice>
              </div>
            ) : null}

            {step === 'download' ? (
              <div className="space-y-4">
                <Card>
                  <div className="flex items-center gap-3">
                    <IconDownload className="size-6 text-brand" />
                    <h2 className="text-lg font-bold">Keep a private copy</h2>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Open a clean copy of your saved plan for printing or saving as a PDF.
                  </p>
                  <div className="mt-6 grid gap-3 sm:grid-cols-2">
                    <LabelValue label="Monthly income goal" value={naira(goal)} />
                    <LabelValue
                      label="Freedom Number"
                      value={target ? compact(target) : 'No finite target'}
                    />
                    <LabelValue label="Time horizon" value={`${years} years`} />
                    <LabelValue label="Monthly contribution" value={compact(monthly)} />
                  </div>
                  <Link
                    href="/financial-freedom/print"
                    className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white"
                  >
                    <IconPrinter className="size-4" /> Print or save as PDF
                  </Link>
                </Card>
                <Notice tone="risk">
                  {riskText} This private copy is not a certified financial statement.
                </Notice>
              </div>
            ) : null}

            {step === 'freedom-card' ? (
              <div className="grid gap-5 lg:grid-cols-[1fr_.8fr]">
                <Card>
                  <h2 className="text-lg font-bold">Share your intention</h2>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Your name, wallet and holdings are never included. Your goal amount is hidden
                    unless you choose to reveal it.
                  </p>
                  <label className="mt-6 flex items-center gap-3 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={draft.shareAmount}
                      onChange={(event) => change('shareAmount', event.target.checked)}
                      className="size-4 accent-emerald-700"
                    />
                    Show my income goal on the card
                  </label>
                  <button
                    type="button"
                    onClick={() => downloadCard(draft.shareAmount ? naira(goal) : null)}
                    className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white"
                  >
                    <IconDownload className="size-4" /> Download PNG
                  </button>
                </Card>
                <div className="flex min-h-96 flex-col justify-between overflow-hidden rounded-2xl bg-[linear-gradient(145deg,#073f31,#087049)] p-7 text-white shadow-xl">
                  <div className="font-wordmark text-lg font-semibold">playtives</div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-white/65">
                      My financial freedom goal
                    </p>
                    <h2 className="mt-3 text-2xl font-bold">I’m working towards more freedom.</h2>
                    {draft.shareAmount ? (
                      <p className="mt-4 break-words text-xl font-bold">{naira(goal)} per month</p>
                    ) : null}
                  </div>
                  <p className="text-xs text-white/70">Personal goal · Not a guaranteed outcome</p>
                </div>
              </div>
            ) : null}

            {message ? (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700"
              >
                {message}
              </p>
            ) : null}
            {calculationError ? (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
              >
                Calculation unavailable: {calculationError}
              </p>
            ) : null}
            <div className="sticky bottom-[4.75rem] z-10 -mx-4 mt-7 border-t border-border bg-background/95 px-4 pb-3 pt-3 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] backdrop-blur sm:mx-0 sm:rounded-t-2xl sm:border-x sm:px-5 lg:bottom-4 lg:rounded-2xl lg:border lg:px-6 lg:pb-4 lg:pt-4">
              <nav
                className="flex flex-wrap items-center justify-between gap-3"
                aria-label="Planner steps"
              >
                <div>
                  {index > 0 ? (
                    <Link
                      href={`/financial-freedom/${plannerSteps[index === 2 ? 0 : index - 1].slug}`}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border px-4 text-xs font-semibold"
                    >
                      <IconArrowLeft className="size-4" /> Back
                    </Link>
                  ) : null}
                </div>
                <span className="text-xs text-muted-foreground">
                  {current.group} · Step {index + 1} of 12
                </span>
                {index < plannerSteps.length - 1 ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void advance()}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {saving
                      ? 'Saving…'
                      : index === 0
                        ? 'Discover my Freedom Number'
                        : index === 6
                          ? 'Save my plan'
                          : 'Continue'}
                    <IconArrowRight className="size-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      void saveCurrentPlan('ACTIVE').then((saved) => {
                        if (saved) router.push('/');
                      })
                    }
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {saving ? 'Saving…' : 'Save and finish'} <IconArrowRight className="size-4" />
                  </button>
                )}
              </nav>
              <p className="mt-2 text-center text-[11px] text-muted-foreground">
                Your plan is saved to your account as you continue. No investments are made
                automatically.
              </p>
            </div>
          </>
        )}
      </div>
      <ConfirmModal
        open={deleteOpen}
        title="Delete your goal?"
        description="This deletes your saved plan and its planning history, including the older goal amount. Your wallet and investments stay as they are. You can start a new plan right away."
        confirmLabel="Delete goal"
        tone="danger"
        isConfirming={deleting}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => void deleteGoal()}
      />
    </div>
  );
}

function downloadCard(goalAmount: string | null): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const gradient = ctx.createLinearGradient(0, 0, 1080, 1350);
  gradient.addColorStop(0, '#073f31');
  gradient.addColorStop(1, '#087049');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.strokeStyle = 'rgba(255,255,255,.15)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(1050, 180, 330, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 54px Arial';
  ctx.fillText('playtives', 90, 120);
  ctx.font = 'bold 35px Arial';
  ctx.fillText('MY FINANCIAL FREEDOM GOAL', 90, 480);
  ctx.font = 'bold 64px Arial';
  ctx.fillText("I'm working towards", 90, 590);
  ctx.fillText('more freedom.', 90, 670);
  if (goalAmount) {
    ctx.font = 'bold 54px Arial';
    ctx.fillText(goalAmount, 90, 790);
    ctx.font = '32px Arial';
    ctx.fillText('per month', 90, 840);
  }
  ctx.font = '28px Arial';
  ctx.fillText('Personal goal · Not a guaranteed outcome', 90, 1240);
  const link = document.createElement('a');
  link.download = 'playtives-freedom-card.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}
