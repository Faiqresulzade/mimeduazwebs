import { useRef, useState } from 'react';
import { examsApi } from '../../../../api';
import { fileUrl } from '../../../../api/client';
import { apiErrorMessage } from '../../../../hooks/useApiError';
import { asImageFile } from '../../../../lib/pageCrop';
import { Button } from '../../../ui/Button';
import { ErrorNote } from '../../../ui/ErrorNote';
import type { DraftQuestion } from './draft';
import { PageCropper } from './PageCropper';

const MAX_IMAGE_MB = 5;

interface QuestionImageProps {
  question: DraftQuestion;
  locked: boolean;
  /** Bu dəfə oxunan PDF-in və ya şəkillərin səhifələri; səhifə yenilənəndə itir. */
  pages: Blob[];
  onChange: (patch: Partial<DraftQuestion>) => void;
}

/** Sual siyahısında şəkil: çatmırsa yükləmək və ya səhifədən kəsmək, sistemin kəsdiyini yoxlamaq. */
export function QuestionImage({ question, locked, pages, onChange }: QuestionImageProps) {
  const input = useRef<HTMLInputElement>(null);
  const [cropping, setCropping] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) return setError(`Şəkil ${MAX_IMAGE_MB} MB-dan böyük ola bilməz.`);
    setBusy(true);
    setError(null);
    try {
      const image = await examsApi.uploadImage(file);
      onChange({ image: { path: image.imagePath, url: image.imageUrl }, needsImage: undefined, autoCropped: undefined });
    } catch (err) {
      setError(apiErrorMessage(err, 'Şəkil yüklənmədi.'));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  const { image, needsImage, autoCropped } = question;
  const tools = !locked && (needsImage || autoCropped);
  if (!image && !needsImage) return null;

  return (
    <div className={needsImage ? 'mt-3 rounded-xl border border-dashed border-paid-text bg-paid-bg p-4' : 'mt-2'}>
      {needsImage && (
        <>
          <p className="font-heading text-sm font-bold text-paid-text">Cədvəl və ya qrafiki şəkil kimi yükləyin</p>
          <p className="mt-1 text-[13px] text-brand-slate">
            {pages.length > 0
              ? 'Sistem onun yerini tapmadı. Səhifədən özünüz kəsin və ya hazır şəkli yükləyin.'
              : 'Sistem onu fayldan götürə bilmədi. Ekran şəklini çəkib yükləyin.'}
          </p>
        </>
      )}
      {image && (
        <img
          src={fileUrl(image.url)}
          alt=""
          className={`rounded-lg border border-brand-border bg-white ${autoCropped ? 'max-h-72' : 'max-h-32'}`}
        />
      )}
      {autoCropped && !locked && (
        <p className="mt-2 text-[13px] font-semibold text-brand-slate">Şəkli sistem özü kəsib. Tam düşübmü, baxın.</p>
      )}
      {tools && (
        <div className="mt-3 flex flex-wrap gap-2">
          {pages.length > 0 && (
            <Button size="sm" disabled={busy} onClick={() => setCropping(true)}>
              {image ? 'Yenidən kəs' : 'Səhifədən kəs'}
            </Button>
          )}
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? 'Yüklənir…' : 'Şəkil yüklə'}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => onChange({ needsImage: undefined, autoCropped: undefined })}
          >
            {image ? 'Düzdür' : 'Şəkil lazım deyil'}
          </Button>
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept=".jpg,.jpeg,.png,.webp"
        className="hidden"
        onChange={(event) => upload(event.target.files?.[0])}
      />
      <ErrorNote message={error} />
      {cropping && (
        <PageCropper
          pages={pages}
          onClose={() => setCropping(false)}
          onCrop={(blob) => upload(asImageFile(blob, 'sekil.jpg'))}
        />
      )}
    </div>
  );
}
