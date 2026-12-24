import { ksqApi } from '../../../../api';
import { docxText, isDocx } from '../../../../lib/docx';
import { downscaleImage } from '../../../../lib/ksq';
import { AI_MAX_IMAGES } from './quota';

/** Seçilmiş fayllardan standart oxumaq üçün yararlı olanlar: bütün Word faylları və ilk bir neçə şəkil. */
export function pickStandardFiles(list: FileList | null): File[] {
  const all = Array.from(list ?? []);
  return [...all.filter(isDocx), ...all.filter((f) => f.type.startsWith('image/')).slice(0, AI_MAX_IMAGES)];
}

/** KSQ vərəqindən (şəkil və ya Word) sual nömrəsi → standart kodu. */
export async function readStandardCodes(files: File[]): Promise<Map<number, string>> {
  const images = await Promise.all(files.filter((f) => f.type.startsWith('image/')).map((f) => downscaleImage(f)));
  let text = '';
  for (const doc of files.filter(isDocx)) text += `\n${await docxText(doc)}`;

  const result = await ksqApi.aiStandards(images, text.trim() || undefined);
  const found = new Map<number, string>();
  (Array.isArray(result.suallar) ? result.suallar : []).forEach((x) => {
    const code = String(x?.standart ?? '').trim();
    if (x && Number(x.n) > 0 && code) found.set(Number(x.n), code);
  });
  return found;
}
