import { api } from './api';
import { env } from './env';

export type OpportunityStatus =
  'PUBLISHED' | 'COMPLETED' | 'CANCELLED' | 'INTEREST_OPEN' | 'INTEREST_CLOSED';
export type ReturnSchedule = 'MONTHLY' | 'YEARLY' | 'AT_MATURITY';
export type InterestCurrency = 'NGN' | 'GBP' | 'USD';
export type AssetLifecycleStatus =
  | 'FUNDING'
  | 'ACQUISITION_IN_PROGRESS'
  | 'ASSET_ACQUIRED'
  | 'COMPLIANCE_IN_PROGRESS'
  | 'OPERATOR_SETUP'
  | 'OPERATIONAL'
  | 'DISTRIBUTIONS_ACTIVE'
  | 'ASSET_SOLD';
export type OpportunityStructure = 'CO_OWNERSHIP' | 'CO_FUNDING' | 'FULL_OWNERSHIP';
export type TermType = 'FIXED_TERM' | 'LIFE_OF_ASSET';
export type DurationUnit = 'DAYS' | 'MONTHS' | 'YEARS';
export type OpportunityExecutionStage =
  | 'OFFER_CLOSED'
  | 'SOURCING_SELECTION'
  | 'PURCHASE_IN_PROGRESS'
  | 'AGREEMENT_DOCUMENTATION'
  | 'PREPARING_FOR_DEPLOYMENT'
  | 'DEAL_ACTIVE';
export type OpportunityExecutionProgress = Readonly<{
  stage: string;
  label: string;
  note: string;
  expectedAt: string | null;
  updatedAt: string | null;
  commencementDate: string | null;
  assetLifecycle: boolean;
  customStages?: boolean;
  nextMilestone?: string;
  isDerived: boolean;
  steps: ReadonlyArray<{
    stage: string;
    label: string;
    date?: string | null;
    status: 'COMPLETED' | 'CURRENT' | 'UPCOMING';
  }>;
}>;

