import { useRef, useState, type ChangeEvent } from 'react';
import { ksqApi } from '../../../../api';
import { apiErrorMessage } from '../../../../hooks/useApiError';
import { downscaleImage } from '../../../../lib/ksq';
import { criteriaSum } from '../../../../lib/ksqAi';
import type { KsqOpenQuestion } from '../../../../types';
import { Button } from '../../../ui/Button';
import { Chip } from '../../../ui/Chip';
import { AI_MAX_IMAGES, QuotaNote, useKsqQuota } from './quota';

interface OpenQuestionEditorProps {
  number: number;
  maxPoints: number;
  standard: string;
  question: KsqOpenQuestion;
  onPoints: (raw: string) => void;
  onStandard: (value: string) => void;
  onQuestion: (patch: Partial<KsqOpenQuestion>) => void;
}

const textareaClass =
  'w-full rounded-xl border border-brand-border bg-white px-3 py-2 text-sm leading-relaxed text-brand-ink placeholder:text-brand-faint focus:border-brand-blue';

/**
 * Açıq sualın maksimum balı, standartı və meyarı. Meyar şəkillə (AI oxuyur) və ya əllə daxil edilir;
 * meyar varsa Yoxla bölməsində AI şagirdin cavabını ona görə ballayır.
 */
export function OpenQuestionEditor({
  number,
  maxPoints,
  standard,
  question,
  onPoints,
  onStandard,
  onQuestion,
}: OpenQuestionEditorProps) {
  const ready = question.meyar.trim().length > 0;
  const [mode, setMode] = useState<'photo' | 'manual'>(ready ? 'manual' : 'photo');
  const [open, setOpen] = useState(!ready);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; warn?: boolean } | null>(null);

  const camera = useRef<HTMLInputElement>(null);
  const { canUse, refresh: refreshQuota } = useKsqQuota();
  const gallery = useRef<HTMLInputElement>(null);

  const total = criteriaSum(question.meyar);
  const showText = mode === 'manual' || ready;

  async function readPhoto(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, AI_MAX_IMAGES);
    event.target.value = '';
    if (!files.length) return;

    setBusy(true);
    setStatus({ text: 'Meyar oxunur…' });
    try {
      const images = await Promise.all(files.map((f) => downscaleImage(f)));
      const result = await ksqApi.aiCriteria(images, number, maxPoints);
      const meyar = String(result.meyar ?? '').trim();
      if (!meyar) {
        setStatus({
          text: `Şəkildə meyar tapılmadı. Daha aydın şəkil çəkin və ya əllə yazın.${result.qeyd ? ' ' + result.qeyd : ''}`,
          warn: true,
        });
        return;
      }
      const patch: Partial<KsqOpenQuestion> = { meyar };
      if (String(result.sual ?? '').trim()) patch.sual = String(result.sual).trim();
      if (String(result.cavab ?? '').trim()) patch.cavab = String(result.cavab).trim();
      onQuestion(patch);
      setMode('manual');
      setStatus({
        text: `AI meyarı şəkildən oxudu. Mətni yoxlayın, sonra "Açarı yadda saxla" basın.${result.qeyd ? ' ' + result.qeyd : ''}`,
      });
    } catch (error) {
      setStatus({ text: apiErrorMessage(error, 'Şəkil oxunmadı, yenidən cəhd edin.'), warn: true });
    } finally {
      setBusy(false);
      refreshQuota();
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-brand-borderLight bg-brand-chipBg/60 p-3">
      <div className="flex flex-wrap items-center gap-2 text-sm text-brand-slate">
        <span className="font-heading font-semibold">Açıq sual {number}</span>
        <span className="text-brand-faint">maks. bal</span>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={100}
          value={maxPoints}
          aria-label={`${number}. sualın maksimum balı`}
          onChange={(e) => onPoints(e.target.value)}
          className="w-16 rounded-lg border border-brand-border bg-white px-2 py-1.5 text-center text-[13px] text-brand-ink focus:border-brand-blue"
        />
        <span className="text-brand-faint">standart</span>
        <input
          type="text"
          maxLength={60}
          value={standard}
          placeholder="st."
          aria-label={`${number}. sualın standartı`}
          onChange={(e) => onStandard(e.target.value)}
          className="w-20 rounded-lg border border-brand-border bg-white px-2 py-1.5 text-center text-[13px] text-brand-ink focus:border-brand-blue"
        />
      </div>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 text-left text-sm text-brand-ink"
      >
        <span aria-hidden className={`transition ${open ? 'rotate-90' : ''}`}>
          ▸
        </span>
        <span>
          Sual {number}: meyar —{' '}
          <span className={ready ? 'font-semibold text-live-text' : 'font-semibold text-paid-text'}>
            {ready ? 'hazırdır, AI yoxlaya bilər' : 'daxil edilməyib'}
          </span>
        </span>
      </button>

      {open && (
        <div className="space-y-3">
          <div className="flex gap-2" role="group" aria-label="Meyarı necə daxil etmək">
            <Chip active={mode === 'photo'} onClick={() => setMode('photo')}>
              Şəkillə
            </Chip>
            <Chip active={mode === 'manual'} onClick={() => setMode('manual')}>
              Əllə yaz
            </Chip>
          </div>

          {mode === 'photo' && (
            <>
              <p className="text-[13px] text-brand-muted">
                Meyar cədvəlinin şəklini çəkin — AI oxuyub aşağıdakı xanalara yazacaq, siz yalnız
                yoxlayırsınız.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => camera.current?.click()} disabled={busy || !canUse('criteria')}>
                  Meyarın şəklini çək
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => gallery.current?.click()}
                  disabled={busy || !canUse('criteria')}
                >
                  Qalereyadan seç
                </Button>
              </div>
              <QuotaNote feature="criteria" />
              <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={readPhoto} />
              <input ref={gallery} type="file" accept="image/*" multiple className="hidden" onChange={readPhoto} />
            </>
          )}

          {status && (
            <p aria-live="polite" className={`text-[13px] ${status.warn ? 'text-paid-text' : 'text-brand-muted'}`}>
              {busy && (
                <span
                  aria-hidden
                  className="mr-1.5 inline-block h-3 w-3 animate-spin rounded-full border-2 border-brand-blue border-t-transparent align-[-2px]"
                />
              )}
              {status.text}
            </p>
          )}

          {showText && (
            <>
              <label className="block">
                <span className="mb-1.5 block font-heading text-[13px] font-semibold text-brand-slate">
                  Meyar — hər bənd və onun balı
                </span>
                <textarea
                  rows={4}
                  maxLength={4000}
                  value={question.meyar}
                  onChange={(e) => onQuestion({ meyar: e.target.value })}
                  placeholder={
                    'məs.\n1) Reaksiya tənliyini düzgün yazır — 6 bal\n2) Maddə miqdarını hesablayır — 8 bal\n3) Kütləni tapır və vahidi yazır — 6 bal'
                  }
                  className={textareaClass}
                />
              </label>
              {ready && total > 0 && Math.abs(total - maxPoints) > 0.01 && (
                <p className="text-[13px] font-medium text-paid-text">
                  Meyardakı balların cəmi {total}, sualın maks. balı isə {maxPoints}. Yoxlayın.
                </p>
              )}
              <label className="block">
                <span className="mb-1.5 block font-heading text-[13px] font-semibold text-brand-slate">
                  Sualın mətni (istəyə görə)
                </span>
                <textarea
                  rows={2}
                  maxLength={4000}
                  value={question.sual}
                  onChange={(e) => onQuestion({ sual: e.target.value })}
                  className={textareaClass}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block font-heading text-[13px] font-semibold text-brand-slate">
                  Düzgün cavab / həll — yalnız müəllim üçün (boş qalsa, AI sualı özü həll edir)
                </span>
                <textarea
                  rows={3}
                  maxLength={6000}
                  value={question.cavab}
                  onChange={(e) => onQuestion({ cavab: e.target.value })}
                  className={textareaClass}
                />
              </label>
            </>
          )}
        </div>
      )}
    </div>
  );
}
