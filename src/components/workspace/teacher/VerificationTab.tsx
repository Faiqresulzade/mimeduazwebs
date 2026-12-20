import { useContext, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { verificationApi } from '../../../api';
import { PhonePromptContext } from '../../../context/PhonePromptContext';
import { useAuth } from '../../../hooks/useAuth';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { formatDate } from '../../../lib/format';
import { compressPoster } from '../../../lib/posterImage';
import { TEACHER_DOCUMENT_OPTIONS } from '../../../lib/constants';
import type { TeacherDocumentType, TeacherVerification } from '../../../types';
import { Button } from '../../ui/Button';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { Spinner } from '../../ui/Spinner';
import { SubjectSelect } from '../../ui/SubjectSelect';
import { VerifiedBadge } from '../../ui/VerifiedBadge';
import { BecomeAuthorPrompt } from './BecomeAuthorPrompt';

const MAX_MB = 10;
/** Diplomdakı xırda yazı oxunsun deyə posterdən böyük saxlanılır. */
const DOCUMENT_SIDE = 2200;

export default function VerificationTab() {
  const { user, canPublishResources } = useAuth();
  const { toast } = useToast();
  const askPhone = useContext(PhonePromptContext);
  const fileRef = useRef<HTMLInputElement>(null);

  const [current, setCurrent] = useState<TeacherVerification | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [subject, setSubject] = useState('');
  const [school, setSchool] = useState('');
  const [notWorking, setNotWorking] = useState(false);
  const [documentType, setDocumentType] = useState<TeacherDocumentType>('Diploma');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!canPublishResources) return;
    let cancelled = false;
    verificationApi
      .mine()
      .then((item) => {
        if (cancelled) return;
        setCurrent(item);
        // Rədd edilibsə yalnız səhvi düzəltsin, hər şeyi yenidən yazmasın.
        if (item) {
          setFullName(item.fullName);
          setSubject(item.subject);
          setSchool(item.school ?? '');
          setNotWorking(!item.school);
          setDocumentType(item.documentType);
          setNote(item.note ?? '');
        }
      })
      .catch((err) => !cancelled && setLoadError(apiErrorMessage(err, 'Məlumat yüklənmədi.')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [canPublishResources]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (fullName.trim().split(/\s+/).length < 2) return setError('Ad və soyadınızı tam yazın.');
    if (!subject.trim()) return setError('Fənni seçin.');
    if (!notWorking && !school.trim()) {
      return setError('Məktəbin adını yazın və ya «Hələ işləmirəm» seçin.');
    }
    if (!file) return setError('Sənədin şəklini və ya PDF faylını seçin.');

    if (!user?.phoneNumber && !(await askPhone())) {
      return setError('Video zəng üçün əlaqə nömrəniz lazımdır.');
    }

    setSubmitting(true);
    try {
      const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      const ready = isPdf ? file : await compressPoster(file, DOCUMENT_SIDE);
      if (ready.size > MAX_MB * 1024 * 1024) {
        setError(`Sənəd ${MAX_MB} MB-dan böyük ola bilməz.`);
        return;
      }
      const saved = await verificationApi.submit({
        fullName: fullName.trim(),
        subject: subject.trim(),
        school: notWorking ? '' : school.trim(),
        note: note.trim(),
        documentType,
        file: ready,
      });
      setCurrent(saved);
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
      toast('Sənəd yoxlamaya göndərildi.');
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(apiErrorMessage(err, 'Göndərmə alınmadı.'));
    } finally {
      setSubmitting(false);
    }
  }

  if (!canPublishResources) return <BecomeAuthorPrompt forVerification />;
  if (loading) return <Spinner />;
  if (loadError) return <ErrorNote message={loadError} />;

  return (
    <section>
      <h2 className="font-heading text-xl font-bold text-brand-navy">Müəllim təsdiqi</h2>

      {current?.status === 'Approved' ? (
        <div className="card mt-5">
          <VerifiedBadge />
          <p className="mt-3 text-sm leading-relaxed text-brand-ink">
            Təbrik edirik! Nişan materiallarınızda və profilinizdə adınızın yanında görünür, ödənişli material sata
            bilərsiniz. Təsdiqlənmiş fənniniz: <strong>{current.subjects.join(', ')}</strong>.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-brand-ink">
            {current.videoCheckedAt ? (
              <>
                Bu fənnin{' '}
                <Link to="/qovluqlar" className="font-semibold text-brand-blue underline">
                  müəllim qovluğuna
                </Link>{' '}
                qoşula bilərsiniz.
              </>
            ) : (
              'Müəllim qovluğuna qoşulmaq üçün sizinlə qısa video zəng də edəcəyik. Diplomun əsli yanınızda olsun.'
            )}
          </p>
          <p className="mt-2 text-[13px] text-brand-muted">
            Təsdiq tarixi: {formatDate(current.decidedAt ?? current.createdAt)}
          </p>
        </div>
      ) : current?.status === 'Pending' ? (
        <div className="card mt-5">
          <p className="font-heading font-semibold text-brand-navy">Sənədiniz yoxlanılır</p>
          <p className="mt-2 text-sm leading-relaxed text-brand-ink">
            {formatDate(current.createdAt)} tarixində göndərmisiniz. Sizinlə WhatsApp-da qısa video
            zəng edə bilərik: diplomun əsli yanınızda olsun. Nəticə bu səhifədə görünəcək. Bu müddətdə pulsuz
            material paylaşa bilərsiniz.
          </p>
        </div>
      ) : (
        <>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-brand-muted">
            Bir dəfə doldurulur. Təsdiqdən sonra adınızın yanında «Təsdiqlənmiş müəllim» nişanı görünür, ödənişli
            material sata və öz fənninizin müəllim qovluğuna qoşula bilirsiniz. Qovluq üçün qısa video zəng də olur. Pulsuz material paylaşmaq üçün təsdiq lazım deyil.
          </p>

          {current?.status === 'Rejected' && (
            <div className="mt-4 rounded-xl bg-danger-bg p-4 text-sm text-danger-text">
              <p className="font-semibold">Müraciətiniz təsdiqlənmədi</p>
              <p className="mt-1">Səbəb: {current.rejectionReason}</p>
              <p className="mt-1">Düzəldib yenidən göndərə bilərsiniz.</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="card mt-5 space-y-4">
            <Input
              name="fullName"
              label="Ad və soyad (sənəddəki kimi)"
              value={fullName}
              maxLength={150}
              onChange={(event) => setFullName(event.target.value)}
              autoComplete="name"
            />

            <div>
              <SubjectSelect
                name="verificationSubject"
                label="Fənn (diplomdakı ixtisas)"
                value={subject}
                onChange={setSubject}
              />
              <p className="mt-1.5 text-xs text-brand-faint">
                İkinci ixtisasınız da varsa (məs. Kimya və Biologiya), onu aşağıda qeyddə yazın.
              </p>
            </div>

            <div>
              <Input
                name="school"
                label="İşlədiyiniz məktəb"
                value={notWorking ? '' : school}
                maxLength={200}
                disabled={notWorking}
                onChange={(event) => setSchool(event.target.value)}
                placeholder={notWorking ? 'Hələ işləmirəm' : 'Məs. Bakı şəhəri, 5 nömrəli məktəb'}
                className="disabled:bg-brand-chipBg"
              />
              <label className="mt-2 flex min-h-[44px] items-center gap-3 text-sm text-brand-slate">
                <input
                  type="checkbox"
                  checked={notWorking}
                  onChange={(event) => setNotWorking(event.target.checked)}
                  className="h-4 w-4 accent-brand-blue"
                />
                Hələ işləmirəm
              </label>
            </div>

            <Select
              name="documentType"
              label="Sənəd"
              value={documentType}
              onChange={(event) => setDocumentType(event.target.value as TeacherDocumentType)}
            >
              {TEACHER_DOCUMENT_OPTIONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </Select>

            <div>
              <label
                htmlFor="verificationFile"
                className="mb-1.5 block font-heading text-[13px] font-semibold text-brand-slate"
              >
                Sənədin şəkli və ya PDF
              </label>
              <input
                id="verificationFile"
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                className="w-full rounded-xl border border-brand-border bg-white px-4 py-3 text-sm text-brand-ink file:mr-3 file:rounded-pill file:border-0 file:bg-brand-chipBg file:px-4 file:py-1.5 file:font-heading file:text-[13px] file:font-semibold file:text-brand-blue"
              />
              <p className="mt-1.5 text-xs text-brand-faint">
                Telefonla çəkmək kifayətdir. Ad, soyad və ixtisas aydın oxunsun.
              </p>
            </div>

            <Input
              name="note"
              label="Qeyd (istəyə bağlı)"
              value={note}
              maxLength={300}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Məs. diplomda əvvəlki soyadım: Əliyeva"
            />

            <p className="rounded-xl bg-brand-chipBg p-4 text-[13px] leading-relaxed text-brand-slate">
              <strong>Sənədiniz məxfidir.</strong> Onu saytda heç kim görmür, yalnız mimedu.az administratoru ixtisası
              yoxlamaq üçün baxır. Qərardan sonra sənəd serverdən silinir.
            </p>

            <ErrorNote message={error} />

            <Button type="submit" disabled={submitting}>
              {submitting ? 'Göndərilir…' : 'Yoxlamaya göndər'}
            </Button>
          </form>
        </>
      )}
    </section>
  );
}
