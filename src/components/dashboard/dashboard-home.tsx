'use client';

import {
  IconArrowRight as ArrowRight,
  IconArrowUpRight as ArrowUpRight,
  IconBell as Bell,
  IconCircleCheck as CheckCircle2,
  IconUsersGroup,
  IconTrendingUp,
  IconClockHour4,
  IconCoins,
} from '@tabler/icons-react';
import Link from 'next/link';
import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import { FeaturedOpportunities } from '@/components/dashboard/featured-opportunities';
import { VerificationCard } from '@/components/dashboard/verification-card';
import { HomePortfolioCard } from '@/components/dashboard/home-portfolio-card';
import { getPortfolio } from '@/lib/services/portfolio-service';
import { WealthGoalCard } from '@/components/dashboard/wealth-goal-card';
import { getOwnerships, type Ownership } from '@/lib/services/ownership-service';
import {
  getActivityLogs,
  getWallet,
  type ActivityLog,
  type WalletSummary,
} from '@/lib/services/wallet-service';
import { useAuthStore } from '@/stores/use-auth-store';
import { whatsappLearningCommunityUrl, whatsappTribeCommunityUrl } from '@/lib/community';
import { WhatsAppIcon } from '@/components/ui/whatsapp-icon';
import { BalanceAmount } from '@/components/ui/balance-amount';
import { FinancialActivityIcon } from '@/components/wallet/financial-activity-icon';
import { IconWallet } from '@tabler/icons-react';
import { formatNaira } from '@/components/ownership/formatters';
import { useEffect, useState } from 'react';
import { getCurrentUser } from '@/lib/services/registration-service';
import {
  getCollectiveDashboard,
  getCollectivePortfolioPosition,
  type CollectiveDashboard,
  type CollectivePortfolioPosition,
} from '@/lib/services/collectives-service';
import { notificationService } from '@/lib/services/notification-service';
import { queryKeys } from '@/lib/query/query-keys';
import {
  getParticipationVerification,
  type ParticipationVerification,
} from '@/lib/services/profile-service';

