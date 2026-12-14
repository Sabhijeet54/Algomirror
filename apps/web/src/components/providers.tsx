'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { Toaster } from 'sonner';
import { ApiError } from '@/lib/api';
import { BrandNameProvider } from '@/lib/brand-context';

export function Providers({ children, brandName }: { children: React.ReactNode; brandName: string }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 10_000,
            refetchOnWindowFocus: true,
            retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
          },
        },
      }),
  );
  return (
    <BrandNameProvider value={brandName}>
      <QueryClientProvider client={client}>
        {children}
        <Toaster richColors position="top-right" closeButton />
      </QueryClientProvider>
    </BrandNameProvider>
  );
}
