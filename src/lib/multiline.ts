/**
 * Köhnə təsvir sahəsi bir sətirlik idi: yeni sətirlər boşluğa çevrilib (boş sətir → iki boşluq).
 * Yeni sətri olmayan belə mətndə abzasları və emoji ilə başlayan bəndləri bərpa edir;
 * sətirləri olan mətnə toxunmur.
 */
export function restoreLines(text: string): string {
  if (text.includes('\n')) return text;
  return text
    .trim()
    .replace(/ {2,}/g, '\n\n')
    .replace(/([^\n]) (?=\p{Extended_Pictographic}\uFE0F? \S)/gu, '$1\n');
}
