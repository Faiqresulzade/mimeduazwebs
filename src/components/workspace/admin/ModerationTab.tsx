import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, fileUrl } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { useAuth } from '../../../hooks/useAuth';
import { SellerCheck, useSellerStatuses } from './SellerCheck';
import { PriceBadge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';
import { Spinner } from '../../ui/Spinner';
import { formatPrice, resourceTypeLabel } from '../../../lib/format';
import { RESOURCE_PRICE_MAX } from '../../../lib/constants';
import type { ResourceDetail } from '../../../types';

const MISSING_REASON =
  'Texniki səbəbdən faylınız serverdə itib. Zəhmət olmasa, materialı yenidən yükləyin — tezliklə baxacağıq.';

export default function ModerationTab() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { statuses, update } = useSellerStatuses();

  /** Təsdiqsiz müəllimin ödənişli materialı satışa çıxmır (server də bağlayır). */
  const blocked = (item: ResourceDetail) =>
    item.isPaid && item.authorVerified === false && item.authorId !== user?.id;
  const [pending, setPending] = useState<ResourceDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  /** Faylı serverdə olmayan (itmiş) materiallar. */
  const [missing, setMissing] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    adminApi
      .pendingResources()
      .then((data) => !cancelled && setPending(data))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Növbə yüklənmədi.')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  // Növbədəki hər faylın serverdə olub-olmadığı əvvəlcədən yoxlanır (bir-bir — server yüklənməsin).
  useEffect(() => {
    if (loading) return;
    let cancelled = false;
    (async () => {
      for (const item of pending) {
        if (cancelled) return;
        if (item.externalUrl || !item.originalFileName) continue;
        try {
          const info = await adminApi.resourceFileInfo(item.id);
          if (!cancelled && !info.exists) setMissing((current) => new Set(current).add(item.id));
        } catch {
          // Yoxlama alınmasa düymə əvvəlki kimi işləyir.
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // Yalnız növbə yüklənəndə bir dəfə.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  /**
   * Faylı birbaşa ünvanından açır: PDF (telefonda DOCX/PPTX də) ekranda görünür, kompüterdə
   * DOCX/PPTX endirilir. Tab klik anında açılır — sonra açılsa brauzer popup kimi bloklayır.
   */
  async function openFile(item: ResourceDetail) {
    const tab = window.open('', '_blank');
    if (tab) tab.opener = null;

    setBusyId(item.id);
    try {
      const info = await adminApi.resourceFileInfo(item.id);
      if (!info.exists || !info.url) {
        tab?.close();
        setMissing((current) => new Set(current).add(item.id));
        return;
      }
      const url = fileUrl(encodeURI(info.url));
      if (tab) tab.location.href = url;
      else window.location.href = url;
    } catch (err) {
      tab?.close();
      toast(apiErrorMessage(err, 'Fayl açılmadı.'));
    } finally {
      setBusyId(null);
    }
  }

  async function approve(id: string) {
    setBusyId(id);
    try {
      await adminApi.approveResource(id);
      setPending((current) => current.filter((item) => item.id !== id));
      toast('Təsdiqləndi və Resurs Bankına düşdü.');
    } catch (err) {
      toast(apiErrorMessage(err, 'Təsdiq alınmadı.'));
    } finally {
      setBusyId(null);
    }
  }

  async function reject(id: string) {
    setBusyId(id);
    try {
      await adminApi.rejectResource(id, reason.trim() || undefined);
      setPending((current) => current.filter((item) => item.id !== id));
      setRejectingId(null);
      setReason('');
      toast('Rədd edildi.');
    } catch (err) {
      toast(apiErrorMessage(err, 'Əməliyyat alınmadı.'));
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <Spinner />;
  if (error) return <ErrorNote message={error} />;

  return (
    <section>
      <h2 className="font-heading text-xl font-bold text-brand-navy">Moderasiya növbəsi</h2>
      <p className="mt-1.5 text-sm text-brand-muted">
        Gözləyən {pending.length} material. Təsdiqlənən material dərhal Resurs Bankında
        görünür.
      </p>

      <div className="mt-5">
        {pending.length === 0 ? (
          <EmptyState
            title="Moderasiya növbəsi boşdur"
            text="Yeni material yükləndikdə burada görünəcək."
          />
        ) : (
          <ul className="space-y-3">
            {pending.map((item) => (
              <li key={item.id} className="card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-heading text-[15px] font-semibold text-brand-navy">
                      <Link to={`/resurslar/${item.id}`} className="hover:text-brand-blue">
                        {item.name}
                      </Link>
                    </h3>
                    <p className="mt-1 text-sm text-brand-muted">
                      {item.authorName} · {item.subject} · {item.grade}-ci sinif ·{' '}
                      {resourceTypeLabel(item.type)}
                    </p>
                  </div>
                  <PriceBadge isPaid={item.isPaid} price={item.price} />
                </div>

                {/* Moderator təsdiqdən əvvəl materialın özünü görməlidir —
                    backend linki müəllifə/adminə həmişə açır. */}
                {item.externalUrl ? (
                  <a
                    href={item.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-block break-all text-sm font-semibold text-brand-blue hover:underline"
                  >
                    Materialı aç ↗ {item.externalUrl}
                  </a>
                ) : item.originalFileName && missing.has(item.id) ? (
                  <div className="mt-3 rounded-xl bg-danger-bg p-4 text-sm text-danger-text">
                    <p className="font-semibold">Bu materialın faylı serverdə yoxdur.</p>
                    <p className="mt-1">
                      Fayl ({item.originalFileName}) köhnə serverdə itib, baxmaq mümkün deyil. Rədd edin ki, müəllif
                      yenidən yükləsin — təsdiqləməyin.
                    </p>
                    {rejectingId !== item.id && (
                      <Button
                        size="sm"
                        variant="danger"
                        className="mt-3"
                        disabled={busyId === item.id}
                        onClick={() => {
                          setRejectingId(item.id);
                          setReason(MISSING_REASON);
                        }}
                      >
                        Rədd et və yenidən yükləməsini istə
                      </Button>
                    )}
                  </div>
                ) : item.originalFileName ? (
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <p className="text-sm text-brand-muted">
                      Fayl: <span className="text-brand-ink">{item.originalFileName}</span>
                    </p>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busyId === item.id}
                      onClick={() => openFile(item)}
                    >
                      Faylı aç
                    </Button>
                  </div>
                ) : null}

                {item.isPaid && item.price > RESOURCE_PRICE_MAX[item.type] && (
                  <p className="mt-3 text-[13px] text-brand-muted">
                    Qiymət indiki limitdən yuxarıdır ({resourceTypeLabel(item.type)} üçün ən çoxu{' '}
                    {formatPrice(RESOURCE_PRICE_MAX[item.type])}) — material limitdən əvvəl yüklənib.
                  </p>
                )}

                {blocked(item) && !missing.has(item.id) && (
                  <SellerCheck authorId={item.authorId} status={statuses[item.authorId]} onRequested={update} />
                )}

                {rejectingId === item.id ? (
                  <div className="mt-4 rounded-xl bg-danger-bg p-4">
                    <Input
                      name={`reason-${item.id}`}
                      label="Rədd səbəbi (müəllimə bildiriş gedəcək)"
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      placeholder="Material kurikuluma uyğun deyil."
                    />
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={busyId === item.id}
                        onClick={() => reject(item.id)}
                      >
                        Rəddi təsdiqlə
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setRejectingId(null);
                          setReason('');
                        }}
                      >
                        İmtina
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-brand-borderLight pt-4">
                    <Button
                      size="sm"
                      disabled={busyId === item.id || missing.has(item.id) || blocked(item)}
                      onClick={() => approve(item.id)}
                    >
                      Təsdiqlə
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={busyId === item.id}
                      onClick={() => setRejectingId(item.id)}
                    >
                      Rədd et
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
