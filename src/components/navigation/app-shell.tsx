'use client';

import {
  IconArrowRight as ArrowRight,
  IconChevronLeft,
  IconChevronRight,
  IconLogout2 as LogOut,
} from '@tabler/icons-react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/use-auth-store';
import { navigationItems, sidebarNavigationItems, type NavigationItem } from './navigation';
import { getAccessToken, isAccessTokenExpired } from '@/lib/session';
import { getActivityLogs, type ActivityLog } from '@/lib/services/wallet-service';
import { PageLoadingState } from '@/components/ui/loading-indicator';
import { FinancialActivityIcon } from '@/components/wallet/financial-activity-icon';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import { whatsappLearningCommunityUrl, whatsappTribeCommunityUrl } from '@/lib/community';
import { WhatsAppIcon } from '@/components/ui/whatsapp-icon';
import { notify } from '@/lib/notify';
import { useSessionTimeout } from './use-session-timeout';
import {
  getMaintenanceStatus,
  type MaintenanceStatus,
} from '@/lib/services/platform-settings-service';
import { MaintenanceOverlay } from './maintenance-overlay';
import { CollectiveUpdateAlert } from '@/components/collectives/collective-update-alert';

type AppShellProps = Readonly<{ children: ReactNode }>;

function NavigationLink({
  href,
  label,
  icon: Icon,
  compact = false,
  inverse = false,
  iconOnly = false,
}: NavigationItem & {
  compact?: boolean;
  inverse?: boolean;
  iconOnly?: boolean;
}): React.JSX.Element {
  const pathname = usePathname();
  const active =
    href === '/'
      ? pathname === href || pathname.startsWith('/collectives')
      : pathname.startsWith(href);
  return (
    <Link
      href={href}
      className={cn(
        'group flex items-center gap-3 rounded-[.5rem] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
        iconOnly
          ? 'h-12 justify-center px-0'
          : compact
            ? 'min-w-0 flex-1 flex-col gap-1 px-0.5 py-2 text-[8px] sm:text-[9px]'
            : 'h-12 px-3.5 text-[.85rem]',
        inverse
          ? active
            ? 'border border-l-[2px] border-white/15 border-l-amber-500 bg-[linear-gradient(105deg,rgb(225_170_44_/_0.16),rgb(255_255_255_/_0.14))] px-[0.625rem] text-white shadow-sm'
            : 'text-white/70 hover:bg-white/10 hover:text-white'
          : active
            ? compact
              ? 'text-brand'
              : 'bg-brand/10 text-brand'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
      )}
      aria-current={active ? (href === '/' && pathname !== '/' ? 'location' : 'page') : undefined}
      aria-label={iconOnly ? label : undefined}
    >
      <Icon
        className={compact ? 'size-6 shrink-0' : 'size-5 shrink-0'}
        stroke={active ? 2.2 : 1.8}
      />
      {!iconOnly ? (
        <span className={compact ? 'max-w-full truncate' : undefined}>{label}</span>
      ) : null}
    </Link>
  );
}

