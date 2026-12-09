import { api } from '@/lib/api';

export type ExternalHolding = {
  id: string;
  category: 'STOCKS' | 'SAVINGS' | 'OTHER';
  label: string;
  amountMinorUnits: number;
  currency: 'NGN';
  valuedAt: string;
  updatedAt: string;
  source: 'MEMBER_REPORTED';
};

export type ExternalHoldingInput = Omit<ExternalHolding, 'id' | 'updatedAt' | 'source'>;

const endpoint = '/v1/member/freedom-plan/external-holdings';

export function getExternalHoldings(): Promise<ExternalHolding[]> {
  return api<ExternalHolding[]>(endpoint, { cache: 'no-store' });
}

export function saveExternalHolding(
  input: ExternalHoldingInput,
  id?: string,
): Promise<ExternalHolding> {
  return api<ExternalHolding>(id ? `${endpoint}/${id}` : endpoint, {
    method: id ? 'PUT' : 'POST',
    body: JSON.stringify(input),
  });
}

export function deleteExternalHolding(id: string): Promise<{ deleted: true }> {
  return api<{ deleted: true }>(`${endpoint}/${id}`, { method: 'DELETE' });
}
