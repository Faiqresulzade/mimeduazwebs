import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { cropPage } from '../../../../lib/pageCrop';
import type { ExamImportArea } from '../../../../types';
import { Button } from '../../../ui/Button';
import { Chip } from '../../../ui/Chip';
import { ErrorNote } from '../../../ui/ErrorNote';

interface PageCropperProps {
  pages: Blob[];
  onCrop: (image: Blob) => Promise<void>;
  onClose: () => void;
}

const MIN_SIZE = 15;

/** Yüklənmiş səhifədən cədvəli və ya qrafiki barmaqla (siçanla) çərçivəyə alıb kəsmək. */
export function PageCropper({ pages, onCrop, onClose }: PageCropperProps) {
  const [page, setPage] = useState(0);
  const [url, setUrl] = useState('');
  const [area, setArea] = useState<Omit<ExamImportArea, 'page'> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const next = URL.createObjectURL(pages[page]);
    setUrl(next);
    setArea(null);
    return () => URL.revokeObjectURL(next);
  }, [pages, page]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  function point(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const at = (value: number, size: number) => Math.round(Math.min(1, Math.max(0, value / size)) * 1000);
    return { x: at(event.clientX - box.left, box.width), y: at(event.clientY - box.top, box.height) };
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!start.current) return;
    const { x, y } = point(event);
    setArea({
      x0: Math.min(start.current.x, x),
      y0: Math.min(start.current.y, y),
      x1: Math.max(start.current.x, x),
      y1: Math.max(start.current.y, y),
    });
  }

  const ready = area !== null && area.x1 - area.x0 >= MIN_SIZE && area.y1 - area.y0 >= MIN_SIZE;

  async function crop() {
    if (!area) return;
    setBusy(true);
    setError(null);
    try {
      await onCrop(await cropPage(pages[page], area, false));
      onClose();
    } catch {
      setError('Şəkil kəsilmədi. Yenidən cəhd edin.');
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Səhifədən kəs"
      className="fixed inset-0 z-[60] flex flex-col bg-brand-navy/80 p-3 sm:p-6"
    >
      <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col gap-3 rounded-2xl bg-white p-4">
        <p className="text-sm font-semibold text-brand-navy">
          Cədvəlin və ya qrafikin küncündən basıb çəkin, çərçivəyə alın.
        </p>
        {pages.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {pages.map((_, index) => (
              <Chip key={index} active={index === page} onClick={() => setPage(index)}>
                Səhifə {index + 1}
              </Chip>
            ))}
          </div>
        )}
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl bg-brand-chipBg">
          <div
            className="relative max-h-full cursor-crosshair touch-none select-none"
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              start.current = point(event);
              setArea(null);
            }}
            onPointerMove={move}
            onPointerUp={() => (start.current = null)}
            onPointerCancel={() => (start.current = null)}
          >
            {url && (
              <img
                src={url}
                alt={`Səhifə ${page + 1}`}
                draggable={false}
                className="block w-auto max-w-full"
                style={{ maxHeight: 'calc(100dvh - 250px)' }}
              />
            )}
            {area && (
              <span
                className="pointer-events-none absolute border-2 border-brand-blue bg-brand-blue/15"
                style={{
                  left: `${area.x0 / 10}%`,
                  top: `${area.y0 / 10}%`,
                  width: `${(area.x1 - area.x0) / 10}%`,
                  height: `${(area.y1 - area.y0) / 10}%`,
                }}
              />
            )}
          </div>
        </div>
        <ErrorNote message={error} />
        <div className="flex flex-wrap gap-2">
          <Button disabled={!ready || busy} onClick={crop}>
            {busy ? 'Yerləşdirilir…' : 'Kəs və suala qoy'}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Bağla
          </Button>
        </div>
      </div>
    </div>
  );
}
