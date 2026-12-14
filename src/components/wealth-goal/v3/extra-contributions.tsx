'use client';

import { useState } from 'react';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { formatNaira } from '@/components/ownership/formatters';
import type { PlannerDraft } from '../planner-model';

export function ExtraContributions({
  draft,
  update,
}: {
  draft: PlannerDraft;
  update: (draft: PlannerDraft) => void;
}): React.JSX.Element {
  const [month, setMonth] = useState('');
  const [amount, setAmount] = useState('');
  const [missed, setMissed] = useState('');
  const [message, setMessage] = useState('');

  function addLump(): void {
    const selected = Number(month);
    const money = Number(amount);
    if (
      !Number.isInteger(selected) ||
      selected < 1 ||
      selected > 600 ||
      !Number.isFinite(money) ||
      money <= 0 ||
      draft.lumpSums.length >= 24 ||
      draft.lumpSums.some((item) => item.month === selected)
    ) {
      setMessage('Enter a unique month from 1 to 600 and a positive amount.');
      return;
    }
    update({
      ...draft,
      lumpSums: [...draft.lumpSums, { month: selected, amount: String(money) }].sort(
        (a, b) => a.month - b.month,
      ),
    });
    setMonth('');
    setAmount('');
    setMessage('');
  }

  function addMissed(): void {
    const selected = Number(missed);
    if (
      !Number.isInteger(selected) ||
      selected < 1 ||
      selected > 600 ||
      draft.missedMonths.length >= 60 ||
      draft.missedMonths.includes(selected)
    ) {
      setMessage('Enter a unique month from 1 to 600.');
      return;
    }
    update({ ...draft, missedMonths: [...draft.missedMonths, selected].sort((a, b) => a - b) });
    setMissed('');
    setMessage('');
  }

  return (
    <div className="rounded-xl bg-muted/30 p-4 sm:col-span-2">
      <h3 className="text-sm font-semibold">Occasional contributions</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        Optional changes to your monthly schedule. Month 1 is the first month of your plan.
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-[7rem_minmax(0,1fr)_auto]">
        <input
          aria-label="Additional contribution month"
          type="number"
          min="1"
          max="600"
          placeholder="Month"
          value={month}
          onChange={(event) => setMonth(event.target.value)}
          className="h-10 rounded-lg border border-border bg-background px-3 text-xs"
        />
        <input
          aria-label="Additional contribution amount in naira"
          type="number"
          min="1"
          placeholder="Amount in ₦"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          className="h-10 rounded-lg border border-border bg-background px-3 text-xs"
        />
        <button
          type="button"
          onClick={addLump}
          className="inline-flex h-10 items-center justify-center gap-1 rounded-lg border border-border px-3 text-xs font-semibold"
        >
          <IconPlus size={15} /> Add
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {draft.lumpSums.map((item) => (
          <span
            key={item.month}
            className="inline-flex items-center gap-2 rounded-full bg-background px-3 py-1.5 text-xs"
          >
            Month {item.month} · {formatNaira(Number(item.amount))}
            <button
              type="button"
              aria-label={`Remove month ${item.month} contribution`}
              onClick={() =>
                update({
                  ...draft,
                  lumpSums: draft.lumpSums.filter((row) => row.month !== item.month),
                })
              }
            >
              <IconTrash size={13} />
            </button>
          </span>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input
          aria-label="Missed contribution month"
          type="number"
          min="1"
          max="600"
          placeholder="Missed month"
          value={missed}
          onChange={(event) => setMissed(event.target.value)}
          className="h-10 w-36 rounded-lg border border-border bg-background px-3 text-xs"
        />
        <button
          type="button"
          onClick={addMissed}
          className="h-10 rounded-lg border border-border px-3 text-xs font-semibold"
        >
          Add missed month
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {draft.missedMonths.map((item) => (
          <span
            key={item}
            className="inline-flex items-center gap-2 rounded-full bg-background px-3 py-1.5 text-xs"
          >
            Month {item} skipped
            <button
              type="button"
              aria-label={`Remove missed month ${item}`}
              onClick={() =>
                update({ ...draft, missedMonths: draft.missedMonths.filter((row) => row !== item) })
              }
            >
              <IconTrash size={13} />
            </button>
          </span>
        ))}
      </div>
      {message ? (
        <p role="status" className="mt-2 text-xs text-red-600">
          {message}
        </p>
      ) : null}
    </div>
  );
}
