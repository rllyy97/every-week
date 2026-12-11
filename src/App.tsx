import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as Tooltip from '@radix-ui/react-tooltip';
import { supabase } from './lib/supabase';
import { useAuthStore } from './stores/authStore';
import { AuthPage } from './components/AuthPage';
import { Calendar } from './components/Calendar';
import { WeekStrip } from './components/WeekStrip';

const compact = new URLSearchParams(location.search).get('view') === 'week';
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: compact,
      refetchInterval: compact ? 120_000 : false,
      retry: 1,
    },
  },
});

function AppContent() {
  const { user, loading, setAuth } = useAuthStore();

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user }, error }) => {
      if (error || !user) {
        setAuth(null, null);
      } else {
        supabase.auth.getSession().then(({ data: { session } }) => {
          setAuth(session?.user ?? null, session);
        });
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuth(session?.user ?? null, session);
      if (!session) {
        queryClient.clear();
      }
    });

    return () => subscription.unsubscribe();
  }, [setAuth]);

  if (compact) return <WeekStrip key={user?.id ?? 'guest'} />;

  if (loading) {
    return (
      <div className="app-loading">
        <div className="app-loading-spinner" />
      </div>
    );
  }

  return user ? <Calendar /> : <AuthPage />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Tooltip.Provider delayDuration={300}>
        <AppContent />
      </Tooltip.Provider>
    </QueryClientProvider>
  );
}
