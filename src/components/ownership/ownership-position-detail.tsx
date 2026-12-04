'use client';

import {
  IconArrowLeft as ArrowLeft,
  IconCalendar as CalendarDays,
  IconCircleCheck as CheckCircle2,
  IconClock as Clock3,
  IconRefresh as RefreshCw,
  IconWallet as WalletCards,
  IconMinus as Minus,
  IconPlus as Plus,
  IconInfoCircle,
  IconFileText,
  IconDownload,
  IconX as X,
} from '@tabler/icons-react';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import {
  getOwnershipCapitalReturn,
  getOwnershipProjection,
  addOwnershipUnits,
  type MemberMaturityPayout,
  type MemberOwnershipDistribution,
  type Ownership,
} from '@/lib/services/ownership-service';
import { BalanceAmount } from '@/components/ui/balance-amount';
import { formatReturnSchedule } from '@/lib/opportunities';
import { formatNaira } from './formatters';
import { AboutOpportunityModal } from './opportunity-overview';
import { MarkdownContent } from './agreement-preview';
import { notify } from '@/lib/notify';
import { ButtonLoadingContent } from '@/components/ui/loading-indicator';
import { UnitQuantityInput } from './unit-quantity-input';
import { isAwaitingDealStart } from '@/lib/ownership-start';

type OwnershipPositionDetailProps = Readonly<{
  ownership: Ownership;
  payout?: MemberMaturityPayout;
  distributions: MemberOwnershipDistribution[];
  onOwnershipUpdated: (ownership: Ownership) => void;
  backHref?: string;
}>;

function DetailMetric({
  label,
  value,
  supportingText,
}: Readonly<{
  label: string;
  value: React.ReactNode;
  supportingText?: string;
}>): React.JSX.Element {
  return (
    <div className="rounded-lg bg-surface px-3 py-2.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-semibold">{value}</p>
      {supportingText ? (
        <p className="mt-0.5 text-[11px] text-muted-foreground">{supportingText}</p>
      ) : null}
    </div>
  );
}

