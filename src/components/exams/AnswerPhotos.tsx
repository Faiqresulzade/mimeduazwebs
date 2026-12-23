import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { apiErrorMessage } from '../../hooks/useApiError';
import { downscaleImage } from '../../lib/ksq';

/** Serverdəki ExamService.MaxPhotosPerQuestion ilə eyni. */
const MAX_PHOTOS = 3;

/** Şəklin açıq ünvanı yoxdur — girişi olan sorğu ilə oxunur. */
function Photo({ id, load, label, onOpen }: { id: string; load: (id: string) => Promise<Blob>; label: string; onOpen: (url: string) => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const loader = useRef(load);

  useEffect(() => {
    let cancelled = false;
    let created: string | null = null;
    loader
      .current(id)
      .then((blob) => {
        if (cancelled) return;
        created = URL.createObjectURL(blob);
        setUrl(created);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      if (created) URL.revokeObjectURL(created);
    };
  }, [id]);

  if (!url)
    return (
      <span className="flex h-28 w-24 items-center justify-center rounded-lg border border-brand-border bg-brand-chipBg p-2 text-center text-xs text-brand-muted">
        {failed ? 'Şəkil açılmadı' : 'Açılır…'}
      </span>
    );
  return (
    <button type="button" aria-label={`${label}: böyüt`} onClick={() => onOpen(url)}>
      <img src={url} alt={label} className="h-28 w-auto max-w-[180px] rounded-lg border border-brand-border object-cover" />
    </button>
  );
}

interface AnswerPhotosProps {
  ids: string[];
  load: (id: string) => Promise<Blob>;
  /** Doludursa şagird şəkil əlavə edə və silə bilir. */
  edit?: {
    add: (image: Blob) => Promise<string>;
    remove: (id: string) => Promise<void>;
    onChange: (ids: string[]) => void;
    /** Yüklənmə gedərkən sınaq bitirilməsin. */
    onBusy: (busy: boolean) => void;
    disabled: boolean;
  };
}

/** Yazılı cavabın dəftərdən çəkilmiş şəkilləri. */
export function AnswerPhotos({ ids, load, edit }: AnswerPhotosProps) {
  const input = useRef<HTMLInputElement>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(work: () => Promise<void>, message: string) {
    setBusy(true);
    edit?.onBusy(true);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(apiErrorMessage(err, message));
    } finally {
      setBusy(false);
      edit?.onBusy(false);
    }
  }

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []).slice(0, MAX_PHOTOS - ids.length);
    event.target.value = '';
    if (!edit || files.length === 0) return;
    void run(async () => {
      let next = ids;
      for (const file of files) {
        next = [...next, await edit.add(await downscaleImage(file))];
        edit.onChange(next);
      }
    }, 'Şəkil yüklənmədi. Yenidən cəhd et.');
  }

  if (!edit && ids.length === 0) return null;

  return (
    <div className="mt-3">
      {ids.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {ids.map((id, index) => (
            <li key={id} className="flex flex-col items-center gap-1">
              <Photo id={id} load={load} label={`Cavabın şəkli ${index + 1}`} onOpen={setOpened} />
              {edit && !edit.disabled && (
                <button
                  type="button"
                  disabled={busy}
                  className="min-h-[36px] px-2 text-[13px] font-semibold text-danger-text"
                  onClick={() =>
                    run(async () => {
                      await edit.remove(id);
                      edit.onChange(ids.filter((item) => item !== id));
                    }, 'Şəkil silinmədi.')
                  }
                >
                  Sil
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {edit && ids.length < MAX_PHOTOS && (
        <>
          <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={choose} />
          <button
            type="button"
            disabled={busy || edit.disabled}
            onClick={() => input.current?.click()}
            className="mt-2 min-h-[44px] rounded-full border border-brand-border bg-white px-5 font-heading text-sm font-semibold text-brand-slate hover:bg-brand-hoverBg disabled:opacity-60"
          >
            {busy ? 'Yüklənir…' : ids.length ? 'Daha bir şəkil' : 'Cavabın şəklini yüklə'}
          </button>
        </>
      )}
      {error && <p className="mt-2 text-[13px] font-medium text-danger-text">{error}</p>}
      {opened && (
        <button
          type="button"
          aria-label="Bağla"
          onClick={() => setOpened(null)}
          className="fixed inset-0 z-[70] flex cursor-zoom-out items-center justify-center overflow-auto bg-brand-navy/90 p-3"
        >
          <img src={opened} alt="Cavabın şəkli" className="max-h-full max-w-full object-contain" />
        </button>
      )}
    </div>
  );
}