export function DashboardHome(): React.JSX.Element {
  const user = useAuthStore((state) => state.user);
  const updateUser = useAuthStore((state) => state.updateUser);
  const [ownerships, setOwnerships] = useState<Ownership[]>([]);
  const [verification, setVerification] = useState<ParticipationVerification | null>(null);
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [collectivePosition, setCollectivePosition] = useState<CollectivePortfolioPosition | null>(
    null,
  );
  const [collectiveDashboard, setCollectiveDashboard] = useState<CollectiveDashboard | null>(null);
  const [activity, setActivity] = useState<ActivityLog[]>([]);
  const [greeting, setGreeting] = useState('Good to see you');
  const isGuest = user === null;
  const notificationCount = useQuery({
    queryKey: queryKeys.notifications.unreadCount(),
    queryFn: notificationService.unreadCount,
    enabled: !isGuest,
    refetchInterval: 10_000,
    refetchIntervalInBackground: true,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });
  const portfolioQuery = useQuery({
    queryKey: ['portfolio'],
    queryFn: getPortfolio,
    enabled: !isGuest,
  });
  const unreadNotificationCount = notificationCount.data?.count ?? 0;
  const isPending = user?.memberStatus === 'pending';
  const hasParticipated =
    collectivePosition !== null ||
    ownerships.some(
      (ownership) => ownership.status === 'ACTIVE' || ownership.status === 'COMPLETED',
    ) ||
    Boolean(portfolioQuery.data?.positions.some((position) => position.status !== 'CANCELLED'));
  const hasFundedWallet =
    wallet?.hasFundedWallet ?? Boolean(wallet?.totalAvailableBalanceMinorUnits);
  const needsActivation = !isGuest && !hasParticipated;
  const firstName = user?.name.split(' ')[0];
  const communityDestination = isPending ? whatsappLearningCommunityUrl : whatsappTribeCommunityUrl;
  useEffect(() => {
    if (isGuest) {
      setOwnerships([]);
      setWallet(null);
      setCollectivePosition(null);
      setCollectiveDashboard(null);
      return;
    }

    void getOwnerships()
      .then((items) => {
        setOwnerships(items);
      })
      .catch(() => setOwnerships([]));
    void getCollectiveDashboard()
      .then((dashboard) => {
        setCollectiveDashboard(dashboard);
        const position = getCollectivePortfolioPosition(dashboard);
        setCollectivePosition(position);
        if (position) {
          void getCurrentUser()
            .then(updateUser)
            .catch(() => undefined);
        }
      })
      .catch(() => {
        setCollectivePosition(null);
        setCollectiveDashboard(null);
      });
    void getParticipationVerification()
      .then(setVerification)
      .catch(() => setVerification(null));
    void getWallet()
      .then(setWallet)
      .catch(() => setWallet(null));
    void getActivityLogs()
      .then((items) => setActivity(items.slice(0, 4)))
      .catch(() => setActivity([]));
  }, [isGuest, updateUser]);
  useEffect(() => {
    if (isGuest || !isPending) return;
    let cancelled = false;
    const refreshUser = (): void => {
      void getCurrentUser()
        .then((currentUser) => {
          if (!cancelled) updateUser(currentUser);
        })
        .catch(() => undefined);
    };
    refreshUser();
    const timer = window.setInterval(refreshUser, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isGuest, isPending, updateUser]);
  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting('Good morning');
    else if (hour < 17) setGreeting('Good afternoon');
    else setGreeting('Good evening');
  }, []);
  return (
    <div className="w-full px-4 py-4 sm:px-8 lg:py-6">
      <header className="flex items-start justify-between gap-5">
        <div>
          <Image
            src="/playtives-logo-mark.svg"
            alt="Playtives logo mark"
            width={24}
            height={24}
            className="h-6 w-6 object-contain"
          />
          <h1 className="mt-3 font-sans text-[1.1rem] font-bold leading-8 tracking-normal text-foreground sm:text-[1.3rem]">
            {isGuest ? 'Welcome to Playtives.' : `${greeting}, ${firstName}.`}
          </h1>
          <p className="text-[.8rem] font-medium text-muted-foreground">
            Keep building your portfolio.
          </p>
        </div>

        <Link
          href="/notifications"
          className="relative mt-1 grid size-10 shrink-0 place-items-center rounded-full border bg-background shadow-sm"
          aria-label={
            unreadNotificationCount > 0
              ? `${unreadNotificationCount} unread notification${unreadNotificationCount === 1 ? '' : 's'}`
              : 'Notifications'
          }
          prefetch={false}
        >
          <Bell className="size-5" />
          {unreadNotificationCount > 0 ? (
            <span className="absolute -right-1.5 -top-1.5 grid min-h-5 min-w-5 place-items-center rounded-full border-2 border-background bg-red-600 px-1 text-[10px] font-bold leading-none text-white shadow-sm">
              {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
            </span>
          ) : null}
        </Link>
      </header>

      {!isGuest ? (
        <section className="mt-6 sm:mt-7">
          <VerificationCard />
        </section>
      ) : null}

      {!isGuest ? <WealthGoalCard /> : null}

      {/* {!isGuest && verification ? (
        <section className="mt-5 flex flex-col gap-4 rounded-2xl border border-brand/20 bg-background p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <div className="min-w-0">
            <h2 className="font-semibold">
              {!verification.canJoinOpportunity
                ? "You're almost ready to start building"
                : wallet?.totalAvailableBalanceMinorUnits
                  ? 'Your money is ready to work'
                  : 'You’re ready to start building'}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {!verification.canJoinOpportunity
                ? 'Verify your phone, NIN, or BVN to participate. You can explore opportunities now.'
                : wallet?.totalAvailableBalanceMinorUnits
                  ? `${formatNaira(wallet.totalAvailableBalanceMinorUnits / 100)} is available in your wallet.`
                  : 'Explore opportunities or fund your wallet when you are ready.'}
            </p>
          </div>
          <Link
              className="inline-flex w-full shrink-0 items-center justify-center rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white sm:w-auto"
              href={
                !verification.canJoinOpportunity
                  ? '/profile/verification'
                  : wallet?.totalAvailableBalanceMinorUnits
                    ? '/discover'
                    : '/wallet'
              }
            >
              {!verification.canJoinOpportunity
                ? 'Continue verification'
                : wallet?.totalAvailableBalanceMinorUnits
                  ? 'Explore opportunities'
                  : 'Fund your wallet'}
          </Link>
        </section>
      ) : null} */}

      {/* <section className="mt-5 flex items-start gap-3 rounded-xl border border-brand/20 bg-brand/[0.045] px-4 py-3.5 text-sm sm:mt-6">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand">
          <UsersRound className="size-4.5" />
        </span>
        <div>
          <p className="text-[.95rem] font-semibold text-foreground">
            {needsActivation ? 'Your Playtives participation account' : 'For active community members'}
          </p>
          <p className="mt-0.5 text-[.8rem] leading-5 text-muted-foreground sm:text-[.8rem]">
            {needsActivation
              ? 'Explore opportunities, complete identity verification, fund your wallet, and make your first participation when you are ready.'
              : 'This platform is solely for active community members of Playtives Coowners Tribe (Playtives Cooperative Multipurpose Society Limited).'}
          </p>
        </div>
      </section> */}

      <div className="mt-5 sm:mt-7">
        {needsActivation ? (
          <section className="rounded-2xl border border-brand/20 bg-background p-5 shadow-sm sm:p-6">
            <div className="flex items-start gap-3">
              <IconWallet className="size-6 shrink-0 text-brand" stroke={1.8} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold">
                    {verification?.canFundWallet
                      ? 'Ready for your first opportunity'
                      : 'Verify to start participating'}
                  </h2>
                  <span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">
                    {2 +
                      Number(Boolean(verification?.canJoinOpportunity)) +
                      Number(hasFundedWallet) +
                      Number(hasParticipated)}{' '}
                    / 5 complete
                  </span>
                </div>
                <div
                  className="mt-3 flex gap-1.5"
                  role="progressbar"
                  aria-label="Playtives setup"
                  aria-valuenow={
                    2 +
                    Number(Boolean(verification?.canJoinOpportunity)) +
                    Number(hasFundedWallet) +
                    Number(hasParticipated)
                  }
                  aria-valuemin={0}
                  aria-valuemax={5}
                >
                  {[
                    true,
                    true,
                    Boolean(verification?.canJoinOpportunity),
                    hasFundedWallet,
                    hasParticipated,
                  ].map((done, index) => (
                    <span
                      key={index}
                      className={`h-1.5 flex-1 rounded-full ${done ? 'bg-brand' : 'bg-brand/10'}`}
                    />
                  ))}
                </div>
                <ol className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
                  {[
                    ['Account', true],
                    ['Email', true],
                    ['Verify', Boolean(verification?.canJoinOpportunity)],
                    ['Fund', hasFundedWallet],
                    ['Participate', hasParticipated],
                  ].map(([label, done]) => (
                    <li
                      key={String(label)}
                      className={`inline-flex items-center gap-1.5 ${done ? 'text-brand' : ''}`}
                    >
                      {done ? (
                        <CheckCircle2 className="size-3.5" />
                      ) : (
                        <span className="size-3.5 rounded-full border" />
                      )}
                      {label}
                    </li>
                  ))}
                </ol>
                {wallet ? (
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-xl bg-brand/[0.045] px-4 py-3">
                      <p className="text-[11px] font-medium text-muted-foreground">
                        Available to participate
                      </p>
                      <div className="mt-1 font-sans text-lg font-semibold tracking-tight text-foreground">
                        <BalanceAmount
                          value={
                            wallet
                              ? formatNaira(wallet.totalAvailableBalanceMinorUnits / 100)
                              : 'Loading…'
                          }
                          toggle={wallet !== null}
                        />
                      </div>
                    </div>
                    <div className="rounded-xl bg-surface px-4 py-3">
                      <p className="text-[11px] font-medium text-muted-foreground">
                        Deposit pending approval
                      </p>
                      <div className="mt-1 font-sans text-lg font-semibold tracking-tight text-foreground">
                        <BalanceAmount
                          value={
                            wallet
                              ? formatNaira(wallet.deposit.pendingBalanceMinorUnits / 100)
                              : 'Loading…'
                          }
                        />
                      </div>
                    </div>
                  </div>
                ) : null}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    href={
                      !verification?.canFundWallet
                        ? '/profile/verification'
                        : wallet && wallet.totalAvailableBalanceMinorUnits > 0
                          ? '/discover'
                          : '/wallet/deposit'
                    }
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand px-4 text-xs font-semibold text-white"
                  >
                    {!verification?.canFundWallet
                      ? 'Complete one verification'
                      : wallet && wallet.totalAvailableBalanceMinorUnits > 0
                        ? 'Co-own or co-fund'
                        : 'Fund wallet'}{' '}
                    <ArrowRight className="size-4" />
                  </Link>
                  <Link
                    href={
                      wallet && wallet.totalAvailableBalanceMinorUnits > 0
                        ? '/wealth-collectives'
                        : '/discover'
                    }
                    className="inline-flex h-10 items-center rounded-lg border px-4 text-xs font-semibold"
                  >
                    {wallet && wallet.totalAvailableBalanceMinorUnits > 0
                      ? 'View Wealth Collective'
                      : 'Browse opportunities'}
                  </Link>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <HomePortfolioCard
            portfolio={portfolioQuery.data ?? null}
            canFundWallet={verification?.canFundWallet ?? false}
          />
        )}
      </div>

      {/* Year in review card is temporarily hidden.
      {!isGuest ? (
        <Link
          href="/wallet/annual-report"
          className="group relative mt-4 flex items-center gap-3 overflow-hidden rounded-2xl border border-brand/30 bg-[linear-gradient(105deg,rgba(220,239,226,0.75),rgba(255,248,226,0.8)_72%,rgba(255,255,255,0.95))] p-4 shadow-[0_10px_30px_-22px_rgba(10,93,65,0.6)] transition hover:border-brand/55 hover:shadow-[0_14px_34px_-20px_rgba(10,93,65,0.55)] dark:bg-[linear-gradient(105deg,rgba(14,70,51,0.75),rgba(75,60,24,0.35)_72%,rgba(18,35,27,0.9))] sm:mt-5 sm:p-5"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-brand/15 bg-background/80 text-brand shadow-sm">
            <IconCalendarStats className="size-5" stroke={1.7} />
          </span>
          <span className="min-w-0 flex-1">
            <small className="mb-1 block text-[10px] font-semibold uppercase tracking-[.16em] text-brand">Year in review</small>
            <strong className="block text-sm font-semibold">Your financial year</strong>
            <small className="mt-0.5 block text-xs text-muted-foreground">
              See what you added, joined and earned
            </small>
          </span>
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-white transition group-hover:translate-x-0.5"><ArrowRight className="size-4" /></span>
        </Link>
      ) : null}
      */}

      <WealthCollectiveSpotlight dashboard={collectiveDashboard} position={collectivePosition} />

      <FeaturedOpportunities />

      <section className="mt-6 lg:hidden">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold tracking-tight">Recent activities</h2>
          <Link
            href="/wallet/activity"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand"
          >
            View all
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
        <div className="mt-3 divide-y rounded-xl border bg-background px-4">
          {activity.length > 0 ? (
            activity.map((item) => <MobileActivityRow key={item._id} item={item} />)
          ) : (
            <p className="py-5 text-xs leading-5 text-muted-foreground">
              Your important wallet and ownership updates will appear here.
            </p>
          )}
        </div>
      </section>

      <section className="relative mt-6 overflow-hidden rounded-xl border border-[#22c967]/20 bg-[linear-gradient(120deg,rgb(34_201_103_/_0.09),rgb(255_255_255_/_0.96)_52%)] p-4 dark:border-[#22c967]/15 dark:bg-[linear-gradient(120deg,rgb(34_201_103_/_0.14),rgb(20_32_27_/_0.96)_52%)] sm:mt-7 sm:p-5">
        <div className="pointer-events-none absolute -right-8 -top-10 size-32 rounded-full bg-[#22c967]/10 blur-2xl" />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#22c967] text-white">
              <WhatsAppIcon className="size-5" />
            </span>
            <div>
              <h2 className="mt-1 text-sm font-semibold">
                {isPending ? 'Join the Playtives community' : 'Join the Playtives Co-Owners Tribe'}
              </h2>
              <p className="w-[70%] text-xs leading-5 text-muted-foreground">
                {isPending
                  ? 'Learn with the wider Playtives community while you prepare for your first opportunity.'
                  : 'Connect with active co-owners and receive ownership updates.'}
              </p>
            </div>
          </div>
          <a
            href={communityDestination}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#22c967] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#1cad59]"
          >
            {isPending ? 'Join community' : 'Join inner tribe'}
            <ArrowUpRight className="size-3.5" />
          </a>
        </div>
      </section>
    </div>
  );
}

