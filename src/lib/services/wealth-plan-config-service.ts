import { api } from '@/lib/api';

export type WealthPlanConfig = {
  version: number;
  settings: {
    categories: Array<{
      id: 'collective' | 'ownership' | 'funding' | 'stocks' | 'savings';
      enabled: boolean;
      displayName: string;
      defaultAllocation: number;
      annualReturnPercent: number | null;
    }>;
    annualCashIncomePercent: number | null;
    warningReturnPercent: number;
    suggestedGoals: number[];
    maxYears: number;
    contributionStep: number;
  };
};

export function getWealthPlanConfig(): Promise<WealthPlanConfig> {
  return api<WealthPlanConfig>('/v1/wealth-plan/config', { cache: 'no-store' });
}
