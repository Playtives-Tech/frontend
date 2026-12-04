'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { Toaster } from '@/components/ui/toaster';
import { WelcomeToast } from './welcome-toast';
import { MilestonePopup } from '@/components/ui/milestone-popup';
import { useAuthStore } from '@/stores/use-auth-store';
type AppProvidersProps = Readonly<{ children: ReactNode }>;
function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, gcTime: 5 * 60_000, refetchOnWindowFocus: false, retry: 1 },
      mutations: { retry: 0 },
    },
  });
}
export function AppProviders({ children }: AppProvidersProps): React.JSX.Element {
  const accountId = useAuthStore((state) => state.user?.id ?? null);
  const sessionRevision = useAuthStore((state) => state.sessionRevision);

  useEffect(() => {
    void useAuthStore.persist.rehydrate();
  }, []);

  return (
    <AccountProviders key={`${accountId ?? 'signed-out'}:${sessionRevision}`}>
      {children}
    </AccountProviders>
  );
}

function AccountProviders({ children }: AppProvidersProps): React.JSX.Element {
  const [queryClient] = useState(createQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <WelcomeToast />
      <MilestonePopup />
      <Toaster />
    </QueryClientProvider>
  );
}
