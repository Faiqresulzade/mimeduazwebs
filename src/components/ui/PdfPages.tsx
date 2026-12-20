import { useEffect, useRef, useState } from 'react';
import { Spinner } from './Spinner';

const MAX_PAGES = 10;
/** Xırda yazı böyüdüləndə də oxunsun (piksel). */
const PAGE_WIDTH = 1400;

/**
 * PDF-i səhifənin içində şəkil kimi göstərir. iPhone brauzerləri blob PDF-i yeni vərəqdə aça bilmir.
 * Kitabxana yalnız lazım olanda yüklənir. `public/pdfjs` fayl dəsti pdfjs-dist versiyası ilə eyni olmalıdır.
 */
export function PdfPages({ blob, label }: { blob: Blob; label: string }) {
  const holder = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};
    setState('loading');
    holder.current?.replaceChildren();

    (async () => {
      const [pdfjs, { default: PdfWorker }, data] = await Promise.all([
        import('pdfjs-dist/legacy/build/pdf.mjs'),
        import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker'),
        blob.arrayBuffer(),
      ]);
      if (cancelled) return;

      const port = new PdfWorker();
      const worker = pdfjs.PDFWorker.create({ port });
      const task = pdfjs.getDocument({
        data,
        worker,
        // Saytın təhlükəsizlik qaydası (CSP) eval və WebAssembly-yə icazə vermir.
        isEvalSupported: false,
        useWasm: false,
        wasmUrl: `${window.location.origin}/pdfjs/`,
        standardFontDataUrl: `${window.location.origin}/pdfjs/fonts/`,
      });
      cleanup = () => {
        void task.destroy().catch(() => undefined);
        worker.destroy();
        port.terminate();
      };

      const pdf = await task.promise;
      if (cancelled) return;
      setTotal(pdf.numPages);

      for (let number = 1; number <= Math.min(pdf.numPages, MAX_PAGES); number += 1) {
        const page = await pdf.getPage(number);
        const viewport = page.getViewport({ scale: PAGE_WIDTH / page.getViewport({ scale: 1 }).width });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        canvas.className = 'block h-auto w-full rounded-xl border border-brand-border bg-white';
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', `${label}, səhifə ${number}`);
        await page.render({ canvas, viewport }).promise;
        if (cancelled) return;
        holder.current?.append(canvas);
        setState('ready');
      }
    })().catch(() => !cancelled && setState('error'));

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [blob, label]);

  return (
    <div className="mt-3">
      {state === 'loading' && <Spinner />}
      {state === 'error' && (
        <p className="rounded-xl bg-danger-bg p-4 text-sm text-danger-text">
          PDF göstərilmədi: fayl zədəli və ya şifrəli ola bilər. Aşağıdakı düymə ilə yükləyib baxın və ya müəllimdən
          sənədin şəklini istəyin.
        </p>
      )}
      <div ref={holder} className="space-y-3" />
      {total > MAX_PAGES && (
        <p className="mt-2 text-xs text-brand-muted">
          İlk {MAX_PAGES} səhifə göstərilir (cəmi {total}).
        </p>
      )}
    </div>
  );
}
