import { useEffect, useState } from 'react';
import { verificationApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { TEACHER_DOCUMENT_OPTIONS } from '../../../lib/constants';
import { whatsappLink } from '../../../data/social';
import { formatDateTime, formatPhone } from '../../../lib/format';
import type { AdminTeacherVerification } from '../../../types';
import { StatusBadge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { buttonClasses } from '../../ui/buttonStyles';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';
import { PdfPages } from '../../ui/PdfPages';
import { Spinner } from '../../ui/Spinner';
import { SubjectSelect } from '../../ui/SubjectSelect';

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
                  <dt className="text-brand-muted">Nömrə</dt>
                  <dd>{item.phone ? formatPhone(item.phone) : 'yoxdur'}</dd>
                  <dt className="text-brand-muted">Fənn</dt>
                  <dd>{item.subjects.join(', ')}</dd>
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

                {items.some((other) => other.id !== item.id && same(other.fullName, item.fullName)) && (
                  <p className="mt-3 rounded-xl bg-danger-bg p-3 text-[13px] font-medium text-danger-text">
                    Diqqət: bu ad-soyadla başqa hesab da müraciət edib. Eyni diplom iki nəfərə verilə bilər.
                  </p>
                )}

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

                {item.status !== 'Rejected' && (
                  <FolderChecks
                    item={item}
                    onUpdated={(updated) =>
                      setItems((current) => current.map((other) => (other.id === updated.id ? updated : other)))
                    }
                  />
                )}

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

const callChecks = [
  'Üzü göründü, ad-soyadı diplomdakı ilə eynidir',
  'Diplomun əslini kameraya göstərdi (şəkil və ya ekran yox)',
  'mygov tətbiqində öz təhsil məlumatını açıb göstərdi və ya məktəbdə işlədiyini təsdiqlədi',
  'Fənni üzrə bir sualı sərbəst cavablandırdı',
];

/** Müəllim qovluğu üçün: fənlər və video zəng qeydi. Zəng qeyd olunmayınca qovluq açılmır. */
function FolderChecks({
  item,
  onUpdated,
}: {
  item: AdminTeacherVerification;
  onUpdated: (item: AdminTeacherVerification) => void;
}) {
  const { toast } = useToast();
  const [checked, setChecked] = useState<boolean[]>(callChecks.map(() => false));
  const [adding, setAdding] = useState(false);
  const [subject, setSubject] = useState('');
  const [busy, setBusy] = useState(false);
  const extra = item.subjects.slice(1);

  async function run(action: () => Promise<AdminTeacherVerification>, message: string) {
    setBusy(true);
    try {
      onUpdated(await action());
      toast(message);
      setAdding(false);
      setSubject('');
      setChecked(callChecks.map(() => false));
    } catch (err) {
      toast(apiErrorMessage(err, 'Saxlanmadı.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-brand-borderLight p-4">
      <h4 className="font-heading text-[15px] font-semibold text-brand-navy">Müəllim qovluğu üçün video zəng</h4>
      {item.videoCheckedAt ? (
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
          <StatusBadge tone="free">Zəng edilib: {formatDateTime(item.videoCheckedAt)}</StatusBadge>
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => {
              if (window.confirm('Zəng qeydi silinsin? Müəllimin qovluğa girişi bağlanacaq.')) {
                void run(() => verificationApi.adminVideoCheck(item.id, false), 'Zəng qeydi silindi.');
              }
            }}
          >
            Qeydi sil
          </Button>
        </div>
      ) : (
        <>
          <p className="mt-1 text-[13px] text-brand-muted">
            Zəngdə bunları yoxlayıb işarələyin. Qeyd olunmayınca müəllim qovluğu ala bilmir.
          </p>
          <ul className="mt-2">
            {callChecks.map((text, index) => (
              <li key={text}>
                <label className="flex min-h-[44px] items-center gap-3 text-sm text-brand-ink">
                  <input
                    type="checkbox"
                    checked={checked[index]}
                    onChange={(event) =>
                      setChecked((current) => current.map((value, i) => (i === index ? event.target.checked : value)))
                    }
                    className="h-5 w-5 shrink-0 accent-brand-blue"
                  />
                  {text}
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap gap-2">
            {item.phone && (
              <a
                href={whatsappLink(
                  item.phone,
                  `Salam, ${item.fullName}! mimedu.az-dan yazırıq. Müəllim təsdiqi üçün sizinlə qısa video zəng etmək istəyirik. Diplomun əsli yanınızda olsun. Nə vaxt uyğundur?`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses('secondary', 'sm')}
              >
                WhatsApp-da yaz və zəng et
              </a>
            )}
            <Button
              size="sm"
              disabled={busy || checked.includes(false)}
              onClick={() => run(() => verificationApi.adminVideoCheck(item.id, true), 'Video zəng qeyd olundu.')}
            >
              Video zəng edildi
            </Button>
          </div>
        </>
      )}

      <div className="mt-4 border-t border-brand-borderLight pt-3 text-sm">
        {extra.map((name) => (
          <button
            key={name}
            type="button"
            disabled={busy}
            onClick={() =>
              run(() => verificationApi.adminSubjects(item.id, extra.filter((other) => other !== name)), 'Fənn silindi.')
            }
            className="mb-2 mr-2 min-h-[40px] rounded-pill bg-brand-chipBg px-4 font-medium text-brand-navy"
          >
            {name} ✕
          </button>
        ))}
        {adding ? (
          <div className="space-y-3">
            <SubjectSelect name={`extra-${item.id}`} label="Diplomdakı ikinci ixtisas" value={subject} onChange={setSubject} />
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={busy || !subject.trim()}
                onClick={() => run(() => verificationApi.adminSubjects(item.id, [...extra, subject.trim()]), 'Fənn əlavə olundu.')}
              >
                Əlavə et
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>
                İmtina
              </Button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="min-h-[40px] font-semibold text-brand-blue"
            onClick={() => setAdding(true)}
          >
            + İkinci ixtisas əlavə et
          </button>
        )}
      </div>
    </div>
  );
}