export function AppShell({ children }: AppShellProps): React.JSX.Element {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const signOut = useAuthStore((state) => state.signOut);
  const [signOutDialogOpen, setSignOutDialogOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activityCollapsed, setActivityCollapsed] = useState(false);
  const [inactivitySecondsRemaining, setInactivitySecondsRemaining] = useState<number | null>(null);
  const [maintenance, setMaintenance] = useState<MaintenanceStatus | null>(null);
  const isPending = user?.memberStatus === 'pending';
  const isWelcomeRoute = pathname === '/welcome';
  const isNameChangeRoute = pathname === '/profile/name-change';
  const isPublicRoute =
    pathname === '/sign-in' ||
    pathname === '/sign-up' ||
    pathname === '/community-membership' ||
    pathname === '/verify-email' ||
    pathname === '/forgot-password' ||
    pathname === '/reset-password' ||
    isNameChangeRoute;
  const token = getAccessToken();
  const hasValidSession = Boolean(user && token && !isAccessTokenExpired(token));
  const endInactiveSession = useCallback((): void => {
    setInactivitySecondsRemaining(null);
    signOut();
    notify.info('You were signed out after 2 minutes and 30 seconds of inactivity.');
    router.replace('/sign-in');
  }, [router, signOut]);

  const { staySignedIn } = useSessionTimeout({
    enabled: hasHydrated && hasValidSession && !isPublicRoute,
    onInactive: endInactiveSession,
    onWarning: setInactivitySecondsRemaining,
  });

  const continueSession = (): void => {
    staySignedIn();
    setInactivitySecondsRemaining(null);
    notify.success('You are still signed in.');
  };

  useEffect(() => {
    if (!hasValidSession || isPublicRoute) {
      setMaintenance(null);
      return;
    }
    let cancelled = false;
    const load = (): void => {
      void getMaintenanceStatus()
        .then((status) => {
          if (!cancelled) setMaintenance(status);
        })
        .catch(() => undefined);
    };
    load();
    const timer = window.setInterval(load, 10_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [hasValidSession, isPublicRoute]);

  useEffect(() => {
    const validateSession = (): void => {
      const token = getAccessToken();
      const hasValidSession = Boolean(user && token && !isAccessTokenExpired(token));

      if (!hasValidSession && user) signOut();
      if (!hasValidSession && !isPublicRoute) router.replace('/sign-in');
      if (hasValidSession && isWelcomeRoute) router.replace('/');
      if (hasValidSession && isPublicRoute && !isNameChangeRoute) router.replace('/');
    };

    if (!hasHydrated) return;
    validateSession();
    const timer = window.setInterval(validateSession, 30_000);
    window.addEventListener('pageshow', validateSession);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pageshow', validateSession);
    };
  }, [hasHydrated, isNameChangeRoute, isPublicRoute, isWelcomeRoute, router, signOut, user]);

  if (!hasHydrated)
    return (
      <div className="app-background min-h-dvh">
        <PageLoadingState label="Loading Playtives" />
      </div>
    );

  const completeSignOut = (): void => {
    signOut();
    router.replace('/sign-in');
  };

  const confirmSignOut = (): void => {
    setSignOutDialogOpen(false);
    completeSignOut();
  };

  if (isPublicRoute) {
    if (hasValidSession && !isNameChangeRoute)
      return <PageLoadingState label="Opening your dashboard" />;
    return <>{children}</>;
  }

  if (!hasValidSession)
    return (
      <div className="app-background min-h-dvh">
        <PageLoadingState label="Opening sign in" />
      </div>
    );

  if (isWelcomeRoute) {
    if (user?.memberStatus === 'active') return <PageLoadingState label="Opening your dashboard" />;
    return <>{children}</>;
  }

  const visibleSidebarItems = sidebarNavigationItems;
  const visibleMobileItems = navigationItems;
  const whatsappDestination = isPending ? whatsappLearningCommunityUrl : whatsappTribeCommunityUrl;

  return (
    <div className="app-background min-h-dvh">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-20 hidden flex-col border-r border-emerald-950/30 bg-[radial-gradient(circle_at_8%_9%,rgb(220_170_42_/_0.28),transparent_24%),linear-gradient(160deg,#1a5634_0%,#07523b_42%,#003e2d_100%)] py-7 text-white lg:flex',
          sidebarCollapsed ? 'w-16 px-2' : 'w-[calc(15rem+5vw)] px-5',
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <Link href="/" aria-label="Playtives home" className="min-w-0">
            <Image
              src={sidebarCollapsed ? '/playtives-logo-mark.png' : '/playtives-logo-light.png'}
              alt="Playtives"
              width={sidebarCollapsed ? 30 : 168}
              height={sidebarCollapsed ? 34 : 40}
              className={sidebarCollapsed ? 'h-9 w-8 object-contain' : 'h-10 w-auto object-contain'}
            />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((value) => !value)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!sidebarCollapsed}
            className="grid size-9 shrink-0 place-items-center rounded-xl border border-white/20 bg-white/10 text-white shadow-sm transition hover:border-white/35 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            {sidebarCollapsed ? (
              <IconChevronRight className="size-5" stroke={2.2} />
            ) : (
              <IconChevronLeft className="size-5" stroke={2.2} />
            )}
          </button>
        </div>
        {!sidebarCollapsed ? (
          <span className="mt-2 text-[.85rem] font-medium leading-5 tracking-normal text-white/65">
            Own together. Build wealth.
          </span>
        ) : null}

        <nav className="mt-12 grid gap-2" aria-label="Main navigation">
          {visibleSidebarItems.map((item) => (
            <NavigationLink key={item.href} {...item} inverse iconOnly={sidebarCollapsed} />
          ))}
        </nav>

        <div className="mt-auto border-t border-white/15 pt-5">
          <button
            type="button"
            onClick={() => setSignOutDialogOpen(true)}
            aria-label="Sign out"
            className={cn(
              'flex h-11 w-full items-center gap-3 rounded-xl text-sm font-semibold text-white/80 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
              sidebarCollapsed ? 'justify-center' : 'px-3.5',
            )}
          >
            <LogOut className="size-5" />
            {!sidebarCollapsed ? 'Sign out' : null}
          </button>
        </div>
      </aside>

      <main
        className={cn(
          'w-full min-w-0 pb-24 pt-3 sm:pt-8 lg:w-auto lg:pb-8 lg:pt-0',
          sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-[calc(15rem+5vw)]',
          activityCollapsed ? 'lg:mr-14' : 'lg:mr-[calc(20rem+2vw)]',
        )}
      >
        {children}
      </main>

      <RecentActivityRail
        userKey={user?.email ?? null}
        collapsed={activityCollapsed}
        onToggle={() => setActivityCollapsed((value) => !value)}
      />
      <CollectiveUpdateAlert />

      <a
        href={whatsappDestination}
        target="_blank"
        rel="noreferrer"
        aria-label="Join the Playtives WhatsApp community"
        title="Join our WhatsApp community"
        className="fixed bottom-24 right-4 z-30 grid size-11 place-items-center rounded-full bg-[#22c967] text-white shadow-sm transition-colors hover:bg-[#1cad59] lg:bottom-6 lg:right-6"
      >
        <WhatsAppIcon className="size-5" />
      </a>

      <nav className="app-surface fixed inset-x-0 bottom-0 z-20 flex h-[4.75rem] items-center justify-around border-t px-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-1 backdrop-blur lg:hidden">
        {visibleMobileItems.map((item) => (
          <NavigationLink key={item.href} {...item} compact />
        ))}
      </nav>

      <ConfirmModal
        open={signOutDialogOpen}
        onClose={() => setSignOutDialogOpen(false)}
        onConfirm={confirmSignOut}
        title="Sign out of Playtives?"
        description="You will need to sign in again to access your account."
        confirmLabel="Sign out"
      />
      <ConfirmModal
        open={inactivitySecondsRemaining !== null}
        onClose={continueSession}
        onConfirm={continueSession}
        title="Are you still there?"
        description={`Your session will end in ${inactivitySecondsRemaining ?? 0} seconds because there has been no activity. Choose “Stay signed in” to continue securely.`}
        confirmLabel="Stay signed in"
      />
      {maintenance?.enabled ? (
        <MaintenanceOverlay message={maintenance.message} onSignOut={completeSignOut} />
      ) : null}
    </div>
  );
}

