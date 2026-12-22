import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { fileUrl, trainingsApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { safeFileName } from '../../../lib/ksqExport';
import type { Training } from '../../../types';
import { Button } from '../../ui/Button';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';
import { Spinner } from '../../ui/Spinner';
import { useFileDelivery } from '../teacher/ksq/FileDelivery';

/** Posterin üstündəki lövhə. Ölçülər posterin eninə/hündürlüyünə nisbətdədir (0–1), x/y — mərkəz. */
interface Label {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

const NAVY = '#014572';
const GOLD = '#E9B949';
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function drawLabel(context: CanvasRenderingContext2D, label: Label, selected: boolean) {
  const { width: W, height: H } = context.canvas;
  const w = label.width * W;
  const h = label.height * H;
  const x = label.x * W - w / 2;
  const y = label.y * H - h / 2;
  const border = Math.max(2, h * 0.05);

  context.beginPath();
  context.roundRect(x, y, w, h, Math.min(h * 0.28, W * 0.03));
  context.fillStyle = NAVY;
  context.fill();
  context.lineWidth = border;
  context.strokeStyle = GOLD;
  context.stroke();

  // Yazı lövhəyə sığana qədər kiçilir.
  const text = label.text.trim();
  let size = h * 0.5;
  const font = () => `700 ${size}px Inter, Arial, sans-serif`;
  context.font = font();
  const room = w - h * 0.5;
  const measured = context.measureText(text).width;
  if (measured > room) {
    size *= room / measured;
    context.font = font();
  }
  context.fillStyle = '#ffffff';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, x + w / 2, y + h / 2 + size * 0.04);

  if (selected) {
    context.setLineDash([W * 0.012, W * 0.008]);
    context.lineWidth = Math.max(2, W * 0.003);
    context.strokeStyle = '#E11D48';
    context.strokeRect(x - border * 2, y - border * 2, w + border * 4, h + border * 4);
    context.setLineDash([]);
  }
}

/** Posterdəki köhnə tarixin üstünə lövhə qoyur: sürüşdür, ölçüsünü dəyiş, endir və ya saytda əvəz et. */
export function PosterEditor({
  training,
  onSaved,
  onClose,
}: {
  training: Training;
  onSaved: (updated: Training) => void;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const { deliver, panel } = useFileDelivery(toast);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  const [image, setImage] = useState<ImageBitmap | null>(null);
  const [labels, setLabels] = useState<Label[]>([
    { text: training.format === 'Video' ? 'Videoyazını al' : 'Yeni qrup', x: 0.5, y: 0.7, width: 0.5, height: 0.08 },
  ]);
  const [selected, setSelected] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // `reload`: <img>-in keşdə qalan cavabında CORS başlığı yoxdur, ondan oxumaq alınmır.
    fetch(fileUrl(training.posterUrl ?? ''), { cache: 'reload' })
      .then((response) => (response.ok ? response.blob() : Promise.reject(new Error('poster'))))
      .then((blob) => createImageBitmap(blob))
      .then((bitmap) => !cancelled && setImage(bitmap))
      .catch(() => !cancelled && setError('Poster açılmadı. Səhifəni yeniləyin.'));
    return () => {
      cancelled = true;
    };
  }, [training.posterUrl]);

  const draw = useCallback(
    (target: HTMLCanvasElement, showSelection: boolean) => {
      const context = target.getContext('2d');
      if (!context || !image) return;
      context.drawImage(image, 0, 0);
      labels.forEach((label, index) => drawLabel(context, label, showSelection && index === selected));
    },
    [image, labels, selected],
  );

  useEffect(() => {
    if (canvas.current) draw(canvas.current, true);
  }, [draw]);

  const current = labels[selected];
  const change = (patch: Partial<Label>) =>
    setLabels((list) => list.map((label, index) => (index === selected ? { ...label, ...patch } : label)));

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height };
  }

  function startDrag(event: PointerEvent<HTMLCanvasElement>) {
    const { x, y } = point(event);
    let hit = -1;
    labels.forEach((label, index) => {
      if (Math.abs(x - label.x) <= label.width / 2 && Math.abs(y - label.y) <= label.height / 2) hit = index;
    });
    if (hit < 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setSelected(hit);
    drag.current = { dx: x - labels[hit].x, dy: y - labels[hit].y };
  }

  function moveDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (!drag.current) return;
    const { x, y } = point(event);
    change({ x: clamp(x - drag.current.dx, 0, 1), y: clamp(y - drag.current.dy, 0, 1) });
  }

  async function render(): Promise<Blob> {
    const output = document.createElement('canvas');
    output.width = image!.width;
    output.height = image!.height;
    draw(output, false);
    const blob = await new Promise<Blob | null>((resolve) => output.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Poster hazırlanmadı.');
    return blob;
  }

  async function run(action: (blob: Blob) => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action(await render());
    } catch (err) {
      setError(apiErrorMessage(err, 'Poster hazırlanmadı. Yenidən cəhd edin.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 space-y-3 rounded-xl bg-brand-chipBg p-4">
      <p className="text-sm text-brand-slate">
        Lövhəni barmağınızla köhnə tarixin üstünə sürüşdürün, sonra enini və hündürlüyünü tarixi örtənə qədər dəyişin.
      </p>
      {image ? (
        <canvas
          ref={canvas}
          width={image.width}
          height={image.height}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          // Lövhə sürüşəndə səhifə sürüşməsin; səhifəni posterin kənarından sürüşdürmək olur.
          className="mx-auto block w-[88%] max-w-md cursor-move touch-none rounded-lg border border-brand-border"
        />
      ) : (
        !error && <Spinner />
      )}

      {image && current && (
        <>
          <Input
            name={`poster-text-${training.id}`}
            label="Lövhənin yazısı"
            maxLength={60}
            value={current.text}
            onChange={(event) => change({ text: event.target.value })}
          />
          {(
            [
              ['width', 'En', 0.1, 1],
              ['height', 'Hündürlük', 0.03, 0.4],
            ] as const
          ).map(([key, label, min, max]) => (
            <label key={key} className="flex items-center gap-3 text-sm text-brand-slate">
              <span className="w-20 shrink-0">{label}</span>
              <input
                type="range"
                min={min}
                max={max}
                step={0.005}
                value={current[key]}
                onChange={(event) => change({ [key]: Number(event.target.value) })}
                className="h-9 w-full accent-brand-blue"
              />
            </label>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setLabels((list) => [...list, { ...current, y: clamp(current.y - 0.15, 0.05, 0.95) }]);
                setSelected(labels.length);
              }}
            >
              Daha bir lövhə
            </Button>
            {labels.length > 1 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setLabels((list) => list.filter((_, index) => index !== selected));
                  setSelected(0);
                }}
              >
                Seçilmişi sil
              </Button>
            )}
          </div>
        </>
      )}

      <ErrorNote message={error} />
      {panel}
      <div className="flex flex-wrap gap-2 border-t border-brand-borderLight pt-3">
        <Button
          size="sm"
          disabled={busy || !image}
          onClick={() =>
            run(async (blob) => {
              const updated = await trainingsApi.uploadPoster(
                training.id,
                new File([blob], 'poster.png', { type: 'image/png' }),
              );
              toast('Saytdakı poster dəyişdi.');
              onSaved(updated);
            })
          }
        >
          {busy ? 'Gözləyin…' : 'Saytda dəyiş'}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={busy || !image}
          onClick={() => run((blob) => deliver(blob, safeFileName(`${training.name} poster`, '.png'), 'Poster endirildi.'))}
        >
          Posteri endir
        </Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={onClose}>
          Bağla
        </Button>
      </div>
    </div>
  );
}
