'use client';

import { useEffect, useState } from 'react';
import { IconArrowRight } from '@tabler/icons-react';
import { formatNaira } from '@/components/ownership/formatters';
import type { PlannerDraft } from '../planner-model';

function formatInput(value: string): string {
  const [whole, decimal] = value.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decimal === undefined ? grouped : `${grouped}.${decimal}`;
}

function cleanInput(value: string): string {
  const clean = value.replace(/[^\d.]/g, '');
  const [whole, ...decimal] = clean.split('.');
  return decimal.length ? `${whole}.${decimal.join('').slice(0, 2)}` : whole;
}

type Props = {
  draft: PlannerDraft;
  update: (draft: PlannerDraft) => void;
  playtivesMinorUnits: number;
  currentWealthMinorUnits: number;
  onContinue: () => void;
  suggestedGoals?: number[];
};

export function DefineGoal({
  draft,
  update,
  playtivesMinorUnits,
  currentWealthMinorUnits,
  onContinue,
  suggestedGoals,
}: Props): React.JSX.Element {
  const [externalInput, setExternalInput] = useState(() =>
    draft.v3?.externalMinorUnits ? String(draft.v3.externalMinorUnits / 100) : '',
  );
  const [editingExternal, setEditingExternal] = useState(false);

  useEffect(() => {
    if (!editingExternal) {
      setExternalInput(
        draft.v3?.externalMinorUnits ? String(draft.v3.externalMinorUnits / 100) : '',
      );
    }
  }, [draft.v3?.externalMinorUnits, editingExternal]);

  return (
    <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
      <section className="rounded-2xl border border-border bg-background p-5 shadow-sm sm:p-7">
        <h2 className="text-lg font-bold">Define your monthly goal</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          How much would you love to earn each month without working for it?
        </p>
        <label className="mt-6 block text-sm font-semibold" htmlFor="wealth-monthly-goal">
          My desired monthly passive income
        </label>
        <div className="mt-2 flex items-center rounded-xl border border-border px-4 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15">
          <span className="text-muted-foreground">₦</span>
          <input
            id="wealth-monthly-goal"
            type="text"
            inputMode="decimal"
            value={formatInput(draft.monthlyGoal)}
            onChange={(event) => update({ ...draft, monthlyGoal: cleanInput(event.target.value) })}
            className="h-12 w-full bg-transparent px-2 text-lg font-semibold outline-none"
            placeholder="500,000"
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-2" aria-label="Suggested monthly goals">
          {(suggestedGoals ?? [100000, 500000, 1000000, 5000000]).map((amount) => (
            <button
              key={amount}
              type="button"
              onClick={() => update({ ...draft, monthlyGoal: String(amount) })}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${Number(draft.monthlyGoal) === amount ? 'border-brand bg-brand text-white' : 'border-border hover:border-brand/40'}`}
            >
              {formatNaira(amount)}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onContinue}
          className="mt-7 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
        >
          Create my Wealth Plan <IconArrowRight size={17} />
        </button>
      </section>
      <section className="rounded-2xl border border-border bg-background p-5 shadow-sm sm:p-7">
        <h2 className="text-lg font-bold">My current wealth</h2>
        <div className="mt-6 space-y-5">
          <div>
            <p className="text-xs text-muted-foreground">
              Playtives portfolio · active invested capital
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums">
              {formatNaira(playtivesMinorUnits / 100)}
            </p>
          </div>
          <div>
            <label htmlFor="wealth-external" className="text-xs font-semibold">
              My investments outside Playtives
            </label>
            <div className="mt-2 flex items-center rounded-xl border border-border px-3 focus-within:border-brand">
              <span className="text-muted-foreground">₦</span>
              <input
                id="wealth-external"
                type="text"
                inputMode="decimal"
                value={externalInput}
                placeholder="0"
                onFocus={() => setEditingExternal(true)}
                onBlur={() => setEditingExternal(false)}
                onChange={(event) => {
                  const value = cleanInput(event.target.value);
                  setExternalInput(value);
                  update({
                    ...draft,
                    v3: {
                      ...draft.v3!,
                      externalMinorUnits: value ? Math.round(Number(value) * 100) : 0,
                    },
                  });
                }}
                className="h-11 w-full bg-transparent px-2 text-sm outline-none"
              />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Optional, self reported value. Wallet cash and pending investments are excluded.
            </p>
          </div>
          <div className="border-t border-border pt-4">
            <p className="text-xs text-muted-foreground">Combined current wealth</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-brand">
              {formatNaira(currentWealthMinorUnits / 100)}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
