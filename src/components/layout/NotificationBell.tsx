import { useContext } from 'react';
import { Link } from 'react-router-dom';
import { NotificationsContext } from '../../context/NotificationsContext';
import { useAuth } from '../../hooks/useAuth';
import { Icon } from '../ui/Icon';

/** Başlıqdakı zəng — oxunmamış bildirişlərin sayı ilə. Yalnız daxil olmuş istifadəçidə. */
export function NotificationBell() {
  const { isAuthenticated } = useAuth();
  const { unread } = useContext(NotificationsContext);
  if (!isAuthenticated) return null;

  return (
    <Link
      to="/bildirisler"
      aria-label={unread > 0 ? `Bildirişlər, ${unread} oxunmamış` : 'Bildirişlər'}
      className="relative inline-flex h-11 w-11 items-center justify-center rounded-full text-brand-navy transition hover:bg-brand-hoverBg active:bg-brand-hoverBg"
    >
      <Icon name="bell-outline" />
      {unread > 0 && (
        <span className="absolute right-0.5 top-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#c62828] px-1 text-[11px] font-bold leading-none text-white">
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </Link>
  );
}
