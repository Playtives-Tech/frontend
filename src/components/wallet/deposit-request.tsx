'use client';

import {
  IconCheck as Check,
  IconAlertCircle as CircleAlert,
  IconCopy as Copy,
  IconUpload as Upload,
} from '@tabler/icons-react';
import { type FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { BackButton } from '@/components/ui/back-button';
import { ButtonLoadingContent } from '@/components/ui/loading-indicator';
import { notify } from '@/lib/notify';
import { showMilestone } from '@/components/ui/milestone-popup';
import {
  createDepositRequest,
  getDepositRequests,
  getWalletFundingDetails,
  type DepositRequestRecord,
  type WalletFundingDetails,
} from '@/lib/services/wallet-service';
import { getParticipationVerification } from '@/lib/services/profile-service';
import { trackEvent } from '@/lib/product-analytics';
import { formatNaira } from '@/components/ownership/formatters';

export function DepositRequest(): React.JSX.Element {
  const [copied, setCopied] = useState(false);
  const [receipt, setReceipt] = useState<File | null>(null);
  const [amount, setAmount] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cardAmount, setCardAmount] = useState('');
  const [isStartingCardPayment, setIsStartingCardPayment] = useState(false);
  const [requests, setRequests] = useState<DepositRequestRecord[]>([]);
  const [fundingDetails, setFundingDetails] = useState<WalletFundingDetails | null>(null);
  const [kycVerified, setKycVerified] = useState<boolean | null>(null);

  useEffect(() => {
    void getDepositRequests()
      .then(setRequests)
      .catch(() => undefined);
    void getParticipationVerification()
      .then((status) => {
        setKycVerified(status.canFundWallet);
        if (status.canFundWallet) {
          void getWalletFundingDetails()
            .then(setFundingDetails)
            .catch(() => notify.error('Wallet funding details could not be loaded.'));
        }
      })
      .catch(() => setKycVerified(false));
  }, []);

  useEffect(() => {
    const resetCheckoutState = (): void => setIsStartingCardPayment(false);
    window.addEventListener('pagehide', resetCheckoutState);
    window.addEventListener('pageshow', resetCheckoutState);
    return () => {
      window.removeEventListener('pagehide', resetCheckoutState);
      window.removeEventListener('pageshow', resetCheckoutState);
    };
  }, []);

  async function copyAccountNumber(): Promise<void> {
    if (!fundingDetails) return;
    await navigator.clipboard.writeText(fundingDetails.accountNumber);
    setCopied(true);
    notify.success('Account number copied');
  }

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    const amountInNaira = Number(amount.replace(/,/g, ''));
    if (!Number.isInteger(amountInNaira) || amountInNaira < 1) {
      notify.error('Enter a valid whole-naira deposit amount.');
      return;
    }
    if (!receipt) {
      notify.error('Upload your payment receipt.');
      return;
    }
    setIsSubmitting(true);
    trackEvent('wallet_funding_started', { source: 'bank_transfer' });
    try {
      const request = await createDepositRequest({
        amountMinorUnits: amountInNaira * 100,
        receipt,
      });
      setAmount('');
      setReceipt(null);
      setRequests((current) => [request, ...current]);
      trackEvent('wallet_funding_submitted', { source: 'bank_transfer' });
      showMilestone({
        id: request._id,
        title: 'Deposit submitted for review',
        message:
          'Your payment receipt was received. Your wallet will update after the deposit is verified.',
        actionUrl: '/wallet/activity',
        actionLabel: 'View activity',
      });
    } catch (error: unknown) {
      trackEvent('wallet_funding_failed', { source: 'bank_transfer', reason_code: 'system_error' });
      notify.error(
        error instanceof Error ? error.message : 'Deposit request could not be submitted.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }
  async function startCardPayment(event: FormEvent): Promise<void> {
    event.preventDefault();
    const amountInNaira = Number(cardAmount.replace(/,/g, ''));
    if (!Number.isInteger(amountInNaira) || amountInNaira < 1) {
      notify.error('Enter a valid whole-naira amount.');
      return;
    }
    setIsStartingCardPayment(true);
    try {
      // Paystack checkout is temporarily disabled.
      await new Promise((resolve) => window.setTimeout(resolve, 3000));
      notify.info(
        'Something went wrong. Please try again later or use the bank transfer option above.',
      );
    } catch (error: unknown) {
      notify.error(error instanceof Error ? error.message : 'Card checkout could not be started.');
    } finally {
      setIsStartingCardPayment(false);
    }
  }
  return (
    <div className="mx-auto max-w-2xl px-5 py-6 sm:px-8 lg:px-10">
      <BackButton label="Wallet" />
      <h1 className="mt-6 font-sans text-[18px] font-semibold">Fund your wallet</h1>
      <p className="text-sm leading-6 text-muted-foreground">
        Make an instant online deposit, or use a bank transfer and submit your receipt.
      </p>

      {kycVerified === false ? (
        <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-500/10 dark:text-amber-100">
          <strong>Verify before funding.</strong> Complete any one of the three checks—phone number,
          NIN, or BVN—to view our bank transfer details, fund your wallet, or join an opportunity or
          Wealth Collective. You can still explore the platform.{' '}
          <Link href="/profile/verification" className="font-semibold underline">
            Complete verification
          </Link>
        </div>
      ) : null}

      {kycVerified ? (
        <section className="mt-6 rounded-xl border bg-background p-5">
          <p className="text-xs text-muted-foreground">Account number</p>
          <div className="mt-2 flex items-center justify-between gap-4">
            <p className="font-sans text-2xl font-semibold tracking-wider">
              {fundingDetails?.accountNumber ?? 'Loading…'}
            </p>
            <button
              type="button"
              onClick={() => void copyAccountNumber()}
              disabled={!fundingDetails}
              className="grid size-11 place-items-center rounded-xl border text-brand transition hover:bg-muted"
              aria-label="Copy account number"
            >
              {copied ? <Check className="size-5" /> : <Copy className="size-5" />}
            </button>
          </div>
          <div className="mt-5 grid gap-4 border-t pt-4 sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted-foreground">Bank</p>
              <p className="mt-1 text-sm font-semibold">{fundingDetails?.bankName ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Account name</p>
              <p className="mt-1 text-sm font-semibold">{fundingDetails?.accountName ?? '—'}</p>
            </div>
          </div>
        </section>
      ) : null}

      {kycVerified ? (
        <form
          onSubmit={(event) => void submit(event)}
          className="mt-5 rounded-xl border bg-background p-5"
        >
          <h2 className="font-sans text-lg font-semibold">Submit payment receipt</h2>
          <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
            Upload the receipt generated by your bank. An administrator will verify it before
            crediting your wallet.
          </p>
          <label className="mt-4 block text-sm font-medium">
            Amount (NGN)
            <input
              inputMode="numeric"
              value={amount}
              onChange={(event) => setAmount(event.target.value.replace(/[^0-9,]/g, ''))}
              placeholder="250,000"
              className="mt-2 h-11 w-full rounded-xl border bg-background px-4 text-sm outline-none focus:ring-2 focus:ring-brand"
            />
          </label>
          <label className="mt-4 block text-sm font-medium">
            Payment receipt
            <span className="mt-2 flex min-h-20 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed bg-background p-4 text-center text-sm text-muted-foreground hover:border-brand">
              <Upload className="mb-2 size-5 text-brand" />
              {receipt ? receipt.name : 'Choose a JPEG, PNG, WebP, or PDF receipt'}
              <input
                key={receipt?.name ?? 'empty-receipt'}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf,.pdf"
                className="sr-only"
                onChange={(event) => setReceipt(event.target.files?.[0] ?? null)}
              />
            </span>
          </label>
          <button
            type="submit"
            disabled={!receipt || !amount || isSubmitting}
            className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-brand-foreground disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ButtonLoadingContent loading={isSubmitting} loadingLabel="">
              Submit deposit request
            </ButtonLoadingContent>
          </button>
        </form>
      ) : null}

      {kycVerified ? (
        <div className="my-6 flex items-center gap-3 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
          Or fund online
        </div>
      ) : null}

      {kycVerified ? (
        <form
          onSubmit={(event) => void startCardPayment(event)}
          className="mt-6 overflow-hidden rounded-2xl border border-brand/20 bg-background shadow-sm"
        >
          <div className="border-b border-brand/10 bg-brand/[0.045] px-5 py-6 sm:px-6">
            <div className="flex flex-col">
              <h2 className="font-sans text-lg font-semibold">Deposit online</h2>
              <p className="max-w-lg text-[.8rem] leading-6 text-muted-foreground">
                Enter an amount to deposit securely. Your balance updates after verification.
              </p>
            </div>
          </div>
          <div className="p-5 sm:p-6">
            <label className="block text-sm font-medium">
              Deposit amount (NGN)
              <input
                inputMode="numeric"
                value={cardAmount}
                onChange={(event) => setCardAmount(event.target.value.replace(/[^0-9,]/g, ''))}
                placeholder="250,000"
                className="mt-2 h-12 w-full rounded-xl border bg-background px-4 text-base outline-none transition focus:ring-2 focus:ring-brand"
              />
            </label>
            <div className="mt-3 flex gap-2.5 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-3 text-xs leading-5 text-muted-foreground">
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-700" />
              <p>
                Enter the exact amount you intend to deposit. Confirm any applicable charge shown by
                Paystack before continuing. Your wallet is credited with the deposit amount entered
                here; any checkout charge is shown separately before you confirm.
              </p>
            </div>
            <button
              type="submit"
              disabled={!cardAmount || isStartingCardPayment}
              className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-brand-foreground shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ButtonLoadingContent loading={isStartingCardPayment} loadingLabel="">
                Continue to deposit
              </ButtonLoadingContent>
            </button>
          </div>
        </form>
      ) : null}

      <section className="mt-6 rounded-xl border bg-background p-4">
        <h2 className="font-sans text-[16px] font-semibold">Deposit history</h2>
        <div className="mt-3 divide-y">
          {requests.map((request) => (
            <div key={request._id} className="flex items-center justify-between gap-4 py-3 text-sm">
              <div>
                <p className="font-semibold">
                  {formatNaira(request.amountMinorUnits / 100)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {new Date(request.createdAt).toLocaleString('en-NG')}
                </p>
              </div>
              <span className="rounded-full bg-muted px-5 py-1 text-[11px] font-semibold uppercase">
                {request.status}
              </span>
            </div>
          ))}
          {requests.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">No deposit requests yet.</p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