function WealthCollectiveSpotlight({
  dashboard,
  position,
}: Readonly<{
  dashboard: CollectiveDashboard | null;
  position: CollectivePortfolioPosition | null;
}>): React.JSX.Element {
  const title = dashboard?.programme?.name || 'Playtives Wealth Collective';
  const collectiveMatch = /\bcollective\b/i.exec(title);
  const titleBeforeCollective = collectiveMatch
    ? title.slice(0, collectiveMatch.index).trim()
    : title;
  const titleFromCollective = collectiveMatch ? title.slice(collectiveMatch.index).trim() : null;
  const cycleCount = dashboard?.cycles.length;

  return (
    <section
      aria-labelledby="collective-spotlight-title"
      className="relative mt-6 overflow-hidden rounded-2xl border border-emerald-800 bg-[linear-gradient(125deg,#073f32_0%,#075c43_62%,#107655_100%)] p-5 text-white shadow-[0_18px_45px_-30px_rgba(3,67,48,0.8)] sm:mt-7 sm:p-7"
    >
      <div
        className="pointer-events-none absolute -right-16 -top-28 size-72 rounded-full border border-white/10 bg-white/[0.04]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-28 right-28 size-60 rounded-full border border-white/10"
        aria-hidden="true"
      />
      <div className="relative flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0 max-w-xl flex-1">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/10 text-white">
              <IconUsersGroup className="size-6" stroke={1.8} aria-hidden="true" />
            </span>
            <h2
              id="collective-spotlight-title"
              className="min-w-0 font-sans text-2xl font-semibold leading-tight tracking-tight sm:text-3xl"
            >
              {titleBeforeCollective}
              {titleFromCollective ? <span className="block">{titleFromCollective}</span> : null}
            </h2>
          </div>
          <p className="mt-2 max-w-lg text-sm leading-6 text-emerald-50/80">
            {position
              ? 'See your capital, monthly progress, and confirmed results in one place.'
              : 'Build wealth together through a clear monthly journey. Explore the programme and how participation works.'}
          </p>
          <Link
            href="/collectives"
            className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-emerald-800"
          >
            {position ? 'View your Collective' : 'Explore Wealth Collective'}
            <ArrowUpRight className="size-4" stroke={1.8} aria-hidden="true" />
          </Link>
        </div>

        <div
          className={`grid w-full gap-2 xl:w-[44%] xl:max-w-[24rem] xl:shrink-0 ${position ? 'grid-cols-2' : 'grid-cols-1'}`}
        >
          {position ? (
            <>
              <SpotlightMetric
                icon={IconTrendingUp}
                label="Collective value"
                value={formatSpotlightMoney(position.displayValueMinorUnits)}
                fullValue={formatNaira(position.displayValueMinorUnits / 100)}
              />
              <SpotlightMetric
                icon={IconCoins}
                label="Confirmed profit"
                value={formatSpotlightMoney(position.profitToDateMinorUnits)}
                fullValue={formatNaira(position.profitToDateMinorUnits / 100)}
              />
            </>
          ) : (
            <SpotlightMetric
              icon={IconClockHour4}
              label="PROGRAMME CYCLE"
              value={cycleCount ? `${cycleCount} monthly cycles` : 'Monthly cycles'}
            />
          )}
        </div>
      </div>
    </section>
  );
}

