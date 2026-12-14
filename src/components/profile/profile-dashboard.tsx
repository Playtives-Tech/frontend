'use client';

import {
  IconChevronRight as ChevronRight,
  IconCopy as Copy,
  IconCreditCard as CreditCard,
  IconKey as KeyRound,
  IconBuildingBank as Landmark,
  IconLogout2 as LogOut,
  IconMoon as Moon,
  IconTrash as Trash2,
  IconPhone as Phone,
  IconFingerprint as IdentityIcon,
  IconUserCircle as UserRound,
  IconFilePencil as FilePenLine,
  IconMail as Mail,
  IconBrandWhatsapp as WhatsApp,
  IconX as X,
} from '@tabler/icons-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import type { CurrentUser } from '@/stores/use-auth-store';
import { useProfileStore } from '@/stores/use-profile-store';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import {
  supportEmail,
  whatsappLearningCommunityUrl,
  whatsappTribeCommunityUrl,
} from '@/lib/community';
import { notify } from '@/lib/notify';
import {
  closeAccount,
  getAccountClosureEligibility,
  getLatestNameChangeRequest,
  getNextOfKin,
  requestNameChange,
  updateNextOfKin,
  type AccountClosureEligibility,
  type NameChangeRequest,
  type NextOfKin,
} from '@/lib/services/profile-service';

// ... rest of file unchanged ...

type ProfileDashboardProps = Readonly<{ user: CurrentUser; onSignOut: () => void }>;

