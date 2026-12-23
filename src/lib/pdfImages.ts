/** Uzun tərəf — AI üçün kifayət qədər aydın, artıq token xərcləmir. */
const PAGE_SIDE = 1600;

type Pdf = Awaited<ReturnType<(typeof import('pdfjs-dist/legacy/build/pdf.mjs'))['getDocument']>['promise']>;

async function withPdf<T>(file: Blob, use: (pdf: Pdf) => Promise<T>): Promise<T> {
  const [pdfjs, { default: PdfWorker }, data] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker'),
    file.arrayBuffer(),
  ]);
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
  try {
    return await use(await task.promise);
  } finally {
    void task.destroy().catch(() => undefined);
    worker.destroy();
    port.terminate();
  }
}

/** PDF-in yazısı. Skan edilmiş (şəkil) PDF-də boş və ya çox qısa qayıdır. */
export const pdfToText = (file: Blob): Promise<string> =>
  withPdf(file, async (pdf) => {
    const pages: string[] = [];
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const { items } = await (await pdf.getPage(number)).getTextContent();
      pages.push(items.map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '')).join(''));
    }
    return pages.join('\n\n').trim();
  });

/** PDF-in ilk `max` səhifəsini JPEG şəklə çevirir. Fayl brauzerdən çıxmır, yalnız səhifə şəkilləri göndərilir. */
export const pdfToImages = (
  file: Blob,
  max: number,
  confirmPages: (total: number) => boolean,
  side = PAGE_SIDE,
): Promise<Blob[] | null> =>
  withPdf(file, async (pdf) => {
    if (pdf.numPages > max && !confirmPages(pdf.numPages)) return null;
    const pages: Blob[] = [];
    for (let number = 1; number <= Math.min(pdf.numPages, max); number += 1) {
      const page = await pdf.getPage(number);
      const size = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: side / Math.max(size.width, size.height) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport }).promise;
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
      if (!blob) throw new Error('PDF səhifəsi çevrilmədi.');
      pages.push(blob);
    }
    return pages;
  });
