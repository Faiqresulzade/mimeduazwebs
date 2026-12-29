import { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { notificationsApi } from '../api';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorNote } from '../components/ui/ErrorNote';
import { Icon, type IconName } from '../components/ui/Icon';
import { Spinner } from '../components/ui/Spinner';
import { NotificationsContext } from '../context/NotificationsContext';
import { apiErrorMessage } from '../hooks/useApiError';
import { formatDateTime } from '../lib/format';
import type { UserNotification } from '../types';

const ICONS: Record<string, IconName> = {
  approved: 'check-decagram',
  rejected: 'information-outline',
  removed: 'folder-outline',
  verification: 'shield-check-outline',
  'verification-request': 'shield-check-outline',
  payout: 'cash-multiple',
  book: 'bookshelf',
  message: 'comment-question-outline',
  admin: 'clipboard-text-outline',
};

export default function NotificationsPage() {
  const { clear } = useContext(NotificationsContext);
  const [items, setItems] = useState<UserNotification[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    notificationsApi
      .list()
      .then((data) => {
        if (cancelled) return;
        // Siyahı əvvəlki vəziyyəti ilə göstərilir — yeni olanlar bu dəfə seçilsin.
        setItems(data);
        if (data.some((item) => !item.isRead)) {
          notificationsApi.markAllRead().then(clear).catch(() => undefined);
        }
      })
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Bildirişlər yüklənmədi.')));
    return () => {
      cancelled = true;
    };
  }, [clear]);

  return (
    <div className="page">
      <div className="mx-auto max-w-2xl">
        <h1 className="hidden font-heading text-2xl font-bold text-brand-navy lg:block">Bildirişlər</h1>
        <div className="lg:mt-5">
          {error ? (
            <ErrorNote message={error} />
          ) : !items ? (
            <Spinner />
          ) : items.length === 0 ? (
            <EmptyState title="Bildiriş yoxdur" text="Materiallarınız və təsdiqiniz haqqında xəbərlər burada görünəcək." />
          ) : (
            <ul className="space-y-3">
              {items.map((item) => (
                <li key={item.id} className={`card flex gap-3 ${item.isRead ? '' : '!border-brand-blue'}`}>
                  <Icon name={ICONS[item.kind] ?? 'bell-outline'} size={22} className="mt-0.5 shrink-0 text-brand-blue" />
                  <div className="min-w-0 flex-1">
                    <h2 className="font-heading text-[15px] font-semibold text-brand-navy">
                      {item.title}
                      {!item.isRead && (
                        <span className="ml-2 rounded-pill bg-online-bg px-2 py-0.5 text-[11px] font-semibold text-online-text">
                          Yeni
                        </span>
                      )}
                    </h2>
                    <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-brand-ink">
                      {item.body}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-brand-faint">{formatDateTime(item.createdAt)}</span>
                      {item.link?.startsWith('/') && (
                        <Link
                          to={item.link}
                          className="inline-flex min-h-[36px] items-center text-sm font-semibold text-brand-blue"
                        >
                          {item.kind === 'verification-request' ? 'Təsdiqdən keç →' : 'Aç →'}
                        </Link>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