export function OwnershipPositionDetail({
  ownership,
  payout,
  distributions,
  onOwnershipUpdated,
  backHref = '/ownership',
}: OwnershipPositionDetailProps): React.JSX.Element {
  const [additionalUnits, setAdditionalUnits] = useState(1);
  const [addingUnits, setAddingUnits] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [agreementOpen, setAgreementOpen] = useState(false);
  const opportunity = ownership.opportunityId;
  const completed = ownership.status === 'COMPLETED';
  const startsAt = opportunity.commencementDate ?? ownership.commencementDate;
  const awaitingStart = ownership.status === 'ACTIVE' && isAwaitingDealStart(startsAt);
  const awaitingSettlement = completed && payout?.status !== 'APPROVED';
  const projection = getOwnershipProjection(ownership);
  const formatDate = (value: string | null) =>
    value
      ? new Date(value).toLocaleDateString('en-NG', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          timeZone: 'Africa/Lagos',
        })
      : 'Not set';
  const additionalCost = (opportunity.pricePerUnitMinorUnits * additionalUnits) / 100;
  const submitAdditionalUnits = async () => {
    setAddingUnits(true);
    try {
      const updated = await addOwnershipUnits(ownership, additionalUnits, crypto.randomUUID());
      onOwnershipUpdated(updated);
      setAdditionalUnits(1);
      notify.success('Additional units added successfully');
    } catch (error) {
      notify.error(error instanceof Error ? error.message : 'Additional units could not be added');
    } finally {
      setAddingUnits(false);
    }
  };
  return (
    <div className="mx-auto max-w-4xl px-5 py-6 sm:px-8 lg:px-10">
      <Link
        href={backHref}
        className="inline-flex h-9 items-center gap-2 rounded-lg border bg-background px-3 text-xs font-semibold text-muted-foreground transition hover:border-brand/35 hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Back
      </Link>
      <section className="mt-5 overflow-hidden rounded-xl border bg-background">
        <div className="relative aspect-[16/7] min-h-44 bg-muted">
          {opportunity.imageUrl ? (
            <Image
              src={opportunity.imageUrl}
              unoptimized
              alt={opportunity.imageAlt}
              fill
              priority
              sizes="(min-width: 1024px) 960px, 100vw"
              className="object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm font-semibold text-muted-foreground">
              {opportunity.historicalOnly ? 'Historical ownership' : 'Opportunity ownership'}
            </div>
          )}
          {opportunity.imageUrl && (
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
          )}
        </div>
        <div className="relative -mt-5 rounded-t-xl bg-background p-4 sm:p-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-2.5 py-1 text-[11px] font-semibold text-brand">
            {completed && !awaitingSettlement ? (
              <CheckCircle2 className="size-3.5" />
            ) : (
              <Clock3 className="size-3.5" />
            )}
            {awaitingSettlement
              ? 'Awaiting settlement'
              : completed
                ? 'Completed ownership'
                : awaitingStart
                  ? 'Awaiting start'
                  : 'Active ownership'}
          </span>
          <h1 className="mt-3 font-sans text-[18px] font-semibold tracking-tight sm:text-[18px]">
            {opportunity.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {ownership.units} {ownership.units === 1 ? 'unit' : 'units'}
          </p>
          {!opportunity.historicalOnly && opportunity.slug ? (
            <div className={`mt-4 grid gap-2 ${opportunity.agreement ? 'grid-cols-2' : ''}`}>
              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand px-3 text-sm font-semibold text-brand-foreground transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
              >
                <IconInfoCircle className="size-4" stroke={1.8} aria-hidden="true" />
                About
              </button>
              {opportunity.agreement ? (
                <button
                  type="button"
                  onClick={() => setAgreementOpen(true)}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-brand/25 bg-background px-3 text-sm font-semibold text-brand transition hover:bg-brand/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <IconFileText className="size-4" stroke={1.8} aria-hidden="true" />
                  Agreement
                </button>
              ) : null}
            </div>
          ) : null}
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <DetailMetric
              label="Your contribution"
              value={<BalanceAmount value={formatNaira(ownership.amountMinorUnits / 100)} toggle />}
            />
            <DetailMetric
              label={`Projected ${formatReturnSchedule(ownership.returnSchedule).toLowerCase()} distribution`}
              value={<BalanceAmount value={projection.amount} />}
              supportingText={`${projection.rate} ${ownership.returnSchedule.toLowerCase()} rate`}
            />
          </div>
          <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
            <CalendarDays className="mt-0.5 size-4 shrink-0 text-brand" />
            <span>
              {opportunity.historicalOnly ? 'Recorded' : 'Acquired'}{' '}
              {formatDate(ownership.createdAt)} ·{' '}
              {ownership.termType === 'LIFE_OF_ASSET'
                ? `Capital returns — ${getOwnershipCapitalReturn(ownership)}`
                : `Principal return ${formatDate(ownership.maturityAt)}`}
            </span>
          </p>
          <div className="mt-4 grid gap-2">
            <DetailMetric
              label={completed && !awaitingSettlement ? 'Completed on' : 'Cycle status'}
              value={
                awaitingSettlement
                  ? 'Awaiting settlement'
                  : completed
                    ? formatDate(ownership.completedAt)
                    : awaitingStart
                      ? `Deal starts ${formatDate(startsAt)}`
                      : 'Cycle in progress'
              }
            />
          </div>
          {/* {opportunity.executionProgress ? (
            <div className="mt-5">
              <OpportunityExecutionTimeline progress={opportunity.executionProgress} compact />
            </div>
          ) : null} */}
          {!completed && ownership.canAddUnits ? (
            <section className="mt-5 rounded-xl border border-brand/25 bg-brand/5 p-4 sm:p-5">
              <h2 className="font-sans text-[16px] font-semibold">Increase your ownership</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Add more units while this offer remains open and before the deal starts.
              </p>
              <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Additional units</p>
                  <div className="mt-4 inline-flex items-center gap-3 rounded-xl border bg-background px-1.5 pb-1.5 pt-6">
                    <button
                      type="button"
                      onClick={() => setAdditionalUnits((value) => Math.max(1, value - 1))}
                      disabled={additionalUnits <= 1 || addingUnits}
                      className="grid size-8 place-items-center rounded-lg bg-surface text-brand disabled:opacity-40"
                      aria-label="Decrease additional units"
                    >
                      <Minus className="size-4" />
                    </button>
                    <UnitQuantityInput
                      quantity={additionalUnits}
                      minimum={1}
                      maximum={ownership.maximumAdditionalUnits}
                      onQuantityChange={setAdditionalUnits}
                      compact
                      disabled={addingUnits}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setAdditionalUnits((value) =>
                          Math.min(ownership.maximumAdditionalUnits, value + 1),
                        )
                      }
                      disabled={additionalUnits >= ownership.maximumAdditionalUnits || addingUnits}
                      className="grid size-8 place-items-center rounded-lg bg-surface text-brand disabled:opacity-40"
                      aria-label="Increase additional units"
                    >
                      <Plus className="size-4" />
                    </button>
                  </div>
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    Up to {ownership.maximumAdditionalUnits} more units available to you.
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-xs text-muted-foreground">Additional contribution</p>
                  <p className="mt-1 text-lg font-semibold">{formatNaira(additionalCost)}</p>
                  <button
                    type="button"
                    onClick={() => void submitAdditionalUnits()}
                    disabled={addingUnits}
                    className="mt-2 inline-flex h-10 min-w-36 items-center justify-center rounded-lg bg-brand px-4 text-xs font-semibold text-brand-foreground transition hover:brightness-110 disabled:opacity-60"
                  >
                    <ButtonLoadingContent loading={addingUnits} loadingLabel="Adding units">
                      Add {additionalUnits} {additionalUnits === 1 ? 'unit' : 'units'}
                    </ButtonLoadingContent>
                  </button>
                </div>
              </div>
            </section>
          ) : null}
          {!completed && (
            <>
              {/* <div className="mt-5 flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Cycle progress</span>
                <span className="font-semibold text-brand">
                  {ownership.progressPercent}% complete
                </span>
              </div> */}
              {/* <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-brand"
                  style={{ width: `${ownership.progressPercent}%` }}
                />
              </div> */}
              <section className="mt-7">
                <h2 className="font-sans text-[17px] font-semibold">Unit information</h2>
                <p className="mt-1 max-w-3xl text-[12px] leading-6 text-muted-foreground">
                  {awaitingStart
                    ? `Your units are secured. The deal is scheduled to start ${formatDate(startsAt)}; operator updates and distribution records will appear as the cycle progresses.`
                    : 'Your ownership units are active. Operator updates, reviewed evidence, and distribution records will appear here as the cycle progresses.'}
                </p>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <DetailMetric
                    label="Return schedule"
                    value={formatReturnSchedule(ownership.returnSchedule)}
                    supportingText={
                      ownership.termType === 'LIFE_OF_ASSET'
                        ? 'Variable distributions are based on realised performance.'
                        : `${ownership.scheduledReturnCycles} scheduled ${ownership.scheduledReturnCycles === 1 ? 'return' : 'returns'}`
                    }
                  />
                  <DetailMetric
                    label={
                      ownership.termType === 'LIFE_OF_ASSET'
                        ? 'Distribution timing'
                        : 'Next return date'
                    }
                    value={
                      ownership.termType === 'LIFE_OF_ASSET'
                        ? `${formatReturnSchedule(ownership.returnSchedule)} allocation`
                        : formatDate(ownership.nextAccrualAt)
                    }
                    supportingText={
                      ownership.termType === 'LIFE_OF_ASSET'
                        ? 'Any distribution is based on realised performance and credited after administrator approval.'
                        : 'Actual returns are credited to your earnings balance after administrator approval.'
                    }
                  />
                  <DetailMetric
                    label="Actual returns credited"
                    value={
                      <BalanceAmount
                        value={formatNaira(ownership.totalAccruedReturnMinorUnits / 100)}
                      />
                    }
                  />
                  <DetailMetric
                    label="Opportunity structure"
                    value={opportunity.opportunityStructure.replaceAll('_', '-')}
                  />
                  <DetailMetric
                    label="Profit distribution preference"
                    value={
                      ownership.rolloverElection === 'COMPOUND'
                        ? 'Rolled into contribution'
                        : ownership.rolloverElection === 'PAYOUT'
                          ? 'Paid to earnings wallet'
                          : payoutScheduleLabel(ownership.returnSchedule)
                    }
                    supportingText={
                      ownership.rolloverElection === 'COMPOUND'
                        ? `Approved profit increases the capital used for the next ${returnPeriodLabel(ownership.returnSchedule)} calculation.`
                        : `Approved profit is credited to your earnings wallet ${returnTimingLabel(ownership.returnSchedule)}.`
                    }
                  />
                </div>
              </section>
            </>
          )}
          {completed && (
            <section className="mt-7 rounded-xl bg-surface p-4 sm:p-5">
              <h2 className="font-sans text-lg font-semibold">
                {payout?.status === 'APPROVED'
                  ? 'Payout credited to your wallet'
                  : payout?.status === 'REJECTED'
                    ? 'Withdrawal requires attention'
                    : 'Withdrawal awaiting admin approval'}
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                {payout?.status === 'APPROVED'
                  ? `${formatNaira((payout.actualPayoutMinorUnits ?? payout.totalPayoutMinorUnits) / 100)} principal has been returned to your wallet balance.`
                  : payout?.status === 'REJECTED'
                    ? payout.reviewNote ||
                      'The payout was not approved. Contact support for a review.'
                    : `This cycle is complete. ${payout ? formatNaira(payout.totalPayoutMinorUnits / 100) : 'The maturity payout'} will only be credited after admin approval.`}
              </p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <Link
                  href="/wallet"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border bg-background px-4 text-xs font-semibold transition hover:border-brand/35 hover:bg-muted"
                >
                  <WalletCards className="size-4" />
                  View wallet
                </Link>
                <Link
                  href="/discover"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand px-4 text-xs font-semibold text-brand-foreground transition hover:brightness-110"
                >
                  <RefreshCw className="size-4" />
                  Explore opportunities
                </Link>
              </div>
            </section>
          )}
          {distributions.length > 0 ? (
            <section className="mt-7 border-t pt-5">
              <h2 className="font-sans text-[16px] font-semibold">Distribution history</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {formatReturnSchedule(ownership.returnSchedule)} returns appear here after
                administrator approval.
              </p>
              <div className="mt-3 overflow-x-auto rounded-xl border">
                <table className="w-full min-w-[520px] text-left text-xs">
                  <thead className="bg-surface text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">Cycle</th>
                      <th className="px-3 py-2.5 font-medium">Date</th>
                      <th className="px-3 py-2.5 font-medium">Return</th>
                      <th className="px-3 py-2.5 font-medium">Treatment</th>
                      <th className="px-3 py-2.5 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {distributions.map((distribution) => (
                      <tr key={distribution._id}>
                        <td className="px-3 py-2.5">{distribution.cycleNumber}</td>
                        <td className="px-3 py-2.5">{formatDate(distribution.scheduledFor)}</td>
                        <td className="px-3 py-2.5 font-semibold text-brand">
                          <BalanceAmount value={formatNaira(distribution.returnMinorUnits / 100)} />
                        </td>
                        <td className="px-3 py-2.5">
                          {distribution.rolledOver ? 'Rolled into contribution' : 'Paid to wallet'}
                        </td>
                        <td className="px-3 py-2.5 font-semibold">
                          {distribution.status === 'CREDITED' ||
                          distribution.status === 'ROLLED_OVER'
                            ? 'Processed'
                            : distribution.status === 'PENDING_ADMIN'
                              ? 'Awaiting approval'
                              : 'Maturity payout'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
          <section className="mt-7 border-t pt-5">
            <h2 className="font-sans text-[16px] font-semibold">Ownership timeline</h2>
            <div className="mt-2 grid gap-3 sm:grid-cols-3">
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <CalendarDays className="size-4 text-brand" />
                Units acquired
              </p>
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <CheckCircle2 className="size-4 text-brand" />
                Agreement recorded
              </p>
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Clock3 className="size-4 text-brand"> </Clock3>
                {awaitingSettlement
                  ? 'Awaiting settlement'
                  : completed
                    ? 'Cycle completed'
                    : awaitingStart
                      ? `Deal starts ${formatDate(startsAt)}`
                      : 'Cycle in progress'}
              </p>
            </div>
          </section>
        </div>
      </section>
      {aboutOpen ? (
        <AboutOpportunityModal opportunity={opportunity} onClose={() => setAboutOpen(false)} />
      ) : null}
      {agreementOpen && opportunity.agreement ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="position-agreement-title"
        >
          <article className="flex h-[min(82vh,760px)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border bg-background">
            <header className="flex shrink-0 items-center justify-between gap-4 border-b px-5 py-4 sm:px-6">
              <h2 id="position-agreement-title" className="text-lg font-semibold">
                Opportunity agreement
              </h2>
              <button
                type="button"
                onClick={() => setAgreementOpen(false)}
                className="grid size-9 shrink-0 place-items-center rounded-lg border text-muted-foreground transition hover:bg-muted hover:text-foreground"
                aria-label="Close agreement"
              >
                <X className="size-4" />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
              <MarkdownContent markdown={opportunity.agreement} />
            </div>
            {opportunity.agreementResourceUrl ? (
              <footer className="border-t px-5 py-3 sm:px-6">
                <a
                  href={opportunity.agreementResourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:opacity-75"
                >
                  <IconDownload className="size-4" /> Download copy
                </a>
              </footer>
            ) : null}
          </article>
        </div>
      ) : null}
    </div>
  );
}

function payoutScheduleLabel(schedule: Ownership['returnSchedule']): string {
  if (schedule === 'MONTHLY') return 'Paid monthly';
  if (schedule === 'YEARLY') return 'Paid yearly';
  return 'Paid at maturity';
}

function returnTimingLabel(schedule: Ownership['returnSchedule']): string {
  if (schedule === 'MONTHLY') return 'each month';
  if (schedule === 'YEARLY') return 'each year';
  return 'at maturity';
}

function returnPeriodLabel(schedule: Ownership['returnSchedule']): string {
  if (schedule === 'MONTHLY') return 'monthly';
  if (schedule === 'YEARLY') return 'yearly';
  return 'eligible';
}
