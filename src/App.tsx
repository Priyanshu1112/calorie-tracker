import { useEffect, useState } from 'react';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { BrowserRouter } from 'react-router-dom';
import { AnimeProvider } from './anime/AnimeContext';
import { supabase } from './api/client';
import {
  CACHE_MAX_AGE_MS,
  clearPersistedCache,
  createQueryClient,
  persister,
} from './api/queryPersist';
import { ToastProvider } from './components/Toast';
import { UpdatePrompt } from './components/UpdatePrompt';
import { AppRoutes } from './routes';

export default function App() {
  const [queryClient] = useState(createQueryClient);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') void clearPersistedCache(queryClient);
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: CACHE_MAX_AGE_MS,
        // A cached `null` (e.g. profile before onboarding) must not be restored: it would bounce a
        // user who just finished onboarding back to /onboarding on a quick reload.
        dehydrateOptions: {
          shouldDehydrateQuery: (q) => q.state.status === 'success' && q.state.data !== null,
        },
      }}
    >
      <AnimeProvider>
        <ToastProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
          <UpdatePrompt />
        </ToastProvider>
      </AnimeProvider>
    </PersistQueryClientProvider>
  );
}
