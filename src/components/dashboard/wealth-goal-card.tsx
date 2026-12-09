'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { IconArrowUpRight, IconChartLine, IconTargetArrow } from '@tabler/icons-react';
import { formatNaira } from '@/components/ownership/formatters';
import { getWealthGoal } from '@/lib/services/wealth-goal-service';
import { getFreedomPlan } from '@/lib/services/freedom-plan-service';

export function WealthGoalCard(): React.JSX.Element {
  const goal = useQuery({ queryKey: ['wealth-goal'], queryFn: getWealthGoal });
  const plan = useQuery({ queryKey: ['freedom-plan'], queryFn: getFreedomPlan });
  const monthlyGoal =
    plan.data?.outputs.goalMinorUnits ?? goal.data?.monthlyTargetMinorUnits ?? null;
  return (
    <section
      id="wealth-goal"
      className="mt-4 rounded-2xl border border-brand/20 bg-background p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <IconTargetArrow className="size-5 text-brand" stroke={1.8} aria-hidden="true" />
          <h2 className="text-base font-semibold">Financial Freedom Planner</h2>
        </div>
        <Link
          href="/financial-freedom"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-brand/20 bg-brand/5 px-3 text-xs font-semibold text-brand transition hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {monthlyGoal ? 'View plan' : 'Set goal'}{' '}
          <IconArrowUpRight className="size-4" stroke={1.8} aria-hidden="true" />
        </Link>
      </div>
      {goal.isPending && plan.isPending ? (
        <p className="mt-3 text-xs text-muted-foreground">Loading goal…</p>
      ) : null}
      {goal.isError && plan.isError ? (
        <p className="mt-3 text-xs text-muted-foreground">
          Goal unavailable.{' '}
          <button
            type="button"
            onClick={() => void goal.refetch()}
            className="font-semibold text-brand underline"
          >
            Try again
          </button>
        </p>
      ) : null}
      {monthlyGoal ? (
        <div className="mt-3 flex items-center gap-3 rounded-xl bg-brand/[0.045] p-3">
          <IconChartLine className="size-5 shrink-0 text-brand" stroke={1.8} aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Monthly income target</p>
            <p className="break-words text-lg font-bold tabular-nums">
              {formatNaira(monthlyGoal / 100)}
            </p>
          </div>
        </div>
      ) : !goal.isPending && !plan.isPending && !goal.isError && !plan.isError ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Choose a monthly income target and see your Freedom Number.
        </p>
      ) : null}
    </section>
  );
}
