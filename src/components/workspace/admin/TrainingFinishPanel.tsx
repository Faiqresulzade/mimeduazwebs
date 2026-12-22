import { useState } from 'react';
import { trainingsApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import type { Training } from '../../../types';
import { Button } from '../../ui/Button';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';

/** Keçirilmiş təlim: təkrar olunacaqsa arxivə, olunmayacaqsa videoyazı kimi satışda qalır. */
export function TrainingFinishPanel({
  training,
  onDone,
  onClose,
}: {
  training: Training;
  onDone: (updated: Training) => void;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const [recording, setRecording] = useState(Boolean(training.isArchived));
  const [videoUrl, setVideoUrl] = useState('');
  const [price, setPrice] = useState(String(training.price));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<Training>, message: string) {
    setBusy(true);
    setError(null);
    try {
      onDone(await action());
      toast(message);
    } catch (err) {
      setError(apiErrorMessage(err, 'Əməliyyat alınmadı.'));
      setBusy(false);
    }
  }

  function publish() {
    const amount = Number(price.replace(',', '.'));
    if (!/^https?:\/\/\S+$/i.test(videoUrl.trim())) return setError('Videoyazının tam linkini yazın (https:// ilə).');
    if (price.trim() === '' || !(amount >= 0)) return setError('Qiyməti yazın (pulsuzdursa 0).');
    void run(
      () => trainingsApi.publishRecording(training.id, videoUrl.trim(), amount),
      'Videoyazı «Təlimlər» bölməsindədir. Əvvəl yazılanlar ona pulsuz baxır.',
    );
  }

  return (
    <div className="mt-4 space-y-3 rounded-xl bg-brand-chipBg p-4">
      {!training.isArchived && (
        <>
          <p className="font-heading text-sm font-semibold text-brand-navy">Bu təlim yenidən keçiriləcək?</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(() => trainingsApi.archive(training.id), 'Təlim arxivə çıxarıldı. Təkrar keçirəndə «Arxivdən qaytar» basın.')
              }
              className="rounded-xl border border-brand-border bg-white px-4 py-3 text-left hover:bg-brand-hoverBg"
            >
              <span className="block font-heading text-sm font-semibold text-brand-navy">Bəli, arxivə çıxar</span>
              <span className="mt-0.5 block text-[13px] text-brand-muted">
                Saytda görünmür. Təkrar keçirəndə qaytarıb yeni tarix yazırsınız.
              </span>
            </button>
            <button
              type="button"
              disabled={busy}
              aria-pressed={recording}
              onClick={() => setRecording(true)}
              className={`rounded-xl border bg-white px-4 py-3 text-left hover:bg-brand-hoverBg ${
                recording ? 'border-brand-blue' : 'border-brand-border'
              }`}
            >
              <span className="block font-heading text-sm font-semibold text-brand-navy">Xeyr, videoyazısı qalsın</span>
              <span className="mt-0.5 block text-[13px] text-brand-muted">
                Müəllimlər videoyazını alıb istədikləri vaxt baxır.
              </span>
            </button>
          </div>
        </>
      )}

      {recording && (
        <>
          <Input
            name={`recording-${training.id}`}
            type="url"
            label="Videoyazının linki"
            value={videoUrl}
            onChange={(event) => setVideoUrl(event.target.value)}
            placeholder="https://drive.google.com/…"
            hint="Drive: videonu «Məhdud» saxlayın, yazılan müəllimlərin Gmail-i sizə bildirişlə gələcək. YouTube: «Siyahıda olmayan» edin."
          />
          <Input
            name={`recording-price-${training.id}`}
            inputMode="decimal"
            label="Videoyazının qiyməti (₼)"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            hint="0 yazsanız, pulsuz olar."
          />
        </>
      )}

      <ErrorNote message={error} />
      <div className="flex flex-wrap gap-2">
        {recording && (
          <Button size="sm" disabled={busy} onClick={publish}>
            {busy ? 'Gözləyin…' : 'Videoyazını yayımla'}
          </Button>
        )}
        <Button size="sm" variant="ghost" disabled={busy} onClick={onClose}>
          İmtina
        </Button>
      </div>
    </div>
  );
}
