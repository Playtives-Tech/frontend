'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { IconArrowUpRight, IconChartLine, IconTargetArrow, IconTrash } from '@tabler/icons-react';
import { formatNaira } from '@/components/ownership/formatters';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import { notify } from '@/lib/notify';
import { getWealthGoal } from '@/lib/services/wealth-goal-service';
import { deleteFreedomPlan, getFreedomPlan } from '@/lib/services/freedom-plan-service';
import { useAuthStore } from '@/stores/use-auth-store';

export function WealthGoalCard(): React.JSX.Element {
  const queryClient = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  const goal = useQuery({ queryKey: ['wealth-goal'], queryFn: getWealthGoal });
  const plan = useQuery({ queryKey: ['freedom-plan'], queryFn: getFreedomPlan });
  const [deleteStage, setDeleteStage] = useState<'closed' | 'review' | 'final'>('closed');
  const [deleting, setDeleting] = useState(false);
  const monthlyGoal =
    plan.data?.outputs.goalMinorUnits ?? goal.data?.monthlyTargetMinorUnits ?? null;

  async function deleteGoal(): Promise<void> {
    if (deleteStage !== 'final' || deleting) return;
    setDeleting(true);
    try {
      const result = await deleteFreedomPlan();
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ['freedom-plan'] }),
        queryClient.cancelQueries({ queryKey: ['wealth-goal'] }),
      ]);
      queryClient.setQueryData(['freedom-plan'], null);
      queryClient.setQueryData(['wealth-goal'], result.wealthGoal);
      if (userId) {
        try {
          window.localStorage.removeItem(`playtives-freedom-planner-draft:${userId}`);
          window.sessionStorage.removeItem(`playtives-wealth-plan-v3:${userId}`);
        } catch {
          /* The account copy has already been cleared. */
        }
      }
      setDeleteStage('closed');
      await queryClient.invalidateQueries({ queryKey: ['portfolio'] });
      notify.success('Goal deleted. You can start again.');
    } catch (error) {
      notify.error(error instanceof Error ? error.message : 'Goal could not be deleted.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section
      id="wealth-goal"
      className="mt-4 rounded-2xl border border-brand/20 bg-background p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <IconTargetArrow className="size-5 text-brand" stroke={1.8} aria-hidden="true" />
          <h2 className="text-base font-semibold">My Wealth Goal</h2>
        </div>
        <Link
          href={plan.data?.draft.v3 ? '/financial-freedom/plan' : '/financial-freedom'}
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
        <>
          <div className="mt-3 flex items-center gap-3 rounded-xl bg-brand/[0.045] p-3">
            <IconChartLine className="size-5 shrink-0 text-brand" stroke={1.8} aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Monthly income target</p>
              <p className="break-words text-lg font-bold tabular-nums">
                {formatNaira(monthlyGoal / 100)}
              </p>
            </div>
          </div>
          <div className="mt-3 flex justify-end border-t border-border pt-3">
            <button
              type="button"
              onClick={() => setDeleteStage('review')}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              <IconTrash className="size-4" stroke={1.8} aria-hidden="true" />
              Delete goal
            </button>
          </div>
        </>
      ) : !goal.isPending && !plan.isPending && !goal.isError && !plan.isError ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Choose a monthly income target and see your Freedom Number.
        </p>
      ) : null}
      <ConfirmModal
        open={deleteStage === 'review'}
        title="Start over with a new goal?"
        description="This will remove your saved Financial Freedom Plan, planning history, and older goal amount. Your wallet and investments will stay as they are."
        confirmLabel="Continue"
        onClose={() => setDeleteStage('closed')}
        onConfirm={() => setDeleteStage('final')}
      />
      <ConfirmModal
        open={deleteStage === 'final'}
        title="Delete goal permanently?"
        description={`This is your final confirmation. Delete your ${formatNaira((monthlyGoal ?? 0) / 100)} monthly goal and saved plan? This cannot be undone.`}
        confirmLabel="Delete goal permanently"
        tone="danger"
        isConfirming={deleting}
        onClose={() => setDeleteStage('closed')}
        onConfirm={() => void deleteGoal()}
      />
    </section>
  );
}
