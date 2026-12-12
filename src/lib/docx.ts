import JSZip from 'jszip';

const WNS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

/** Uzun sənəddə əvvəl və son hissə saxlanır — açar adətən sonda olur. */
const MAX_TEXT = 60_000;

export class DocxError extends Error {}

export function isDocx(file: File) {
  return /\.docx$/i.test(file.name) || file.type.includes('wordprocessingml');
}

/**
 * Word (.docx) faylının mətnini çıxarır: abzaslar sətir-sətir, cədvəllər "| xana | xana |" kimi.
 * Fayl brauzerdən çıxmır — serverə yalnız mətn göndərilir.
 */
export async function docxText(file: File): Promise<string> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(file);
  } catch {
    throw new DocxError('Bu, Word (.docx) faylı deyil. Köhnə .doc faylını Word-də .docx kimi saxlayın.');
  }

  const entry = zip.file('word/document.xml');
  if (!entry) throw new DocxError('Bu, Word (.docx) faylı deyil.');

  const doc = new DOMParser().parseFromString(await entry.async('string'), 'application/xml');
  const body = doc.getElementsByTagNameNS(WNS, 'body')[0];
  if (!body) throw new DocxError('Word faylı oxunmadı.');

  const paragraphText = (p: Element) =>
    Array.from(p.getElementsByTagNameNS(WNS, '*'))
      .map((n) => (n.localName === 't' ? n.textContent ?? '' : n.localName === 'tab' || n.localName === 'br' ? ' ' : ''))
      .join('');

  const out: string[] = [];
  const walk = (element: Element) => {
    for (const child of Array.from(element.children)) {
      if (child.localName === 'p') {
        const text = paragraphText(child).replace(/\s+/g, ' ').trim();
        if (text) out.push(text);
      } else if (child.localName === 'tbl') {
        for (const row of Array.from(child.getElementsByTagNameNS(WNS, 'tr'))) {
          const cells = Array.from(row.children)
            .filter((c) => c.localName === 'tc')
            .map((cell) =>
              Array.from(cell.getElementsByTagNameNS(WNS, 'p'))
                .map(paragraphText)
                .join(' ')
                .replace(/\s+/g, ' ')
                .trim(),
            );
          if (cells.some(Boolean)) out.push(`| ${cells.join(' | ')} |`);
        }
      } else if (child.localName === 'sdt') {
        const content = Array.from(child.children).find((c) => c.localName === 'sdtContent');
        if (content) walk(content);
      }
    }
  };
  walk(body);

  const text = out.join('\n');
  return text.length > MAX_TEXT ? `${text.slice(0, 15_000)}\n…\n${text.slice(-45_000)}` : text;
}
