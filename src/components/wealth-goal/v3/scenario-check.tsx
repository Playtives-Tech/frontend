'use client';

import { useState } from 'react';
import { formatNaira } from '@/components/ownership/formatters';
import { calculateFreedomPlan, type PlanOutputs } from '@/lib/services/freedom-plan-service';
import type { PlannerDraft } from '../planner-model';

export function ScenarioCheck({
  draft,
  baseline,
}: {
  draft: PlannerDraft;
  baseline: PlanOutputs | null;
}): React.JSX.Element {
  const [stress, setStress] = useState<{ source: PlannerDraft; result: PlanOutputs } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canCompare = Boolean(draft.v3 && baseline?.v3?.estimatedAnnualGrowthPercent != null);

  async function compare(): Promise<void> {
    if (!draft.v3) return;
    setBusy(true);
    setError('');
    try {
      const annualReturns = Object.fromEntries(
        Object.entries(draft.v3.annualReturns).map(([id, rate]) => [
          id,
          rate == null ? null : Math.max(-99, rate - 5),
        ]),
      );
      const result = await calculateFreedomPlan({ ...draft, v3: { ...draft.v3, annualReturns } });
      setStress({ source: draft, result });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Scenario unavailable.');
    } finally {
      setBusy(false);
    }
  }

  const baseYear = baseline?.annualSchedule[9];
  const stressYear = stress?.source === draft ? stress.result.annualSchedule[9] : null;
  return (
    <div className="rounded-xl bg-muted/30 p-4 sm:col-span-2">
      <h3 className="text-sm font-semibold">Stress test</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        See what 5 percentage points less annual return in each selected category could mean. Your
        saved plan stays unchanged.
      </p>
      <button
        type="button"
        onClick={() => void compare()}
        disabled={!canCompare || busy}
        className="mt-3 rounded-lg border border-border px-3 py-2 text-xs font-semibold disabled:opacity-50"
      >
        {busy ? 'Checking…' : 'Compare lower returns'}
      </button>
      {error ? (
        <p role="status" className="mt-2 text-xs text-red-600">
          {error}
        </p>
      ) : null}
      {stress && baseYear && stressYear ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">Current 10-year illustration</p>
            <p className="mt-1 text-sm font-bold">
              {formatNaira(baseYear.endingBalanceMinorUnits / 100)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Lower-return illustration</p>
            <p className="mt-1 text-sm font-bold">
              {formatNaira(stressYear.endingBalanceMinorUnits / 100)}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
