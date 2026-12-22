import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { examsApi, ksqApi } from '../../../../api';
import { apiErrorMessage } from '../../../../hooks/useApiError';
import { isDocx } from '../../../../lib/docx';
import { ExamDocxError, readExamDocx } from '../../../../lib/examDocx';
import { downscaleImage } from '../../../../lib/ksq';
import { pdfToImages } from '../../../../lib/pdfImages';
import type { AiQuota } from '../../../../types';
import { Button } from '../../../ui/Button';
import { ErrorNote } from '../../../ui/ErrorNote';
import { isUnanswered, openFields, type DraftQuestion } from './draft';

/** Serverdəki AiLimits:MaxExamImportImages ilə eyni. */
export const MAX_PAGES = 8;

export const isPdf = (file: File) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

/** Hazır testi (Word, PDF, şəkil) AI oxuyur, suallar siyahıya düşür — müəllim yoxlayıb saxlayır. */
export function ExamImportCard({ onImport }: { onImport: (questions: Omit<DraftQuestion, 'key'>[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [quota, setQuota] = useState<AiQuota | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string[]>([]);

  const refresh = useCallback(() => {
    // Limit məlumatı gəlməsə düymə açıq qalır — server yenə də yoxlayır.
    ksqApi.quota().then(setQuota).catch(() => undefined);
  }, []);
  useEffect(refresh, [refresh]);

  const mine = quota?.features.find((item) => item.feature === 'examImport');
  const paused = Boolean(quota?.globalPaused);
  const finished = !quota?.unlimited && mine !== undefined && mine.remaining <= 0;

  async function read(files: File[]) {
    const word = files.filter(isDocx);
    const pdf = files.filter(isPdf);
    const photos = files.filter((file) => file.type.startsWith('image/'));
    if (word.length + pdf.length + photos.length < files.length)
      throw new ExamDocxError('Word (.docx), PDF və ya şəkil seçin. Köhnə .doc faylını Word-də .docx kimi saxlayın.');
    if (word.length + pdf.length > 1 || (word.length + pdf.length === 1 && photos.length > 0))
      throw new ExamDocxError('Bir dəfəyə bir Word və ya PDF faylı seçin. Şəkilləri isə birlikdə seçmək olar.');
    if (photos.length > MAX_PAGES) throw new ExamDocxError(`Bir dəfəyə ən çox ${MAX_PAGES} şəkil seçmək olar.`);

    if (word.length) {
      const { default: JSZip } = await import('jszip');
      const zip = await JSZip.loadAsync(word[0]).catch(() => {
        throw new ExamDocxError('Bu, Word (.docx) faylı deyil. Köhnə .doc faylını Word-də .docx kimi saxlayın.');
      });
      const { text, pictures } = await readExamDocx(zip);
      return {
        images: [],
        text,
        picture: async (no: number) => {
          const path = pictures[no];
          const blob = path ? await zip.file(path)?.async('blob') : null;
          return blob ? new File([await downscaleImage(blob, 1200)], `sekil-${no}.jpg`, { type: 'image/jpeg' }) : null;
        },
      };
    }
    const images = pdf.length
      ? await pdfToImages(pdf[0], MAX_PAGES, (total) =>
          window.confirm(`PDF ${total} səhifədir. Yalnız ilk ${MAX_PAGES} səhifə oxunacaq. Davam edilsin?`),
        ).catch(() => {
          throw new ExamDocxError('PDF açılmadı: fayl zədəli və ya şifrəli ola bilər.');
        })
      : await Promise.all(photos.map((file) => downscaleImage(file))).catch(() => {
          throw new ExamDocxError('Şəkil açılmadı. JPG və ya PNG seçin.');
        });
    return images && { images, text: undefined, picture: async () => null };
  }

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;
    setError(null);
    setResult([]);
    setStatus('Fayl hazırlanır…');
    try {
      const source = await read(files);
      if (!source) return;
      setStatus('AI oxuyur. 1–2 dəqiqə çəkə bilər, səhifəni bağlamayın…');
      const data = await examsApi.aiImport(source.images, source.text);

      setStatus('Suallar yerləşdirilir…');
      const questions: Omit<DraftQuestion, 'key'>[] = [];
      for (const item of data.questions) {
        let image: DraftQuestion['image'] = null;
        try {
          const file = item.pictureNo === null ? null : await source.picture(item.pictureNo);
          const uploaded = file && (await examsApi.uploadImage(file));
          if (uploaded) image = { path: uploaded.imagePath, url: uploaded.imageUrl };
        } catch {
          // Şəkil köçmədisə sual «şəkil çatmır» qeydi ilə düşür.
        }
        questions.push({
          questionText: item.questionText,
          options: item.options,
          correctOptionIndex: item.correctOptionIndex ?? -1,
          ...openFields(item),
          image,
          ...(item.hasPicture && !image ? { needsImage: true } : {}),
        });
      }
      onImport(questions);

      const unanswered = questions.filter(isUnanswered).length;
      const noImage = questions.filter((item) => item.needsImage).length;
      setResult(
        [
          `${questions.length} sual aşağıdakı siyahıya əlavə olundu. AI səhv oxuya bilər, hər sualı yoxlayın.`,
          unanswered > 0 && `${unanswered} sualda cavab açarı tapılmadı: düzgün cavabı özünüz işarələyin və ya yazın.`,
          noImage > 0 && `${noImage} sualda şəkil çatmır: «Düzəlt» basıb əlavə edin.`,
          data.skippedOpen > 0 && `${data.skippedOpen} sual götürülmədi: həllini yazmaq tələb olunur, sistem belə cavabı yoxlaya bilmir.`,
          data.note && `AI-ın qeydi: ${data.note}`,
        ].filter((line): line is string => Boolean(line)),
      );
    } catch (err) {
      setError(err instanceof ExamDocxError ? err.message : apiErrorMessage(err, 'Fayl oxunmadı. Yenidən cəhd edin.'));
    } finally {
      setStatus(null);
      refresh();
    }
  }

  return (
    <div className="card space-y-3">
      <h3 className="font-heading text-base font-bold text-brand-navy">Testiniz hazırdır?</h3>
      <p className="text-sm text-brand-muted">
        Word, PDF və ya səhifələrin şəklini seçin. AI qapalı, məsələ, seçim və uyğunluq suallarını özü
        yerləşdirəcək. Cavab açarı ayrı səhifədədirsə, onun şəklini də birlikdə seçin.
      </p>
      <input
        ref={input}
        type="file"
        multiple
        accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*"
        className="hidden"
        onChange={handleFiles}
      />
      <Button disabled={status !== null || paused || finished} onClick={() => input.current?.click()}>
        {status ? 'Oxunur…' : 'Fayl seç'}
      </Button>
      {status && (
        <p role="status" className="text-sm font-semibold text-brand-blue">
          {status}
        </p>
      )}
      {paused ? (
        <p className="text-[13px] font-medium text-paid-text">
          AI {quota?.budgetPaused ? 'gələn ayın 1-nə qədər' : 'sabaha qədər'} dayandırılıb. Sualları əllə yaza bilərsiniz.
        </p>
      ) : finished ? (
        <p className="text-[13px] font-medium text-paid-text">
          Bu ayın limiti bitdi, gələn ayın 1-də yenilənəcək. Sualları əllə yaza bilərsiniz.
        </p>
      ) : (
        mine &&
        !quota?.unlimited && (
          <p className="text-xs text-brand-muted">
            Bu ay qalan oxunuş: {mine.remaining}/{mine.limit}
          </p>
        )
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
