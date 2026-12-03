import { useEffect, useState } from 'react';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { BrowserRouter } from 'react-router-dom';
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
      persistOptions={{ persister, maxAge: CACHE_MAX_AGE_MS }}
    >
      <ToastProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
        <UpdatePrompt />
      </ToastProvider>
    </PersistQueryClientProvider>
  );
}
