import { useEffect, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useSession } from './session';
import { useProfilePhoto } from './photo';

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
      }),
  );
  const hydrate = useSession((s) => s.hydrate);
  useEffect(() => {
    hydrate();
    useProfilePhoto.getState().hydrate();
  }, [hydrate]);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
