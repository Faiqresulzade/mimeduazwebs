import { useEffect, useState } from 'react';
import { verificationApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { TEACHER_DOCUMENT_OPTIONS } from '../../../lib/constants';
import { formatDateTime } from '../../../lib/format';
import type { AdminTeacherVerification } from '../../../types';
import { StatusBadge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';
import { PdfPages } from '../../ui/PdfPages';
import { Spinner } from '../../ui/Spinner';

const STATUS = {
  Pending: { tone: 'paid', label: 'Gözləyir' },
  Approved: { tone: 'free', label: 'Təsdiqlənib' },
  Rejected: { tone: 'danger', label: 'Rədd edilib' },
} as const;

const REASONS = [
  'Sənədin şəkli aydın oxunmur. Yenidən çəkib göndərin.',
  'Sənəddəki ad hesabdakı adla uyğun gəlmir. Soyadınız dəyişibsə, qeyddə yazın.',
  'Göndərilən sənəd müəllim ixtisasını təsdiq etmir.',
];

const same = (a: string, b: string) =>
  a.trim().toLocaleLowerCase('az').replace(/\s+/g, ' ') === b.trim().toLocaleLowerCase('az').replace(/\s+/g, ' ');

export default function VerificationsTab() {
  const { toast } = useToast();
  const [items, setItems] = useState<AdminTeacherVerification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [document, setDocument] = useState<{ id: string; blob: Blob; url: string; isPdf: boolean } | null>(null);

  useEffect(() => {
    let cancelled = false;
    verificationApi
      .adminList()
      .then((data) => !cancelled && setItems(data))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Müraciətlər yüklənmədi.')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  /** Şəkil kartın içində göstərilir (iPhone yeni tabda blob aça bilmir), PDF də səhifə-səhifə. */
  async function openDocument(id: string) {
    setBusyId(id);
    try {
      const blob = await verificationApi.adminDocument(id);
      setDocument({ id, blob, url: URL.createObjectURL(blob), isPdf: blob.type === 'application/pdf' });
    } catch (err) {
      toast(apiErrorMessage(err, 'Sənəd açılmadı.'));
    } finally {
      setBusyId(null);
    }
  }

  // Başqa sənəd açılanda və səhifədən çıxanda əvvəlki sənəd brauzerin yaddaşından silinir.
  useEffect(() => {
    if (!document) return;
    return () => URL.revokeObjectURL(document.url);
  }, [document]);

  async function decide(id: string, action: () => Promise<AdminTeacherVerification>, message: string) {
    setBusyId(id);
    try {
      const updated = await action();
      setItems((current) => current.map((item) => (item.id === id ? updated : item)));
      setRejectingId(null);
      setReason('');
      setDocument(null);
      toast(message);
    } catch (err) {
      toast(apiErrorMessage(err, 'Əməliyyat alınmadı.'));
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <Spinner />;
  if (error) return <ErrorNote message={error} />;

  const pending = items.filter((item) => item.status === 'Pending').length;

  return (
    <section>
      <h2 className="font-heading text-xl font-bold text-brand-navy">Müəllim təsdiqi</h2>
      <p className="mt-1.5 text-sm text-brand-muted">
        Gözləyən {pending} müraciət. Sənəddəki adı hesabdakı adla tutuşdurun. Qərardan sonra sənəd serverdən silinir.
      </p>

      <div className="mt-5">
        {items.length === 0 ? (
          <EmptyState title="Müraciət yoxdur" text="Müəllim sənəd göndərəndə burada görünəcək." />
        ) : (
          <ul className="space-y-3">
            {items.map((item) => (
              <li key={item.id} className="card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-heading text-[15px] font-semibold text-brand-navy">{item.fullName}</h3>
                    <p className="mt-1 break-all text-sm text-brand-muted">{item.accountEmail}</p>
                  </div>
                  <StatusBadge tone={STATUS[item.status].tone}>{STATUS[item.status].label}</StatusBadge>
                </div>

                <dl className="mt-3 grid grid-cols-[110px_minmax(0,1fr)] gap-y-1 rounded-xl bg-brand-chipBg p-3 text-[13px]">
                  <dt className="text-brand-muted">Hesabdakı ad</dt>
                  <dd className={same(item.accountName, item.fullName) ? '' : 'font-semibold text-danger-text'}>
                    {item.accountName}
                    {!same(item.accountName, item.fullName) && ' (fərqlidir)'}
                  </dd>
                  <dt className="text-brand-muted">Fənn</dt>
                  <dd>{item.subject}</dd>
                  <dt className="text-brand-muted">Məktəb</dt>
                  <dd>{item.school ?? 'Hələ işləmir'}</dd>
                  <dt className="text-brand-muted">Sənəd</dt>
                  <dd>{TEACHER_DOCUMENT_OPTIONS.find((option) => option.value === item.documentType)?.label}</dd>
                  {item.note && (
                    <>
                      <dt className="text-brand-muted">Qeyd</dt>
                      <dd>{item.note}</dd>
                    </>
                  )}
                  <dt className="text-brand-muted">Göndərilib</dt>
                  <dd>{formatDateTime(item.createdAt)}</dd>
                  {item.decidedAt && (
                    <>
                      <dt className="text-brand-muted">Qərar</dt>
                      <dd>{formatDateTime(item.decidedAt)}</dd>
                    </>
                  )}
                  {item.rejectionReason && (
                    <>
                      <dt className="text-brand-muted">Səbəb</dt>
                      <dd>{item.rejectionReason}</dd>
                    </>
                  )}
                </dl>

                {document?.id === item.id &&
                  (document.isPdf ? (
                    <>
                      <PdfPages blob={document.blob} label={`${item.fullName} — sənəd`} />
                      <a
                        href={document.url}
                        download="sened.pdf"
                        className="mt-2 inline-flex min-h-[40px] items-center text-sm font-semibold text-brand-blue underline"
                      >
                        PDF-i yüklə
                      </a>
                    </>
                  ) : (
                    <img
                      src={document.url}
                      alt={`${item.fullName} — sənəd`}
                      className="mt-3 w-full rounded-xl border border-brand-border"
                    />
                  ))}

                {rejectingId === item.id ? (
                  <div className="mt-4 rounded-xl bg-danger-bg p-4">
                    <div className="mb-3 flex flex-col items-start gap-1.5">
                      {REASONS.map((text) => (
                        <button
                          key={text}
                          type="button"
                          onClick={() => setReason(text)}
                          className="rounded-lg bg-white px-3 py-2 text-left text-[13px] text-brand-slate hover:text-brand-blue"
                        >
                          {text}
                        </button>
                      ))}
                    </div>
                    <Input
                      name={`verification-reason-${item.id}`}
                      label="Səbəb (müəllim bunu görəcək)"
                      value={reason}
                      maxLength={500}
                      onChange={(event) => setReason(event.target.value)}
                    />
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={busyId === item.id || !reason.trim()}
                        onClick={() =>
                          decide(
                            item.id,
                            () => verificationApi.adminReject(item.id, reason.trim()),
                            item.status === 'Approved' ? 'Təsdiq ləğv edildi.' : 'Rədd edildi.',
                          )
                        }
                      >
                        {item.status === 'Approved' ? 'Təsdiqi ləğv et' : 'Rədd et'}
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
                ) : item.status === 'Rejected' ? null : (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-brand-borderLight pt-4">
                    {item.status === 'Pending' && (
                      <>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busyId === item.id}
                          onClick={() => openDocument(item.id)}
                        >
                          Sənədə bax
                        </Button>
                        <Button
                          size="sm"
                          disabled={busyId === item.id}
                          onClick={() =>
                            decide(item.id, () => verificationApi.adminApprove(item.id), 'Müəllim təsdiqləndi.')
                          }
                        >
                          Təsdiq et
                        </Button>
                      </>
                    )}
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={busyId === item.id}
                      onClick={() => {
                        setRejectingId(item.id);
                        setReason('');
                      }}
                    >
                      {item.status === 'Approved' ? 'Təsdiqi ləğv et' : 'Rədd et'}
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
