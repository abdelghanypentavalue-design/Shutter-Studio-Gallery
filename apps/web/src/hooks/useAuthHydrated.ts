import { useEffect, useState } from 'react';
import { useAuthStore } from '@/stores';

/** Waits for persisted auth state, with a fast fallback so the app never hangs on reload. */
export function useAuthHydrated(): boolean {
  const hydrated = useAuthStore((s) => s.hydrated);
  const setHydrated = useAuthStore((s) => s.setHydrated);
  const [ready, setReady] = useState(() => useAuthStore.persist.hasHydrated());

  useEffect(() => {
    const finish = () => {
      useAuthStore.getState().validateSession();
      setHydrated(true);
      setReady(true);
    };

    if (useAuthStore.persist.hasHydrated()) {
      finish();
      return;
    }

    const unsub = useAuthStore.persist.onFinishHydration(finish);
    const fallback = window.setTimeout(finish, 150);

    return () => {
      unsub?.();
      window.clearTimeout(fallback);
    };
  }, [setHydrated]);

  return ready || hydrated;
}
