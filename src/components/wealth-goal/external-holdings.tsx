'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { IconBuildingBank, IconPencil, IconPlus, IconTrash } from '@tabler/icons-react';
import { formatNaira } from '@/components/ownership/formatters';
import {
  deleteExternalHolding,
  getExternalHoldings,
  saveExternalHolding,
  type ExternalHolding,
  type ExternalHoldingInput,
} from '@/lib/services/external-holding-service';

const key = ['freedom-external-holdings'];
const empty: ExternalHoldingInput = {
  category: 'STOCKS',
  label: '',
  amountMinorUnits: 0,
  currency: 'NGN',
  valuedAt: new Date().toISOString().slice(0, 10),
};

export function ExternalHoldings({
  verifiedMinorUnits,
}: {
  verifiedMinorUnits?: number;
}): React.JSX.Element {
  const query = useQuery({ queryKey: key, queryFn: getExternalHoldings });
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<ExternalHoldingInput>(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const rows = query.data ?? [];
  const total = rows.reduce((sum, row) => sum + row.amountMinorUnits, 0);
  const pageSize = 5;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  function edit(row?: ExternalHolding): void {
    setEditing(row?.id ?? null);
    setForm(
      row
        ? {
            category: row.category,
            label: row.label,
            amountMinorUnits: row.amountMinorUnits,
            currency: 'NGN',
            valuedAt: row.valuedAt.slice(0, 10),
          }
        : { ...empty, valuedAt: new Date().toISOString().slice(0, 10) },
    );
    setError('');
    setOpen(true);
  }

  async function submit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (
      !form.label.trim() ||
      !Number.isSafeInteger(form.amountMinorUnits) ||
      form.amountMinorUnits <= 0
    ) {
      setError('Enter a name and a positive amount.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await saveExternalHolding(form, editing ?? undefined);
      await queryClient.invalidateQueries({ queryKey: key });
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Holding could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string): Promise<void> {
    setBusy(true);
    setError('');
    try {
      await deleteExternalHolding(id);
      await queryClient.invalidateQueries({ queryKey: key });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Holding could not be removed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-background p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl bg-brand/10 text-brand">
            <IconBuildingBank className="size-5" stroke={1.8} />
          </span>
          <div>
            <h2 className="text-base font-bold">External holdings</h2>
            <p className="text-xs text-muted-foreground">
              Member reported · excluded from verified progress
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => (open ? setOpen(false) : edit())}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-brand/20 px-3 text-xs font-semibold text-brand"
        >
          <IconPlus className="size-4" /> {open ? 'Close' : 'Add holding'}
        </button>
      </div>
      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-muted/35 p-4">
          <span className="text-xs text-muted-foreground">Reported total</span>
          <strong className="break-all text-lg tabular-nums">
            {query.isPending ? 'Loading…' : formatNaira(total / 100)}
          </strong>
        </div>
        {verifiedMinorUnits !== undefined ? (
          <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-muted/35 p-4">
            <span className="text-xs text-muted-foreground">Playtives + reported</span>
            <strong className="break-all text-lg tabular-nums">
              {query.isPending ? 'Loading…' : formatNaira((total + verifiedMinorUnits) / 100)}
            </strong>
          </div>
        ) : null}
      </div>
      {query.isError ? (
        <p role="alert" className="mt-3 text-xs text-red-700">
          Could not load holdings.{' '}
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="font-semibold underline"
          >
            Retry
          </button>
        </p>
      ) : null}
      {rows.length ? (
        <div className="mt-4 divide-y divide-border">
          {visibleRows.map((row) => (
            <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="break-words text-sm font-semibold">{row.label}</p>
                <p className="text-xs text-muted-foreground">
                  {row.category.toLowerCase()} · Valued{' '}
                  {new Date(row.valuedAt).toLocaleDateString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <strong className="break-all text-sm tabular-nums">
                  {formatNaira(row.amountMinorUnits / 100)}
                </strong>
                <button
                  type="button"
                  onClick={() => edit(row)}
                  aria-label={`Edit ${row.label}`}
                  className="grid size-9 place-items-center rounded-lg border border-border text-brand"
                >
                  <IconPencil className="size-4" />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void remove(row.id)}
                  aria-label={`Remove ${row.label}`}
                  className="grid size-9 place-items-center rounded-lg border border-border text-red-600 disabled:opacity-50"
                >
                  <IconTrash className="size-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : !query.isPending && !query.isError ? (
        <p className="mt-4 text-xs text-muted-foreground">No external holdings added.</p>
      ) : null}
      {rows.length > pageSize ? (
        <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-xs">
          <span className="text-muted-foreground">
            Page {currentPage} of {pageCount}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
              className="rounded-lg border border-border px-3 py-1.5 font-semibold disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={currentPage === pageCount}
              onClick={() => setPage(currentPage + 1)}
              className="rounded-lg border border-border px-3 py-1.5 font-semibold disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      ) : null}
      {open ? (
        <form
          onSubmit={(event) => void submit(event)}
          className="mt-5 grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-2"
        >
          <label className="text-xs font-semibold">
            Name
            <input
              required
              maxLength={80}
              value={form.label}
              onChange={(event) => setForm({ ...form, label: event.target.value })}
              className="mt-1.5 h-10 w-full rounded-lg border border-border bg-transparent px-3 text-sm"
            />
          </label>
          <label className="text-xs font-semibold">
            Category
            <select
              value={form.category}
              onChange={(event) =>
                setForm({
                  ...form,
                  category: event.target.value as ExternalHoldingInput['category'],
                })
              }
              className="mt-1.5 h-10 w-full rounded-lg border border-border bg-transparent px-3 text-sm"
            >
              <option value="STOCKS">Stocks and funds</option>
              <option value="SAVINGS">Savings and fixed income</option>
              <option value="OTHER">Other</option>
            </select>
          </label>
          <label className="text-xs font-semibold">
            Current value (₦)
            <input
              type="number"
              required
              min="0.01"
              step="0.01"
              value={form.amountMinorUnits ? form.amountMinorUnits / 100 : ''}
              onChange={(event) =>
                setForm({ ...form, amountMinorUnits: Math.round(Number(event.target.value) * 100) })
              }
              className="mt-1.5 h-10 w-full rounded-lg border border-border bg-transparent px-3 text-sm"
            />
          </label>
          <label className="text-xs font-semibold">
            Valuation date
            <input
              type="date"
              required
              max={new Date().toISOString().slice(0, 10)}
              value={form.valuedAt.slice(0, 10)}
              onChange={(event) => setForm({ ...form, valuedAt: event.target.value })}
              className="mt-1.5 h-10 w-full rounded-lg border border-border bg-transparent px-3 text-sm"
            />
          </label>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={busy}
              className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white disabled:opacity-50"
            >
              {busy ? 'Saving…' : editing ? 'Save changes' : 'Add holding'}
            </button>
          </div>
        </form>
      ) : null}
      {error ? (
        <p role="alert" className="mt-3 text-xs text-red-700">
          {error}
        </p>
      ) : null}
      <p className="mt-4 text-[11px] text-muted-foreground">
        NGN values only until an approved currency conversion source is available. These figures are
        not verified by Playtives.
      </p>
    </section>
  );
}
