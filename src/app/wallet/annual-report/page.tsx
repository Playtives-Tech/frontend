'use client';

import {
  IconChevronDown,
  IconPrinter,
  IconChartBar,
  IconShare,
  IconDownload,
  IconX,
  IconCompass,
  IconBuildingBank,
  IconUsers,
  IconCalendarPlus,
  IconInfoCircle,
} from '@tabler/icons-react';
import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import { BackButton } from '@/components/ui/back-button';
import { createMemberAnnualInfographic, createParticipationRankCard } from '@/lib/member-annual-infographic';
import { useAuthStore } from '@/stores/use-auth-store';
import {
  getMemberAnnualReport,
  getMemberAnnualSource,
  type AnnualMetric,
  type AnnualSourcePage,
  type MemberAnnualReport,
} from '@/lib/services/member-annual-report-service';

const names: Record<string, string> = {
  transferDeposits: 'Bank deposits',
  paystackDeposits: 'Online deposits',
  adminCredits: 'Added funds',
  withdrawals: 'Withdrawn to bank',
  withdrawalFees: 'Withdrawal fees',
  walletOwnerships: 'Paid from wallet',
  externalOwnerships: 'Paid directly',
  earningsPaid: 'Profit paid',
  earningsRolled: 'Profit reinvested',
  principalReturned: 'Capital returned',
  collectiveContributions: 'Collective contributions',
  collectiveReturns: 'Collective returns',
  collectiveWithdrawals: 'Collective withdrawals',
};
const groups = [
  {
    title: 'Money in & out',
    keys: ['transferDeposits', 'paystackDeposits', 'adminCredits', 'withdrawals', 'withdrawalFees'],
  },
  { title: 'Returns', keys: ['earningsPaid', 'earningsRolled'] },
  {
    title: 'Wealth Collective',
    keys: ['collectiveContributions', 'collectiveReturns', 'collectiveWithdrawals'],
  },
];
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const money = (minor: number) =>
  new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(minor / 100);
const total = (metrics: AnnualMetric[], keys: string[]) =>
  metrics
    .filter((item) => keys.includes(item.key))
    .reduce((sum, item) => sum + item.amountMinorUnits, 0);

