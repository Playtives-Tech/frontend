'use client';

import { useState } from 'react';
import { IconShare, IconX } from '@tabler/icons-react';
import { formatNaira } from '@/components/ownership/formatters';

function xml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character]!,
  );
}

function cardSvg(name: string, amount: string, target: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080"><rect width="1080" height="1080" fill="#073f30"/><circle cx="1000" cy="80" r="360" fill="#146c4f"/><circle cx="40" cy="1050" r="330" fill="#146c4f"/><text x="90" y="135" font-family="Arial,sans-serif" font-size="54" font-weight="700" fill="#ffffff">playtives</text><text x="90" y="330" font-family="Arial,sans-serif" font-size="46" fill="#c9e9d8">MY WEALTH GOAL</text><text x="90" y="440" font-family="Arial,sans-serif" font-size="38" fill="#ffffff">Monthly passive income goal</text><text x="90" y="545" font-family="Arial,sans-serif" font-size="76" font-weight="700" fill="#ffffff">${xml(amount)}</text><text x="90" y="660" font-family="Arial,sans-serif" font-size="38" fill="#c9e9d8">Target wealth: ${xml(target)}</text><text x="90" y="760" font-family="Arial,sans-serif" font-size="35" fill="#ffffff">${xml(name)}</text><text x="90" y="930" font-family="Arial,sans-serif" font-size="27" fill="#c9e9d8">Personal goal, not a guaranteed return · playtives.com</text></svg>`;
}

export function ShareGoalCard({
  name,
  goalMinorUnits,
  targetMinorUnits,
}: {
  name: string;
  goalMinorUnits: number;
  targetMinorUnits: number | null;
}): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const [showName, setShowName] = useState(false);
  const [showAmounts, setShowAmounts] = useState(false);
  const [message, setMessage] = useState('');
  const shownName = showName ? name : 'Playtives member';
  const amount = showAmounts ? formatNaira(goalMinorUnits / 100) : 'Private';
  const target =
    showAmounts && targetMinorUnits != null ? formatNaira(targetMinorUnits / 100) : 'Private';

  async function share(): Promise<void> {
    setMessage('');
    try {
      const svg = cardSvg(shownName, amount, target);
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 1080;
        canvas.height = 1080;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Card export is unavailable');
        context.drawImage(image, 0, 0);
        const png = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob(
            (result) => (result ? resolve(result) : reject(new Error('Could not make the card'))),
            'image/png',
          ),
        );
        const file = new File([png], 'playtives-wealth-goal.png', { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] }))
          await navigator.share({ files: [file], title: 'My Wealth Goal' });
        else {
          const download = URL.createObjectURL(png);
          const anchor = document.createElement('a');
          anchor.href = download;
          anchor.download = file.name;
          anchor.click();
          URL.revokeObjectURL(download);
          setMessage('Card downloaded. You can share the PNG when ready.');
        }
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setMessage(error instanceof Error ? error.message : 'Could not share the card.');
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold"
      >
        <IconShare size={17} /> Share goal card
      </button>
      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Preview Wealth Goal card"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-background p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Share my goal</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close preview"
                className="rounded-lg p-2"
              >
                <IconX size={20} />
              </button>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Your name and amounts are hidden unless you choose to show them.
            </p>
            <div className="mt-4 aspect-square overflow-hidden rounded-2xl bg-[#073f30] p-7 text-white">
              <p className="text-xl font-bold">playtives</p>
              <p className="mt-16 text-xs uppercase tracking-widest text-emerald-100">
                My Wealth Goal
              </p>
              <p className="mt-4 text-xs">Monthly passive income goal</p>
              <p className="mt-2 text-3xl font-bold">{amount}</p>
              <p className="mt-6 text-sm">Target wealth: {target}</p>
              <p className="mt-8 text-sm">{shownName}</p>
              <p className="mt-12 text-[11px] text-emerald-100">
                Personal goal, not a guaranteed return · playtives.com
              </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-4 text-xs">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={showName}
                  onChange={(event) => setShowName(event.target.checked)}
                />{' '}
                Show my name
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={showAmounts}
                  onChange={(event) => setShowAmounts(event.target.checked)}
                />{' '}
                Show amounts
              </label>
            </div>
            {message ? (
              <p role="status" className="mt-3 text-xs text-muted-foreground">
                {message}
              </p>
            ) : null}
            <button
              type="button"
              onClick={() => void share()}
              className="mt-5 w-full rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white"
            >
              Share or download PNG
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
