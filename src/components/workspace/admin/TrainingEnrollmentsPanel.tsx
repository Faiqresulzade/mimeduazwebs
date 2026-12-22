import { useEffect, useState } from 'react';
import { trainingsApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { formatDateTime, formatPhone } from '../../../lib/format';
import type { TrainingCartInterest, TrainingEnrollment } from '../../../types';
import { Button } from '../../ui/Button';
import { ErrorNote } from '../../ui/ErrorNote';
import { Spinner } from '../../ui/Spinner';

interface Props {
  trainingId: string;
  trainingName: string;
  /** Qeydiyyat silinəndə siyahıdakı "nəfər yazılıb" sayını yeniləmək üçün. */
  onCountChange: (count: number) => void;
  /** Drive girişi gözləyənlərin sayı dəyişəndə. */
  onDrivePendingChange: (count: number) => void;
  onClose: () => void;
}

/** Admin: təlimə yazılanların siyahısı, Excel üçün CSV və sınaq qeydiyyatını silmə. */
export function TrainingEnrollmentsPanel({ trainingId, trainingName, onCountChange, onDrivePendingChange, onClose }: Props) {
  const { toast } = useToast();
  const [items, setItems] = useState<TrainingEnrollment[] | null>(null);
  const [interested, setInterested] = useState<TrainingCartInterest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    trainingsApi
      .enrollments(trainingId)
      .then((data) => !cancelled && setItems(data))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Qeydiyyatlar yüklənmədi.')));
    trainingsApi
      .cartInterest(trainingId)
      .then((data) => !cancelled && setInterested(data))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [trainingId]);

  async function removeOne(enrollmentId: string) {
    setBusyId(enrollmentId);
    try {
      await trainingsApi.removeEnrollment(trainingId, enrollmentId);
      const next = (items ?? []).filter((item) => item.enrollmentId !== enrollmentId);
      setItems(next);
      onCountChange(next.length);
      setConfirmId(null);
      toast('Qeydiyyat silindi.');
    } catch (err) {
      toast(apiErrorMessage(err, 'Qeydiyyat silinmədi.'));
    } finally {
      setBusyId(null);
    }
  }

  async function setDrive(item: TrainingEnrollment, granted: boolean) {
    setBusyId(item.enrollmentId);
    try {
      await trainingsApi.setDriveAccess(trainingId, item.enrollmentId, granted);
      const next = (items ?? []).map((other) =>
        other.enrollmentId === item.enrollmentId
          ? { ...other, driveGrantedAt: granted ? new Date().toISOString() : null }
          : other,
      );
      setItems(next);
      onDrivePendingChange(next.filter((other) => other.driveEmail && !other.driveGrantedAt).length);
      toast(granted ? 'Video linki müəllimə açıldı, bildiriş getdi.' : 'Link saytda bağlandı. Drive-dan da çıxarın.');
    } catch (err) {
      toast(apiErrorMessage(err, 'Əməliyyat alınmadı.'));
    } finally {
      setBusyId(null);
    }
  }

  async function copyEmail(email: string) {
    try {
      await navigator.clipboard.writeText(email);
      toast('Gmail kopyalandı. Drive-da «Paylaş» xanasına yapışdırın.');
    } catch {
      toast('Kopyalanmadı, Gmail-in üstünə basıb saxlayın.');
    }
  }

  function downloadCsv() {
    if (!items || items.length + interested.length === 0) return;
    const esc = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const rows = [
      ['№', 'Ad Soyad', 'Telefon', 'E-poçt', 'Tarix', 'Vəziyyət', 'İrəliləyiş %', 'Tamamlayıb', 'Drive Gmail', 'Drive girişi'],
      ...items.map((item, index) => [
        String(index + 1),
        item.fullName || '—',
        item.phone ? formatPhone(item.phone) : '',
        item.email ?? '',
        formatDateTime(item.enrolledAt),
        'Yazılıb',
        String(item.progressPercent),
        item.completed ? 'Bəli' : 'Xeyr',
        item.driveEmail ?? '',
        item.driveEmail ? (item.driveGrantedAt ? 'Verilib' : 'Gözləyir') : '',
      ]),
      ...interested.map((item, index) => [
        String(items.length + index + 1),
        item.fullName || '—',
        item.phone ? formatPhone(item.phone) : '',
        item.email ?? '',
        formatDateTime(item.addedAt),
        'Səbətdə, ödəniş etməyib',
        '',
        '',
        '',
        '',
      ]),
    ];
    // Excel Azərbaycan hərflərini düzgün açsın deyə BOM və ";" ayırıcı.
    const csv = '\uFEFF' + rows.map((row) => row.map(esc).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'telim-qeydiyyatlari.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  return (
    <div className="mt-4 border-t border-brand-borderLight pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-heading text-[15px] font-semibold text-brand-navy">
          Qeydiyyatlar{items ? ` (${items.length})` : ''}
        </h4>
        <div className="flex flex-wrap gap-2">
          {items && items.length + interested.length > 0 && (
            <Button size="sm" variant="secondary" onClick={downloadCsv}>
              Excel-ə yüklə
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={onClose}>
            Bağla
          </Button>
        </div>
      </div>

      {error ? (
        <ErrorNote message={error} />
      ) : items === null ? (
        <Spinner />
      ) : items.length === 0 ? (
        <p className="mt-3 text-sm text-brand-muted">
          «{trainingName}» təliminə heç kim yazılmayıb. İndi təlimi silmək olar.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-brand-borderLight rounded-xl border border-brand-borderLight">
          {items.map((item, index) => (
            <li key={item.enrollmentId} className="px-3 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 text-sm">
                  <p className="font-medium text-brand-navy">
                    {index + 1}. {item.fullName || 'Adsız istifadəçi'}
                  </p>
                  <p className="text-xs text-brand-muted">
                    <PhoneLink phone={item.phone} /> · {item.email ?? 'e-poçt yoxdur'} ·{' '}
                    {formatDateTime(item.enrolledAt)} ·{' '}
                    {item.completed ? 'tamamlayıb' : `${item.progressPercent}%`}
                  </p>
                </div>
                {confirmId === item.enrollmentId ? (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busyId === item.enrollmentId}
                      onClick={() => removeOne(item.enrollmentId)}
                    >
                      Bəli, sil
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirmId(null)}>
                      İmtina
                    </Button>
                  </div>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => setConfirmId(item.enrollmentId)}>
                    Qeydiyyatı sil
                  </Button>
                )}
              </div>
              {item.driveEmail && (
                <div
                  className={`mt-2 rounded-lg px-3 py-2 text-[13px] ${
                    item.driveGrantedAt ? 'bg-free-bg text-free-text' : 'bg-paid-bg text-paid-text'
                  }`}
                >
                  <p>
                    {item.driveGrantedAt ? 'Drive girişi verilib' : 'Drive girişi gözləyir'}:{' '}
                    <strong className="break-all">{item.driveEmail}</strong>
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => copyEmail(item.driveEmail!)}>
                      Gmail-i kopyala
                    </Button>
                    <Button
                      size="sm"
                      variant={item.driveGrantedAt ? 'ghost' : 'primary'}
                      disabled={busyId === item.enrollmentId}
                      onClick={() => setDrive(item, !item.driveGrantedAt)}
                    >
                      {item.driveGrantedAt ? 'Girişi bağla' : 'Giriş verildi'}
                    </Button>
                  </div>
                </div>
              )}
              {confirmId === item.enrollmentId && item.driveGrantedAt && (
                <p className="mt-2 text-xs text-danger-text">Silsəniz, {item.driveEmail} hesabını Drive-dan da çıxarın.</p>
              )}
              {confirmId === item.enrollmentId && (
                <p className="mt-2 text-xs text-danger-text">
                  Bu istifadəçi təlimin dərslərinə girişi itirəcək. Yalnız sınaq və ya səhv qeydiyyatı silin —
                  ödəniş edən iştirakçını silməyin; keçirilmiş təlimi «Keçirilib» ilə bağlayın.
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      {interested.length > 0 && (
        <div className="mt-5">
          <h4 className="font-heading text-[15px] font-semibold text-brand-navy">
            Səbətində olanlar ({interested.length})
          </h4>
          <p className="mt-1 text-xs text-brand-muted">Təlimi seçiblər, amma ödənişi hələ etməyiblər.</p>
          <ul className="mt-3 divide-y divide-brand-borderLight rounded-xl border border-brand-borderLight">
            {interested.map((item, index) => (
              <li key={item.userId} className="px-3 py-2.5 text-sm">
                <p className="font-medium text-brand-navy">
                  {index + 1}. {item.fullName || 'Adsız istifadəçi'}
                </p>
                <p className="break-words text-xs text-brand-muted">
                  <PhoneLink phone={item.phone} /> · {item.email ?? 'e-poçt yoxdur'} · {formatDateTime(item.addedAt)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function PhoneLink({ phone }: { phone?: string | null }) {
  return phone ? (
    <a href={`tel:${phone}`} className="font-semibold text-brand-blue">
      {formatPhone(phone)}
    </a>
  ) : (
    <>nömrə yoxdur</>
  );
}
