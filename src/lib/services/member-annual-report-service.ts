import { api } from '@/lib/api';

export type AnnualMetric = {
  key: string;
  label: string;
  section: string;
  amountMinorUnits: number;
  count: number;
  months: { month: string; amountMinorUnits: number; count: number }[];
};

export type MemberAnnualReport = {
  year: number;
  currency: 'NGN';
  timezone: string;
  generatedAt: string;
  note: string;
  metrics: AnnualMetric[];
  participationScore: {
    version: string;
    total: number;
    rank: string;
    level: string | null;
    message: string;
    categories: Record<string, { points: number; maximum: number; achieved: number; eligible: number }>;
    actions: string[];
    evidenceStatus: string;
    note: string;
  };
  opportunities: {
    structure: 'CO_OWNERSHIP' | 'CO_FUNDING';
    committedMinorUnits: number;
    commitmentCount: number;
    returnedMinorUnits: number;
    returnedOriginalMinorUnits: number;
    returnCount: number;
    returnedFromEarlierYearsCount: number;
    returnedLegacyCount: number;
  }[];
};

export type AnnualSourcePage = {
  source: string;
  label: string;
  total: number;
  amountMinorUnits: number;
  page: number;
  limit: number;
  items: {
    id: string;
    date: string;
    amountMinorUnits: number;
    opportunityTitle: string;
    reference: string;
  }[];
};

export function getMemberAnnualReport(year: number) {
  return api<MemberAnnualReport>(`/v1/activity-logs/me/annual-report/${year}`, {
    cache: 'no-store',
  });
}

export function getMemberAnnualSource(year: number, source: string, page: number) {
  return api<AnnualSourcePage>(
    `/v1/activity-logs/me/annual-report/${year}/sources/${encodeURIComponent(source)}?page=${page}`,
    { cache: 'no-store' },
  );
}
