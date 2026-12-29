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