function RecentActivityRail({
  userKey,
  collapsed,
  onToggle,
}: {
  userKey: string | null;
  collapsed: boolean;
  onToggle: () => void;
}): React.JSX.Element {
  const [activity, setActivity] = useState<ActivityLog[]>([]);

  useEffect(() => {
    let cancelled = false;
    setActivity([]);

    if (!userKey) {
      return;
    }

    const load = () =>
      getActivityLogs()
        .then((logs) => {
          if (!cancelled) setActivity(logs.slice(0, 6));
        })
        .catch(() => {
          if (!cancelled) setActivity([]);
        });

    void load();
    const timer = window.setInterval(() => void load(), 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [userKey]);

  const signedIn = Boolean(userKey);

  return (
    <aside
      className={cn(
        'app-surface fixed inset-y-0 right-0 z-20 hidden border-l py-6 font-sans lg:block',
        collapsed ? 'w-14 px-2' : 'w-[calc(20rem+2vw)] px-4',
      )}
    >
      <div className="flex h-full flex-col">
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand recent activities' : 'Collapse recent activities'}
          aria-expanded={!collapsed}
          className={cn(
            'mb-4 grid size-9 place-items-center rounded-xl border border-brand/20 bg-brand/5 text-brand shadow-sm transition hover:border-brand/35 hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
            collapsed ? 'mx-auto' : 'self-start',
          )}
        >
          {collapsed ? (
            <IconChevronLeft className="size-5" stroke={2.2} />
          ) : (
            <IconChevronRight className="size-5" stroke={2.2} />
          )}
        </button>
        {!collapsed ? (
          <>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold tracking-tight">Recent Activities</h2>
              <Link
                href="/wallet/activity"
                className="inline-flex h-8 items-center gap-1 rounded-full bg-muted px-2.5 text-[11px] font-semibold text-muted-foreground transition-colors hover:bg-muted/80 hover:text-foreground"
                aria-label="View all activity"
              >
                View all
                <ArrowRight className="size-3.5" />
              </Link>
            </div>

            {!signedIn ? (
              <div className="mt-6 rounded-2xl border border-dashed bg-background/70 p-4 text-sm leading-6 text-muted-foreground">
                Sign in to see wallet credits, unit purchases, and ownership updates here.
              </div>
            ) : activity.length > 0 ? (
              <div className="mt-5 divide-y">
                {activity.map((item) => (
                  <ActivityRow key={item._id} item={item} />
                ))}
              </div>
            ) : (
              <p className="mt-6 text-sm text-muted-foreground">No recent activity yet.</p>
            )}
          </>
        ) : null}
      </div>
    </aside>
  );
}

function ActivityRow({ item }: { item: ActivityLog }): React.JSX.Element {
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
    <Link href={`/wallet/activity/${item._id}`} className="flex items-center gap-2.5 py-3">
      <FinancialActivityIcon
        action={item.action}
        className={`size-4 shrink-0 ${presentation.iconClass}`}
      />
      <span className="min-w-0 flex-1">
        <strong className="block truncate font-sans text-xs font-semibold tracking-tight">
          {presentation.label}
        </strong>
        <small className="block text-[10px] text-muted-foreground">
          {new Date(item.createdAt).toLocaleDateString('en-NG', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </small>
      </span>
      <span className="shrink-0 text-right">
        {amount !== null ? (
          <strong className={`block text-[11px] ${presentation.amountClass}`}>
            {presentation.prefix}
            {formatAmount(amount)}
          </strong>
        ) : null}
        {balanceAfter !== null ? (
          <small className="block text-[10px] text-muted-foreground">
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
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function activityPresentation(action: string): {
  label: string;
  prefix: string;
  iconClass: string;
  amountClass: string;
} {
  const labels: Record<string, string> = {
    ACCOUNT_CREATED: 'account setup completed',
    USER_LOGIN: 'User login completed',
    ADMIN_LOGIN: 'admin login completed',
    PASSWORD_CHANGED: 'password update completed',
    BANK_ACCOUNT_LINKED: 'bank account linked',
    BANK_ACCOUNT_REMOVED: 'bank account removed',
    WALLET_CREATED: 'wallet setup completed',
    DEPOSIT_REQUESTED: 'Cash deposit pending',
    DEPOSIT_APPROVED: 'Cash Deposit',
    WALLET_FUNDED_BY_CARD: 'Cash Deposit',
    WITHDRAWAL_REQUESTED: 'Cash withdrawal pending',
    WITHDRAWAL_COMPLETED: 'Cash Withdrawal',
    WITHDRAWAL_FEE_CHARGED: 'Transaction fee',
    EARNINGS_CREDITED: 'Investment return credited',
    PHONE_OTP_SENT: 'verification code sent',
    PHONE_VERIFIED: 'phone verification completed',
    BVN_VERIFIED: 'BVN verified',
    NIN_VERIFIED: 'NIN verified',
    OPPORTUNITY_ACQUIRED: 'opportunity purchase completed',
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
