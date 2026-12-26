'use client';

import {
  IconArrowRight as ArrowRight,
  IconCircleCheck as CheckCircle2,
  IconChevronRight as ChevronRight,
  IconInfoCircle as Info,
  IconBuildingBank as Landmark,
} from '@tabler/icons-react';
import Link from 'next/link';
import { type FormEvent, useEffect, useState } from 'react';
import { formatNaira } from '@/components/ownership/formatters';
import { BackButton } from '@/components/ui/back-button';
import { BalanceAmount } from '@/components/ui/balance-amount';
import { ButtonLoadingContent } from '@/components/ui/loading-indicator';
import { notify } from '@/lib/notify';
import { showMilestone } from '@/components/ui/milestone-popup';
import { type LinkedAccount, useProfileStore } from '@/stores/use-profile-store';
import {
  createWithdrawalRequest,
  getWallet,
  getWithdrawalRequests,
  type WithdrawalRequestRecord,
  type WalletSummary,
} from '@/lib/services/wallet-service';
import { listBankAccounts } from '@/lib/services/profile-service';
import { getParticipationVerification } from '@/lib/services/profile-service';
import { trackEvent } from '@/lib/product-analytics';

type Step = 'select-account' | 'enter-amount' | 'review' | 'result';

function formatWalletAmount(minorUnits: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(minorUnits / 100);
}

