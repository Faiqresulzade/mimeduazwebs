import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { notificationsApi } from '../api';
import { AuthContext } from './AuthContext';

interface NotificationsContextValue {
  unread: number;
  clear: () => void;
}

// eslint-disable-next-line react-refresh/only-export-components
export const NotificationsContext = createContext<NotificationsContextValue>({ unread: 0, clear: () => undefined });

/** Sayt açıq qalanda neçə müddətdən bir yoxlanılsın. */
const POLL_MS = 2 * 60_000;

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const userId = useContext(AuthContext)?.user?.id;
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!userId) {
      setUnread(0);
      return;
    }
    let cancelled = false;
    let last = 0;
    const check = () => {
      // Gizli vərəqdə və tez-tez keçidlərdə serveri boşuna yükləmir.
      if (document.hidden || Date.now() - last < 30_000) return;
      last = Date.now();
      notificationsApi
        .unreadCount()
        .then((count) => !cancelled && setUnread(count))
        .catch(() => undefined);
    };
    check();
    const timer = window.setInterval(check, POLL_MS);
    document.addEventListener('visibilitychange', check);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [userId]);

  const clear = useCallback(() => setUnread(0), []);
  const value = useMemo(() => ({ unread, clear }), [unread, clear]);
  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}