export function ProfileDashboard({ user, onSignOut }: ProfileDashboardProps): React.JSX.Element {
  const resetProfile = useProfileStore((state) => state.resetProfile);
  const verification = useProfileStore((state) => state.verification);
  const completedVerificationSteps = Object.values(verification).filter(
    (status) => status === 'verified',
  ).length;
  const isRestricted = user.memberStatus !== 'active';
  const [nameChangeRequest, setNameChangeRequest] = useState<NameChangeRequest | null>(null);
  const [showNameRequestForm, setShowNameRequestForm] = useState(false);
  const [proposedName, setProposedName] = useState('');
  const [nameChangeReason, setNameChangeReason] = useState('');
  const [identityDocumentType, setIdentityDocumentType] = useState('NIN');
  const [identityDocumentNumber, setIdentityDocumentNumber] = useState('');
  const [identityDocument, setIdentityDocument] = useState<File | null>(null);
  const [isSubmittingNameRequest, setIsSubmittingNameRequest] = useState(false);
  const [nextOfKin, setNextOfKin] = useState<NextOfKin | null>(null);
  const [nextOfKinDialog, setNextOfKinDialog] = useState<'view' | 'edit' | null>(null);
  const [savingNextOfKin, setSavingNextOfKin] = useState(false);
  const [accountClosureEligibility, setAccountClosureEligibility] =
    useState<AccountClosureEligibility | null>(null);
  const [isClosingAccount, setIsClosingAccount] = useState(false);
  const [dialog, setDialog] = useState<
    'signout-first' | 'signout-final' | 'delete-first' | 'delete-final' | 'delete-blocked' | null
  >(null);
  useEffect(() => {
    if (!isRestricted) {
      void getLatestNameChangeRequest()
        .then(setNameChangeRequest)
        .catch(() => undefined);
      void getNextOfKin()
        .then(setNextOfKin)
        .catch(() => undefined);
    }
  }, [isRestricted]);
  useEffect(() => {
    if (!nextOfKinDialog) return;
    const onEscape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setNextOfKinDialog(null);
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [nextOfKinDialog]);
  const close = (): void => setDialog(null);
  const openDeleteAccountDialog = async (): Promise<void> => {
    try {
      const eligibility = await getAccountClosureEligibility();
      setAccountClosureEligibility(eligibility);
      setDialog(eligibility.eligible ? 'delete-first' : 'delete-blocked');
    } catch {
      notify.error('Could not check whether your account can be deleted');
    }
  };
  const saveNextOfKin = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const input: NextOfKin = {
      fullName: String(data.get('fullName') ?? ''),
      relationship: String(data.get('relationship') ?? ''),
      phone: String(data.get('phone') ?? ''),
      email: String(data.get('email') ?? '') || null,
      address: String(data.get('address') ?? '') || null,
    };
    setSavingNextOfKin(true);
    try {
      setNextOfKin(await updateNextOfKin(input));
      setNextOfKinDialog('view');
      notify.success('Next of Kin details saved');
    } catch (error) {
      notify.error(error instanceof Error ? error.message : 'Could not save Next of Kin details');
    } finally {
      setSavingNextOfKin(false);
    }
  };
  const confirm = async (): Promise<void> => {
    if (dialog === 'signout-first') return setDialog('signout-final');
    if (dialog === 'delete-first') return setDialog('delete-final');
    if (dialog === 'delete-final') {
      setIsClosingAccount(true);
      try {
        const response = await closeAccount();
        resetProfile();
        onSignOut();
        notify.success(response.message);
        close();
      } catch (error) {
        notify.error(error instanceof Error ? error.message : 'Could not close your account');
        void getAccountClosureEligibility()
          .then(setAccountClosureEligibility)
          .catch(() => undefined);
        close();
      } finally {
        setIsClosingAccount(false);
      }
      return;
    }
    onSignOut();
    close();
  };
  const copySupportEmail = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(supportEmail);
      notify.success('Support email copied');
    } catch {
      notify.error('Could not copy the support email');
    }
  };
  const submitNameChangeRequest = async (): Promise<void> => {
    const reason = nameChangeReason.trim();
    if (
      proposedName.trim().length < 3 ||
      reason.length < 10 ||
      !/^\d{11}$/.test(identityDocumentNumber.trim())
    ) {
      notify.error('Add the requested name, reason, and a valid 11-digit BVN or NIN');
      return;
    }

    setIsSubmittingNameRequest(true);
    try {
      const request = await requestNameChange(
        proposedName.trim(),
        reason,
        identityDocumentType,
        identityDocumentNumber.trim(),
        identityDocument,
      );
      setNameChangeRequest(request);
      setShowNameRequestForm(false);
      setProposedName('');
      setNameChangeReason('');
      setIdentityDocumentNumber('');
      setIdentityDocument(null);
      notify.success('Name change request sent to support');
    } catch {
      notify.error('Could not send your name change request');
    } finally {
      setIsSubmittingNameRequest(false);
    }
  };

  return (
    <div className="mx-auto min-w-0 max-w-5xl px-4 py-8 sm:px-8 lg:px-10 lg:py-10">
      <header>
        <h1 className="mt-2 font-sans text-xl font-semibold tracking-tight">My Account</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your personal details and account preferences.
        </p>
      </header>

      <section className="playtives-gold-card mt-6 min-w-0 overflow-hidden rounded-3xl text-white shadow-sm">
        <div className="min-w-0 p-4 sm:p-6">
          <div className="flex min-w-0 flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/10 shadow-inner backdrop-blur-sm sm:size-14">
              <UserRound className="size-6 sm:size-7" />
            </span>
            <div className="w-full min-w-0">
              <span className="inline-flex max-w-full rounded-full border border-white/10 bg-white/10 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-white/80 sm:text-[10px]">
                {user.memberStatus === 'pending'
                  ? 'Playtives pending member'
                  : user.memberStatus === 'community'
                    ? 'Playtives community member'
                    : 'Playtives active member'}
              </span>
              <h2 className="mt-2 break-words font-sans text-xl font-semibold leading-tight sm:text-2xl">
                {user.name}
              </h2>
              <p className="mt-1 text-xs text-white/70 [overflow-wrap:anywhere] sm:text-sm">
                {user.email}
              </p>
              <div className="mt-3 flex min-w-0 flex-wrap items-center gap-2">
                {user.phone ? (
                  <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full bg-black/10 px-3 py-1.5 text-xs text-white/80">
                    <Phone className="size-3.5 shrink-0" />
                    {user.phone}
                  </span>
                ) : null}
                {user.memberCode ? (
                  <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full border border-white/15 bg-white/10 py-1 pl-3 pr-1 text-xs text-white/85">
                    <span className="shrink-0 text-white/60">Member code</span>
                    <span className="min-w-0 break-all font-mono font-semibold">
                      {user.memberCode}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void navigator.clipboard
                          .writeText(user.memberCode ?? '')
                          .then(() => notify.success('Member code copied'))
                          .catch(() => notify.error('Could not copy member code'))
                      }
                      className="grid size-7 shrink-0 place-items-center rounded-full text-white/75 transition hover:bg-white/15 hover:text-white"
                      aria-label="Copy member code"
                    >
                      <Copy className="size-3.5" />
                    </button>
                  </span>
                ) : null}
                {user.gender ? (
                  <span className="rounded-full bg-black/10 px-3 py-1.5 text-xs capitalize text-white/80">
                    {user.gender === 'prefer_not_to_say'
                      ? 'Prefer not to say'
                      : user.gender.replace('_', '-')}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-5 overflow-hidden rounded-2xl border bg-background px-4 sm:px-5">
        <h2 className="pt-4 text-base font-semibold">Personal details</h2>
        <Link
          href="/profile/verification"
          className="flex items-center gap-3 border-b border-border/40 py-4 transition hover:text-brand"
        >
          <ProfileIcon icon={IdentityIcon} />
          <span className="min-w-0 flex-1">
            <span className="block font-sans text-xs font-semibold sm:text-[13px]">
              Identity verification
            </span>
            <span className="mt-0.5 block text-[10.5px] leading-5 text-muted-foreground sm:text-[11px]">
              Verify your BVN, NIN, and phone number · {completedVerificationSteps} of 3 completed
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
        </Link>

        {isRestricted ? (
          <section className="border-b border-border/40 py-4">
            <h2 className="font-sans text-sm font-semibold">Full account tools are locked</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Some account tools unlock after your first confirmed opportunity or Collective
              contribution. You can explore opportunities, verify your identity, and fund your
              wallet now.
            </p>
            <Link
              href="/discover"
              className="mt-3 inline-flex h-9 items-center rounded-lg bg-brand px-3 text-xs font-semibold text-white"
            >
              Browse opportunities
            </Link>
          </section>
        ) : null}

        {!isRestricted ? (
          <section className="border-b border-border/40 py-4">
            <div className="flex flex-wrap items-start gap-3">
              <ProfileIcon icon={FilePenLine} />
              <div className="min-w-0 flex-1">
                <h2 className="font-sans text-xs font-semibold sm:text-[13px]">
                  Change your full name
                </h2>
                {nameChangeRequest?.status === 'LINK_SENT' ? (
                  <p className="text-[10.5px] leading-4 text-muted-foreground sm:text-[11px]">
                    Support reviewed your request and sent a secure name-change link to your email.
                  </p>
                ) : nameChangeRequest?.status === 'PENDING' ? (
                  <p className="mt-1 text-[10.5px] leading-5 text-muted-foreground sm:text-[11px]">
                    Your request is with support. We will email you if it is approved.
                  </p>
                ) : (
                  <p className="mt-1 text-[10.5px] leading-5 text-muted-foreground sm:text-[11px]">
                    To protect your account, name changes are reviewed by support before you can
                    update them.
                  </p>
                )}
              </div>
              {!nameChangeRequest || nameChangeRequest.status === 'COMPLETED' ? (
                <button
                  type="button"
                  onClick={() => setShowNameRequestForm((visible) => !visible)}
                  className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border px-2.5 text-xs font-semibold transition hover:bg-muted"
                >
                  Request now
                </button>
              ) : null}
            </div>
            {showNameRequestForm ? (
              <div className="mt-4 border-t pt-4">
                <label className="text-xs font-semibold" htmlFor="proposed-name">
                  What should your full name be changed to?
                </label>
                <input
                  id="proposed-name"
                  value={proposedName}
                  onChange={(event) => setProposedName(event.target.value)}
                  maxLength={120}
                  autoComplete="name"
                  placeholder="Enter your correct legal full name"
                  className="mt-2 h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none placeholder:text-muted-foreground focus:border-brand"
                />
                <label className="text-xs font-semibold" htmlFor="name-change-reason">
                  Why do you need to update your name?
                </label>
                <textarea
                  id="name-change-reason"
                  value={nameChangeReason}
                  onChange={(event) => setNameChangeReason(event.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder="For example, my registered name was entered incorrectly."
                  className="mt-2 w-full resize-none rounded-lg border bg-background px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus:border-brand"
                />
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-semibold">
                    ID document type
                    <select
                      value={identityDocumentType}
                      onChange={(event) => setIdentityDocumentType(event.target.value)}
                      className="mt-2 w-full rounded-lg border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-brand"
                    >
                      <option value="NIN">National Identification Number (NIN)</option>
                      <option value="BVN">Bank Verification Number (BVN)</option>
                    </select>
                  </label>
                  <label className="text-xs font-semibold">
                    Document number
                    <input
                      value={identityDocumentNumber}
                      onChange={(event) =>
                        setIdentityDocumentNumber(
                          event.target.value.replace(/\D/g, '').slice(0, 11),
                        )
                      }
                      maxLength={11}
                      inputMode="numeric"
                      placeholder="Enter the number on your ID"
                      className="mt-2 w-full rounded-lg border bg-background px-3 py-2 text-sm font-normal outline-none placeholder:text-muted-foreground focus:border-brand"
                    />
                  </label>
                </div>
                <label className="mt-3 block text-xs font-semibold">
                  Upload supporting ID document (optional)
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(event) => setIdentityDocument(event.target.files?.[0] ?? null)}
                    className="mt-2 block w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-brand/10 file:px-3 file:py-2 file:font-semibold file:text-brand"
                  />
                  <span className="mt-1 block font-normal text-muted-foreground">
                    You may attach a clear JPEG, PNG, WebP, or PDF (up to 8 MB).
                  </span>
                </label>
                <div className="mt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNameRequestForm(false)}
                    className="h-8 rounded-lg px-2.5 text-xs font-semibold text-muted-foreground"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isSubmittingNameRequest}
                    onClick={() => void submitNameChangeRequest()}
                    className="h-8 rounded-lg bg-brand px-3 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {isSubmittingNameRequest ? 'Sending request…' : 'Send request'}
                  </button>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        {!isRestricted ? (
          <section className="py-4">
            <div className="flex items-center gap-3">
              <ProfileIcon icon={UserRound} />
              <div className="min-w-0 flex-1">
                <h2 className="font-sans text-xs font-semibold sm:text-[13px]">Next of kin</h2>
                {nextOfKin ? (
                  <p className="mt-0.5 text-[10.5px] text-muted-foreground sm:text-[11px]">
                    {nextOfKin.fullName} · {nextOfKin.relationship}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setNextOfKinDialog(nextOfKin ? 'view' : 'edit')}
                className="h-8 shrink-0 rounded-lg border px-2.5 text-xs font-semibold hover:bg-muted"
              >
                {nextOfKin ? 'View details' : 'Add details'}
              </button>
            </div>
          </section>
        ) : null}
      </section>

      <section className="mt-5 overflow-hidden rounded-2xl border bg-background px-4 sm:px-5">
        <h2 className="pt-4 text-[15px] font-semibold sm:text-base">Finance &amp; support</h2>
        <ProfileLink
          href="/wallet"
          icon={Landmark}
          title="Wallet"
          description={
            isRestricted
              ? 'Fund your wallet and review activity'
              : 'Fund, withdraw and review activity'
          }
        />
        {/* KYC is temporarily paused.
         <ProfileLink
          href="/profile/verification"
          icon={Check}
          title="Identity and verification"
          description="Submit and track your identity verification"
        /> */}
        <div className="divide-y divide-border/40">
          {!isRestricted ? (
            <section className="divide-y divide-border/40">
              <Link
                href="/profile/change-password"
                className="flex items-center gap-3 py-3 transition hover:text-brand"
              >
                <ProfileIcon icon={KeyRound} />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium sm:text-[13px]">Change password</span>
                  <small className="text-[10.5px] text-muted-foreground sm:text-[11px]">
                    Keep your account protected
                  </small>
                </span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
              <Link
                href="/profile/bank-account"
                className="flex items-center gap-3 py-3 transition hover:text-brand"
              >
                <ProfileIcon icon={CreditCard} />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium sm:text-[13px]">
                    Linked bank accounts
                  </span>
                  <small className="text-[10.5px] text-muted-foreground sm:text-[11px]">
                    Manage withdrawal destinations
                  </small>
                </span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            </section>
          ) : null}

          <section className="divide-y divide-border/40">
            <div className="flex items-center gap-3 py-3">
              <ProfileIcon icon={Mail} />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-medium sm:text-[13px]">Contact us</span>
                <a
                  href={`mailto:${supportEmail}`}
                  className="mt-0.5 block truncate text-[10.5px] text-muted-foreground hover:text-brand sm:text-[11px]"
                >
                  {supportEmail}
                </a>
              </span>
              <button
                type="button"
                onClick={() => void copySupportEmail()}
                className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border px-2.5 text-xs font-semibold transition hover:bg-muted"
              >
                <Copy className="mr-1.5 size-3.5" />
                Copy email
              </button>
            </div>
            <a
              href={
                user?.memberStatus === 'pending' || user?.memberStatus === 'community'
                  ? whatsappLearningCommunityUrl
                  : whatsappTribeCommunityUrl
              }
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-3 py-3 transition hover:text-brand"
            >
              <ProfileIcon icon={WhatsApp} />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-medium sm:text-[13px]">
                  Join our community on WhatsApp
                </span>
                <small className="mt-0.5 block text-[10.5px] text-muted-foreground sm:text-[11px]">
                  Connect with other Playtives members
                </small>
              </span>
              <ChevronRight className="size-4 text-muted-foreground" />
            </a>
          </section>
        </div>
      </section>

      <section className="mt-5 overflow-hidden rounded-2xl border bg-background px-4 sm:px-5">
        <h2 className="pt-4 text-[15px] font-semibold sm:text-base">Preferences &amp; access</h2>
        <div className="mt-2 divide-y divide-border/40">
          <section>
            <div className="flex items-center gap-3 py-3">
              <ProfileIcon icon={Moon} />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-medium sm:text-[13px]">Dark mode</span>
                <small className="mt-0.5 block text-[10.5px] text-muted-foreground sm:text-[11px]">
                  Choose the theme that feels right for you
                </small>
              </span>
              <ThemeToggle />
            </div>
          </section>

          <section>
            <div className="divide-y divide-border/40">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 py-3">
                <span className="flex min-w-0 items-start gap-3">
                  <ProfileIcon icon={LogOut} />
                  <span>
                    <span className="block text-xs font-medium sm:text-[13px]">Sign out</span>
                    <small className="mt-0.5 block text-[10.5px] text-muted-foreground sm:text-[11px]">
                      End this session on this device
                    </small>
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setDialog('signout-first')}
                  className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg border px-3 text-xs font-semibold transition hover:bg-muted"
                >
                  Sign out
                </button>
              </div>

              <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 py-3 pt-4">
                <span className="flex min-w-0 items-start gap-3">
                  <ProfileIcon icon={Trash2} tone="danger" />
                  <span className="min-w-0">
                    <span className="block text-xs font-medium text-red-600 sm:text-[13px]">
                      Delete account
                    </span>
                    <small className="mt-0.5 block text-[10.5px] text-muted-foreground sm:text-[11px]">
                      Permanently close your Playtives account
                    </small>
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void openDeleteAccountDialog()}
                  className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-600 transition hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/20"
                >
                  Delete account
                </button>
              </div>
            </div>
          </section>
        </div>
      </section>

      {nextOfKinDialog ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setNextOfKinDialog(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="next-of-kin-title"
            className="w-full max-w-md rounded-2xl bg-background p-5 shadow-xl sm:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id="next-of-kin-title" className="text-lg font-semibold">
                Next of kin
              </h2>
              <button
                type="button"
                onClick={() => setNextOfKinDialog(null)}
                aria-label="Close next of kin"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              >
                <X className="size-5" />
              </button>
            </div>
            {nextOfKinDialog === 'view' && nextOfKin ? (
              <div className="mt-4 space-y-3 text-sm">
                {[
                  ['Full name', nextOfKin.fullName],
                  ['Relationship', nextOfKin.relationship],
                  ['Phone', nextOfKin.phone],
                  ['Email', nextOfKin.email],
                  ['Address', nextOfKin.address],
                ]
                  .filter(([, value]) => value)
                  .map(([label, value]) => (
                    <div key={label} className="min-w-0 border-b pb-2 last:border-0">
                      <p className="text-xs text-muted-foreground">{label}</p>
                      <p className="mt-0.5 break-words">{value}</p>
                    </div>
                  ))}
                <button
                  type="button"
                  onClick={() => setNextOfKinDialog('edit')}
                  className="w-full rounded-lg bg-brand px-3 py-2.5 text-sm font-semibold text-white"
                >
                  Edit details
                </button>
              </div>
            ) : (
              <form
                onSubmit={(event) => void saveNextOfKin(event)}
                className="mt-4 grid gap-3 sm:grid-cols-2"
              >
                <input
                  required
                  name="fullName"
                  defaultValue={nextOfKin?.fullName}
                  placeholder="Full name"
                  aria-label="Full name"
                  className="h-10 min-w-0 rounded-lg border bg-background px-3 text-sm"
                />
                <input
                  required
                  name="relationship"
                  defaultValue={nextOfKin?.relationship}
                  placeholder="Relationship"
                  aria-label="Relationship"
                  className="h-10 min-w-0 rounded-lg border bg-background px-3 text-sm"
                />
                <input
                  required
                  name="phone"
                  defaultValue={nextOfKin?.phone}
                  placeholder="Phone number"
                  aria-label="Phone number"
                  className="h-10 min-w-0 rounded-lg border bg-background px-3 text-sm"
                />
                <input
                  name="email"
                  type="email"
                  defaultValue={nextOfKin?.email ?? ''}
                  placeholder="Email address (optional)"
                  aria-label="Email address"
                  className="h-10 min-w-0 rounded-lg border bg-background px-3 text-sm"
                />
                <input
                  name="address"
                  defaultValue={nextOfKin?.address ?? ''}
                  placeholder="Address (optional)"
                  aria-label="Address"
                  className="h-10 min-w-0 rounded-lg border bg-background px-3 text-sm sm:col-span-2"
                />
                <div className="flex justify-end gap-2 sm:col-span-2">
                  <button
                    type="button"
                    onClick={() => setNextOfKinDialog(nextOfKin ? 'view' : null)}
                    className="rounded-lg px-3 py-2 text-xs font-semibold text-muted-foreground"
                  >
                    Cancel
                  </button>
                  <button
                    disabled={savingNextOfKin}
                    className="rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {savingNextOfKin ? 'Saving…' : 'Save details'}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      ) : null}

      <ConfirmModal
        open={dialog === 'signout-first'}
        onClose={close}
        onConfirm={confirm}
        title="Sign out of Playtives?"
        description="You will need to sign in again to access your account."
        confirmLabel="Continue"
      />
      <ConfirmModal
        open={dialog === 'signout-final'}
        onClose={close}
        onConfirm={confirm}
        title="Confirm sign out"
        description="This is your final confirmation."
        confirmLabel="Sign out"
      />
      <ConfirmModal
        open={dialog === 'delete-blocked'}
        onClose={close}
        onConfirm={close}
        title="Your account cannot be deleted yet"
        description="Before deleting your account, withdraw all available funds and wait for every active opportunity and pending transaction to be completed."
        confirmLabel="Close"
        tone="danger"
      >
        {accountClosureEligibility?.blockers.length ? (
          <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
            {accountClosureEligibility.blockers.map((blocker) => (
              <li key={blocker}>{blocker}</li>
            ))}
          </ul>
        ) : null}
      </ConfirmModal>
      <ConfirmModal
        open={dialog === 'delete-first'}
        onClose={close}
        onConfirm={confirm}
        title="Delete your account?"
        description="You can only delete your account once all wallet funds are withdrawn and all active opportunities have closed."
        confirmLabel="Continue"
        tone="danger"
      />
      <ConfirmModal
        open={dialog === 'delete-final'}
        onClose={close}
        onConfirm={confirm}
        title="Are you absolutely sure?"
        description="Your Playtives account will be closed and you will be signed out. Financial records are retained for audit and legal requirements."
        confirmLabel="Delete account"
        tone="danger"
        isConfirming={isClosingAccount}
      />
    </div>
  );
}

function ProfileLink({
  href,
  icon: Icon,
  title,
  description,
}: Readonly<{
  href: string;
  icon: typeof Landmark;
  title: string;
  description: string;
}>): React.JSX.Element {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 border-b border-border/40 py-3 transition hover:text-brand"
    >
      <ProfileIcon icon={Icon} />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-medium sm:text-[13px]">{title}</span>
        <small className="mt-0.5 block text-[10.5px] text-muted-foreground sm:text-[11px]">
          {description}
        </small>
      </span>
      <ChevronRight className="size-4 text-muted-foreground" />
    </Link>
  );
}

function ProfileIcon({
  icon: Icon,
  tone = 'default',
}: Readonly<{ icon: typeof Landmark; tone?: 'default' | 'danger' }>): React.JSX.Element {
  return (
    <span
      className={`grid size-10 shrink-0 place-items-center rounded-lg ${tone === 'danger' ? 'bg-red-50 text-red-600 dark:bg-red-950/30' : 'bg-brand/10 text-brand'}`}
    >
      <Icon className="size-5" stroke={1.8} aria-hidden="true" />
    </span>
  );
}