function SpotlightMetric({
  icon: Icon,
  label,
  value,
  fullValue,
}: Readonly<{
  icon: typeof IconUsersGroup;
  label: string;
  value: string;
  fullValue?: string;
}>): React.JSX.Element {
  return (
    <div className="min-w-0 rounded-xl border border-white/15 bg-white/[0.08] p-3 backdrop-blur-sm sm:p-3.5">
      <Icon className="size-4 text-emerald-100" stroke={1.8} aria-hidden="true" />
      <p className="mt-3 text-[11px] text-emerald-50/75">{label}</p>
      <p
        className="mt-1 break-words text-base font-semibold tabular-nums text-white"
        title={fullValue ?? value}
      >
        {value}
      </p>
    </div>
  );
}

function formatSpotlightMoney(minorUnits: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(minorUnits / 100);
}

function MobileActivityRow({ item }: Readonly<{ item: ActivityLog }>): React.JSX.Element {
  const amount =
    typeof item.metadata?.amountMinorUnits === 'number'
      ? item.metadata.amountMinorUnits / 100
      : null;
  const presentation = activityPresentation(item.action);
  const balanceAfter =
    typeof item.metadata?.balanceAfterMinorUnits === 'number'
      ? item.metadata.balanceAfterMinorUnits / 100
      : null;
  return (
    <Link href={`/wallet/activity/${item._id}`} className="flex items-center gap-3 py-3.5">
      <FinancialActivityIcon
        action={item.action}
        className={`size-5 shrink-0 ${presentation.iconClass}`}
      />
      <span className="min-w-0 flex-1">
        <strong className="block truncate text-xs font-semibold text-foreground">
          {presentation.label}
        </strong>
        <small className="mt-0.5 block text-[11px] text-muted-foreground">
          {new Date(item.createdAt).toLocaleDateString('en-NG', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </small>
      </span>
      <span className="shrink-0 text-right">
        {amount !== null ? (
          <strong className={`block text-xs font-semibold ${presentation.amountClass}`}>
            {presentation.prefix}
            {formatAmount(amount)}
          </strong>
        ) : null}
        {balanceAfter !== null ? (
          <small className="block text-[11px] text-muted-foreground">
            {formatAmount(balanceAfter)}
          </small>
        ) : null}
      </span>
    </Link>
  );
}

function formatAmount(amount: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(amount);
}

function activityPresentation(action: string): {
  label: string;
  prefix: string;
  iconClass: string;
  amountClass: string;
} {
  const labels: Record<string, string> = {
    ACCOUNT_CREATED: 'Account setup completed',
    PASSWORD_CHANGED: 'Password updated',
    BANK_ACCOUNT_LINKED: 'Bank account linked',
    BANK_ACCOUNT_REMOVED: 'Bank account removed',
    WALLET_CREATED: 'Wallet setup completed',
    DEPOSIT_REQUESTED: 'Cash deposit pending',
    DEPOSIT_APPROVED: 'Cash Deposit',
    WALLET_FUNDED_BY_CARD: 'Cash Deposit',
    WITHDRAWAL_REQUESTED: 'Cash withdrawal pending',
    WITHDRAWAL_COMPLETED: 'Cash Withdrawal',
    WITHDRAWAL_FEE_CHARGED: 'Transaction fee',
    EARNINGS_CREDITED: 'Investment return credited',
    BVN_VERIFIED: 'BVN verified',
    NIN_VERIFIED: 'NIN verified',
    OPPORTUNITY_ACQUIRED: 'Opportunity purchase completed',
  };
  const incoming = ['DEPOSIT_APPROVED', 'WALLET_FUNDED_BY_CARD', 'EARNINGS_CREDITED'].includes(
    action,
  );
  const outgoing = [
    'WITHDRAWAL_COMPLETED',
    'WITHDRAWAL_FEE_CHARGED',
    'OPPORTUNITY_ACQUIRED',
  ].includes(action);
  const label = labels[action] ?? action.replaceAll('_', ' ').toLowerCase();
  return {
    label: `${label.charAt(0).toUpperCase()}${label.slice(1)}`,
    prefix: incoming ? '+ ' : outgoing ? '- ' : '',
    iconClass: incoming
      ? 'text-emerald-600'
      : outgoing
        ? 'text-foreground'
        : 'text-muted-foreground',
    amountClass: incoming ? 'text-emerald-600' : outgoing ? 'text-red-600' : 'text-brand',
  };
}
