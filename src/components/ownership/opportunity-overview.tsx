'use client';

import {
  IconArrowLeft as ArrowLeft,
  IconArrowRight as ArrowRight,
  IconCircleCheck as BadgeCheck,
  IconCheck as Check,
  IconChevronDown as ChevronDown,
  IconChevronUp as ChevronUp,
  IconInfoCircle as Info,
  IconX as X,
} from '@tabler/icons-react';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AgreementPreview } from './agreement-preview';
import { OpportunityExecutionTimeline } from '@/components/opportunities/opportunity-execution-timeline';
import { OpportunityUpdates } from '@/components/opportunities/opportunity-updates';
import { trackEvent } from '@/lib/product-analytics';
import {
  acceptPfreQuote,
  checkoutPfreQuote,
  createPfreQuote,
  getPfreDisclosure,
  type PfreMemberDisclosure,
  type PfreMemberQuote,
  type PfrePurchaseReceipt,
} from '@/lib/services/pfre-pricing-service';
import {
  formatOpportunityMoney,
  formatCapitalReturn,
  formatOpportunityTerm,
  formatOwnershipModel,
  formatProjectedDistribution,
  formatProjectedReturnRate,
  formatReturnSchedule,
  getOpportunities,
  isVariableDistribution,
  type Opportunity,
} from '@/lib/opportunities';

type OpportunityOverviewProps = Readonly<{
  opportunity: Opportunity;
  onContinue?: () => void;
  continueLabelOverride?: string;
}>;

type HighlightDetail = Readonly<{
  label: string;
  value: string;
  description: string;
}>;

