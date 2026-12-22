import { useEffect, useRef, useState } from 'react';
import { trainingsApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { downscaleImage } from '../../../lib/ksq';
import { Button } from '../../ui/Button';

export interface SyllabusContext {
  name: string;
  description: string;
  format?: string;
  metaLabel?: string;
  durationHours?: number;
  /** Poster faylı (yeni seçilib) və ya serverdəki posterin ünvanı. */
  poster?: File | string | null;
}

interface SyllabusEditorProps {
  name: string;
  /** Hər sətir bir proqram maddəsi. */
  value: string;
  onChange: (value: string) => void;
  getContext: () => SyllabusContext;
  /** Dəyişəndə (məs. yeni poster seçiləndə) proqram avtomatik yaradılır. */
  autoKey?: string | number | null;
}

async function posterBlob(poster: SyllabusContext['poster']): Promise<Blob | null> {
  if (!poster) return null;
  try {
    if (typeof poster === 'string') {
      const response = await fetch(poster, { cache: 'reload' });
      if (!response.ok) return null;
      return await downscaleImage(await response.blob(), 1600);
    }
    return await downscaleImage(poster, 1600);
  } catch {
    // Poster oxunmursa proqram yalnız ad və təsvirə görə yaradılır.
    return null;
  }
}

export const syllabusLines = (value: string) =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

/**
 * Təlimin "Proqram" bölməsi: əllə yazılır və ya AI ad, təsvir və posterə görə təklif edir.
 * Təklif yalnız xanaya yazılır — admin baxıb düzəldir, sonra təlimi saxlayır.
 */
export function SyllabusEditor({ name, value, onChange, getContext, autoKey }: SyllabusEditorProps) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; warn?: boolean } | null>(null);
  const lastAuto = useRef<SyllabusEditorProps['autoKey']>(null);

  async function generate() {
    const context = getContext();
    if (context.name.trim().length < 3 && context.description.trim().length < 10 && !context.poster) {
      setNote({ text: 'Əvvəlcə təlimin adını və təsvirini yazın və ya poster seçin.', warn: true });
      return;
    }

    setBusy(true);
    setNote({ text: 'Proqram təlimin adı, təsviri və posterinə görə hazırlanır…' });
    try {
      const result = await trainingsApi.suggestSyllabus(
        {
          name: context.name.trim(),
          description: context.description.trim(),
          format: context.format,
          metaLabel: context.metaLabel?.trim(),
          durationHours: context.durationHours,
        },
        await posterBlob(context.poster),
      );
      if (!result.items.length) {
        setNote({ text: result.qeyd || 'Proqram çıxarmaq üçün məlumat azdır. Təsviri genişləndirin və ya əllə yazın.', warn: true });
        return;
      }
      onChange(result.items.join('\n'));
      setNote({
        text: `AI ${result.items.length} maddəlik proqram təklif etdi. Yoxlayıb lazım olsa düzəldin, sonra təlimi yadda saxlayın.${
          result.qeyd ? ' ' + result.qeyd : ''
        }`,
      });
    } catch (error) {
      setNote({ text: apiErrorMessage(error, 'Proqram yaradılmadı, yenidən cəhd edin.'), warn: true });
    } finally {
      setBusy(false);
    }
  }

  // Yeni poster seçiləndə (və ya redaktə posterdən sonra açılanda) proqram avtomatik yenilənir.
  useEffect(() => {
    if (autoKey === null || autoKey === undefined || autoKey === lastAuto.current) return;
    lastAuto.current = autoKey;
    void generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoKey]);

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-brand-slate" htmlFor={name}>
        Proqram (hər sətir bir maddə)
      </label>
      <textarea
        id={name}
        name={name}
        rows={5}
        value={value}
        disabled={busy}
        onChange={(event) => onChange(event.target.value)}
        placeholder={'məs.\nTerapevtik psixoloji seans\nKSQ yoxlama alətinin təqdimatı'}
        className="w-full rounded-xl border border-brand-border bg-white px-3 py-2 text-sm text-brand-ink focus:border-brand-blue focus:outline-none disabled:bg-brand-chipBg"
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" size="sm" variant="secondary" onClick={() => void generate()} disabled={busy}>
          {busy ? 'Hazırlanır…' : value.trim() ? 'Proqramı AI ilə yenidən yarat' : 'Proqramı AI ilə yarat'}
        </Button>
        <span className="text-xs text-brand-faint">Boş qalsa, təlim səhifəsində "Proqram" bölməsi göstərilmir.</span>
      </div>
      {note && (
        <p aria-live="polite" className={`text-[13px] ${note.warn ? 'text-paid-text' : 'text-brand-muted'}`}>
          {note.text}
        </p>
      )}
    </div>
  );
}
