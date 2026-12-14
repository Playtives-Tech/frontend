import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PlannerScreen } from '@/components/wealth-goal/planner-screen';
import { plannerSteps } from '@/components/wealth-goal/planner-model';
import { WealthGoalV3 } from '@/components/wealth-goal/v3/wealth-goal-v3';

export const metadata: Metadata = { title: 'Financial Freedom Planner' };

export function generateStaticParams(): Array<{ step: string }> {
  return [...plannerSteps.map((step) => ({ step: step.slug })), { step: 'plan' }];
}

export default async function Page({
  params,
}: {
  params: Promise<{ step: string }>;
}): Promise<React.JSX.Element> {
  const { step } = await params;
  if (step === 'define' || step === 'plan') return <WealthGoalV3 step={step} />;
  if (!plannerSteps.some((item) => item.slug === step)) notFound();
  return <PlannerScreen step={step} />;
}
