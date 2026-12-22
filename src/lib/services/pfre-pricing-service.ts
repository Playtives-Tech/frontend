import { api } from '@/lib/api';

export type PfreMemberDisclosure = Readonly<{
  pricingVersion: number;
  currency: 'NGN';
  capitalPerUnitMinorUnits: number;
  feesPerUnit: Array<{
    code: string;
    amountMinorUnits: number;
    disclosure: string;
    collection: 'ADDED' | 'INCLUDED';
  }>;
  separatelyInvoicedFeesPerUnit: Array<{
    code: string;
    amountMinorUnits: number;
    disclosure: string;
  }>;
  payablePerUnitMinorUnits: number;
  totalEconomicUnits: number;
  ownershipPerUnitPercent: number;
  projectedMemberIncomePerUnitMinorUnits: number;
  recurringFeeDisclosures: Array<{ code: string; percentage: number; disclosure: string }>;
  riskSummary: string;
  agreementVersion: string;
  projectionOnly: true;
}>;

export function getPfreDisclosure(opportunityId: string): Promise<PfreMemberDisclosure> {
  return api<PfreMemberDisclosure>(
    `/v1/opportunities/${encodeURIComponent(opportunityId)}/pricing-disclosure`,
    { cache: 'no-store' },
  );
}

export type PfreMemberQuote = Readonly<{
  reference: string;
  pricingVersion: number;
  quantity: number;
  currency: 'NGN';
  capitalMinorUnits: number;
  feeMinorUnits: number;
  totalMinorUnits: number;
  economicUnits: number;
  ownershipPercent: number;
  expiresAt: string;
  agreementHash: string;
  agreementVersion: string;
  paymentAvailable: boolean;
}>;

export function createPfreQuote(
  opportunityId: string,
  quantity: number,
  revision: number,
): Promise<PfreMemberQuote> {
  return api<PfreMemberQuote>(
    `/v1/opportunities/${encodeURIComponent(opportunityId)}/pricing-quote`,
    {
      method: 'POST',
      headers: { 'If-Match': String(revision) },
      body: JSON.stringify({ quantity }),
    },
  );
}

export function acceptPfreQuote(opportunityId: string, reference: string, agreementHash: string) {
  return api<{
    reference: string;
    status: 'ACCEPTED';
    acceptedAt: string;
    paymentAvailable: boolean;
  }>(
    `/v1/opportunities/${encodeURIComponent(opportunityId)}/pricing-quote/${encodeURIComponent(reference)}/accept`,
    { method: 'POST', body: JSON.stringify({ acceptAgreement: true, agreementHash }) },
  );
}

export type PfrePurchaseReceipt = Readonly<{
  orderId: string;
  ownershipId: string;
  quoteReference: string;
  currency: 'NGN';
  units: number;
  capitalMinorUnits: number;
  upfrontFeeMinorUnits: number;
  cashPaidMinorUnits: number;
  ownershipPercent: number;
  status: 'COMPLETED';
}>;

export function checkoutPfreQuote(opportunityId: string, reference: string) {
  return api<PfrePurchaseReceipt>(
    `/v1/opportunities/${encodeURIComponent(opportunityId)}/pricing-quote/${encodeURIComponent(reference)}/wallet-checkout`,
    { method: 'POST' },
  );
}