export default function WithdrawPage(): React.JSX.Element {
  const [step, setStep] = useState<Step>('select-account');
  const [selectedAccount, setSelectedAccount] = useState<LinkedAccount | null>(null);
  const [amountStr, setAmountStr] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resultStatus, setResultStatus] = useState<'success' | 'error' | null>(null);
  const [kycVerified, setKycVerified] = useState<boolean | null>(null);
  const [history, setHistory] = useState<WithdrawalRequestRecord[]>([]);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const balanceMinorUnits = wallet?.totalAvailableBalanceMinorUnits ?? 0;
  const accounts = useProfileStore((state) => state.accounts);
  const setAccounts = useProfileStore((state) => state.setAccounts);
  useEffect(() => {
    void getWallet()
      .then(setWallet)
      .catch(() => undefined);
    void listBankAccounts()
      .then(setAccounts)
      .catch(() => undefined);
    void getParticipationVerification()
      .then((status) => setKycVerified(status.canFundWallet))
      .catch(() => undefined);
    void getWithdrawalRequests()
      .then(setHistory)
      .catch(() => undefined);
  }, [setAccounts]);

  const parsedAmount = parseInt(amountStr.replace(/\D/g, ''), 10) || 0;
  const feeMinorUnits = 20_000;
  const amountMinorUnits = parsedAmount * 100;
  const totalDeductionMinorUnits = amountMinorUnits + feeMinorUnits;

  const handleAccountSelect = (account: LinkedAccount) => {
    setSelectedAccount(account);
    setStep('enter-amount');
  };

  const handleAmountSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (parsedAmount < 1000) {
      notify.error('Minimum withdrawal is ₦1,000.00');
      return;
    }
    let currentWallet: WalletSummary;
    try {
      currentWallet = await getWallet();
      setWallet(currentWallet);
    } catch {
      notify.error('Your available balance could not be refreshed. Please try again.');
      return;
    }
    if (currentWallet.status !== 'active') {
      notify.error('Your Wallet is locked, so withdrawals are currently unavailable.');
      return;
    }
    if (totalDeductionMinorUnits > currentWallet.totalAvailableBalanceMinorUnits) {
      notify.error(
        `You need ${formatWalletAmount(totalDeductionMinorUnits)} available in your Wallet, including the ₦200.00 fee. Current available balance: ${formatWalletAmount(currentWallet.totalAvailableBalanceMinorUnits)}.`,
      );
      return;
    }
    setStep('review');
  };

  const handleConfirm = async () => {
    if (!selectedAccount) return;
    setIsSubmitting(true);
    trackEvent('wallet_withdrawal_started');

    try {
      const request = await createWithdrawalRequest(
        { amountMinorUnits: parsedAmount * 100, linkedBankAccountId: selectedAccount.id },
        idempotencyKey,
      );
      const updatedWallet = await getWallet();
      setWallet(updatedWallet);
      setResultStatus('success');
      setHistory((current) => [request, ...current.filter((item) => item._id !== request._id)]);
      setIdempotencyKey(crypto.randomUUID());
      setStep('result');
      trackEvent('wallet_withdrawal_submitted');
      showMilestone({
        id: request._id,
        title: 'Withdrawal requested',
        message: 'Your request is awaiting review. We will update you when it is processed.',
        actionUrl: '/wallet/withdraw',
        actionLabel: 'View request',
      });
    } catch (error: unknown) {
      trackEvent('wallet_withdrawal_failed', { reason_code: 'request_failed' });
      notify.error(error instanceof Error ? error.message : 'Withdrawal request failed.');
      setResultStatus('error');
      setStep('result');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-5 py-6 sm:px-8 lg:px-10">
      {step === 'select-account' && <BackButton label="Wallet" />}
      {step === 'enter-amount' && (
        <button
          onClick={() => setStep('select-account')}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border bg-background px-3 text-sm font-semibold transition hover:bg-muted"
        >
          ← Back to accounts
        </button>
      )}
      {step === 'review' && (
        <button
          onClick={() => setStep('enter-amount')}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border bg-background px-3 text-sm font-semibold transition hover:bg-muted"
        >
          ← Edit amount
        </button>
      )}

      <header className="mt-6">
        <h1 className="font-sans text-xl font-semibold sm:text-2xl">Withdraw funds</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Transfer money from your wallet to your bank account.
        </p>
      </header>

      {kycVerified === false ? (
        <div className="mt-6 rounded-2xl border border-amber-500/30 bg-amber-50 p-5 text-sm text-amber-950 dark:bg-amber-500/10 dark:text-amber-100">
          <strong>Verification needed.</strong> Verify your phone, NIN, or BVN before withdrawing.{' '}
          <Link href="/profile/verification" className="font-semibold underline">
            Complete verification
          </Link>
        </div>
      ) : null}

      {wallet ? (
        <div className="mt-4 rounded-xl border border-brand/15 bg-brand/[0.035] p-4 text-xs leading-5 text-muted-foreground">
          <p className="font-semibold text-foreground">What can be withdrawn?</p>
          <p className="mt-1">
            {wallet.status !== 'active'
              ? 'Your Wallet is locked, so withdrawals are currently unavailable.'
              : kycVerified === false
                ? 'Complete verification before requesting a withdrawal.'
                : balanceMinorUnits < 120_000
                  ? 'Your available Wallet balance is below ₦1,200.00. A request needs at least ₦1,000.00 to send plus the ₦200.00 fee.'
                  : `Up to ${formatNaira(Math.floor(Math.max(0, balanceMinorUnits - feeMinorUnits) / 100))} can be requested from your available Wallet balance after the ₦200.00 fee.`}
          </p>
          <p className="mt-1">
            Funds awaiting allocation, currently deployed, or pending settlement cannot be withdrawn
            until they return to your available Wallet balance.
          </p>
        </div>
      ) : null}

      {step === 'select-account' && (
        <section className="mt-6">
          <h2 className="font-sans text-lg font-semibold">Select destination</h2>
          <div className="mt-3 grid gap-2">
            {accounts.length === 0 ? (
              <div className="rounded-xl border border-dashed p-6 text-center">
                <Landmark className="mx-auto size-6 text-muted-foreground" />
                <h3 className="mt-3 text-sm font-semibold">No bank accounts linked</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Link a bank account to withdraw your funds.
                </p>
                <Link
                  href="/profile/bank-account"
                  className="mt-4 inline-flex h-10 items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-brand-foreground"
                >
                  Link bank account
                </Link>
              </div>
            ) : (
              accounts.map((acc) => (
                <button
                  key={acc.id}
                  onClick={() => handleAccountSelect(acc)}
                  className="flex items-center gap-3 rounded-xl border bg-background p-4 text-left transition hover:border-brand/30 hover:shadow-sm"
                >
                  <span className="grid size-10 place-items-center rounded-lg bg-brand/10 text-brand">
                    <Landmark className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block">
                      {acc.bank} · •••• {acc.last4}
                    </strong>
                    <small className="mt-1 block text-muted-foreground">{acc.name}</small>
                  </span>
                  <ChevronRight className="size-5 text-muted-foreground" />
                </button>
              ))
            )}
          </div>
        </section>
      )}

      {step === 'enter-amount' && (
        <section className="mt-6 rounded-xl border bg-background p-4">
          <form onSubmit={handleAmountSubmit} className="grid gap-4">
            <div>
              <p className="text-sm font-semibold text-muted-foreground">Available balance</p>
              <div className="mt-1 text-xl font-semibold">
                <BalanceAmount value={formatWalletAmount(balanceMinorUnits)} toggle />
              </div>
            </div>

            <label className="grid gap-2 text-sm font-semibold">
              Amount to withdraw
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-semibold">₦</span>
                <input
                  type="text"
                  required
                  value={amountStr}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '');
                    setAmountStr(val ? parseInt(val, 10).toLocaleString('en-NG') : '');
                  }}
                  className="h-11 w-full rounded-lg border bg-background pl-10 pr-3 text-base font-semibold outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                  placeholder="0"
                />
              </div>
            </label>
            <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden="true" />
              <span>
                A ₦200.00 transaction fee is included. External bank or payment-provider charges, if
                any, are separate.
              </span>
            </p>

            <button className="h-10 w-full rounded-lg bg-brand text-sm font-semibold text-brand-foreground transition hover:brightness-110">
              Continue
            </button>
          </form>
        </section>
      )}

      {step === 'review' && (
        <section className="mt-6 rounded-xl border bg-background p-4">
          <h2 className="font-sans text-lg font-semibold">Review withdrawal</h2>

          <dl className="mt-4 divide-y border-b border-t text-sm">
            <div className="flex justify-between py-3">
              <dt className="text-muted-foreground">Withdrawal amount</dt>
              <dd className="font-semibold">{formatNaira(parsedAmount)}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-muted-foreground">Transaction fee</dt>
              <dd className="font-semibold">{formatWalletAmount(feeMinorUnits)}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="font-semibold">Total wallet deduction</dt>
              <dd className="font-bold text-brand">{formatWalletAmount(totalDeductionMinorUnits)}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-muted-foreground">Destination</dt>
              <dd className="text-right font-semibold">
                {selectedAccount?.bank}
                <br />
                •••• {selectedAccount?.last4}
              </dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-muted-foreground">Estimated arrival</dt>
              <dd className="font-semibold">48 hours</dd>
            </div>
          </dl>
          <p className="mt-4 rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2.5 text-xs leading-5 text-muted-foreground">
            {formatWalletAmount(totalDeductionMinorUnits)} is reserved from your wallet. The amount sent to your bank
            account is {formatNaira(parsedAmount)}. Any external bank or payment-provider charge is
            separate.
          </p>

          <button
            onClick={handleConfirm}
            disabled={isSubmitting}
            className="mt-6 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-brand-foreground transition hover:brightness-110 disabled:opacity-50"
          >
            <ButtonLoadingContent
              loading={isSubmitting}
              loadingLabel="Processing withdrawal"
              icon={<ArrowRight className="size-4" />}
            >
              Confirm withdrawal
            </ButtonLoadingContent>
          </button>
        </section>
      )}

      {step === 'result' && (
        <section className="mt-6 text-center">
          {resultStatus === 'success' ? (
            <div className="rounded-xl border bg-background p-6">
              <span className="mx-auto grid size-12 place-items-center rounded-full bg-emerald-500/10 text-emerald-600">
                <CheckCircle2 className="size-6" />
              </span>
              <h2 className="mt-4 font-sans text-lg font-semibold">Withdrawal processing</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Your request to withdraw {formatNaira(parsedAmount)} has been submitted for
                administrator approval. Once approved, your withdrawal is expected within 48 hours.
              </p>
              <Link
                href="/wallet"
                className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-lg bg-brand text-sm font-semibold text-brand-foreground"
              >
                Return to wallet
              </Link>
            </div>
          ) : (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-950 dark:border-red-900/50 dark:bg-red-950/20">
              <h2 className="font-sans text-lg font-semibold">Withdrawal failed</h2>
              <p className="mt-1.5 text-sm opacity-80">
                There was an issue processing your request. Please try again.
              </p>
              <button
                onClick={() => setStep('review')}
                className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-lg bg-red-600 text-sm font-semibold text-white transition hover:bg-red-700"
              >
                Try again
              </button>
            </div>
          )}
        </section>
      )}

      <section className="mt-7">
        <h2 className="font-sans text-lg font-semibold">Withdrawal history</h2>
        <div className="mt-3 grid gap-2">
          {history.map((request) => (
            <article key={request._id} className="rounded-xl border bg-background p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <strong>{formatNaira(request.amountMinorUnits / 100)}</strong>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {request.bankName} · {request.accountName}
                  </p>
                </div>
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold uppercase">
                  {request.status}
                </span>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                {new Date(request.createdAt).toLocaleString('en-NG')}
              </p>
              {request.reviewNote ? (
                <p className="mt-3 text-sm">Admin note: {request.reviewNote}</p>
              ) : null}
            </article>
          ))}
          {history.length === 0 ? (
            <p className="rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">
              No withdrawal requests yet.
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