export default function MemberAnnualReportPage(): React.JSX.Element {
  const memberName = useAuthStore((state) => state.user?.name);
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const [report, setReport] = useState<MemberAnnualReport | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [preparingPdf, setPreparingPdf] = useState(false);
  const [printRows, setPrintRows] = useState<Record<string, AnnualSourcePage['items']>>({});
  const [shareImage, setShareImage] = useState<{ kind: 'financial' | 'rank'; url: string; blob: Blob } | null>(null);
  const [preparingShare, setPreparingShare] = useState(false);

  useEffect(
    () => () => {
      if (shareImage) URL.revokeObjectURL(shareImage.url);
    },
    [shareImage],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setOpenKey(null);
    setShareImage(null);
    getMemberAnnualReport(year)
      .then((value) => {
        if (active) setReport(value);
      })
      .catch(() => {
        if (active) setError('Your report could not be loaded. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [year]);

  const monthly = useMemo(
    () =>
      months.map((_, index) => {
        const amount = (keys: string[]) =>
          report?.metrics
            .filter((item) => keys.includes(item.key))
            .flatMap((item) => item.months)
            .filter((item) => item.month === String(index + 1).padStart(2, '0'))
            .reduce((sum, item) => sum + item.amountMinorUnits, 0) ?? 0;
        return {
          deposits: amount(['transferDeposits', 'paystackDeposits', 'adminCredits']),
          opportunities: amount(['walletOwnerships', 'externalOwnerships']),
          returns: amount(['earningsPaid', 'earningsRolled', 'collectiveReturns']),
        };
      }),
    [report],
  );
  const maxMonth = Math.max(
    1,
    ...monthly.map((item) => Math.max(item.deposits, item.opportunities, item.returns)),
  );
  const metrics = report?.metrics ?? [];

  async function savePdf() {
    if (!report || preparingPdf) return;
    setPreparingPdf(true);
    setError('');
    try {
      const entries = await Promise.all(
        report.metrics.map(async (metric) => {
          if (metric.count === 0) return [metric.key, []] as const;
          const first = await getMemberAnnualSource(year, metric.key, 1);
          const pages = await Promise.all(
            Array.from({ length: Math.ceil(first.total / first.limit) - 1 }, (_, index) =>
              getMemberAnnualSource(year, metric.key, index + 2),
            ),
          );
          return [metric.key, [first, ...pages].flatMap((page) => page.items)] as const;
        }),
      );
      setPrintRows(Object.fromEntries(entries));
      window.setTimeout(() => window.print(), 100);
    } catch {
      setError('Could not prepare the full PDF breakdown. Please try again.');
    } finally {
      setPreparingPdf(false);
    }
  }

  async function openShareImage(kind: 'financial' | 'rank') {
    if (!report || preparingShare) return;
    setPreparingShare(true);
    setError('');
    try {
      const blob = kind === 'financial' ? await createMemberAnnualInfographic(report) : await createParticipationRankCard(report, memberName);
      setShareImage({ kind, url: URL.createObjectURL(blob), blob });
    } catch {
      setError('Could not prepare your share card. Please try again.');
    } finally {
      setPreparingShare(false);
    }
  }

  async function shareInfographic() {
    if (!shareImage) return;
    const file = new File([shareImage.blob], `playtives-${year}-${shareImage.kind === 'rank' ? 'participation-rank' : 'year-in-money'}.png`, {
      type: 'image/png',
    });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ title: shareImage.kind === 'rank' ? `My ${year} Playtives participation rank` : `My ${year} Playtives year`, files: [file] });
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        downloadInfographic();
      }
    } else downloadInfographic();
  }

  function downloadInfographic() {
    if (!shareImage) return;
    const link = document.createElement('a');
    link.href = shareImage.url;
    link.download = `playtives-${year}-${shareImage.kind === 'rank' ? 'participation-rank' : 'year-in-money'}.png`;
    link.click();
  }

  return (
    <div
      data-annual-report-print
      className="mx-auto max-w-5xl px-4 py-6 sm:px-8 lg:px-10 print:max-w-none print:px-0"
    >
      <style>{`@media print {
        @page { size: A4; margin: 16mm; }
        body * { visibility: hidden !important; }
        [data-annual-report-print], [data-annual-report-print] * { visibility: visible !important; }
        [data-annual-report-print] { position: absolute; inset: 0 auto auto 0; width: 100%; padding: 0 !important; color: #17231f !important; background: white !important; }
        [data-annual-report-print] .annual-keep { break-inside: avoid; page-break-inside: avoid; }
        [data-annual-report-print] .annual-screen-breakdown { display: none !important; }
        [data-annual-report-print] .annual-pdf-breakdown { display: block !important; }
        [data-annual-report-print] .annual-chart { display: none !important; }
        [data-annual-report-print] .annual-pdf-table { display: table !important; }
        [data-annual-report-print] .annual-pdf-record { break-inside: avoid; page-break-inside: avoid; }
        [data-annual-report-print] h2, [data-annual-report-print] h3 { break-after: avoid; page-break-after: avoid; }
        [data-annual-report-print] thead { display: table-header-group; }
      }`}</style>
      <div className="print:hidden">
        <BackButton label="Wallet" />
      </div>
      <header className="mt-5 flex flex-wrap items-end justify-between gap-4 print:mt-0">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[.22em] text-brand">
            Your year in money
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Financial year {year}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            A clear view of your Playtives activity.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <select
            aria-label="Reporting year"
            value={year}
            onChange={(event) => setYear(Number(event.target.value))}
            className="rounded-xl border bg-background px-3 py-2 text-sm font-medium"
          >
            {Array.from({ length: currentYear - 2020 + 1 }, (_, index) => currentYear - index).map(
              (item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ),
            )}
          </select>
          <button
            type="button"
            onClick={() => void openShareImage('rank')}
            disabled={!report || preparingShare}
            className="inline-flex items-center gap-2 rounded-xl border border-brand bg-background px-3 py-2 text-sm font-semibold text-brand disabled:opacity-50"
          >
            <IconShare className="size-4" />
            {preparingShare ? 'Preparing…' : 'Share my rank'}
          </button>
          <button
            type="button"
            onClick={() => void openShareImage('financial')}
            disabled={!report || preparingShare}
            className="inline-flex items-center gap-2 rounded-xl bg-brand px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            <IconShare className="size-4" />
            Share finances
          </button>
          <button
            type="button"
            onClick={() => void savePdf()}
            disabled={!report || preparingPdf}
            className="inline-flex items-center gap-2 rounded-xl border bg-background px-3 py-2 text-sm font-medium disabled:opacity-50"
          >
            <IconPrinter className="size-4" />
            {preparingPdf ? 'Preparing PDF…' : 'Save PDF'}
          </button>
        </div>
      </header>

      {error && (
        <p className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}
      {shareImage && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-3 print:hidden"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShareImage(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={shareImage.kind === 'rank' ? 'Share participation rank' : 'Share financial year infographic'}
            className="flex max-h-[95dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-background shadow-2xl"
          >
            <div className="flex items-center justify-between border-b px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold">{shareImage.kind === 'rank' ? 'Your participation rank' : 'Your year, at a glance'}</h2>
                <p className="text-xs text-muted-foreground">{shareImage.kind === 'rank' ? 'A card for your journey' : 'A shareable financial summary'}</p>
              </div>
              <button
                type="button"
                onClick={() => setShareImage(null)}
                aria-label="Close infographic"
                className="grid size-8 place-items-center rounded-full hover:bg-muted"
              >
                <IconX className="size-4" />
              </button>
            </div>
            <div className="min-h-0 overflow-y-auto bg-muted/40 p-3">
              <Image
                src={shareImage.url}
                alt={shareImage.kind === 'rank' ? `${year} Playtives participation rank card` : `${year} Playtives financial year infographic`}
                width={shareImage.kind === 'rank' ? 900 : 1080}
                height={shareImage.kind === 'rank' ? 1600 : 1350}
                unoptimized
                className="mx-auto h-auto w-full rounded-lg shadow-sm"
              />
            </div>
            <div className="flex gap-2 border-t p-3">
              <button
                type="button"
                onClick={downloadInfographic}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold"
              >
                <IconDownload className="size-4" />
                Download PNG
              </button>
              <button
                type="button"
                onClick={() => void shareInfographic()}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-3 py-2.5 text-xs font-semibold text-white"
              >
                <IconShare className="size-4" />
                Share
              </button>
            </div>
          </div>
        </div>
      )}
      {loading ? (
        <div className="mt-7 grid gap-4 sm:grid-cols-3" aria-label="Loading annual report">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-40 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      ) : (
        report && (
          <>
            <section className="annual-keep mt-7 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-white p-5 sm:p-7" aria-label="Participation score">
              <div className="flex flex-wrap items-start justify-between gap-5">
                <div className="max-w-xl">
                  <p className="text-[11px] font-semibold uppercase tracking-[.2em] text-brand">Your participation</p>
                  <h2 className="mt-2 text-xl font-semibold text-slate-900">{report.participationScore.rank}{report.participationScore.level ? ` · Level ${report.participationScore.level}` : ''}</h2>
                  <p className="mt-2 text-sm text-slate-600">{report.participationScore.message}</p>
                </div>
                <div className="min-w-28 rounded-2xl bg-brand px-5 py-4 text-center text-white">
                  <span className="text-3xl font-semibold tabular-nums">{report.participationScore.total}</span><span className="text-sm text-white/70"> / 100</span>
                  <p className="text-[10px] uppercase tracking-widest text-white/75">Score</p>
                </div>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {([
                  ['coFunding', 'Co-funding'], ['coOwnership', 'Asset co-ownership'],
                  ['collectiveMembership', 'Wealth Collective'], ['collectiveTopUps', 'Monthly top-ups'],
                ] as const).map(([key, label]) => {
                  const item = report.participationScore.categories[key];
                  const CategoryIcon = key === 'coFunding' ? IconCompass : key === 'coOwnership' ? IconBuildingBank : key === 'collectiveMembership' ? IconUsers : IconCalendarPlus;
                  return <div key={key} className="flex items-center gap-3 rounded-xl border border-emerald-100 bg-white p-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-emerald-50 text-brand"><CategoryIcon className="size-4" /></span>
                    <div className="min-w-0 flex-1"><div className="flex flex-wrap items-baseline justify-between gap-1 text-sm"><span className="font-medium">{label}</span><span className="text-[11px] text-muted-foreground">{item.eligible === 0 ? 'Not yet eligible' : `${item.achieved} / ${item.eligible}`}</span></div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-emerald-100"><div className="h-full rounded-full bg-brand" style={{ width: `${item.points / item.maximum * 100}%` }} /></div></div>
                    <strong className="w-14 shrink-0 text-right text-xs tabular-nums">{Math.round(item.points)} / {item.maximum}</strong>
                  </div>;
                })}
              </div>
              {report.participationScore.actions.length > 0 && <div className="mt-5">
                <div className="flex items-center justify-between gap-2"><h3 className="text-xs font-semibold uppercase tracking-wider text-brand">Explore next</h3><span className="text-[11px] text-muted-foreground">At your pace</span></div>
                <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{report.participationScore.actions.map((action) => {
                  const isFunding = action.startsWith('Explore suitable');
                  const isOwnership = action.startsWith('Learn how asset');
                  const isCollective = action.startsWith('Explore how the Wealth');
                  const ActionIcon = isFunding ? IconCompass : isOwnership ? IconBuildingBank : isCollective ? IconUsers : IconCalendarPlus;
                  const title = isFunding ? 'Explore co-funding' : isOwnership ? 'Learn about co-owning' : isCollective ? 'Explore Wealth Collective' : 'Plan a top-up';
                  return <div key={action} className="flex items-center gap-3 rounded-xl border bg-white px-3 py-2.5"><span className="grid size-8 place-items-center rounded-lg bg-emerald-50 text-brand"><ActionIcon className="size-4" /></span><span className="text-xs font-medium">{title}</span></div>;
                })}</div>
              </div>}
              <details className="mt-4 text-[11px] text-slate-500"><summary className="inline-flex cursor-pointer items-center gap-1"><IconInfoCircle className="size-3.5" /> About this score</summary><p className="mt-2">{report.participationScore.note}</p></details>
            </section>
            <section
              className="annual-keep mt-7 grid gap-3 sm:grid-cols-3"
              aria-label="Year at a glance"
            >
              <Hero
                label="Added to wallet"
                value={total(metrics, ['transferDeposits', 'paystackDeposits', 'adminCredits'])}
              />
              <Hero
                label="Opportunities joined"
                value={total(metrics, ['walletOwnerships', 'externalOwnerships'])}
              />
              <Hero
                label="Returns recorded"
                value={total(metrics, ['earningsPaid', 'earningsRolled', 'collectiveReturns'])}
              />
            </section>

            <section className="annual-chart mt-4 rounded-2xl border bg-background p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <IconChartBar className="size-4 text-brand" />
                  <h2 className="text-sm font-semibold">Monthly activity</h2>
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                  <Legend color="bg-emerald-700" label="Added" />
                  <Legend color="bg-amber-500" label="Opportunities" />
                  <Legend color="bg-sky-500" label="Returns" />
                </div>
              </div>
              <div
                className="mt-4 flex gap-1 overflow-x-auto pb-1 sm:gap-2"
                aria-label="Monthly financial activity"
              >
                {monthly.map((item, index) => (
                  <div
                    key={months[index]}
                    className="min-w-[3.25rem] flex-1 text-center sm:min-w-0"
                    title={`${months[index]}: Added ${money(item.deposits)}, opportunities ${money(item.opportunities)}, returns ${money(item.returns)}`}
                  >
                    <div className="flex h-20 items-end justify-center gap-0.5 border-b pb-1 sm:h-24 sm:gap-1">
                      {(['deposits', 'opportunities', 'returns'] as const).map((key) => (
                        <span
                          key={key}
                          className={`w-1.5 rounded-t-sm sm:w-2.5 ${key === 'deposits' ? 'bg-emerald-700' : key === 'opportunities' ? 'bg-amber-500' : 'bg-sky-500'}`}
                          style={{
                            height: `${Math.max(item[key] ? 4 : 0, (item[key] / maxMonth) * 100)}%`,
                          }}
                        />
                      ))}
                    </div>
                    <span className="mt-1.5 block text-[10px] text-muted-foreground sm:text-xs">
                      {months[index]}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <table className="annual-pdf-table mt-5 hidden w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b">
                  <th className="py-2">Month</th>
                  <th className="py-2 text-right">Added</th>
                  <th className="py-2 text-right">Opportunities</th>
                  <th className="py-2 text-right">Returns</th>
                </tr>
              </thead>
              <tbody>
                {monthly.map((item, index) => (
                  <tr key={months[index]} className="border-b">
                    <td className="py-1.5">{months[index]}</td>
                    <td className="py-1.5 text-right">{money(item.deposits)}</td>
                    <td className="py-1.5 text-right">{money(item.opportunities)}</td>
                    <td className="py-1.5 text-right">{money(item.returns)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="annual-screen-breakdown mt-4 space-y-4">
              <section className="rounded-2xl border bg-background p-4 sm:p-5">
                <h2 className="text-sm font-semibold">Opportunities</h2>
                <p className="mt-1 text-xs text-muted-foreground">Activity during {year}</p>
                <div className="mt-4 space-y-3">
                  {report.opportunities.map((item) => (
                    <div key={item.structure} className="min-w-0 rounded-xl border bg-muted/20 p-4">
                      <p className="text-xs font-semibold text-brand">
                        {item.structure === 'CO_OWNERSHIP' ? 'Co-own' : 'Co-fund'}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-x-10 gap-y-4">
                        <div><p className="text-[11px] text-muted-foreground">Joined this year · {item.commitmentCount}</p><p className="mt-1 break-all text-base font-semibold tabular-nums">{money(item.committedMinorUnits)}</p></div>
                        <div><p className="text-[11px] text-muted-foreground">Capital returned this year · {item.returnCount}</p><p className="mt-1 break-all text-base font-semibold tabular-nums">{money(item.returnedMinorUnits)}</p></div>
                      </div>
                      {item.returnedFromEarlierYearsCount > 0 && <p className="mt-3 text-[11px] text-muted-foreground">{item.returnedFromEarlierYearsCount} returned {item.returnedFromEarlierYearsCount === 1 ? 'position began' : 'positions began'} before {year}.</p>}
                      {item.returnedLegacyCount > 0 && <p className="mt-2 text-[11px] text-muted-foreground">{item.returnedLegacyCount} {item.returnedLegacyCount === 1 ? 'return came' : 'returns came'} from imported ownership records. These are separate from new joins.</p>}
                      {item.returnCount > 0 && <p className="mt-1 text-[11px] text-muted-foreground">Original commitment of returned positions: {money(item.returnedOriginalMinorUnits)}</p>}
                    </div>
                  ))}
                </div>
                <div className="mt-3 divide-y border-t">
                  {['walletOwnerships', 'externalOwnerships', 'principalReturned'].map((key) => {
                    const metric = metrics.find((item) => item.key === key);
                    return metric ? (
                      <div key={key} className="py-3">
                        <button
                          type="button"
                          onClick={() => setOpenKey(openKey === key ? null : key)}
                          className="flex w-full items-center justify-between gap-3 text-left"
                        >
                          <span className="text-xs text-muted-foreground">{names[key]}</span>
                          <span className="flex items-center gap-2 text-xs font-semibold tabular-nums">
                            {money(metric.amountMinorUnits)}
                            <IconChevronDown
                              className={`size-4 text-muted-foreground transition ${openKey === key ? 'rotate-180' : ''}`}
                            />
                          </span>
                        </button>
                        {openKey === key && <SourceDetails year={year} metric={metric} />}
                      </div>
                    ) : null;
                  })}
                </div>
              </section>
              {groups.map((group) => (
                <section key={group.title} className="rounded-2xl border bg-background p-4 sm:p-5">
                  <h2 className="text-sm font-semibold">{group.title}</h2>
                  <div className="mt-2 divide-y">
                    {group.keys.map((key) => {
                      const metric = metrics.find((item) => item.key === key);
                      return metric ? (
                        <div key={key} className="py-3">
                          <button
                            type="button"
                            onClick={() => setOpenKey(openKey === key ? null : key)}
                            className="flex w-full items-center justify-between gap-3 text-left print:pointer-events-none"
                          >
                            <span className="min-w-0 text-xs text-muted-foreground sm:text-sm">
                              {names[key]}
                            </span>
                            <span className="flex shrink-0 items-center gap-2 text-xs font-semibold tabular-nums sm:text-sm">
                              {money(metric.amountMinorUnits)}
                              <IconChevronDown
                                className={`size-4 text-muted-foreground transition print:hidden ${openKey === key ? 'rotate-180' : ''}`}
                              />
                            </span>
                          </button>
                          {openKey === key && <SourceDetails year={year} metric={metric} />}
                        </div>
                      ) : null;
                    })}
                  </div>
                </section>
              ))}
            </div>
            <div className="annual-pdf-breakdown mt-6 hidden">
              <h2 className="mb-3 text-base font-semibold">Opportunities</h2>
              <div className="space-y-3">
                {report.opportunities.map((item) => (
                  <section key={item.structure} className="annual-keep rounded-xl border p-3">
                    <h3 className="text-xs font-semibold">
                      {item.structure === 'CO_OWNERSHIP' ? 'Co-own' : 'Co-fund'}
                    </h3>
                    <p className="mt-1 text-sm font-semibold">Joined this year: {money(item.committedMinorUnits)}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {item.commitmentCount} joined · {item.returnCount} capital returns this year: {money(item.returnedMinorUnits)}
                    </p>
                    {item.returnedFromEarlierYearsCount > 0 && <p className="text-[10px] text-muted-foreground">{item.returnedFromEarlierYearsCount} returned positions began before {year}.</p>}
                    {item.returnedLegacyCount > 0 && <p className="text-[10px] text-muted-foreground">{item.returnedLegacyCount} returns came from imported ownership records, separate from new joins.</p>}
                    {item.returnCount > 0 && <p className="text-[10px] text-muted-foreground">Original commitment of returned positions: {money(item.returnedOriginalMinorUnits)}</p>}
                  </section>
                ))}
              </div>
              {groups.map((group) => (
                <section key={group.title} className="annual-keep mt-5">
                  <h2 className="border-b pb-1 text-sm font-semibold">{group.title}</h2>
                  <div className="divide-y">
                    {group.keys.map((key) => {
                      const metric = metrics.find((item) => item.key === key);
                      return metric ? (
                        <div key={key} className="flex justify-between gap-4 py-1.5 text-xs">
                          <span>{names[key]}</span>
                          <strong>{money(metric.amountMinorUnits)}</strong>
                        </div>
                      ) : null;
                    })}
                  </div>
                </section>
              ))}
              <h2 className="mt-7 border-b pb-2 text-base font-semibold">Record breakdown</h2>
              {metrics
                .filter((metric) => metric.count > 0)
                .map((metric) => (
                  <section key={metric.key} className="mt-5">
                    <div className="flex justify-between gap-3 border-b pb-1.5 text-xs">
                      <h3 className="font-semibold">{names[metric.key]}</h3>
                      <strong>{money(metric.amountMinorUnits)}</strong>
                    </div>
                    <div className="divide-y">
                      {(printRows[metric.key] ?? []).map((item) => (
                        <div
                          key={item.id}
                          className="annual-pdf-record flex justify-between gap-4 py-1.5 text-[10px]"
                        >
                          <span>
                            <span className="font-medium">
                              {item.opportunityTitle || names[metric.key]}
                            </span>
                            <span className="ml-2 text-muted-foreground">
                              {new Date(item.date).toLocaleDateString('en-GB', {
                                timeZone: 'Africa/Lagos',
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          </span>
                          <strong className="shrink-0">{money(item.amountMinorUnits)}</strong>
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
            </div>
            <p className="mt-4 text-[11px] leading-5 text-muted-foreground">
              {report.note} Figures reflect records currently available and may change if a
              transaction is corrected.
            </p>
            <div className="mt-4 text-right text-xs text-muted-foreground print:hidden">
              <Link href="/wallet/activity" className="font-semibold text-brand hover:underline">
                View wallet activity →
              </Link>
            </div>
          </>
        )
      )}
    </div>
  );
}

function Hero({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0 rounded-2xl border bg-background p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-2 break-words text-lg font-semibold tabular-nums sm:text-xl">
        {money(value)}
      </p>
    </div>
  );
}
function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <i className={`size-2 rounded-full ${color}`} />
      {label}
    </span>
  );
}

function SourceDetails({ year, metric }: { year: number; metric: AnnualMetric }) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AnnualSourcePage | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    getMemberAnnualSource(year, metric.key, page)
      .then((value) => {
        if (active) setData(value);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [year, metric.key, page]);
  return (
    <div className="mt-3 rounded-xl bg-muted/40 p-3 text-xs">
      <p className="text-muted-foreground">
        {metric.count} record{metric.count === 1 ? '' : 's'}
      </p>
      {error ? (
        <p className="mt-2 text-red-600">Could not load records.</p>
      ) : !data ? (
        <p className="mt-2 text-muted-foreground">Loading records…</p>
      ) : (
        <>
          <div className="mt-2 divide-y">
            {data.items.map((item) => (
              <div key={item.id} className="flex justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block">
                    {item.opportunityTitle ||
                      new Date(item.date).toLocaleDateString('en-GB', {
                        timeZone: 'Africa/Lagos',
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                  </span>
                  {item.opportunityTitle && (
                    <span className="text-muted-foreground">
                      {new Date(item.date).toLocaleDateString('en-GB', {
                        timeZone: 'Africa/Lagos',
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  )}
                </span>
                <strong className="shrink-0 tabular-nums">{money(item.amountMinorUnits)}</strong>
              </div>
            ))}
          </div>
          {data.total > data.limit && (
            <div className="mt-2 flex items-center justify-between">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="text-brand disabled:opacity-40"
              >
                Previous
              </button>
              <span>
                {page} / {Math.ceil(data.total / data.limit)}
              </span>
              <button
                type="button"
                disabled={page * data.limit >= data.total}
                onClick={() => setPage(page + 1)}
                className="text-brand disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