export type Opportunity = Readonly<{
  _id: string;
  historicalOnly?: boolean;
  slug: string;
  title: string;
  category: string;
  opportunityStructure: OpportunityStructure;
  returnModel: string;
  projectionType: string;
  summary: string;
  transactionSummary?: string;
  riskSummary?: string;
  feeSummary?: string;
  about: string;
  agreement: string;
  agreementVersion?: string;
  agreementEffectiveDate?: string | null;
  agreementStatus?: 'DRAFT' | 'ACTIVE' | 'RETIRED';
  agreementResourceUrl?: string;
  pricePerUnitMinorUnits: number;
  pfrePricingVersion?: number | null;
  minimumUnits: number;
  totalUnits: number;
  memberFundedUnits: number;
  sponsorUnits: number;
  totalEconomicUnits: number;
  fundingTargetMinorUnits: number;
  ownershipPerUnitPercent: number | null;
  availableUnits: number;
  fullyFundedAt?: string | null;
  relatedOpportunityId?: string | null;
  memberCount?: number;
  durationMonths: number | null;
  termType: TermType;
  durationValue: number | null;
  durationUnit: DurationUnit | null;
  capitalExitDescription: string;
  projectionDisclaimer: string;
  projectedReturnRatePercent: number;
  projectedDistributionPerUnitMinorUnits: number | null;
  projectedDistributionPerUnitMinimumMinorUnits: number | null;
  projectedDistributionPerUnitMaximumMinorUnits: number | null;
  equivalentProjectedPercentage: number | null;
  equivalentProjectedMinimumPercentage: number | null;
  equivalentProjectedMaximumPercentage: number | null;
  projectedProfitMinorUnits: number;
  projectedMonthlyProfitMinorUnits: number | null;
  returnSchedule: ReturnSchedule;
  rolloverAllowed: boolean;
  rolloverCompoundsReturns: boolean;
  rolloverNextPrincipalMinorUnits: number | null;
  rolloverNextProjectedProfitMinorUnits: number | null;
  location: string;
  memberAvailabilityDate: string | null;
  offerClosesAt: string | null;
  commencementDate: string | null;
  actualDeploymentAt?: string | null;
  assetLifecycleEnabled: boolean;
  assetLifecycleStatus: AssetLifecycleStatus | null;
  fundingClosedAt: string | null;
  assetAcquiredAt: string | null;
  operationalAt: string | null;
  distributionStartAt: string | null;
  expectedActivationMinDays: number | null;
  expectedActivationMaxDays: number | null;
  currentMilestone: string;
  nextMilestone: string;
  acquisitionStatus: 'OPEN' | 'FULLY_FUNDED' | 'CLOSED' | 'COMMENCED';
  memberStatus?:
    | 'COMING_SOON'
    | 'OPEN'
    | 'FULLY_FUNDED'
    | 'AWAITING_DEPLOYMENT'
    | 'ACTIVE'
    | 'AWAITING_SETTLEMENT'
    | 'COMPLETED'
    | 'CANCELLED';
  executionProgress: OpportunityExecutionProgress | null;
  executionCustomSteps?: ReadonlyArray<{
    _id: string;
    label: string;
    note: string;
    stageDate: string;
    createdAt: string;
  }>;
  interestModeEnabled: boolean;
  hideInterestFromDashboard: boolean;
  interestCurrency: InterestCurrency;
  interestTargetAmount: number | null;
  interestOpensAt: string | null;
  interestClosesAt: string | null;
  showInterestProgress: boolean;
  collectOpeningCapital: boolean;
  collectRecurringAmount: boolean;
  recurringFrequency: 'monthly' | null;
  currency: InterestCurrency;
  collectCapitalReadiness: boolean;
  interestAcknowledgementText: string;
  interestAcknowledgementVersion: string;
  interestQuestions: ReadonlyArray<{
    id: string;
    label: string;
    options: string[];
    required: boolean;
    answerType?: 'options' | 'options_with_text' | 'text';
    purpose?: 'participation_amount' | null;
    amountOptions?: ReadonlyArray<{ amount: number | null; minimum: boolean }>;
  }>;
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
  imageAlt: string;
  status: OpportunityStatus;
  publishedAt: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
}>;

export type OpportunityChange = Readonly<{
  type: 'UPSERTED' | 'DELETED';
  id: string;
  slug: string;
  revision: number;
}>;

export type OpportunityUpdate = Readonly<{
  _id: string;
  title: string;
  body: string;
  milestone: string;
  visibility: 'PUBLIC' | 'COOWNERS_ONLY';
  attachments: string[];
  publishedAt: string;
}>;

export function getOpportunities(): Promise<Opportunity[]> {
  return api<Opportunity[]>(`/v1/member/opportunities?fresh=${Date.now()}`, { cache: 'no-store' });
}

export function getOpportunity(slug: string): Promise<Opportunity> {
  return api<Opportunity>(
    `/v1/member/opportunities/${encodeURIComponent(slug)}?fresh=${Date.now()}`,
    {
      cache: 'no-store',
    },
  );
}

export function getOpportunityUpdates(slug: string): Promise<OpportunityUpdate[]> {
  return api<OpportunityUpdate[]>(`/v1/member/opportunities/${encodeURIComponent(slug)}/updates`, {
    cache: 'no-store',
  });
}

export function isPlaytivesCollective(opportunity: Opportunity): boolean {
  const title = opportunity.title.trim().toLowerCase();
  const slug = opportunity.slug.trim().toLowerCase();
  return (
    (title.includes('collective') && (title.includes('wealth') || title.includes('playtives'))) ||
    slug.includes('wealth-collective') ||
    slug.includes('playtives-collective')
  );
}

export function opportunitySector(opportunity: Opportunity): string | null {
  if (isPlaytivesCollective(opportunity)) return null;
  return opportunity.category?.trim() || null;
}

