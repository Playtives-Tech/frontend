import { api } from '@/lib/api';
import type { WalletSummary } from './wallet-service';

export type RegistrationInput = Readonly<{
  name: string;
  email: string;
  phone: string;
  country: string;
  gender: 'female' | 'male' | 'non_binary' | 'prefer_not_to_say';
  password: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
}>;

export type RegistrationResponse = Readonly<{
  user: Readonly<{
    id: string;
    name: string;
    email: string;
    phone: string;
    country: string;
    gender: 'female' | 'male' | 'non_binary' | 'prefer_not_to_say';
    memberCode: string;
    emailVerified: false;
  }>;
  message: string;
}>;

export function register(input: RegistrationInput): Promise<RegistrationResponse> {
  return api<RegistrationResponse>('/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function verifyEmail(token: string): Promise<{ message: string }> {
  return api<{ message: string }>('/v1/auth/email/verify', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

export function resendVerification(email: string): Promise<{ message: string }> {
  return api<{ message: string }>('/v1/auth/email/resend', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function requestPasswordReset(email: string): Promise<{ message: string }> {
  return api<{ message: string }>('/v1/auth/password/forgot', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
  return api<{ message: string }>('/v1/auth/password/reset', {
    method: 'POST',
    body: JSON.stringify({ token, newPassword }),
  });
}

export type LoginSuccess = {
  accessToken: string;
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: true;
    roles: string[];
    phone: string | null;
    country: string | null;
    gender: 'female' | 'male' | 'non_binary' | 'prefer_not_to_say' | null;
    memberCode: string | null;
    memberStatus: 'community' | 'pending' | 'active';
    memberIntent: 'LEARN_FIRST' | 'READY_TO_PARTICIPATE' | 'ALREADY_COMMITTED_OR_PAID' | null;
    participationAccessApproved: boolean;
    participationAccessExpiresAt: string | null;
  };
  wallet?: WalletSummary;
};

export type LoginMfaChallenge = {
  mfaRequired: true;
  challengeToken: string;
};

export function login(email: string, password: string): Promise<LoginSuccess | LoginMfaChallenge> {
  return api('/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function verifyLoginMfa(challengeToken: string, code: string): Promise<LoginSuccess> {
  return api('/v1/auth/mfa/verify', {
    method: 'POST',
    body: JSON.stringify({ challengeToken, code }),
  });
}

export function getCurrentUser(): Promise<{
  id: string;
  name: string;
  email: string;
  phone: string | null;
  country: string | null;
  gender: 'female' | 'male' | 'non_binary' | 'prefer_not_to_say' | null;
  memberCode: string | null;
  memberStatus: 'community' | 'pending' | 'active';
  memberIntent: 'LEARN_FIRST' | 'READY_TO_PARTICIPATE' | 'ALREADY_COMMITTED_OR_PAID' | null;
  participationAccessApproved: boolean;
  participationAccessExpiresAt: string | null;
}> {
  return api('/v1/auth/me', { cache: 'no-store' });
}

export function updateMemberIntent(
  intent: 'LEARN_FIRST' | 'READY_TO_PARTICIPATE',
  communityWhatsappUrl?: string,
): Promise<{
  memberStatus: 'community' | 'pending' | 'active';
  memberIntent: 'LEARN_FIRST' | 'READY_TO_PARTICIPATE';
  participationAccessApproved: boolean;
  participationAccessExpiresAt: string | null;
}> {
  return api('/v1/auth/member-intent', {
    method: 'POST',
    body: JSON.stringify({ intent, communityWhatsappUrl }),
  });
}
