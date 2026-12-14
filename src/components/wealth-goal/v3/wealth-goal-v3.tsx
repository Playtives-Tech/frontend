'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { IconInfoCircle, IconPrinter } from '@tabler/icons-react';
import {
  getFreedomPlan,
  getFreedomPlanHistory,
  calculateFreedomPlan,
  saveFreedomPlan,
  type PlanOutputs,
} from '@/lib/services/freedom-plan-service';
import { formatNaira } from '@/components/ownership/formatters';
import { getPortfolio } from '@/lib/services/portfolio-service';
import { getExternalHoldings } from '@/lib/services/external-holding-service';
import { getWealthGoal, saveWealthGoal } from '@/lib/services/wealth-goal-service';
import { getWealthPlanConfig } from '@/lib/services/wealth-plan-config-service';
import { useAuthStore } from '@/stores/use-auth-store';
import type { PlannerDraft } from '../planner-model';
import { DefineGoal } from './wealth-goal-define';
import { WealthPlan } from './wealth-plan';
import { newV3Draft } from './wealth-plan-model';
import { ShareGoalCard } from './share-goal-card';
import { SavedWealthTracker } from './saved-wealth-tracker';

export function WealthGoalV3({ step }: { step: 'define' | 'plan' }): React.JSX.Element {
  const router = useRouter();
  const queryClient = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  const memberName = useAuthStore((state) => state.user?.name ?? 'Playtives member');
  const planQuery = useQuery({ queryKey: ['freedom-plan'], queryFn: getFreedomPlan });
  const historyQuery = useQuery({
    queryKey: ['freedom-plan-history'],
    queryFn: getFreedomPlanHistory,
    enabled: step === 'plan',
  });
  const goalQuery = useQuery({ queryKey: ['wealth-goal'], queryFn: getWealthGoal });
  const portfolioQuery = useQuery({
    queryKey: ['portfolio'],
    queryFn: getPortfolio,
    refetchInterval: step === 'plan' ? 60_000 : false,
  });
  const holdingsQuery = useQuery({
    queryKey: ['freedom-external-holdings'],
    queryFn: getExternalHoldings,
  });
  const configQuery = useQuery({ queryKey: ['wealth-plan-config'], queryFn: getWealthPlanConfig });
  const [draft, setDraft] = useState<PlannerDraft>(() => newV3Draft());
  const [ready, setReady] = useState(false);
  const [outputs, setOutputs] = useState<PlanOutputs | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState('');
  const storageKey = userId ? `playtives-wealth-plan-v3:${userId}` : null;
  const holdingsTotal = useMemo(
    () => (holdingsQuery.data ?? []).reduce((sum, row) => sum + row.amountMinorUnits, 0),
    [holdingsQuery.data],
  );

  useEffect(() => {
    if (
      !storageKey ||
      planQuery.isPending ||
      goalQuery.isPending ||
      holdingsQuery.isPending ||
      configQuery.isPending
    )
      return;
    let next = planQuery.data?.draft?.v3
      ? planQuery.data.draft
      : newV3Draft(
          planQuery.data?.draft?.monthlyGoal ||
            String((goalQuery.data?.monthlyTargetMinorUnits ?? 0) / 100 || ''),
          configQuery.data,
        );
    if (!planQuery.data?.draft?.v3)
      next = {
        ...next,
        mode: planQuery.data?.draft?.mode ?? next.mode,
        monthlyBudget: planQuery.data?.draft?.monthlyBudget || next.monthlyBudget,
        years: planQuery.data?.draft?.years || next.years,
        annualIncreasePercent: planQuery.data?.draft?.annualIncreasePercent || '0',
        lumpSum: planQuery.data?.draft?.lumpSum || '',
        lumpSums: planQuery.data?.draft?.lumpSums ?? [],
        missedMonths: planQuery.data?.draft?.missedMonths ?? [],
        accumulation:
          Object.values(planQuery.data?.draft?.accumulation ?? {}).reduce(
            (sum, value) => sum + value,
            0,
          ) === 100
            ? planQuery.data!.draft.accumulation
            : next.accumulation,
        v3: { ...next.v3!, externalMinorUnits: holdingsTotal },
      };
    try {
      const saved = window.sessionStorage.getItem(storageKey);
      if (saved) next = JSON.parse(saved) as PlannerDraft;
    } catch {
      /* Ignore an invalid local draft. */
    }
    setDraft(next);
    setOutputs(planQuery.data?.draft?.v3 ? planQuery.data.outputs : null);
    setReady(true);
  }, [
    storageKey,
    planQuery.isPending,
    goalQuery.isPending,
    holdingsQuery.isPending,
    configQuery.isPending,
    planQuery.data,
    goalQuery.data,
    holdingsTotal,
    configQuery.data,
  ]);

  useEffect(() => {
    if (!ready || !storageKey) return;
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(draft));
    } catch {
      /* Saving still works without session storage. */
    }
  }, [draft, ready, storageKey]);

  useEffect(() => {
    if (!ready || !Number(draft.monthlyGoal) || !draft.v3) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void calculateFreedomPlan(draft)
        .then((result) => {
          if (!cancelled) {
            setOutputs(result);
            setMessage('');
          }
        })
        .catch((error: unknown) => {
          if (!cancelled) {
            setOutputs(null);
            setMessage(
              error instanceof Error ? error.message : 'Could not update the illustration.',
            );
          }
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [draft, ready]);

  function update(next: PlannerDraft): void {
    setDraft(next);
    setOutputs(null);
    setMessage('');
  }

  function openPlan(): void {
    const amount = Number(draft.monthlyGoal);
    if (!Number.isFinite(amount) || amount < 1 || !Number.isSafeInteger(Math.round(amount * 100))) {
      setMessage('Enter a monthly income goal of at least ₦1.');
      return;
    }
    router.push('/financial-freedom/plan');
  }

  async function save(): Promise<void> {
    setBusy(true);
    setMessage('');
    try {
      const hasIncomeAssumption =
        (draft.v3?.annualCashIncomePercent ?? 0) > 0 && (draft.v3?.cashWithdrawalPercent ?? 0) > 0;
      const saved = await saveFreedomPlan(
        draft,
        planQuery.data?.version ?? 0,
        hasIncomeAssumption ? 'ACTIVE' : 'DRAFT',
      );
      queryClient.setQueryData(['freedom-plan'], saved);
      setEditing(false);
      void queryClient.invalidateQueries({ queryKey: ['freedom-plan-history'] });
      setOutputs(saved.outputs);
      if (storageKey) window.sessionStorage.removeItem(storageKey);
      try {
        const goal = await saveWealthGoal(Math.round(Number(draft.monthlyGoal) * 100));
        queryClient.setQueryData(['wealth-goal'], goal);
        setMessage('Wealth Plan saved.');
      } catch {
        setMessage(
          'Wealth Plan saved, but the Home goal card could not refresh. Reload and try saving again.',
        );
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save the plan.');
      void planQuery.refetch();
    } finally {
      setBusy(false);
    }
  }

  const currentWealth =
    (portfolioQuery.data?.productivePortfolioMinorUnits ?? 0) + (draft.v3?.externalMinorUnits ?? 0);
  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 px-4 py-5 sm:px-6 sm:py-8">
      <header className="rounded-2xl border border-border bg-background p-5 shadow-sm sm:p-7">
        <Link href="/" className="text-sm font-semibold text-brand hover:underline">
          ← Home
        </Link>
        <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand">
              Wealth Goal · {step === 'define' ? '1 of 2' : '2 of 2'}
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              {step === 'define' ? 'What is your Wealth Goal?' : 'My Wealth Plan'}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {step === 'define'
                ? 'Start with the monthly income you want.'
                : planQuery.data?.draft.v3 && !editing
                  ? 'Follow your monthly commitment and see your progress.'
                  : 'Build a plan you can follow each month.'}
            </p>
          </div>
          {step === 'plan' ? (
            <Link
              href="/financial-freedom/define"
              className="rounded-xl border border-border px-4 py-2 text-sm font-semibold"
            >
              Edit goal
            </Link>
          ) : null}
        </div>
      </header>
      {portfolioQuery.isError || holdingsQuery.isError ? (
        <div role="alert" className="rounded-2xl border border-border bg-background p-6 text-sm">
          <p>We could not load your current investments. Try again before creating a plan.</p>
          <button
            type="button"
            onClick={() => {
              void portfolioQuery.refetch();
              void holdingsQuery.refetch();
            }}
            className="mt-3 font-semibold text-brand"
          >
            Retry
          </button>
        </div>
      ) : !ready || portfolioQuery.isPending || holdingsQuery.isPending ? (
        <div className="rounded-2xl border border-border bg-background p-8 text-sm text-muted-foreground">
          Loading your plan…
        </div>
      ) : step === 'define' ? (
        <DefineGoal
          draft={draft}
          update={update}
          playtivesMinorUnits={portfolioQuery.data?.productivePortfolioMinorUnits ?? 0}
          currentWealthMinorUnits={currentWealth}
          onContinue={openPlan}
          suggestedGoals={configQuery.data?.settings.suggestedGoals}
        />
      ) : planQuery.data?.draft.v3 && !editing ? (
        <SavedWealthTracker
          saved={planQuery.data}
          portfolio={portfolioQuery.data!}
          name={memberName}
          onEdit={() => setEditing(true)}
        />
      ) : (
        <WealthPlan
          draft={draft}
          update={update}
          outputs={outputs}
          currentWealthMinorUnits={currentWealth}
          recentWalletEarningsMinorUnits={portfolioQuery.data?.recentWalletEarningsMinorUnits}
          config={configQuery.data?.settings}
          migratedFromLegacy={Boolean(planQuery.data && !planQuery.data.draft.v3)}
        />
      )}
      {message ? (
        <p role="status" className="rounded-xl border border-brand/20 bg-brand/5 p-3 text-sm">
          {message}
        </p>
      ) : null}
      {step === 'plan' &&
      (!planQuery.data?.draft.v3 || editing) &&
      ready &&
      !portfolioQuery.isError &&
      !portfolioQuery.isPending &&
      !holdingsQuery.isError &&
      !holdingsQuery.isPending ? (
        <section className="rounded-2xl border border-brand/20 bg-brand/5 p-5 sm:p-7">
          <p className="text-xs font-bold uppercase tracking-widest text-brand">6. My next step</p>
          <h2 className="mt-2 text-lg font-bold">
            Commit to {formatNaira((outputs?.plannedMonthlyMinorUnits ?? 0) / 100)} each month
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Save this plan to track actual investments against your commitment. Saving does not move
            funds.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href="/financial-freedom/define"
              className="rounded-xl border border-border px-4 py-3 text-sm font-semibold"
            >
              Back
            </Link>
            <button
              type="button"
              onClick={() => void save()}
              disabled={busy}
              className="rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? 'Saving…' : 'Save my Wealth Plan'}
            </button>
            <Link
              href="/financial-freedom/print"
              className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-semibold"
            >
              <IconPrinter size={17} /> Print or PDF
            </Link>
            {planQuery.data?.draft.v3 ? (
              <ShareGoalCard
                name={memberName}
                goalMinorUnits={planQuery.data.savedOutputs.goalMinorUnits}
                targetMinorUnits={planQuery.data.savedOutputs.freedomNumberMinorUnits}
              />
            ) : null}
          </div>
        </section>
      ) : null}
      {step === 'plan' && historyQuery.data?.length ? (
        <details className="rounded-2xl border border-border bg-background p-5 text-sm sm:p-6">
          <summary className="cursor-pointer font-semibold">Saved plan history</summary>
          <ol className="mt-4 divide-y divide-border">
            {historyQuery.data.map((entry) => (
              <li key={entry.version} className="flex flex-wrap justify-between gap-2 py-3 text-xs">
                <span className="font-semibold">Version {entry.version}</span>
                <span className="text-muted-foreground">
                  {new Date(entry.savedAt).toLocaleDateString('en-NG', { dateStyle: 'medium' })}
                </span>
                <span>
                  Goal {formatNaira(entry.goalMinorUnits / 100)} · Target{' '}
                  {entry.freedomNumberMinorUnits == null
                    ? 'awaiting assumptions'
                    : formatNaira(entry.freedomNumberMinorUnits / 100)}
                </span>
              </li>
            ))}
          </ol>
        </details>
      ) : null}
      <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
        <IconInfoCircle size={16} className="mt-0.5 shrink-0" /> Illustrative planning only. Returns
        and income are not guaranteed. No investments are made from this plan.
      </p>
    </main>
  );
}
