import type { PlanOutputs } from '@/lib/services/freedom-plan-service';

export function WealthChart({
  schedule,
  startingMinorUnits,
}: {
  schedule: PlanOutputs['annualSchedule'];
  startingMinorUnits: number;
}): React.JSX.Element {
  const invested = schedule.map(
    (_, index) =>
      startingMinorUnits +
      schedule
        .slice(0, index + 1)
        .reduce((sum, row) => sum + row.contributionsMinorUnits + row.lumpSumsMinorUnits, 0),
  );
  const maximum = Math.max(1, ...schedule.map((row) => row.endingBalanceMinorUnits), ...invested);
  const x = (index: number): number => 12 + (index / Math.max(1, schedule.length)) * 616;
  const y = (amount: number): number => 166 - (Math.max(0, amount) / maximum) * 146;
  const wealthPoints = [
    [x(0), y(startingMinorUnits)],
    ...schedule.map((row, index) => [x(index + 1), y(row.endingBalanceMinorUnits)]),
  ];
  const investedPoints = [
    [x(0), y(startingMinorUnits)],
    ...invested.map((amount, index) => [x(index + 1), y(amount)]),
  ];
  return (
    <div className="mt-5">
      <svg
        viewBox="0 0 640 180"
        role="img"
        aria-label="Illustrative projected wealth compared with starting wealth and contributions over 20 years"
        className="w-full overflow-visible rounded-xl bg-muted/25 p-3"
      >
        <line x1="12" y1="166" x2="628" y2="166" stroke="currentColor" opacity="0.15" />
        <polyline
          points={investedPoints.map((point) => point.join(',')).join(' ')}
          fill="none"
          stroke="#a4aeb4"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polyline
          points={wealthPoints.map((point) => point.join(',')).join(' ')}
          fill="none"
          stroke="#247b5b"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-brand" /> Projected wealth
        </span>
        <span className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-slate-400" /> Starting wealth + contributions
        </span>
      </div>
    </div>
  );
}
