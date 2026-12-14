import Link from 'next/link';
import { IconBuildingEstate, IconPlus } from '@tabler/icons-react';
import { formatCompactNairaMinorUnits, formatNaira } from '@/components/ownership/formatters';
import { PortfolioBreakdown } from '@/components/ownership/portfolio-breakdown';
import type { Portfolio } from '@/lib/services/portfolio-service';

export function HomePortfolioCard({
  portfolio,
  canFundWallet,
}: Readonly<{ portfolio: Portfolio | null; canFundWallet: boolean }>): React.JSX.Element {
  const totalWealthMinorUnits = portfolio
    ? portfolio.productivePortfolioMinorUnits +
      portfolio.pendingCapitalMinorUnits +
      portfolio.availableWalletMinorUnits
    : null;
  return (
    <section className="rounded-2xl border border-brand/15 bg-background p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-[10rem]">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">Total Wealth</p>
          <p
            className="mt-1 min-w-0 break-words text-[clamp(1.35rem,3vw,2rem)] font-bold tabular-nums"
            title={
              totalWealthMinorUnits !== null ? formatNaira(totalWealthMinorUnits / 100) : undefined
            }
          >
            {totalWealthMinorUnits !== null
              ? formatCompactNairaMinorUnits(totalWealthMinorUnits)
              : '—'}
          </p>
          <p className="mb-2 mt-1 text-sm text-muted-foreground">
            Available wallet balance:{' '}
            <span
              className="font-semibold text-foreground"
              title={portfolio ? formatNaira(portfolio.availableWalletMinorUnits / 100) : undefined}
            >
              {portfolio ? formatCompactNairaMinorUnits(portfolio.availableWalletMinorUnits) : '—'}
            </span>
          </p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Track your working capital, returns, and position progress.
          </p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-1.5 border-t border-brand/10 pt-4 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
        {canFundWallet ? (
          <Link
            href="/wallet/deposit"
            className="inline-flex min-h-10 min-w-0 items-center justify-center gap-1 rounded-lg bg-brand px-1.5 py-2 text-center text-[10px] font-semibold text-brand-foreground transition-colors hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:gap-1.5 sm:px-3 sm:text-xs"
          >
            <IconPlus className="size-4 shrink-0" stroke={1.8} aria-hidden="true" />
            Add funds
          </Link>
        ) : null}
        <Link
          href="/discover"
          className={`inline-flex min-h-10 min-w-0 items-center justify-center gap-1 rounded-lg border border-border bg-background px-1.5 py-2 text-center text-[10px] font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:gap-1.5 sm:px-3 sm:text-xs ${canFundWallet ? '' : 'col-span-2 sm:col-auto'}`}
        >
          <IconBuildingEstate className="size-4 text-brand" stroke={1.8} aria-hidden="true" />
          Co-own now
        </Link>
        {portfolio ? (
          <div className="min-w-0 sm:ml-auto">
            <PortfolioBreakdown portfolio={portfolio} variant="home" />
          </div>
        ) : null}
      </div>
    </section>
  );
}