export function OpportunityOverview({
  opportunity,
  onContinue,
  continueLabelOverride,
}: OpportunityOverviewProps): React.JSX.Element {
  const [summaryExpanded, setSummaryExpanded] = useState(false);
  const [selectedHighlight, setSelectedHighlight] = useState<HighlightDetail | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [nextOpportunity, setNextOpportunity] = useState<Opportunity | null>(null);
  const [pricingDisclosure, setPricingDisclosure] = useState<PfreMemberDisclosure | null>(null);
  const [pricingQuote, setPricingQuote] = useState<PfreMemberQuote | null>(null);
  const [pricingQuoteError, setPricingQuoteError] = useState('');
  const [quoteQuantity, setQuoteQuantity] = useState(opportunity.minimumUnits);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [purchaseReceipt, setPurchaseReceipt] = useState<PfrePurchaseReceipt | null>(null);
  const fullyFunded = opportunity.acquisitionStatus === 'FULLY_FUNDED';
  const linkedNextOpportunity =
    nextOpportunity?._id === opportunity.relatedOpportunityId ? nextOpportunity : null;
  useEffect(() => {
    if (!fullyFunded || !opportunity.relatedOpportunityId) return;
    let active = true;
    void getOpportunities()
      .then((items) => {
        if (active)
          setNextOpportunity(
            items.find(
              (item) =>
                item._id === opportunity.relatedOpportunityId &&
                item.acquisitionStatus === 'OPEN' &&
                item.availableUnits >= item.minimumUnits &&
                !item.interestModeEnabled,
            ) ?? null,
          );
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [fullyFunded, opportunity.relatedOpportunityId]);
  useEffect(() => {
    if (!opportunity.pfrePricingVersion) return;
    let active = true;
    setQuoteQuantity(opportunity.minimumUnits);
    setPricingQuote(null);
    setAcceptedTerms(false);
    setPurchaseReceipt(null);
    setPricingDisclosure(null);
    void getPfreDisclosure(opportunity._id)
      .then((value) => {
        if (active) setPricingDisclosure(value);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [opportunity._id, opportunity.minimumUnits, opportunity.pfrePricingVersion]);
  const previewPfreQuote = async () => {
    setQuoteLoading(true);
    setPricingQuoteError('');
    setPricingQuote(null);
    setAcceptedTerms(false);
    setPurchaseReceipt(null);
    try {
      setPricingQuote(await createPfreQuote(opportunity._id, quoteQuantity, opportunity.revision));
    } catch (error) {
      setPricingQuoteError(error instanceof Error ? error.message : 'Quote could not be prepared.');
    } finally {
      setQuoteLoading(false);
    }
  };
  const purchasePfreQuote = async () => {
    if (!pricingQuote?.paymentAvailable || !acceptedTerms) return;
    setCheckoutLoading(true);
    setPricingQuoteError('');
    try {
      await acceptPfreQuote(opportunity._id, pricingQuote.reference, pricingQuote.agreementHash);
      setPurchaseReceipt(await checkoutPfreQuote(opportunity._id, pricingQuote.reference));
    } catch (error) {
      setPricingQuoteError(
        error instanceof Error ? error.message : 'Checkout could not be completed.',
      );
    } finally {
      setCheckoutLoading(false);
    }
  };
  const availablePercentage =
    opportunity.totalUnits > 0
      ? Math.max(0, Math.min(100, (opportunity.availableUnits / opportunity.totalUnits) * 100))
      : 0;
  const filledPercentage = 100 - availablePercentage;
  const isCoFunded = opportunity.opportunityStructure === 'CO_FUNDING';
  const canContinue =
    opportunity.availableUnits >= opportunity.minimumUnits && !opportunity.pfrePricingVersion;
  const continueLabel =
    continueLabelOverride ??
    (opportunity.pfrePricingVersion
      ? 'Participation opening later'
      : fullyFunded
        ? 'Fully funded'
        : opportunity.availableUnits < opportunity.minimumUnits
          ? 'Currently unavailable'
          : isCoFunded
            ? 'Co-fund now'
            : 'Co own now');
  const closureNotice = closedOpportunityNotice(opportunity);
  const canExpandSummary = opportunity.summary.trim().length > 140;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-8 sm:py-6 lg:px-10 lg:py-8">
      <Link
        href="/discover"
        className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-brand transition hover:opacity-75"
      >
        <ArrowLeft className="size-4" />
        Back to opportunities
      </Link>

      <article>
        <div className="relative h-40 overflow-hidden rounded-2xl bg-muted sm:h-64 sm:rounded-[1.75rem] lg:h-72">
          {opportunity.imageUrl ? (
            <Image
              src={opportunity.imageUrl}
              unoptimized
              alt={opportunity.imageAlt || opportunity.title}
              fill
              priority
              sizes="(min-width: 1280px) 960px, (min-width: 640px) 90vw, 100vw"
              className="object-cover"
            />
          ) : null}
          {fullyFunded ? (
            <span className="absolute bottom-4 left-4 z-10 max-w-[calc(100%-2rem)] rounded-lg border border-white/25 bg-brand px-4 py-2 text-xs font-extrabold tracking-wide text-brand-foreground shadow-lg sm:bottom-6 sm:left-6">
              SOLD OUT — FULLY FUNDED
            </span>
          ) : null}
        </div>

        <div className="relative -mt-4 rounded-2xl border border-border/70 bg-background px-4 py-5 shadow-[0_18px_45px_rgb(31_47_40/0.08)] dark:shadow-none sm:-mt-8 sm:rounded-[1.75rem] sm:px-8 sm:py-8 lg:px-10">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-3 py-1.5 text-xs font-semibold text-brand">
                <Check className="size-3.5" />
                {fullyFunded
                  ? '✓ FULLY FUNDED'
                  : opportunity.acquisitionStatus === 'OPEN'
                    ? 'Open for ownership'
                    : opportunity.assetLifecycleEnabled && !opportunity.distributionStartAt
                      ? 'Activation in progress'
                      : opportunity.acquisitionStatus === 'CLOSED'
                        ? 'Offer closed'
                        : 'Deal in progress'}
              </span>
              <span className="rounded-full bg-muted px-3 py-1.5 text-xs font-semibold text-muted-foreground">
                {opportunity.category}
              </span>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-[12px] font-bold text-brand">
              Verified {isCoFunded ? 'co-funding' : 'co-ownership'}
              <BadgeCheck className="size-5" />
            </span>
          </div>

          <div className="mt-4 flex items-start justify-between gap-4 sm:mt-5">
            <div className="min-w-0">
              <h1 className="max-w-5xl font-sans text-[18px] font-semibold leading-tight tracking-tight sm:text-[18px]">
                {opportunity.title}
              </h1>
              {fullyFunded ? (
                <div className="mt-3 rounded-xl border border-brand/25 bg-brand/5 px-4 py-3">
                  <p className="font-semibold text-brand">Fully Funded 🎉</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {opportunity.fullyFundedAt &&
                    opportunity.offerClosesAt &&
                    new Date(opportunity.fullyFundedAt) < new Date(opportunity.offerClosesAt)
                      ? `All available units were taken ahead of the scheduled ${new Date(opportunity.offerClosesAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })} closing date.`
                      : 'All available units have been taken. This opportunity is closed to new participation.'}
                  </p>
                </div>
              ) : null}
              <p
                className={`mt-1 max-w-4xl text-[13px] font-normal leading-4 text-muted-foreground sm:text-[12px] sm:leading-5 ${summaryExpanded ? '' : 'line-clamp-2'}`}
              >
                {opportunity.summary}
              </p>
              {canExpandSummary ? (
                <button
                  type="button"
                  onClick={() => setSummaryExpanded((expanded) => !expanded)}
                  aria-expanded={summaryExpanded}
                  className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-brand transition hover:opacity-75"
                >
                  {summaryExpanded ? 'See less' : 'See more'}
                  {summaryExpanded ? (
                    <ChevronUp className="size-3.5" />
                  ) : (
                    <ChevronDown className="size-3.5" />
                  )}
                </button>
              ) : null}
            </div>
            <p className="shrink-0 text-right text-[15px] font-bold tracking-tight text-foreground sm:text-base">
              {pricingDisclosure
                ? formatOpportunityMoney(pricingDisclosure.payablePerUnitMinorUnits)
                : opportunity.pfrePricingVersion
                  ? 'Pricing pending'
                  : formatOpportunityMoney(opportunity.pricePerUnitMinorUnits)}
              <span className="mt-0.5 block text-[11px] font-medium text-muted-foreground">
                {pricingDisclosure ? '/ unit total payable' : '/ unit'}
              </span>
            </p>
          </div>

          {opportunity.pfrePricingVersion ? (
            <section
              className="mt-5 rounded-2xl border border-brand/20 bg-brand/5 p-4 sm:p-5"
              aria-label="Pricing and fees"
            >
              <h2 className="font-semibold">Pricing, fees and your ownership</h2>
              {pricingDisclosure ? (
                <>
                  <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                    <p>
                      Ownership capital per unit:{' '}
                      <strong>
                        {formatOpportunityMoney(pricingDisclosure.capitalPerUnitMinorUnits)}
                      </strong>
                    </p>
                    <p>
                      Total payable per unit:{' '}
                      <strong>
                        {formatOpportunityMoney(pricingDisclosure.payablePerUnitMinorUnits)}
                      </strong>
                    </p>
                    <p>
                      Economic ownership per unit:{' '}
                      <strong>{pricingDisclosure.ownershipPerUnitPercent.toFixed(4)}%</strong>
                    </p>
                    <p>
                      Projected member income per unit:{' '}
                      <strong>
                        {formatOpportunityMoney(
                          pricingDisclosure.projectedMemberIncomePerUnitMinorUnits,
                        )}
                      </strong>
                    </p>
                  </div>
                  {pricingDisclosure.feesPerUnit.length > 0 && (
                    <div className="mt-3">
                      <p className="text-sm font-semibold">One-time fees</p>
                      {pricingDisclosure.feesPerUnit.map((fee) => (
                        <p key={fee.code} className="mt-1 text-sm text-muted-foreground">
                          {fee.disclosure}: {formatOpportunityMoney(fee.amountMinorUnits)} (
                          {fee.collection === 'INCLUDED' ? 'included in price' : 'added to price'})
                        </p>
                      ))}
                    </div>
                  )}
                  {pricingDisclosure.separatelyInvoicedFeesPerUnit.length > 0 && (
                    <div className="mt-3">
                      <p className="text-sm font-semibold">Separately invoiced fees</p>
                      {pricingDisclosure.separatelyInvoicedFeesPerUnit.map((fee) => (
                        <p key={fee.code} className="mt-1 text-sm text-muted-foreground">
                          {fee.disclosure}: {formatOpportunityMoney(fee.amountMinorUnits)} per unit
                        </p>
                      ))}
                    </div>
                  )}
                  {pricingDisclosure.recurringFeeDisclosures.length > 0 && (
                    <div className="mt-3">
                      <p className="text-sm font-semibold">Fees on actual income</p>
                      {pricingDisclosure.recurringFeeDisclosures.map((fee) => (
                        <p key={fee.code} className="mt-1 text-sm text-muted-foreground">
                          {fee.disclosure} ({fee.percentage}%)
                        </p>
                      ))}
                    </div>
                  )}
                  {pricingDisclosure.riskSummary && (
                    <p className="mt-3 text-sm text-muted-foreground">
                      Risks: {pricingDisclosure.riskSummary}
                    </p>
                  )}
                  <div className="mt-4 rounded-xl border border-brand/15 bg-background p-3">
                    <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      Units to preview
                      <input
                        type="number"
                        min={opportunity.minimumUnits}
                        max={opportunity.availableUnits}
                        step="1"
                        value={quoteQuantity}
                        onChange={(event) => {
                          setQuoteQuantity(Number(event.target.value));
                          setPricingQuote(null);
                          setAcceptedTerms(false);
                          setPurchaseReceipt(null);
                        }}
                        className="w-24 rounded-lg border bg-background px-2 py-1"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={
                        quoteLoading ||
                        !Number.isSafeInteger(quoteQuantity) ||
                        quoteQuantity < opportunity.minimumUnits ||
                        quoteQuantity > opportunity.availableUnits
                      }
                      onClick={() => void previewPfreQuote()}
                      className="mt-2 rounded-lg border border-brand/30 px-3 py-2 text-sm font-semibold text-brand disabled:opacity-50"
                    >
                      {quoteLoading ? 'Preparing…' : 'Preview total cost'}
                    </button>
                    {pricingQuoteError && (
                      <p className="mt-2 text-sm text-red-600" role="alert">
                        {pricingQuoteError}
                      </p>
                    )}
                    {pricingQuote && (
                      <div className="mt-3 grid gap-1 text-sm">
                        <p>
                          Capital:{' '}
                          <strong>{formatOpportunityMoney(pricingQuote.capitalMinorUnits)}</strong>
                        </p>
                        <p>
                          One-time wallet fees:{' '}
                          <strong>{formatOpportunityMoney(pricingQuote.feeMinorUnits)}</strong>
                        </p>
                        <p>
                          Total payable:{' '}
                          <strong>{formatOpportunityMoney(pricingQuote.totalMinorUnits)}</strong>
                        </p>
                        <p>
                          Economic ownership:{' '}
                          <strong>{pricingQuote.ownershipPercent.toFixed(4)}%</strong>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Quote expires {new Date(pricingQuote.expiresAt).toLocaleString('en-NG')}.
                          {pricingQuote.paymentAvailable ? '' : ' Payment is not available yet.'}
                        </p>
                        {pricingQuote.paymentAvailable ? (
                          <>
                            <details className="mt-2 rounded-lg border p-3">
                              <summary className="cursor-pointer font-semibold">
                                Read opportunity agreement (version {pricingQuote.agreementVersion})
                              </summary>
                              <p className="mt-2 whitespace-pre-wrap text-muted-foreground">
                                {opportunity.agreement}
                              </p>
                            </details>
                            <label className="mt-2 flex items-start gap-2">
                              <input
                                type="checkbox"
                                checked={acceptedTerms}
                                onChange={(event) => setAcceptedTerms(event.target.checked)}
                                className="mt-1"
                              />
                              <span>
                                I have read and accept the agreement and quoted pricing, fees and
                                risks.
                              </span>
                            </label>
                            <button
                              type="button"
                              disabled={
                                !acceptedTerms ||
                                checkoutLoading ||
                                Date.parse(pricingQuote.expiresAt) <= Date.now()
                              }
                              onClick={() => void purchasePfreQuote()}
                              className="mt-2 rounded-lg bg-brand px-4 py-2 font-semibold text-brand-foreground disabled:opacity-50"
                            >
                              {checkoutLoading ? 'Processing…' : 'Pay from wallet'}
                            </button>
                          </>
                        ) : null}
                        {purchaseReceipt ? (
                          <p role="status" className="mt-2 font-semibold text-brand">
                            Purchase confirmed.{' '}
                            {formatOpportunityMoney(purchaseReceipt.capitalMinorUnits)} capital and{' '}
                            {formatOpportunityMoney(purchaseReceipt.upfrontFeeMinorUnits)} fees
                            recorded.{' '}
                            <Link href="/portfolio" className="underline">
                              View your position
                            </Link>
                          </p>
                        ) : null}
                      </div>
                    )}
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Income figures are projections.{' '}
                    {pricingQuote?.paymentAvailable
                      ? 'Actual distributions depend on confirmed receipts and approved settlements.'
                      : 'Participation is not open while payment and settlement controls are being completed.'}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">
                  Pricing details are temporarily unavailable. Participation is paused.
                </p>
              )}
            </section>
          ) : null}
          {fullyFunded ? (
            <div className="mt-4 rounded-xl border border-brand/25 bg-brand/5 px-4 py-4">
              <p className="text-sm font-bold text-brand">100% Funded</p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-brand/15">
                <div className="h-full w-full bg-brand" />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                All available {isCoFunded ? 'co-funding ' : ''}units have been taken.
              </p>
              <div className="mt-5 border-t border-brand/15 pt-4">
                <p className="font-semibold">
                  {linkedNextOpportunity ? 'Missed this opportunity?' : 'Want the next one?'}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {linkedNextOpportunity
                    ? `${linkedNextOpportunity.title} is now open.`
                    : 'Similar opportunities may become available soon.'}
                </p>
                <Link
                  href={
                    linkedNextOpportunity ? `/discover/${linkedNextOpportunity.slug}` : '/discover'
                  }
                  onClick={() => {
                    if (linkedNextOpportunity)
                      trackEvent('related_opportunity_clicked', {
                        opportunity_id: opportunity._id,
                        related_opportunity_id: linkedNextOpportunity._id,
                      });
                  }}
                  className="mt-3 inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-brand-foreground"
                >
                  {linkedNextOpportunity ? 'View next opportunity' : 'Browse open opportunities'}{' '}
                  <ArrowRight className="size-4" />
                </Link>
              </div>
            </div>
          ) : onContinue ? (
            <div className="mt-4 sm:mt-5">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={!canContinue}
                  onClick={onContinue}
                  className="flex h-12 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-brand-foreground shadow-[0_12px_28px_rgb(8_68_49/0.2)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 sm:h-14 sm:rounded-2xl"
                >
                  {continueLabel}
                  <ArrowRight className="size-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setAboutOpen(true)}
                  className="flex h-12 items-center justify-center rounded-xl border border-brand/40 bg-background px-4 text-sm font-bold text-brand transition hover:bg-brand/5 sm:h-14 sm:rounded-2xl"
                >
                  About
                </button>
              </div>
              <div className="mt-2 border-t border-border/80 pt-4 text-center">
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-brand transition-[width]"
                    style={{ width: `${filledPercentage}%` }}
                  />
                </div>
                <p className="mt-5 text-xs font-medium text-muted-foreground">
                  {availablePercentage.toFixed(0)}% of {isCoFunded ? 'co-funding' : 'co-own'} units
                  are available
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-border bg-muted/45 px-4 py-3 text-sm text-muted-foreground sm:mt-5">
              <p className="font-semibold text-foreground">{closureNotice.title}</p>
              <p className="mt-1 text-xs leading-5">{closureNotice.reason}</p>
            </div>
          )}

          {opportunity.executionProgress ? (
            <div className="mt-5 sm:mt-6">
              <OpportunityExecutionTimeline progress={opportunity.executionProgress} />
            </div>
          ) : null}

          {opportunity.assetLifecycleEnabled ? (
            <div className="mt-5 rounded-xl border border-brand/20 bg-brand/[0.04] px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand">
                Earnings status
              </p>
              <p className="mt-1 text-base font-bold">
                {opportunity.distributionStartAt ? 'Active' : 'Not yet active'}
              </p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {opportunity.distributionStartAt
                  ? `Monthly distributions are active from ${new Date(opportunity.distributionStartAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })}.`
                  : 'Monthly distributions begin only after operational activation and admin confirmation.'}
              </p>
              {opportunity.distributionStartAt ? (
                <p className="mt-2 text-xs font-semibold text-foreground">
                  Next expected distribution:{' '}
                  {nextExpectedDistribution(opportunity).toLocaleDateString('en-NG', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </p>
              ) : null}
            </div>
          ) : null}

          {opportunity.assetLifecycleEnabled ? (
            <OpportunityUpdates slug={opportunity.slug} />
          ) : null}

          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:mt-6 sm:gap-3">
            <Highlight
              label="Projected earnings (%)"
              value={
                opportunity.assetLifecycleEnabled
                  ? `${formatProjectedReturnRate(opportunity)} projected monthly once operational`
                  : `${formatProjectedReturnRate(opportunity)} ${formatReturnSchedule(opportunity.returnSchedule).toLowerCase()}`
              }
              description="Estimated percentage you may earn during each stated period. This is projected, not guaranteed."
              onClick={setSelectedHighlight}
            />
            <Highlight
              label="Deal type"
              value={formatOwnershipModel(opportunity.opportunityStructure)}
              description="Shows how you participate in this opportunity — for example, Co-Funding or Co-Ownership."
              onClick={setSelectedHighlight}
            />
            <Highlight
              label="Return type"
              value={`${isVariableDistribution(opportunity) ? 'Variable' : 'Projected'} ${distributionScheduleLabel(opportunity.returnSchedule)}`}
              description="Explains how earnings are expected to be calculated and distributed for this deal."
              onClick={setSelectedHighlight}
            />
            <Highlight
              label={
                opportunity.assetLifecycleEnabled
                  ? 'Projected monthly earnings per unit once operational'
                  : 'Projected earnings per unit'
              }
              value={formatProjectedDistribution(opportunity)}
              description={
                opportunity.assetLifecycleEnabled
                  ? 'Projected monthly amount per unit once operational. Distributions begin only after activation under the operating arrangement.'
                  : 'Estimated amount one unit may earn during each stated distribution period. Not guaranteed.'
              }
              onClick={setSelectedHighlight}
            />
            <Highlight
              label="Term"
              value={formatOpportunityTerm(opportunity)}
              description="How long your principal is expected to remain committed to this opportunity."
              onClick={setSelectedHighlight}
            />
            <Highlight
              label="Capital return"
              value={formatCapitalReturn(opportunity)}
              description="When your original contribution is expected to be released back to you, subject to the deal terms."
              onClick={setSelectedHighlight}
            />
            {opportunity.offerClosesAt ? (
              <Highlight
                label="Offer closes"
                value={new Date(opportunity.offerClosesAt).toLocaleDateString('en-NG', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
                description="The last scheduled date to join this opportunity, unless it fills earlier."
                onClick={setSelectedHighlight}
              />
            ) : null}
            {!opportunity.assetLifecycleEnabled &&
            (opportunity.actualDeploymentAt || opportunity.commencementDate) ? (
              <Highlight
                label={opportunity.actualDeploymentAt ? 'Actual deployment' : 'Expected deal start'}
                value={new Date(
                  opportunity.actualDeploymentAt ?? opportunity.commencementDate!,
                ).toLocaleDateString('en-NG', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
                description={
                  opportunity.actualDeploymentAt
                    ? 'Recorded date the underlying transaction began. Existing payout schedules are unchanged.'
                    : 'Planned start date; actual deployment may differ.'
                }
                onClick={setSelectedHighlight}
              />
            ) : null}
            {opportunity.assetLifecycleEnabled && opportunity.fundingClosedAt ? (
              <Highlight
                label="Funding closed"
                value={new Date(opportunity.fundingClosedAt).toLocaleDateString('en-NG', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
                description="The co-ownership funding window has closed."
                onClick={setSelectedHighlight}
              />
            ) : null}
            {opportunity.assetLifecycleEnabled ? (
              <Highlight
                label={opportunity.operationalAt ? 'Operational since' : 'Expected activation'}
                value={
                  opportunity.operationalAt
                    ? new Date(opportunity.operationalAt).toLocaleDateString('en-NG', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })
                    : opportunity.expectedActivationMinDays && opportunity.expectedActivationMaxDays
                      ? `${opportunity.expectedActivationMinDays}–${opportunity.expectedActivationMaxDays} days after funding close`
                      : 'To be confirmed'
                }
                description="Operational activation is confirmed by Playtives after acquisition, compliance, and operator setup."
                onClick={setSelectedHighlight}
              />
            ) : null}
            <Highlight
              label="Deal location"
              value={opportunity.location || 'Not specified'}
              description="The primary location where the underlying business or transaction takes place."
              onClick={setSelectedHighlight}
            />
            {/* <Highlight
              label="Units available"
              value={`${opportunity.availableUnits} ${opportunity.availableUnits === 1 ? 'unit' : 'units'}`}
              description="Shows how much of the opportunity is still available for members to take up."
              onClick={setSelectedHighlight}
            /> */}
          </div>

          {/* <div className="mt-6 flex items-end justify-between gap-4 text-sm">
            <span className="text-muted-foreground">
              {filledUnits} of {opportunity.totalUnits} units selected
            </span>
            <span className="font-semibold text-brand">
              {opportunity.availableUnits} {opportunity.availableUnits === 1 ? 'unit' : 'units'} available
            </span>
          </div> */}
          {/* <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-brand" style={{ width: `${progress}%` }} />
          </div> */}

          {/* {opportunity.projectionDisclaimer ? (
            <p className="mt-4 rounded-xl border border-brand/25 bg-brand/10 px-3 py-2.5 text-sm leading-5 text-brand dark:border-brand/35 dark:bg-brand/15 sm:mt-5 sm:px-4 sm:py-3 sm:leading-6">
              {opportunity.projectionDisclaimer}
            </p>
          ) : null} */}

          <div className="mt-6 space-y-5 sm:mt-8 sm:space-y-7">
            <CollapsibleAbout text={opportunity.about} />
            {opportunity.transactionSummary ? (
              <ContentSection
                title="Underlying transaction"
                text={opportunity.transactionSummary}
              />
            ) : null}
            {opportunity.feeSummary ? (
              <ContentSection title="Fees and deductions" text={opportunity.feeSummary} />
            ) : null}
            {opportunity.riskSummary ? (
              <ContentSection title="Material risks" text={opportunity.riskSummary} />
            ) : null}
            {opportunity.agreement ? (
              <AgreementPreview
                agreement={opportunity.agreement}
                opportunityId={opportunity._id}
                resourceUrl={opportunity.agreementResourceUrl}
                allowAcceptance={opportunity.acquisitionStatus === 'OPEN'}
              />
            ) : null}
            <div>
              <h2 className="font-sans text-lg font-bold tracking-tight">What you receive</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {opportunity.minimumUnits} {opportunity.minimumUnits === 1 ? 'unit' : 'units'}{' '}
                minimum in a {formatOwnershipModel(opportunity.opportunityStructure).toLowerCase()}{' '}
                opportunity, with {isVariableDistribution(opportunity) ? 'variable ' : ''}
                {formatReturnSchedule(opportunity.returnSchedule).toLowerCase()} distributions where
                available. Your capital is returned {formatCapitalReturn(opportunity).toLowerCase()}
                .
              </p>
            </div>
          </div>

          {onContinue ? (
            <div className="mt-7 border-t border-border/80 pt-5 sm:mt-9 sm:pt-6">
              <button
                type="button"
                disabled={!canContinue}
                onClick={onContinue}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-bold text-brand-foreground shadow-[0_12px_28px_rgb(8_68_49/0.2)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 sm:h-14 sm:rounded-2xl"
              >
                {continueLabel}
                <ArrowRight className="size-5" />
              </button>
            </div>
          ) : null}
        </div>
      </article>
      {selectedHighlight ? (
        <HighlightModal detail={selectedHighlight} onClose={() => setSelectedHighlight(null)} />
      ) : null}
      {aboutOpen ? (
        <AboutOpportunityModal opportunity={opportunity} onClose={() => setAboutOpen(false)} />
      ) : null}
    </div>
  );
}

function distributionScheduleLabel(schedule: Opportunity['returnSchedule']): string {
  if (schedule === 'MONTHLY') return 'monthly distribution';
  if (schedule === 'YEARLY') return 'yearly distribution';
  return 'distribution at maturity';
}

function nextExpectedDistribution(opportunity: Opportunity): Date {
  const start = new Date(opportunity.distributionStartAt!);
  const now = new Date();
  const next = new Date(start);
  if (opportunity.returnSchedule === 'AT_MATURITY') return next;
  const incrementMonths = opportunity.returnSchedule === 'YEARLY' ? 12 : 1;
  do {
    next.setUTCMonth(next.getUTCMonth() + incrementMonths);
  } while (next <= now);
  return next;
}

function closedOpportunityNotice(opportunity: Opportunity): { title: string; reason: string } {
  if (opportunity.memberStatus === 'COMPLETED')
    return {
      title: 'Opportunity completed',
      reason:
        'This opportunity is no longer open for participation. Review its updates and recorded terms below.',
    };
  if (opportunity.memberStatus === 'CANCELLED')
    return {
      title: 'Opportunity cancelled',
      reason: 'This opportunity is no longer proceeding or accepting participation.',
    };
  if (opportunity.memberStatus === 'COMING_SOON')
    return {
      title: 'Coming soon',
      reason: 'Participation has not opened yet. You can review the opportunity details now.',
    };
  if (opportunity.memberStatus === 'AWAITING_SETTLEMENT')
    return {
      title: 'Awaiting settlement',
      reason:
        'The underlying activity has ended and settlement is pending. New participation is closed.',
    };
  if (opportunity.assetLifecycleEnabled && !opportunity.distributionStartAt)
    return {
      title: 'Funding closed — activation in progress.',
      reason:
        'The funding window has closed. Playtives is proceeding with asset sourcing, acquisition, compliance, and operator setup. Monthly distributions begin only after operational activation.',
    };
  if (opportunity.acquisitionStatus === 'COMMENCED')
    return {
      title: 'This deal is already in progress.',
      reason:
        'Reason: The asset is now active/operated and new ownership units are no longer available.',
    };
  if (opportunity.availableUnits < opportunity.minimumUnits || opportunity.availableUnits === 0)
    return {
      title: 'This offer is closed to new owners.',
      reason:
        'Reason: Fully subscribed. All available ownership units have been taken. You can still review the opportunity details and agreement.',
    };
  return {
    title: 'This offer is closed to new owners.',
    reason:
      'Reason: Funding period ended. New ownership contributions are no longer being accepted.',
  };
}

export function AboutOpportunityModal({
  opportunity,
  onClose,
}: Readonly<{
  opportunity: Opportunity;
  onClose: () => void;
}>): React.JSX.Element {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-opportunity-title"
    >
      <section className="flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border bg-background shadow-xl">
        <header className="flex items-start justify-between gap-4 border-b px-5 py-4 sm:px-6 sm:py-5">
          <div>
            {/* <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand">About</p> */}
            <h2 id="about-opportunity-title" className="mt-1 text-lg font-semibold">
              {opportunity.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-9 shrink-0 place-items-center rounded-lg border text-muted-foreground transition hover:bg-muted hover:text-foreground"
            aria-label="Close opportunity details"
          >
            <X className="size-4" />
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-5 sm:px-6">
          <p className="whitespace-pre-wrap text-sm leading-7 text-muted-foreground">
            {opportunity.about}
          </p>
        </div>
        {/* <footer className="border-t px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="h-10 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-brand-foreground transition hover:brightness-110"
          >
            Done
          </button>
        </footer> */}
      </section>
    </div>
  );
}

function Highlight({
  label,
  value,
  description,
  onClick,
}: HighlightDetail & { onClick: (detail: HighlightDetail) => void }): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={() => onClick({ label, value, description })}
      className="group rounded-xl border border-brand/10 bg-brand/5 px-3 py-2.5 text-left transition hover:border-brand/30 hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 sm:py-3"
    >
      <p className="line-clamp-1 text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 flex min-w-0 items-center gap-1.5 text-[14px] font-bold tracking-tight text-brand">
        <span className="truncate">{value}</span>
        <Info className="size-3 shrink-0 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100" />
      </p>
    </button>
  );
}

function HighlightModal({
  detail,
  onClose,
}: Readonly<{
  detail: HighlightDetail;
  onClose: () => void;
}>): React.JSX.Element {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="highlight-detail-title"
    >
      <section className="w-full max-w-md rounded-2xl border bg-background p-5 shadow-xl sm:p-6">
        <header className="flex items-start justify-between gap-4">
          <div>
            {/* <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand">
              Opportunity detail
            </p> */}
            <h2 id="highlight-detail-title" className="mt-1 text-[16px] font-semibold">
              {detail.label}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 shrink-0 place-items-center rounded-lg border text-muted-foreground transition hover:bg-muted hover:text-foreground"
            aria-label="Close detail"
          >
            <X className="size-4" />
          </button>
        </header>
        <div className="mt-2 rounded-xl bg-brand/5 p-3">
          {/* <p className="text-xs text-muted-foreground">Current value</p> */}
          {/* <p className="mt-1 text-lg font-semibold text-brand">{detail.value}</p> */}
          <p className="text-sm leading-6 text-muted-foreground">{detail.description}</p>
        </div>
        {/* <button
          type="button"
          onClick={onClose}
          className="mt-6 h-10 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-brand-foreground transition hover:brightness-110"
        >
          Done
        </button> */}
      </section>
    </div>
  );
}

function ContentSection({ title, text }: { title: string; text: string }): React.JSX.Element {
  return (
    <section>
      <h2 className="font-sans text-[16px] font-bold tracking-tight">{title}</h2>
      <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{text}</p>
    </section>
  );
}

function CollapsibleAbout({ text }: Readonly<{ text: string }>): React.JSX.Element {
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);
  const textRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const element = textRef.current;
    if (!element) return;
    const measure = (): void => {
      const lineHeight = Number.parseFloat(window.getComputedStyle(element).lineHeight);
      setCanExpand(element.scrollHeight > lineHeight * 10 + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text, expanded]);

  return (
    <section>
      <p
        ref={textRef}
        className={`whitespace-pre-wrap text-sm leading-6 text-muted-foreground ${expanded ? '' : 'line-clamp-[10]'}`}
      >
        {text}
      </p>
      {canExpand ? (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand transition hover:opacity-75"
        >
          {expanded ? 'See less' : 'See more'}
          {expanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
        </button>
      ) : null}
    </section>
  );
}
