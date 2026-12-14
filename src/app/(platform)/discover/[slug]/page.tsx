'use client';
import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { OwnershipFlow } from '@/components/ownership/ownership-flow';
import { OwnershipPositionDetail } from '@/components/ownership/ownership-position-detail';
import { OpportunityInterestFlow } from '@/components/opportunities/collective-interest-flow';
import { PageLoadingState } from '@/components/ui/loading-indicator';
import { trackEvent } from '@/lib/product-analytics';
import {
  getMaturityPayouts,
  getOwnershipDistributions,
  getOwnerships,
  type MemberMaturityPayout,
  type MemberOwnershipDistribution,
  type Ownership,
} from '@/lib/services/ownership-service';
import {
  getOpportunity,
  subscribeToOpportunityChanges,
  type Opportunity,
} from '@/lib/opportunities';
export default function OpportunityDetailPage(): React.JSX.Element {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const [opportunity, setOpportunity] = useState<Opportunity>();
  const [ownership, setOwnership] = useState<Ownership>();
  const [payout, setPayout] = useState<MemberMaturityPayout>();
  const [distributions, setDistributions] = useState<MemberOwnershipDistribution[]>([]);
  const [error, setError] = useState('');
  const viewed = useRef('');
  const ownershipLookup = useRef<Promise<Ownership | undefined> | null>(null);
  const positionDetails = useRef<Promise<
    readonly [MemberMaturityPayout[], MemberOwnershipDistribution[]]
  > | null>(null);
  useEffect(() => {
    if (!opportunity) return;
    const key = `${opportunity._id}:${opportunity.memberStatus}`;
    if (viewed.current === key) return;
    viewed.current = key;
    trackEvent('opportunity_viewed', {
      opportunity_id: opportunity._id,
      product_type: opportunity.opportunityStructure,
      sector: opportunity.category,
    });
    if (opportunity.memberStatus === 'FULLY_FUNDED')
      trackEvent('opportunity_fully_funded_viewed', { opportunity_id: opportunity._id });
  }, [opportunity]);
  useEffect(() => {
    const load = () =>
      getOpportunity(slug)
        .then(async (value) => {
          if (!value.interestModeEnabled) {
            ownershipLookup.current ??= getOwnerships()
              .then(
                (ownerships) =>
                  ownerships
                    .filter(
                      (item) =>
                        item.status !== 'CANCELLED' &&
                        String(item.opportunityId?._id) === String(value._id),
                    )
                    .sort(
                      (a, b) =>
                        (a.status === 'ACTIVE' ? 0 : 1) - (b.status === 'ACTIVE' ? 0 : 1) ||
                        Date.parse(b.createdAt) - Date.parse(a.createdAt),
                    )[0],
              )
              .catch(() => undefined);
            const position = await ownershipLookup.current;
            if (position) {
              positionDetails.current ??= Promise.all([
                getMaturityPayouts().catch(() => []),
                getOwnershipDistributions(position._id).catch(() => []),
              ]);
              const [payouts, distributionRecords] = await positionDetails.current;
              setOwnership((current) => current ?? position);
              setPayout(payouts.find((item) => String(item.ownershipId) === String(position._id)));
              setDistributions(distributionRecords);
              setOpportunity(value);
              setError('');
              return;
            }
          }
          setOpportunity(value);
          setError('');
        })
        .catch((value: unknown) =>
          setError(value instanceof Error ? value.message : 'Opportunity not found'),
        );
    void load();
    const unsubscribe = subscribeToOpportunityChanges((event) => {
      if (event.slug !== slug) return;
      if (event.type === 'DELETED') router.replace('/discover');
      else void load();
    });
    const poll = window.setInterval(() => void load(), 15_000);
    return () => {
      unsubscribe();
      window.clearInterval(poll);
    };
  }, [router, slug]);
  if (error) return <div className="text-destructive mx-auto max-w-5xl p-10 text-sm">{error}</div>;
  if (!opportunity) return <PageLoadingState label="Loading opportunity" />;
  if (ownership)
    return (
      <OwnershipPositionDetail
        ownership={ownership}
        payout={payout}
        distributions={distributions}
        onOwnershipUpdated={setOwnership}
        backHref="/discover"
      />
    );
  return opportunity.interestModeEnabled ? (
    <OpportunityInterestFlow opportunity={opportunity} />
  ) : (
    <OwnershipFlow opportunity={opportunity} />
  );
}
