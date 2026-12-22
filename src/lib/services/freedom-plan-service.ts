import { api } from '@/lib/api';
import type { PlannerDraft } from '@/components/wealth-goal/planner-model';
import type { WealthGoal } from './wealth-goal-service';

export type PlanOutputs = {
  v3?: {
    currentWealthMinorUnits: number;
    externalMinorUnits: number;
    estimatedAnnualGrowthPercent: number | null;
    annualCashIncomePercent: number | null;
    effectiveSpendableIncomePercent: number | null;
    methodology: string;
  };
  configVersion: number;
  currency: 'NGN';
  goalMinorUnits: number;
  freedomNumberMinorUnits: number | null;
  futureFreedomNumberMinorUnits: number | null;
  productivePortfolioMinorUnits: number;
  requiredMonthlyMinorUnits: number | null;
  plannedMonthlyMinorUnits: number;
  arrivalMonths: number | null;
  capitalProgressPercent: number | null;
  monthlyYieldPercent: number | null;
  annualSimpleYieldPercent: number | null;
  yieldSource: 'INCOME_MIX' | 'SINGLE_ASSUMPTION';
  incomeBreakdown: Array<{
    category: string;
    capitalMinorUnits: number;
    monthlyEquivalentIncomeMinorUnits: number;
  }>;
  yieldComparisons: Array<{ ratePercent: number; freedomNumberMinorUnits: number }>;
  scenarios: Array<{
    id: 'base' | 'slower' | 'steady';
    growthPercent: number;
    contributionMinorUnits: number;
    projectedMinorUnits: number;
  }>;
  annualSchedule: Array<{
    year: number;
    contributionsMinorUnits: number;
    lumpSumsMinorUnits: number;
    growthMinorUnits: number;
    endingBalanceMinorUnits: number;
  }>;
  contributionSplit: Array<{ category: string; monthlyMinorUnits: number }>;
};

export type SavedFreedomPlan = {
  version: number;
  status: 'DRAFT' | 'ACTIVE';
  currency: 'NGN';
  configVersion: number;
  draft: PlannerDraft;
  outputs: PlanOutputs;
  savedOutputs: PlanOutputs;
  legacyGoalMinorUnits: number | null;
  legacyTargetMinorUnits: number | null;
  migratedFrom: 'LEGACY_WEALTH_GOAL' | null;
  updatedAt: string;
};

export type FreedomPlanHistoryEntry = {
  version: number;
  savedAt: string;
  goalMinorUnits: number;
  freedomNumberMinorUnits: number | null;
  plannedMonthlyMinorUnits: number;
};

export function getFreedomPlanHistory(): Promise<FreedomPlanHistoryEntry[]> {
  return api<FreedomPlanHistoryEntry[]>('/v1/member/freedom-plan/history', {
    cache: 'no-store',
  });
}

export function getFreedomPlan(): Promise<SavedFreedomPlan | null> {
  return api<SavedFreedomPlan | null>('/v1/member/freedom-plan', { cache: 'no-store' });
}

export function deleteFreedomPlan(): Promise<{ deleted: true; wealthGoal: WealthGoal }> {
  return api<{ deleted: true; wealthGoal: WealthGoal }>('/v1/member/freedom-plan', {
    method: 'DELETE',
  });
}

export function calculateFreedomPlan(draft: PlannerDraft): Promise<PlanOutputs> {
  return api<PlanOutputs>('/v1/member/freedom-plan/calculate', {
    method: 'POST',
    body: JSON.stringify({ draft }),
  });
}

export function saveFreedomPlan(
  draft: PlannerDraft,
  expectedVersion: number,
  status: 'DRAFT' | 'ACTIVE',
): Promise<SavedFreedomPlan> {
  return api<SavedFreedomPlan>('/v1/member/freedom-plan', {
    method: 'PUT',
    body: JSON.stringify({ draft, expectedVersion, status }),
  });
}
