import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { examsApi, ksqApi } from '../../../../api';
import { apiErrorMessage } from '../../../../hooks/useApiError';
import { isDocx } from '../../../../lib/docx';
import { ExamDocxError, readExamDocx } from '../../../../lib/examDocx';
import { downscaleImage } from '../../../../lib/ksq';
import { asImageFile, cropPage, stackImages } from '../../../../lib/pageCrop';
import { pdfToImages } from '../../../../lib/pdfImages';
import { tableToImage } from '../../../../lib/tableImage';
import type { AiQuota, ExamImport } from '../../../../types';
import { Button } from '../../../ui/Button';
import { ErrorNote } from '../../../ui/ErrorNote';
import { DEFAULT_POINTS, isUnanswered, openFields, type DraftQuestion } from './draft';

/** Serverdəki AiLimits:MaxExamImportImages ilə eyni. */
export const MAX_PAGES = 8;
/** Şəkil kəsmək üçün səhifə AI-a gedəndən iri saxlanır. */
const CROP_SIDE = 2600;

export const isPdf = (file: File) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

type ImportedQuestion = ExamImport['questions'][number];

/** Hazır testi (Word, PDF, şəkil) AI oxuyur, suallar siyahıya düşür — müəllim yoxlayıb saxlayır. */
export function ExamImportCard({
  onImport,
  onPages,
}: {
  onImport: (questions: Omit<DraftQuestion, 'key'>[]) => void;
  /** Oxunan səhifələr — müəllim cədvəli və ya qrafiki özü də kəsə bilsin. Word-də boşdur. */
  onPages: (pages: Blob[]) => void;
}) {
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
      const { text, pictures, tables } = await readExamDocx(zip);
      const load = async (no: number) => {
        const path = pictures[no];
        const blob = path ? await zip.file(path)?.async('blob') : null;
        return blob ? downscaleImage(blob, 1200) : null;
      };
      return {
        images: [],
        text,
        pages: [],
        picture: async ({ pictureNo, tableNo }: ImportedQuestion) => {
          const parts = [
            tableNo && tables[tableNo] ? await tableToImage(tables[tableNo], load) : null,
            pictureNo ? await load(pictureNo) : null,
          ];
          // Biri alınmayıbsa, yarımçıq şəkil əvəzinə müəllimdən istənilir.
          if ((tableNo && !parts[0]) || (pictureNo && !parts[1])) return null;
          const ready = parts.filter((part): part is Blob => part !== null);
          return ready.length ? stackImages(ready) : null;
        },
      };
    }
    const pages = pdf.length
      ? await pdfToImages(pdf[0], MAX_PAGES, (total) =>
          window.confirm(`PDF ${total} səhifədir. Yalnız ilk ${MAX_PAGES} səhifə oxunacaq. Davam edilsin?`),
          CROP_SIDE,
        ).catch(() => {
          throw new ExamDocxError('PDF açılmadı: fayl zədəli və ya şifrəli ola bilər.');
        })
      : await Promise.all(photos.map((file) => downscaleImage(file, CROP_SIDE))).catch(() => {
          throw new ExamDocxError('Şəkil açılmadı. JPG və ya PNG seçin.');
        });
    if (!pages) return null;
    return {
      images: await Promise.all(pages.map((page) => downscaleImage(page))),
      text: undefined,
      pages,
      picture: async ({ area }: ImportedQuestion) =>
        area && pages[area.page - 1] ? cropPage(pages[area.page - 1], area, true) : null,
    };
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
      onPages(source.pages);
      const uploads = new Map<string, Promise<DraftQuestion['image']>>();
      const questions: Omit<DraftQuestion, 'key'>[] = [];
      for (const item of data.questions) {
        let image: DraftQuestion['image'] = null;
        try {
          // Bir cədvəl bir neçə suala aid ola bilər — bir dəfə yüklənir.
          const key = JSON.stringify([item.pictureNo, item.tableNo, item.area]);
          if (!uploads.has(key)) {
            uploads.set(
              key,
              source.picture(item).then(async (blob) => {
                if (!blob) return null;
                const name = blob.type === 'image/png' ? 'sekil.png' : 'sekil.jpg';
                const uploaded = await examsApi.uploadImage(asImageFile(blob, name));
                return { path: uploaded.imagePath, url: uploaded.imageUrl };
              }),
            );
          }
          image = await uploads.get(key)!;
        } catch {
          // Şəkil köçmədisə sual «şəkil çatmır» qeydi ilə düşür.
        }
        questions.push({
          questionText: item.questionText,
          options: item.options,
          correctOptionIndex: item.correctOptionIndex ?? -1,
          ...openFields({ ...item, points: item.points ?? DEFAULT_POINTS }),
          passage: item.passage ?? null,
          image,
          ...(image && item.area ? { autoCropped: true } : {}),
          ...(item.hasPicture && !image ? { needsImage: true } : {}),
        });
      }
      onImport(questions);

      const unanswered = questions.filter(isUnanswered).length;
      const written = questions.filter((item) => item.kind === 'Written').length;
      const cropped = questions.filter((item) => item.autoCropped).length;
      const texts = new Set(questions.map((item) => item.passage).filter(Boolean)).size;
      const noImage = questions.filter((item) => item.needsImage).length;
      setResult(
        [
          `${questions.length} sual aşağıdakı siyahıya əlavə olundu. AI səhv oxuya bilər, hər sualı yoxlayın.`,
          unanswered > 0 && `${unanswered} sualda cavab açarı tapılmadı: düzgün cavabı özünüz işarələyin və ya yazın.`,
          written > 0 && `${written} sual yazılı cavablıdır: şagird sözlə yazır, balı siz verirsiniz. Balına baxın.`,
          texts > 0 && `${texts} ortaq mətn tapıldı: şagird onu suallarının üstündə bir dəfə görəcək.`,
          cropped > 0 && `${cropped} sualda cədvəl və ya qrafik səhifədən şəkil kimi kəsildi: tam düşdüyünə baxın.`,
          noImage > 0 && `${noImage} sualda cədvəl və ya qrafik götürülmədi: siyahıda şəklini özünüz yükləyin.`,
          data.skippedOpen > 0 && `${data.skippedOpen} yazılı cavablı sual götürülmədi. Onları əllə əlavə edin.`,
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
        Word, PDF və ya səhifələrin şəklini seçin. AI sualları özü yerləşdirəcək, cədvəl və
        qrafikləri şəkil kimi kəsəcək. Cavab açarı ayrı səhifədədirsə, onun şəklini də birlikdə seçin.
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