export function isInterestOpportunityOpen(opportunity: Opportunity, now = new Date()): boolean {
  if (!isPlaytivesCollective(opportunity)) return opportunity.status === 'INTEREST_OPEN';

  const startsAt =
    opportunity.commencementDate ??
    opportunity.memberAvailabilityDate ??
    opportunity.publishedAt ??
    opportunity.createdAt;
  const start = new Date(startsAt);
  if (Number.isNaN(start.getTime())) return opportunity.status === 'INTEREST_OPEN';

  const closesAt = new Date(start);
  closesAt.setUTCMonth(closesAt.getUTCMonth() + 12);
  return now < closesAt;
}

export type OpportunityInterest = Readonly<{
  _id: string;
  openingCapital: number;
  participationAmount: number | null;
  participationAmountKind: 'exact' | 'minimum' | null;
  recurringAmount: number | null;
  recurringFrequency: 'monthly' | null;
  currency: InterestCurrency;
  capitalReadiness: 'available_now' | 'within_7_days' | 'not_sure' | null;
  status: string;
  acknowledgementVersion: string;
  answers: ReadonlyArray<{
    questionId: string;
    question: string;
    answer: string;
    customAmount?: number | null;
  }>;
  createdAt: string;
  updatedAt: string;
}>;
export type InterestProgress = Readonly<{
  totalCommitted: number;
  targetAmount: number;
  memberCount: number;
  minimumCount: number;
  unknownCount: number;
  otherCurrencyCount: number;
  totalMonthlyCommitment: number;
  currency: InterestCurrency;
}>;
export type RecentInterestActivity = Readonly<{ id: string; name: string; joinedAt: string }>;
export const opportunityInterestService = {
  mine: (slug: string) =>
    api<OpportunityInterest | null>(`/v1/opportunities/${encodeURIComponent(slug)}/interest/me`, {
      cache: 'no-store',
    }),
  progress: (slug: string) =>
    api<InterestProgress>(`/v1/opportunities/${encodeURIComponent(slug)}/interest/progress`, {
      cache: 'no-store',
    }),
  recent: (slug: string) =>
    api<RecentInterestActivity[]>(`/v1/opportunities/${encodeURIComponent(slug)}/interest/recent`, {
      cache: 'no-store',
    }),
  save: (
    slug: string,
    input: {
      openingCapital: number;
      recurringAmount?: number;
      capitalReadiness?: Exclude<OpportunityInterest['capitalReadiness'], null>;
      acknowledgementVersion: string;
      answers?: Array<{ questionId: string; answer: string; customAmount?: number }>;
    },
  ) =>
    api<OpportunityInterest>(`/v1/opportunities/${encodeURIComponent(slug)}/interest`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  remove: (slug: string) =>
    api<{ deleted: true }>(`/v1/opportunities/${encodeURIComponent(slug)}/interest`, {
      method: 'DELETE',
    }),
  listMine: () =>
    api<
      Array<
        OpportunityInterest & {
          opportunityId: Pick<
            Opportunity,
            'title' | 'slug' | 'imageUrl' | 'imageAlt' | 'interestCurrency'
          >;
        }
      >
    >('/v1/member/opportunity-interests', { cache: 'no-store' }),
};

export function subscribeToOpportunityChanges(
  onChange: (event: OpportunityChange) => void,
): () => void {
  const source = new EventSource(new URL('/v1/opportunities/events', env.NEXT_PUBLIC_API_URL));
  source.addEventListener('opportunity', (event) => {
    try {
      onChange(JSON.parse(event.data) as OpportunityChange);
    } catch {
      // Ignore malformed events and keep the last verified API state.
    }
  });
  return () => source.close();
}

export function formatOpportunityMoney(minorUnits: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(minorUnits / 100);
}

export function formatReturnSchedule(schedule: ReturnSchedule): string {
  if (schedule === 'MONTHLY') return 'Monthly';
  if (schedule === 'YEARLY') return 'Yearly';
  return 'At maturity';
}

export function formatOwnershipModel(structure: OpportunityStructure): string {
  if (structure === 'CO_FUNDING') return 'Co-funding';
  return structure === 'FULL_OWNERSHIP' ? 'Full ownership' : 'Co-ownership';
}

export function isOpportunityOpenForAcquisition(opportunity: Opportunity): boolean {
  return (
    opportunity.acquisitionStatus === 'OPEN' &&
    (!opportunity.memberStatus || opportunity.memberStatus === 'OPEN') &&
    (!opportunity.memberAvailabilityDate ||
      Date.parse(opportunity.memberAvailabilityDate) <= Date.now())
  );
}

export function formatOpportunityTerm(opportunity: Opportunity): string {
  if (opportunity.termType === 'LIFE_OF_ASSET') return 'Life of asset';

  const duration = opportunity.durationValue ?? opportunity.durationMonths;
  if (!duration) return 'Term information unavailable';
  const unit = (opportunity.durationUnit ?? 'MONTHS').toLowerCase();
  return `${duration} ${unit}`;
}

export function formatCapitalReturn(opportunity: Opportunity): string {
  if (opportunity.termType === 'LIFE_OF_ASSET')
    return opportunity.capitalExitDescription || 'Upon asset sale or another qualifying exit event';

  return `At the end of the ${formatOpportunityTerm(opportunity)} term`;
}

export function formatProjectedReturnRate(opportunity: Opportunity): string {
  const minimum = opportunity.equivalentProjectedMinimumPercentage;
  const maximum = opportunity.equivalentProjectedMaximumPercentage;
  if (minimum != null && maximum != null)
    return `${formatPercentage(minimum)}–${formatPercentage(maximum)}`;
  if (opportunity.equivalentProjectedPercentage != null)
    return formatPercentage(opportunity.equivalentProjectedPercentage);
  if (opportunity.projectedReturnRatePercent > 0)
    return formatPercentage(opportunity.projectedReturnRatePercent);
  return isVariableDistribution(opportunity) ? 'Variable' : 'Information unavailable';
}

export function formatProjectedDistribution(opportunity: Opportunity, quantity = 1): string {
  const minimum = opportunity.projectedDistributionPerUnitMinimumMinorUnits;
  const maximum = opportunity.projectedDistributionPerUnitMaximumMinorUnits;
  if (minimum != null && maximum != null)
    return `${formatOpportunityMoney(minimum * quantity)}–${formatOpportunityMoney(maximum * quantity)}`;
  if (minimum != null) return formatOpportunityMoney(minimum * quantity);
  if (maximum != null) return formatOpportunityMoney(maximum * quantity);
  if (opportunity.projectedDistributionPerUnitMinorUnits != null)
    return formatOpportunityMoney(opportunity.projectedDistributionPerUnitMinorUnits * quantity);
  const rate = opportunity.equivalentProjectedPercentage ?? opportunity.projectedReturnRatePercent;
  if (rate > 0)
    return formatOpportunityMoney(
      Math.round((opportunity.pricePerUnitMinorUnits * quantity * rate) / 100),
    );
  return '—';
}

export function isVariableDistribution(opportunity: Opportunity): boolean {
  return (
    opportunity.returnModel === 'PROFIT_SHARING_VARIABLE' ||
    opportunity.returnModel === 'REVENUE_SHARING_VARIABLE' ||
    opportunity.projectedDistributionPerUnitMinimumMinorUnits != null ||
    opportunity.projectedDistributionPerUnitMaximumMinorUnits != null
  );
}

function formatPercentage(value: number): string {
  return `${value
    .toFixed(1)
    .replace(/\.0+$/, '')
    .replace(/(\.\d*?)0+$/, '$1')}%`;
}
