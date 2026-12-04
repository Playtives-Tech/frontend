'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { IconX } from '@tabler/icons-react';
import { formatNaira } from './formatters';
import { saveWealthGoal, type WealthGoal } from '@/lib/services/wealth-goal-service';

export function PortfolioGoalEditor({
  goal,
  onClose,
}: Readonly<{ goal: WealthGoal; onClose: () => void }>): React.JSX.Element {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState(
    goal.monthlyTargetMinorUnits ? String(goal.monthlyTargetMinorUnits / 100) : '',
  );
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const monthlyAmount = Number(amount);
  const previewTarget =
    goal.assumptionMonthlyPercent > 0 && Number.isFinite(monthlyAmount)
      ? (monthlyAmount * 100) / goal.assumptionMonthlyPercent
      : null;

  useEffect(() => {
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [onClose, saving]);

  async function save(): Promise<void> {
    if (!Number.isFinite(monthlyAmount) || monthlyAmount < 1) {
      setError('Enter a monthly goal of at least ₦1.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const saved = await saveWealthGoal(Math.round(monthlyAmount * 100));
      queryClient.setQueryData(['wealth-goal'], saved);
      onClose();
      void queryClient.invalidateQueries({ queryKey: ['portfolio'] });
    } catch {
      setError('Unable to save your goal. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="portfolio-goal-editor-title"
        className="relative w-full max-w-md rounded-2xl bg-background p-5 shadow-2xl sm:p-6"
      >
        <button
          type="button"
          aria-label="Close wealth goal"
          disabled={saving}
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-50"
        >
          <IconX className="size-4" />
        </button>
        {preview ? (
          <>
            <h2 id="portfolio-goal-editor-title" className="pr-8 text-lg font-semibold">
              Here’s the portfolio you’re working towards
            </h2>
            <p className="mt-4 break-words text-2xl font-bold text-brand">
              {previewTarget === null ? 'Unavailable' : formatNaira(previewTarget)}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Your monthly income goal: {formatNaira(monthlyAmount)}
            </p>
            <p className="mt-4 text-xs leading-5 text-muted-foreground">
              Illustrative planning target based on a {goal.assumptionMonthlyPercent}% monthly
              assumption. Returns vary and are not guaranteed.
            </p>
            <button
              type="button"
              disabled={saving || previewTarget === null}
              onClick={() => void save()}
              className="mt-5 w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Make this my goal'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setPreview(false)}
              className="mt-2 w-full rounded-lg border px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
            >
              Adjust goal
            </button>
          </>
        ) : (
          <>
            <h2 id="portfolio-goal-editor-title" className="pr-8 text-lg font-semibold">
              How much would you like to earn monthly?
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Enter an amount you would like to earn from your co-funding and co-ownership portfolio.
              This is for planning purposes only.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {[50000, 100000, 250000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(String(preset))}
                  className="rounded-lg border px-3 py-1.5 text-xs font-semibold hover:border-brand"
                >
                  {formatNaira(preset)}
                </button>
              ))}
            </div>
            <label className="mt-4 block text-sm font-medium">
              Custom monthly amount (₦)
              <input
                type="number"
                min="1"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="Enter amount"
                className="mt-1.5 h-10 w-full rounded-lg border bg-background px-3 text-sm"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                if (Number.isFinite(monthlyAmount) && monthlyAmount >= 1) {
                  setError('');
                  setPreview(true);
                } else setError('Enter a monthly goal of at least ₦1.');
              }}
              className="mt-5 w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white"
            >
              See my target portfolio
            </button>
          </>
        )}
        {error ? <p role="alert" className="mt-3 text-sm text-red-600">{error}</p> : null}
      </section>
    </div>
  );
}
