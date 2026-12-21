import { api } from '@/lib/api';

export type PayoutReceipt = Readonly<{
  receiptNo: string;
  opportunityTitle: string;
  memberName: string;
  units: number;
  amountCoFundedMinorUnits: number;
  capitalWorkingMinorUnits: number;
  profitPaidMinorUnits: number;
  capitalReturnedMinorUnits: number;
  totalPaidMinorUnits: number;
  ratePercent: number | null;
  cycleStartedAt: string;
  cycleEndedAt: string;
  maturityAt: string | null;
  paidAt: string;
  profitReference: string | null;
  principalReference: string | null;
}>;

export function getPayoutReceipt(activityId: string): Promise<PayoutReceipt> {
  return api<PayoutReceipt>(
    `/v1/activity-logs/me/${encodeURIComponent(activityId)}/payout-receipt`,
    { cache: 'no-store' },
  );
}
