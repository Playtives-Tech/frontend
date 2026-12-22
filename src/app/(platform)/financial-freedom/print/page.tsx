import type { Metadata } from 'next';
import { PrintableFreedomPlan } from '@/components/wealth-goal/printable-freedom-plan';

export const metadata: Metadata = { title: 'Private Wealth Plan' };

export default function PrintFreedomPlanPage(): React.JSX.Element {
  return <PrintableFreedomPlan />;
}
