import { blogApi } from '../api';
import type { BlogPost } from '../types';

/** Xəbər ayrıca cədvəl deyil: bu etiketlə saxlanılan blog yazısıdır. */
export const NEWS_TAG = 'Xəbər';

export const isNews = (post: Pick<BlogPost, 'tag'>) => post.tag === NEWS_TAG;

export type BodyBlock = { text: string } | { label: string; url: string };

/** «Kimya proqramı — https://…» sətri düymə olur, qalan sətirlər adi paraqrafdır. */
export function parseLine(line: string): BodyBlock {
  const match = /^(.*?)[\s—–:-]*(https?:\/\/\S+)$/i.exec(line.trim());
  if (!match) return { text: line };
  return { label: match[1].trim() || 'Rəsmi mənbəyə keç', url: match[2] };
}

export const linesOf = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

/** Poster ayrıca sahə deyil: mətnin ilk sətrində «[poster] /uploads/…» kimi saxlanılır. */
const POSTER = /^\[poster\]\s*(\/\S+)$/i;

export function splitPoster(body: string[]): { poster: string | null; lines: string[] } {
  const match = POSTER.exec(body[0] ?? '');
  return match ? { poster: match[1], lines: body.slice(1) } : { poster: null, lines: body };
}

export const withPoster = (poster: string | null, lines: string[]) =>
  poster ? [`[poster] ${poster}`, ...lines] : lines;

/** Siyahı cavabında mətn gəlmir, ona görə kartın posteri xəbərin özündən götürülür (bir dəfə). */
const posters = new Map<string, Promise<string | null>>();

export function newsPoster(id: string): Promise<string | null> {
  let poster = posters.get(id);
  if (!poster) {
    poster = blogApi
      .get(id)
      .then((post) => splitPoster(post.body).poster)
      .catch(() => {
        posters.delete(id);
        return null;
      });
    posters.set(id, poster);
  }
  return poster;
}

export const forgetPoster = (id: string) => posters.delete(id);

/** Posteri sayt üçün kiçildir: eni ən çox 1080px, JPG. Telefonda çəkilən böyük fayl da sığır. */
export async function shrinkPoster(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1080 / bitmap.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d')!;
  // Şəffaf PNG qara fonda çıxmasın.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
  if (!blob) throw new Error('Şəkil oxunmadı.');
  return new File([blob], 'xeber.jpg', { type: 'image/jpeg' });
}
