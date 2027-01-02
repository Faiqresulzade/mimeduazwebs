import { useEffect, useState } from 'react';
import { certificatesApi } from '../../../api';
import type { SealKind } from '../../../api/certificates';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { Button } from '../../ui/Button';
import { Select } from '../../ui/Select';
import { Textarea } from '../../ui/Textarea';
import type { CertificateSeal, Training, TrainingCertificateText } from '../../../types';

/** Təlim sertifikatının görünüşü: möhür, imza, «nəyə görə» mətni və nümunə. */
export function CertificateDesignPanel({ trainings }: { trainings: Training[] }) {
  const { toast } = useToast();
  const [seal, setSeal] = useState<CertificateSeal | null>(null);
  const [trainingId, setTrainingId] = useState(trainings[0]?.id ?? '');
  const [info, setInfo] = useState<TrainingCertificateText | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    certificatesApi.seal().then(setSeal).catch(() => setSeal(null));
  }, []);

  useEffect(() => {
    if (!trainingId) return;
    let cancelled = false;
    setInfo(null);
    setPreview(null);
    certificatesApi
      .trainingText(trainingId)
      .then((data) => {
        if (cancelled) return;
        setInfo(data);
        setText(data.text ?? data.defaultText);
      })
      .catch((err) => !cancelled && toast(apiErrorMessage(err, 'Mətn yüklənmədi.')));
    return () => {
      cancelled = true;
    };
  }, [trainingId, toast]);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  /** Hazır mətnə toxunulmayıbsa null gedir: təlimin adı dəyişsə sertifikatda da dəyişir. */
  const value = info && text.trim() && text.trim() !== info.defaultText.trim() ? text.trim() : null;

  async function run(key: string, action: () => Promise<void>, fallback: string) {
    setBusy(key);
    try {
      await action();
    } catch (err) {
      toast(apiErrorMessage(err, fallback));
    } finally {
      setBusy(null);
    }
  }

  const upload = (kind: SealKind, file: File) =>
    run(kind, async () => {
      setSeal(await certificatesApi.uploadSeal(kind, file));
      setPreview(null);
      toast(kind === 'stamp' ? 'Möhür yükləndi.' : 'İmza yükləndi.');
    }, 'Şəkil yüklənmədi.');

  const remove = (kind: SealKind) =>
    run(kind, async () => {
      setSeal(await certificatesApi.removeSeal(kind));
      setPreview(null);
    }, 'Silinmədi.');

  const save = () =>
    run('save', async () => {
      const data = await certificatesApi.saveTrainingText(trainingId, value);
      setInfo(data);
      setText(data.text ?? data.defaultText);
      toast('Mətn saxlanıldı.');
    }, 'Mətn saxlanılmadı.');

  const show = () =>
    run('preview', async () => {
      setPreview(URL.createObjectURL(await certificatesApi.preview(trainingId, value)));
    }, 'Nümunə açılmadı.');

  return (
    <div className="card mt-5">
      <h3 className="font-heading text-base font-bold text-brand-navy">Sertifikatın görünüşü</h3>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <SealField label="İmza" ready={seal?.hasSignature} busy={busy === 'signature'}
          onPick={(file) => void upload('signature', file)} onRemove={() => void remove('signature')} />
        <SealField label="Möhür" ready={seal?.hasStamp} busy={busy === 'stamp'}
          onPick={(file) => void upload('stamp', file)} onRemove={() => void remove('stamp')} />
      </div>

      {trainings.length > 0 && (
        <div className="mt-5 grid gap-4">
          <Select name="designTrainingId" label="Təlim" value={trainingId}
            onChange={(event) => setTrainingId(event.target.value)}>
            {trainings.map((training) => (
              <option key={training.id} value={training.id}>{training.name}</option>
            ))}
          </Select>
          <Textarea name="certificateText" label="Sertifikatın mətni" rows={4} maxLength={400}
            value={text} disabled={!info} onChange={(event) => setText(event.target.value)}
            hint="Ad və «təltif edilir» sözü özü yazılır. Sətirləri Enter ilə bölün." />
          {info && !info.hasExam && (
            <p className="rounded-xl bg-brand-chipBg px-4 py-3 text-sm text-brand-slate">
              Bu təlimin yekun imtahanı hələ yoxdur. İmtahanı Təlimlər bölməsində yaradın — sertifikatı yalnız keçən alacaq.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => void save()} disabled={!info || busy !== null}>
              {busy === 'save' ? 'Saxlanılır…' : 'Mətni saxla'}
            </Button>
            <Button type="button" variant="secondary" onClick={() => void show()} disabled={!info || busy !== null}>
              {busy === 'preview' ? 'Açılır…' : 'Nümunəyə bax'}
            </Button>
          </div>
          {preview && (
            <img src={preview} alt="Sertifikat nümunəsi" className="w-full rounded-xl border border-brand-borderLight" />
          )}
        </div>
      )}
    </div>
  );
}

function SealField({ label, ready, busy, onPick, onRemove }: {
  label: string;
  ready?: boolean;
  busy: boolean;
  onPick: (file: File) => void;
  onRemove: () => void;
}) {
  return (
    <div className="rounded-xl border border-brand-borderLight px-4 py-3">
      <p className="font-heading text-sm font-semibold text-brand-navy">
        {label}: <span className="font-normal text-brand-slate">{ready ? 'yüklənib' : 'yoxdur'}</span>
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-4 text-sm">
        <label className="cursor-pointer font-semibold text-brand-blue underline">
          {busy ? 'Gözləyin…' : ready ? 'Dəyiş' : 'PNG yüklə'}
          <input type="file" accept="image/png" className="sr-only" disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) onPick(file);
            }} />
        </label>
        {ready && !busy && (
          <button type="button" className="text-brand-muted underline" onClick={onRemove}>Sil</button>
        )}
      </div>
    </div>
  );
}
