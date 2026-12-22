import { emptyDraft, type PlannerDraft } from '../planner-model';
import type { WealthPlanConfig } from '@/lib/services/wealth-plan-config-service';

export const mixCategories = [
  { id: 'funding', label: 'Co-funding', external: false },
  { id: 'ownership', label: 'Co-ownership', external: false },
  { id: 'stocks', label: 'Stocks & Funds', external: true },
  { id: 'collective', label: 'Wealth Collective', external: false },
  { id: 'savings', label: 'Savings & Fixed Income', external: true },
] as const;

export function newV3Draft(monthlyGoal = '', config?: WealthPlanConfig): PlannerDraft {
  const settings = config?.settings;
  const accumulation = settings
    ? Object.fromEntries(
        settings.categories
          .filter((item) => item.defaultAllocation > 0)
          .map((item) => [item.id, item.defaultAllocation]),
      )
    : { funding: 25, ownership: 25, stocks: 25, collective: 25 };
  const annualReturns = settings
    ? Object.fromEntries(settings.categories.map((item) => [item.id, item.annualReturnPercent]))
    : { funding: null, ownership: null, stocks: null, collective: null, savings: null };
  return {
    ...emptyDraft,
    monthlyGoal,
    yieldPercent: '0',
    mode: 'budget',
    inflationChoice: 'exclude',
    years: String(Math.min(15, settings?.maxYears ?? 50)),
    monthlyBudget: '0',
    accumulation,
    v3: {
      settingsVersion: config?.version ?? 0,
      contributionFrequency: 'monthly',
      externalMinorUnits: 0,
      annualCashIncomePercent: settings?.annualCashIncomePercent ?? null,
      cashWithdrawalPercent: 100,
      annualReturns,
    },
  };
}

export function rebalanceMix(
  current: Record<string, number>,
  changed: string,
  nextValue: number,
): Record<string, number> {
  const next = Math.max(0, Math.min(100, Math.round(nextValue)));
  const result = { ...current };
  const old = result[changed] ?? 0;
  if (next === old) return result;
  const others = mixCategories
    .map((category) => category.id)
    .filter((id) => id !== changed && (result[id] ?? 0) > 0);
  if (!others.length) {
    if (next === 100) return { ...result, [changed]: 100 };
    return result;
  }
  result[changed] = next;
  const left = 100 - next;
  const total = others.reduce((sum, id) => sum + (current[id] ?? 0), 0);
  const parts = others.map((id) => {
    const exact = (left * (current[id] ?? 0)) / total;
    return { id, whole: Math.floor(exact), remainder: exact % 1 };
  });
  let spare = left - parts.reduce((sum, row) => sum + row.whole, 0);
  for (const part of [...parts].sort((a, b) => b.remainder - a.remainder)) {
    if (spare-- <= 0) break;
    part.whole += 1;
  }
  for (const part of parts) result[part.id] = part.whole;
  return result;
}

export function splitBudget(
  minorUnits: number,
  mix: Record<string, number>,
): Record<string, number> {
  const parts = mixCategories.map((category) => {
    const exact = (minorUnits * (mix[category.id] ?? 0)) / 100;
    return { id: category.id, whole: Math.floor(exact), remainder: exact % 1 };
  });
  let spare = minorUnits - parts.reduce((sum, part) => sum + part.whole, 0);
  for (const part of [...parts].sort((a, b) => b.remainder - a.remainder)) {
    if (spare-- <= 0) break;
    part.whole += 1;
  }
  return Object.fromEntries(parts.map((part) => [part.id, part.whole]));
}
