import { useRef, useState, type FormEvent } from 'react';
import { resourcesApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { Button } from '../../ui/Button';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { SubjectSelect } from '../../ui/SubjectSelect';
import {
  ACCEPTED_UPLOAD_TYPES,
  FILE_RESOURCE_TYPE_OPTIONS,
  GRADES,
  LINK_RESOURCE_TYPE_OPTIONS,
  MAX_UPLOAD_MB,
  RESOURCE_PRICE_MAX,
  RESOURCE_PRICE_MIN,
} from '../../../lib/constants';
import type { FileResourceType, LinkResourceType, ResourceType } from '../../../types';
import { formatPrice } from '../../../lib/format';
import { useAuth } from '../../../hooks/useAuth';
import { useSellerState } from '../../../hooks/useVerification';
import { SellerGate } from './SellerGate';
import { BecomeAuthorPrompt } from './BecomeAuthorPrompt';

export default function UploadTab() {
  const { toast } = useToast();
  const { canPublishResources } = useAuth();
  const sellerState = useSellerState();
  const fileRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState<number | null>(null);
  const [type, setType] = useState<ResourceType>('WorkSheet');
  const [isPaid, setIsPaid] = useState(false);
  const [price, setPrice] = useState(1);
  const [file, setFile] = useState<File | null>(null);
  const [externalUrl, setExternalUrl] = useState('');
  const [forStudents, setForStudents] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Göndəriləndən sonra «Digər» sahəsi də bağlansın.
  const [formKey, setFormKey] = useState(0);

  const isLinkType = type === 'Video' || type === 'ExternalLink';
  // Video və xarici linklər yalnız pulsuzdur (backend 400).
  const canBePaid = !isLinkType;
  const needsVerification = isPaid && canBePaid && sellerState !== 'Approved' && sellerState !== 'loading';
  const maxPrice = RESOURCE_PRICE_MAX[type];

  function reset() {
    setName('');
    setSubject('');
    setFormKey((current) => current + 1);
    setGrade(null);
    setType('WorkSheet');
    setIsPaid(false);
    setPrice(1);
    setFile(null);
    setExternalUrl('');
    setForStudents(false);
    if (fileRef.current) fileRef.current.value = '';
  }

  function changeType(next: ResourceType) {
    setType(next);
    setPrice((current) => Math.min(current, RESOURCE_PRICE_MAX[next]));
    if (next === 'Video' || next === 'ExternalLink') setIsPaid(false);
    // Oyun və linklər adətən şagird üçündür; videonu müəllim özü açır.
    setForStudents(next === 'ExternalLink');
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (needsVerification) {
      setError('Ödənişli satış üçün əvvəlcə müəllim təsdiqindən keçin və ya materialı pulsuz paylaşın.');
      return;
    }
    if (name.trim().length < 5) {
      setError('Resursun adı ən azı 5 simvol olsun.');
      return;
    }
    if (!subject.trim()) {
      setError('Fənni seçin. Siyahıda yoxdursa «Digər» seçib adını yazın.');
      return;
    }
    if (grade === null) {
      setError('Sinfi seçin.');
      return;
    }
    if (isPaid && canBePaid && !(price >= RESOURCE_PRICE_MIN && price <= maxPrice)) {
      setError(
        `Bu tip materialın qiyməti ${formatPrice(RESOURCE_PRICE_MIN)} ilə ${formatPrice(maxPrice)} arasında olmalıdır.`,
      );
      return;
    }

    if (isLinkType) {
      const url = externalUrl.trim();
      if (!/^https?:\/\/.+/i.test(url)) {
        setError('Tam link yazın — http:// və ya https:// ilə başlamalıdır.');
        return;
      }

      setSubmitting(true);
      try {
        await resourcesApi.uploadLink({
          name: name.trim(),
          subject: subject.trim(),
          grade,
          type: type as LinkResourceType,
          externalUrl: url,
          visibleToStudents: forStudents,
        });
        toast('Resurs moderasiyaya göndərildi.');
        reset();
      } catch (err) {
        setError(apiErrorMessage(err, 'Göndərmə alınmadı.'));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!file) {
      setError('Yüklənəcək faylı seçin.');
      return;
    }
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      setError(`Fayl ölçüsü ${MAX_UPLOAD_MB} MB-dan çox ola bilməz.`);
      return;
    }

    setSubmitting(true);
    try {
      await resourcesApi.upload({
        name: name.trim(),
        subject: subject.trim(),
        grade,
        type: type as FileResourceType,
        isPaid,
        price,
        file,
      });
      toast('Resurs moderasiyaya göndərildi.');
      reset();
    } catch (err) {
      setError(apiErrorMessage(err, 'Yükləmə alınmadı.'));
    } finally {
      setSubmitting(false);
    }
  }

  // Şagird hesabı `POST /resources`-dan 403 alır — forma əvəzinə təklif göstərilir.
  if (!canPublishResources) return <BecomeAuthorPrompt />;

  return (
    <section>
      <h2 className="font-heading text-xl font-bold text-brand-navy">Yüklə</h2>
      <p className="mt-1.5 text-sm text-brand-muted">
        Fayl (PDF, DOCX, PPTX — maksimum {MAX_UPLOAD_MB} MB) və ya video/xarici link yükləyin. Material
        moderasiyadan sonra Resurs Bankına düşür.
      </p>

      <form onSubmit={handleSubmit} className="card mt-5 space-y-4">
        <Input
          name="name"
          label="Resursun adı"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Məs. KSQ-2, kimya, 7-ci sinif"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <SubjectSelect key={formKey} name="subject" label="Fənn" value={subject} onChange={setSubject} />

          <Select
            name="grade"
            label="Sinif"
            value={grade ?? ''}
            onChange={(event) => setGrade(Number(event.target.value))}
          >
            <option value="" disabled>
              Sinfi seçin
            </option>
            {GRADES.map((item) => (
              <option key={item} value={item}>
                {item}-ci sinif
              </option>
            ))}
          </Select>
        </div>

        <Select
          name="type"
          label="Tip"
          value={type}
          onChange={(event) => changeType(event.target.value as ResourceType)}
        >
          <optgroup label="Fayl yüklənir">
            {FILE_RESOURCE_TYPE_OPTIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </optgroup>
          <optgroup label="Link saxlanılır">
            {LINK_RESOURCE_TYPE_OPTIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </optgroup>
        </Select>

        {isLinkType ? (
          <Input
            name="externalUrl"
            type="url"
            label={type === 'Video' ? 'Video linki' : 'Material linki'}
            value={externalUrl}
            onChange={(event) => setExternalUrl(event.target.value)}
            placeholder={
              type === 'Video' ? 'https://www.youtube.com/watch?v=...' : 'https://wordwall.net/...'
            }
            hint={
              type === 'Video'
                ? 'YouTube və ya Vimeo linki. Videolar yalnız pulsuz paylaşılır.'
                : 'Wordwall, Canva, Drive və s. Xarici link yalnız pulsuz ola bilər.'
            }
          />
        ) : (
          <div>
            <span className="mb-1.5 block font-heading text-[13px] font-semibold text-brand-slate">Fayl</span>
            <input
              ref={fileRef}
              type="file"
              accept={ACCEPTED_UPLOAD_TYPES}
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="w-full rounded-xl border border-brand-border bg-white px-4 py-3 text-sm text-brand-ink file:mr-3 file:rounded-pill file:border-0 file:bg-brand-chipBg file:px-4 file:py-1.5 file:font-heading file:text-[13px] file:font-semibold file:text-brand-blue"
            />
            {file && (
              <p className="mt-1.5 text-xs text-brand-faint">
                {file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB
              </p>
            )}
          </div>
        )}

        {isLinkType ? (
          <div className="rounded-xl bg-brand-chipBg p-4">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={forStudents}
                onChange={(event) => setForStudents(event.target.checked)}
                className="h-4 w-4 accent-brand-blue"
              />
              <span className="font-heading text-sm font-semibold text-brand-slate">Şagirdlər də görsün</span>
            </label>
            <p className="mt-2 text-xs leading-relaxed text-brand-faint">
              İşarələməsəniz, şagird hesablarında görünməyəcək. Sonradan «Resurslarım» bölməsində dəyişə
              bilərsiniz.
            </p>
          </div>
        ) : (
          <div className="rounded-xl bg-brand-chipBg p-4">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={isPaid}
                onChange={(event) => setIsPaid(event.target.checked)}
                className="h-4 w-4 accent-brand-blue"
              />
              <span className="font-heading text-sm font-semibold text-brand-slate">Ödənişli resurs</span>
            </label>

            {needsVerification && <SellerGate state={sellerState} />}

            {isPaid && canBePaid && !needsVerification && (
              <div className="mt-4">
                <Input
                  name="price"
                  type="number"
                  min={RESOURCE_PRICE_MIN}
                  max={maxPrice}
                  step={0.1}
                  label={`Qiymət (${formatPrice(RESOURCE_PRICE_MIN)} – ${formatPrice(maxPrice)})`}
                  value={price}
                  onChange={(event) => setPrice(Number(event.target.value))}
                  hint={`Hər satışdan sizə ${formatPrice(price * 0.8)} (80%) hesablanır, ondan vergi tutulur. 20% platformaya gedir.`}
                />
              </div>
            )}
          </div>
        )}

        <ErrorNote message={error} />

        <Button type="submit" disabled={submitting}>
          {submitting ? 'Göndərilir…' : 'Göndər'}
        </Button>
      </form>
    </section>
  );
}
