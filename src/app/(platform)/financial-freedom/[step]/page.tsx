import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PlannerScreen } from '@/components/wealth-goal/planner-screen';
import { plannerSteps } from '@/components/wealth-goal/planner-model';

export const metadata: Metadata = { title: 'Financial Freedom Planner' };

export function generateStaticParams(): Array<{ step: string }> {
  return plannerSteps.map((step) => ({ step: step.slug }));
}

export default async function Page({
  params,
}: {
  params: Promise<{ step: string }>;
}): Promise<React.JSX.Element> {
  const { step } = await params;
  if (!plannerSteps.some((item) => item.slug === step)) notFound();
  return <PlannerScreen step={step} />;
}
