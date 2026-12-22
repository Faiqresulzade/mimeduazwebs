import { useRef, useState, type ChangeEvent } from 'react';
import { trainingsApi } from '../../../../api';
import { apiErrorMessage } from '../../../../hooks/useApiError';
import { isDocx } from '../../../../lib/docx';
import { ExamDocxError, readExamDocx } from '../../../../lib/examDocx';
import { pdfToImages, pdfToText } from '../../../../lib/pdfImages';
import { Button } from '../../../ui/Button';
import { ErrorNote } from '../../../ui/ErrorNote';
import type { DraftQuestion } from './draft';
import { isPdf, MAX_PAGES } from './ExamImportCard';

/** Serverdəki KsqAiService.MaxTextLength ilə eyni. */
const MAX_TEXT = 80_000;
/** Bundan az yazısı olan PDF skan sayılır və səhifə şəkilləri göndərilir. */
const MIN_PDF_TEXT = 400;

/** Təlimin yekun imtahanı: AI proqramdan və ya materialdan 15 sual yazır, admin yoxlayıb saxlayır. */
export function TrainingExamCard({
  trainingId,
  onImport,
}: {
  trainingId: string;
  onImport: (questions: Omit<DraftQuestion, 'key'>[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string[]>([]);

  async function read(file: File): Promise<{ images: Blob[]; text?: string } | null> {
    let text: string;
    if (isDocx(file)) {
      const { default: JSZip } = await import('jszip');
      const zip = await JSZip.loadAsync(file).catch(() => {
        throw new ExamDocxError('Bu, Word (.docx) faylı deyil. Köhnə .doc faylını Word-də .docx kimi saxlayın.');
      });
      text = (await readExamDocx(zip)).text;
    } else if (isPdf(file)) {
      try {
        text = await pdfToText(file);
        if (text.length < MIN_PDF_TEXT) {
          const images = await pdfToImages(file, MAX_PAGES, (total) =>
            window.confirm(`PDF skan edilib, ${total} səhifədir. Yalnız ilk ${MAX_PAGES} səhifə oxunacaq. Davam edilsin?`),
          );
          return images && { images };
        }
      } catch {
        throw new ExamDocxError('PDF açılmadı: fayl zədəli və ya şifrəli ola bilər.');
      }
    } else {
      throw new ExamDocxError('PDF və ya Word (.docx) faylı seçin.');
    }
    if (text.length > MAX_TEXT) {
      if (!window.confirm('Material çox uzundur, yalnız əvvəli oxunacaq. Davam edilsin?')) return null;
      text = text.slice(0, MAX_TEXT);
    }
    return { images: [], text };
  }

  async function generate(file?: File) {
    setError(null);
    setResult([]);
    try {
      let source: { images: Blob[]; text?: string } | null = { images: [] };
      if (file) {
        setStatus('Material oxunur…');
        source = await read(file);
        if (!source) return;
      }
      setStatus('AI sualları yazır. 1–2 dəqiqə çəkə bilər, səhifəni bağlamayın…');
      const data = await trainingsApi.suggestExam(trainingId, source.images, source.text);
      onImport(
        data.questions.map((item) => ({
          questionText: item.questionText,
          options: item.options,
          correctOptionIndex: item.correctOptionIndex ?? -1,
          image: null,
        })),
      );
      setResult(
        [
          `${data.questions.length} sual aşağıdakı siyahıya əlavə olundu. AI səhv edə bilər: hər sualı və düzgün cavabını yoxlayın.`,
          data.note && `AI-ın qeydi: ${data.note}`,
        ].filter((line): line is string => Boolean(line)),
      );
    } catch (err) {
      setError(err instanceof ExamDocxError ? err.message : apiErrorMessage(err, 'Suallar yaranmadı. Yenidən cəhd edin.'));
    } finally {
      setStatus(null);
    }
  }

  return (
    <div className="card space-y-3">
      <h3 className="font-heading text-base font-bold text-brand-navy">AI 15 sual yazsın</h3>
      <p className="text-sm text-brand-muted">
        Təlimin materialını yükləsəniz, suallar ondan çıxarılır və daha dəqiq olur. Material yoxdursa, suallar təlimin
        proqramına görə yazılır.
      </p>
      <input
        ref={input}
        type="file"
        accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="hidden"
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void generate(file);
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button disabled={status !== null} onClick={() => input.current?.click()}>
          Materialdan (PDF, Word)
        </Button>
        <Button variant="secondary" disabled={status !== null} onClick={() => generate()}>
          Təlim proqramından
        </Button>
      </div>
      {status && (
        <p role="status" className="text-sm font-semibold text-brand-blue">
          {status}
        </p>
      )}
      <ErrorNote message={error} />
      {result.length > 0 && (
        <ul className="space-y-1 rounded-xl bg-brand-chipBg px-4 py-3 text-sm text-brand-slate">
          {result.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
