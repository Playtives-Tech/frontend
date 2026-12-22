export type PlannerDraft = {
  v3?: {
    settingsVersion?: number;
    contributionFrequency?: 'daily' | 'weekly' | 'monthly';
    externalMinorUnits: number;
    annualCashIncomePercent: number | null;
    cashWithdrawalPercent: number;
    annualReturns: Record<string, number | null>;
  };
  monthlyGoal: string;
  expenses: Record<string, string>;
  yieldPercent: string;
  mode: 'timeline' | 'budget';
  years: string;
  monthlyBudget: string;
  growthPercent: string;
  inflationPercent: string;
  inflationChoice: 'unselected' | 'include' | 'exclude';
  annualIncreasePercent: string;
  lumpSum: string;
  lumpSums: Array<{ month: number; amount: string }>;
  missedMonths: number[];
  accumulation: Record<string, number>;
  income: Record<string, number>;
  incomeYields: Record<string, string>;
  activeScenario: 'base' | 'slower' | 'steady';
  assetName: string;
  assetPrice: string;
  assetEarmark: string;
  assetMonthly: string;
  shareAmount: boolean;
};

export const plannerSteps = [
  { slug: 'define', title: 'Define your freedom', group: 'Discover' },
  { slug: 'expenses', title: 'Lifestyle expenses', group: 'Discover' },
  { slug: 'number', title: 'Your Freedom Number', group: 'Discover' },
  { slug: 'journey', title: 'Plan your journey', group: 'Plan' },
  { slug: 'mix', title: 'Build your mix', group: 'Plan' },
  { slug: 'compare', title: 'Compare scenarios', group: 'Plan' },
  { slug: 'wealth-plan', title: 'Your Wealth Plan', group: 'Follow' },
  { slug: 'dashboard', title: 'Freedom Journey', group: 'Follow' },
  { slug: 'next-asset', title: 'My next asset', group: 'Follow' },
  { slug: 'milestones', title: 'Milestones & actions', group: 'Follow' },
  { slug: 'download', title: 'Download your plan', group: 'Share' },
  { slug: 'freedom-card', title: 'Your Freedom Card', group: 'Share' },
] as const;

export const categories = [
  { id: 'collective', name: 'Wealth Collective', kind: 'Playtives' },
  { id: 'ownership', name: 'Co-ownership', kind: 'Playtives' },
  { id: 'funding', name: 'Co-funding', kind: 'Playtives' },
  { id: 'stocks', name: 'Stocks & funds', kind: 'External' },
  { id: 'savings', name: 'Savings & fixed income', kind: 'External' },
] as const;

export const expenseFields = [
  ['housing', 'Housing'],
  ['food', 'Food & groceries'],
  ['transport', 'Transport'],
  ['utilities', 'Utilities'],
  ['healthcare', 'Healthcare'],
  ['dependants', 'Dependants'],
  ['leisure', 'Leisure'],
  ['taxes', 'Taxes'],
  ['contingency', 'Contingency'],
] as const;

export const emptyDraft: PlannerDraft = {
  monthlyGoal: '',
  expenses: {},
  yieldPercent: '1',
  mode: 'timeline',
  years: '15',
  monthlyBudget: '',
  growthPercent: '0',
  inflationPercent: '',
  inflationChoice: 'unselected',
  annualIncreasePercent: '0',
  lumpSum: '',
  lumpSums: [],
  missedMonths: [],
  accumulation: {},
  income: {},
  incomeYields: {},
  activeScenario: 'base',
  assetName: '',
  assetPrice: '',
  assetEarmark: '',
  assetMonthly: '',
  shareAmount: false,
};

export function numberOrZero(value: string | undefined): number {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : 0;
}

export function allocationTotal(values: Record<string, number>): number {
  return categories.reduce((sum, category) => sum + (values[category.id] ?? 0), 0);
}

export function freedomNumber(monthlyGoal: number, yieldPercent: number): number | null {
  if (
    !Number.isFinite(monthlyGoal) ||
    monthlyGoal <= 0 ||
    !Number.isFinite(yieldPercent) ||
    yieldPercent <= 0
  )
    return null;
  const result = monthlyGoal / (yieldPercent / 100);
  return Number.isFinite(result) && result <= Number.MAX_SAFE_INTEGER / 100 ? result : null;
}

export function monthlyRate(annualPercent: number): number {
  return Math.pow(1 + annualPercent / 100, 1 / 12) - 1;
}

export function futureValue(
  start: number,
  monthly: number,
  annualPercent: number,
  months: number,
  annualIncreasePercent = 0,
  lumpSum = 0,
): number {
  const rate = monthlyRate(annualPercent);
  let balance = start;
  for (let month = 1; month <= months; month += 1) {
    const contribution =
      monthly * Math.pow(1 + annualIncreasePercent / 100, Math.floor((month - 1) / 12));
    balance = balance * (1 + rate) + contribution + (month === 1 ? lumpSum : 0);
  }
  return balance;
}

export function targetAtMonth(
  todayTarget: number,
  annualInflationPercent: number,
  month: number,
): number {
  return todayTarget * Math.pow(1 + annualInflationPercent / 100, month / 12);
}

export function requiredContribution(
  targetToday: number,
  start: number,
  annualGrowthPercent: number,
  annualInflationPercent: number,
  months: number,
  annualIncreasePercent = 0,
  lumpSum = 0,
): number | null {
  if (!Number.isFinite(targetToday) || months < 1) return null;
  const target = targetAtMonth(targetToday, annualInflationPercent, months);
  const base = futureValue(start, 0, annualGrowthPercent, months, 0, lumpSum);
  if (base >= target) return 0;
  const coefficient = futureValue(0, 1, annualGrowthPercent, months, annualIncreasePercent);
  return coefficient > 0 ? Math.max(0, (target - base) / coefficient) : null;
}

export function monthsToTarget(
  targetToday: number,
  start: number,
  monthly: number,
  annualGrowthPercent: number,
  annualInflationPercent: number,
  annualIncreasePercent = 0,
  lumpSum = 0,
): number | null {
  if (start >= targetToday) return 0;
  const rate = monthlyRate(annualGrowthPercent);
  let balance = start;
  for (let month = 1; month <= 600; month += 1) {
    const contribution =
      monthly * Math.pow(1 + annualIncreasePercent / 100, Math.floor((month - 1) / 12));
    balance = balance * (1 + rate) + contribution + (month === 1 ? lumpSum : 0);
    if (balance >= targetAtMonth(targetToday, annualInflationPercent, month)) return month;
  }
  return null;
}
