import { useEffect, useMemo, useState } from 'react';
import { trainingsApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { Button } from '../../ui/Button';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';
import { Textarea } from '../../ui/Textarea';
import { DurationFields } from './DurationFields';
import { Select } from '../../ui/Select';
import type { Training, TrainingFormat } from '../../../types';
import { SyllabusEditor, syllabusLines } from './SyllabusEditor';

export const TRAINING_FORMATS: { value: TrainingFormat; label: string }[] = [
  { value: 'Live', label: 'Canlı' },
  { value: 'Online', label: 'Onlayn' },
  { value: 'Video', label: 'Video' },
  { value: 'Hybrid', label: 'Hibrid' },
];

export const POSTER_ACCEPT = 'image/jpeg,image/png,image/webp';
export const POSTER_MAX_MB = 5;

const EMPTY = {
  name: '',
  format: 'Online' as TrainingFormat,
  description: '',
  price: '0',
  durationHours: 0,
  metaLabel: '',
  seatLimit: '',
  startDate: '',
  endDate: '',
  syllabus: '',
  videoUrl: '',
};

/** Yeni təlim: əsas məlumatlar + istəyə bağlı poster. Dərslər sonradan əlavə olunur. */
export function NewTrainingForm({
  onCreated,
  onCancel,
}: {
  onCreated: (training: Training) => void;
  onCancel: () => void;
}) {
  const { toast } = useToast();
  const [form, setForm] = useState(EMPTY);
  const [formKey, setFormKey] = useState(0);
  const [poster, setPoster] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const posterPreview = useMemo(() => (poster ? URL.createObjectURL(poster) : null), [poster]);
  useEffect(() => () => {
    if (posterPreview) URL.revokeObjectURL(posterPreview);
  }, [posterPreview]);

  const set = (key: keyof typeof EMPTY) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  function pickPoster(file: File | undefined) {
    if (file && file.size > POSTER_MAX_MB * 1024 * 1024) {
      setError(`Şəklin ölçüsü ${POSTER_MAX_MB} MB-dan çox ola bilməz.`);
      return;
    }
    setError(null);
    setPoster(file ?? null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (form.name.trim().length < 5) return setError('Təlimin adı ən azı 5 simvol olsun.');
    if (!form.description.trim()) return setError('Təsvir yazın.');
    if (!form.metaLabel || !form.durationHours) return setError('Təlimin neçə gün və gündə neçə saat olduğunu yazın.');
    if (form.format === 'Live' && form.seatLimit.trim() === '') {
      return setError('Canlı təlim üçün yer sayı məcburidir.');
    }

    if (form.endDate && (!form.startDate || form.endDate < form.startDate)) {
      return setError('Bitmə tarixi başlama tarixindən əvvəl ola bilməz.');
    }

    const videoUrl = form.videoUrl.trim();
    if (videoUrl && !/^https?:\/\/\S+$/i.test(videoUrl)) {
      return setError('Video izahın tam linkini yazın (https:// ilə).');
    }

    setSaving(true);
    try {
      let created = await trainingsApi.create({
        name: form.name.trim(),
        format: form.format,
        description: form.description.trim(),
        price: Number(form.price) || 0,
        durationHours: form.durationHours,
        metaLabel: form.metaLabel.trim(),
        seatLimit: form.seatLimit.trim() === '' ? null : Number(form.seatLimit),
        startDate: form.startDate || null,
        endDate: form.endDate || null,
        syllabus: syllabusLines(form.syllabus),
        lessons: videoUrl ? [{ title: 'Video izah', description: '', videoUrl }] : [],
      });

      if (poster) {
        try {
          created = await trainingsApi.uploadPoster(created.id, poster);
        } catch (err) {
          // Təlim yaranıb — poster sonradan da yüklənə bilər.
          toast(apiErrorMessage(err, 'Təlim yaradıldı, amma poster yüklənmədi.'));
        }
      }

      toast('Təlim yaradıldı.');
      onCreated(created);
      setForm(EMPTY);
      setFormKey((current) => current + 1);
      setPoster(null);
    } catch (err) {
      setError(apiErrorMessage(err, 'Təlim yaradılmadı.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="card mt-5 space-y-3">
      <h3 className="font-heading text-lg font-semibold text-brand-navy">Yeni təlim</h3>

      <Input name="new-name" label="Ad" value={form.name} onChange={set('name')} />
      <Textarea
        name="new-description"
        label="Təsvir"
        value={form.description}
        onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
        hint="Yeni sətir üçün Enter basın — saytda da elə görünəcək."
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <Select name="new-format" label="Format" value={form.format} onChange={set('format')}>
          {TRAINING_FORMATS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </Select>
        <Input name="new-price" type="number" min={0} step={0.5} label="Qiymət (₼)" value={form.price} onChange={set('price')} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Input name="new-start" type="date" label="Başlama tarixi" value={form.startDate} onChange={set('startDate')} hint="Ana səhifədə «neçə gün qalıb» buna görə yazılır." />
        <Input name="new-end" type="date" label="Bitmə tarixi" min={form.startDate || undefined} value={form.endDate} onChange={set('endDate')} hint="Bir günlük təlimdə boş qala bilər." />
      </div>

      <DurationFields
        key={formKey}
        name="new"
        metaLabel={form.metaLabel}
        durationHours={form.durationHours}
        startDate={form.startDate}
        endDate={form.endDate}
        onChange={(value) => setForm((current) => ({ ...current, ...value }))}
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          name="new-seats"
          type="number"
          min={1}
          label="Yer sayı"
          value={form.seatLimit}
          onChange={set('seatLimit')}
          hint={form.format === 'Live' ? 'Canlı təlimdə məcburidir.' : 'Boş = limitsiz.'}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {posterPreview && (
          <img
            src={posterPreview}
            alt=""
            className="h-20 w-20 rounded-lg border border-brand-borderLight bg-brand-chipBg object-contain"
          />
        )}
        <label className="inline-flex cursor-pointer items-center rounded-pill border border-brand-border px-3 py-1.5 text-sm font-medium text-brand-navy hover:bg-brand-hoverBg">
          {poster ? 'Posteri dəyiş' : 'Poster seç (istəyə bağlı)'}
          <input
            type="file"
            accept={POSTER_ACCEPT}
            className="sr-only"
            onChange={(event) => {
              pickPoster(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </label>
        <span className="text-xs text-brand-faint">JPG, PNG, WEBP · maks. {POSTER_MAX_MB} MB</span>
      </div>

      <SyllabusEditor
        name="new-syllabus"
        value={form.syllabus}
        onChange={(syllabus) => setForm((current) => ({ ...current, syllabus }))}
        getContext={() => ({
          name: form.name,
          description: form.description,
          format: form.format,
          metaLabel: form.metaLabel,
          durationHours: form.durationHours || undefined,
          poster,
        })}
        // Poster seçiləndə proqram boşdursa avtomatik yaradılır.
        autoKey={
          poster && !form.syllabus.trim() && (form.name.trim() || form.description.trim())
            ? `${poster.name}|${poster.size}|${poster.lastModified}`
            : null
        }
      />

      <Input
        name="new-video"
        type="url"
        label="Video izahın linki (istəyə bağlı)"
        value={form.videoUrl}
        onChange={set('videoUrl')}
        placeholder="https://youtu.be/…"
        hint="Yalnız təlimə yazılanlar görür. Sonra «Videolar» düyməsi ilə başqalarını da əlavə edə bilərsiniz."
      />

      <ErrorNote message={error} />

      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? 'Yaradılır…' : 'Təlimi yarat'}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          İmtina
        </Button>
      </div>
    </form>
  );
}
