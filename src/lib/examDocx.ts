import type JSZip from 'jszip';

/**
 * Word testinin AI üçün mətni. Adi mətndən fərqi: indeks/qüvvət (`_{2}`, `^{5}`), Word düsturları (LaTeX),
 * avtomatik nömrələr (1., A)), rənglə/qalınla işarələnmiş cavab (⟦…⟧), şəkillərin ([ŞƏKİL n]) və cədvəllərin
 * ([CƏDVƏL n]) yeri itmir.
 * Yalnız sətir emalıdır (DOMParser yoxdur) — sayt və tətbiq eyni faylı işlədir.
 */
export interface ExamDocx {
  text: string;
  /** Şəklin nömrəsi → zip-dəki yolu (yalnız PNG/JPEG/WEBP). */
  pictures: Record<number, string>;
  /** Cədvəlin nömrəsi → xanaları; şəkil kimi çəkmək üçün (`tableImage.ts`). */
  tables: Record<number, DocxTable>;
}

export interface DocxTable {
  /** Sütunların Word-dəki eni (nisbi); məlum deyilsə boş. */
  widths: number[];
  rows: DocxCell[][];
}

export interface DocxCell {
  /** Xananın abzasları — `text`-dəki işarələrlə. */
  lines: string[];
  span: number;
  merge?: 'restart' | 'continue';
}

export class ExamDocxError extends Error {}

const MAX_TEXT = 60_000;

interface Node {
  name: string;
  attrs: Record<string, string>;
  children: Node[];
  text: string;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (text: string) =>
  text.replace(/&(#x?[0-9a-f]+|\w+);/gi, (whole, code: string) => {
    if (code[0] !== '#') return ENTITIES[code] ?? whole;
    const value = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : whole;
  });

function parseXml(xml: string): Node {
  const root: Node = { name: '', attrs: {}, children: [], text: '' };
  const stack = [root];
  const tokens = /<[^>]+>|[^<]+/g;
  for (let match = tokens.exec(xml); match; match = tokens.exec(xml)) {
    const token = match[0];
    const top = stack[stack.length - 1];
    if (token[0] !== '<') {
      top.text += decode(token);
    } else if (token[1] === '/') {
      if (stack.length > 1) stack.pop();
    } else if (token[1] !== '?' && token[1] !== '!') {
      const node: Node = { name: /^<([^\s/>]+)/.exec(token)![1], attrs: {}, children: [], text: '' };
      const attrs = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
      for (let a = attrs.exec(token); a; a = attrs.exec(token)) node.attrs[a[1]] = decode(a[2] ?? a[3]);
      top.children.push(node);
      if (!token.endsWith('/>')) stack.push(node);
    }
  }
  return root;
}

const child = (node: Node | undefined, name: string) => node?.children.find((item) => item.name === name);
const val = (node: Node | undefined) => node?.attrs['w:val'] ?? node?.attrs['m:val'];
function findAll(node: Node, name: string, out: Node[] = []): Node[] {
  for (const item of node.children) {
    if (item.name === name) out.push(item);
    findAll(item, name, out);
  }
  return out;
}

/* ---------- Word düsturu (OMML) → LaTeX ---------- */

const NARY: Record<string, string> = { '∑': '\\sum', '∏': '\\prod', '∫': '\\int', '∬': '\\iint', '∮': '\\oint' };
const FUNCTION = /(arcsin|arccos|arcctg|arctg|arctan|sin|cos|tan|cot|ctg|tg|log|lg|ln|lim|max|min)(?![a-z])/g;

function mathText(text: string) {
  return text
    .replace(/[\\{}$%#&_^]/g, (c) => (c === '\\' ? '\\setminus ' : `\\${c}`))
    .replace(FUNCTION, (name) => (/^(arctg|arcctg|tg|ctg)$/.test(name) ? `\\operatorname{${name}}` : `\\${name} `));
}

function math(node: Node | undefined): string {
  if (!node) return '';
  const part = (name: string) => math(child(node, name));
  const all = () => node.children.map(math).join('');
  const props = child(node, `${node.name}Pr`);
  switch (node.name) {
    case 'm:t':
      return mathText(node.text);
    case 'm:f':
      return `\\frac{${part('m:num')}}{${part('m:den')}}`;
    case 'm:rad': {
      const degree = part('m:deg');
      return `\\sqrt${degree ? `[${degree}]` : ''}{${part('m:e')}}`;
    }
    case 'm:sSup':
      return `{${part('m:e')}}^{${part('m:sup')}}`;
    case 'm:sSub':
      return `{${part('m:e')}}_{${part('m:sub')}}`;
    case 'm:sSubSup':
      return `{${part('m:e')}}_{${part('m:sub')}}^{${part('m:sup')}}`;
    case 'm:sPre':
      return `{}_{${part('m:sub')}}^{${part('m:sup')}}{${part('m:e')}}`;
    case 'm:nary': {
      const sub = part('m:sub');
      const sup = part('m:sup');
      const chr = val(child(props, 'm:chr')) ?? '∫';
      return `${NARY[chr] ?? chr}${sub ? `_{${sub}}` : ''}${sup ? `^{${sup}}` : ''} ${part('m:e')}`;
    }
    case 'm:limLow':
      return `${part('m:e')}_{${part('m:lim')}}`;
    case 'm:limUpp':
      return `${part('m:e')}^{${part('m:lim')}}`;
    case 'm:func':
      return `${part('m:fName')} ${part('m:e')}`;
    case 'm:acc': {
      const chr = val(child(props, 'm:chr')) ?? '\u0302';
      const command = chr === '\u20d7' || chr === '→' ? '\\overrightarrow' : chr === '\u0305' || chr === '\u0304' ? '\\overline' : '\\hat';
      return `${command}{${part('m:e')}}`;
    }
    case 'm:bar':
      return `${val(child(props, 'm:pos')) === 'top' ? '\\overline' : '\\underline'}{${part('m:e')}}`;
    case 'm:d': {
      const items = node.children.filter((item) => item.name === 'm:e').map(math);
      const mark = (name: string, fallback: string) => {
        const chr = child(props, name) ? (val(child(props, name)) ?? '') : fallback;
        return chr === '' ? '.' : chr === '{' || chr === '}' ? `\\${chr}` : chr;
      };
      const separator = val(child(props, 'm:sepChr')) ?? '|';
      return `\\left${mark('m:begChr', '(')}${items.join(separator)}\\right${mark('m:endChr', ')')}`;
    }
    case 'm:m':
      return `\\begin{matrix}${node.children
        .filter((item) => item.name === 'm:mr')
        .map((line) => line.children.filter((item) => item.name === 'm:e').map(math).join(' & '))
        .join(' \\\\ ')}\\end{matrix}`;
    case 'm:eqArr':
      return `\\begin{matrix}${node.children.filter((item) => item.name === 'm:e').map(math).join(' \\\\ ')}\\end{matrix}`;
    default:
      return /Pr$/.test(node.name) ? '' : all();
  }
}

/* ---------- Avtomatik nömrələr ---------- */

function numbering(xml: string | null) {
  const root = xml ? parseXml(xml) : null;
  const abstracts = new Map<string, Node>();
  const nums = new Map<string, string>();
  if (root) {
    for (const item of findAll(root, 'w:abstractNum')) abstracts.set(item.attrs['w:abstractNumId'], item);
    for (const item of findAll(root, 'w:num')) nums.set(item.attrs['w:numId'], val(child(item, 'w:abstractNumId')) ?? '');
  }
  const counters = new Map<string, number[]>();

  return (numId: string, level: number): string => {
    const levels = abstracts.get(nums.get(numId) ?? '')?.children.filter((item) => item.name === 'w:lvl') ?? [];
    const definition = (n: number) => levels.find((item) => item.attrs['w:ilvl'] === String(n));
    const own = definition(level);
    const format = val(child(own, 'w:numFmt'));
    if (!own || !format || format === 'bullet' || format === 'none') return '• ';
    const counter = counters.get(numId) ?? [];
    counters.set(numId, counter);
    counter[level] = (counter[level] ?? Number(val(child(own, 'w:start')) ?? 1) - 1) + 1;
    counter.length = level + 1;
    const label = (val(child(own, 'w:lvlText')) ?? '').replace(/%(\d)/g, (_, digit: string) => {
      const at = Number(digit) - 1;
      const number = counter[at] ?? 1;
      const kind = val(child(definition(at), 'w:numFmt'));
      if (kind === 'upperLetter') return String.fromCharCode(64 + number);
      if (kind === 'lowerLetter') return String.fromCharCode(96 + number);
      return String(number);
    });
    return label.trim() ? `${label.trim()} ` : '• ';
  };
}

/* ---------- Sənəd ---------- */

const on = (node: Node | undefined) => Boolean(node) && !/^(0|false|none)$/.test(val(node) ?? '');

export async function readExamDocx(zip: JSZip): Promise<ExamDocx> {
  const read = async (path: string) => (await zip.file(path)?.async('string')) ?? null;
  const xml = await read('word/document.xml');
  if (!xml) throw new ExamDocxError('Bu, Word (.docx) faylı deyil. Köhnə .doc faylını Word-də .docx kimi saxlayın.');

  const targets = new Map<string, string>();
  for (const item of findAll(parseXml((await read('word/_rels/document.xml.rels')) ?? ''), 'Relationship')) {
    const target = item.attrs.Target ?? '';
    targets.set(item.attrs.Id, target[0] === '/' ? target.slice(1) : `word/${target}`);
  }
  const label = numbering(await read('word/numbering.xml'));

  const pictures: Record<number, string> = {};
  const tables: Record<number, DocxTable> = {};
  let tableCount = 0;
  let pictureCount = 0;
  let unreadable = 0;
  const out: string[] = [];

  function picture(id: string | undefined): string {
    const path = targets.get(id ?? '');
    if (!path) return '';
    if (!/\.(png|jpe?g|webp)$/i.test(path)) {
      unreadable += 1;
      return ' [OXUNMAYAN ŞƏKİL] ';
    }
    pictureCount += 1;
    pictures[pictureCount] = path;
    return ` [ŞƏKİL ${pictureCount}] `;
  }

  function run(node: Node): string {
    const props = child(node, 'w:rPr');
    let text = '';
    for (const item of node.children) {
      if (item.name === 'w:t') text += item.text;
      else if (item.name === 'w:tab') text += ' ';
      else if (item.name === 'w:br' || item.name === 'w:cr') text += '\n';
      else if (item.name !== 'w:rPr') text += inline(item);
    }
    if (!text.trim() || /\[(ŞƏKİL|OXUNMAYAN)/.test(text)) return text;
    const align = val(child(props, 'w:vertAlign'));
    if (align === 'superscript') return `^{${text}}`;
    if (align === 'subscript') return `_{${text}}`;
    const color = val(child(props, 'w:color'));
    const fill = child(props, 'w:shd')?.attrs['w:fill'];
    const marked =
      on(child(props, 'w:b')) ||
      on(child(props, 'w:u')) ||
      on(child(props, 'w:highlight')) ||
      Boolean(color && !/^(auto|000000)$/i.test(color)) ||
      Boolean(fill && !/^(auto|ffffff)$/i.test(fill));
    return marked ? `⟦${text}⟧` : text;
  }

  /** Abzasın içindəki hər şey: mətn, düstur, şəkil, yazı qutusu. */
  function inline(node: Node): string {
    switch (node.name) {
      case 'w:r':
        return run(node);
      case 'm:oMath': {
        const latex = node.children.map(math).join('').trim();
        return latex ? ` $${latex}$ ` : '';
      }
      case 'a:blip':
        return picture(node.attrs['r:embed']);
      case 'a:graphicData':
        // Word-ün öz qrafiki, sxemi və ya fiqurlardan yığılmış çertyoju: şəkil faylı yoxdur, çəkmək olmur.
        return /\/(chart|chartex|diagram|wordprocessingGroup|wordprocessingCanvas)$/.test(node.attrs.uri ?? '') &&
          findAll(node, 'a:blip').length === 0
          ? ' [OXUNMAYAN ŞƏKİL] '
          : node.children.map(inline).join('');
      case 'v:imagedata':
        return picture(node.attrs['r:id']);
      case 'mc:AlternateContent':
        return inline(child(node, 'mc:Choice') ?? child(node, 'mc:Fallback') ?? { ...node, name: '', children: [] });
      case 'w:p':
        return ` ${paragraph(node)} `;
      case 'w:del':
      case 'w:pPr':
      case 'w:instrText':
        return '';
      default:
        return node.children.map(inline).join('');
    }
  }

  function paragraph(node: Node): string {
    const list = child(child(node, 'w:pPr'), 'w:numPr');
    const numId = val(child(list, 'w:numId'));
    const text = node.children
      .map(inline)
      .join('')
      .replace(/⟧(\s*)⟦/g, '$1')
      // Word bir indeksi bir neçə hissəyə bölür: ^{2}^{+} → ^{2+}. LaTeX-ə toxunulmur.
      .replace(/\$[^$]*\$|\^\{([^{}]*)\}\^\{|_\{([^{}]*)\}_\{/g, (all, sup?: string, sub?: string) =>
        sup !== undefined ? `^{${sup}` : sub !== undefined ? `_{${sub}` : all,
      )
      .replace(/[^\S\n]+/g, ' ')
      .trim();
    if (!text) return '';
    return (numId && numId !== '0' ? label(numId, Number(val(child(list, 'w:ilvl')) ?? 0)) : '') + text;
  }

  function tableCell(cell: Node): DocxCell {
    const props = child(cell, 'w:tcPr');
    const merge = child(props, 'w:vMerge');
    return {
      lines: findAll(cell, 'w:p').map(paragraph).filter(Boolean),
      span: Math.max(1, Number(val(child(props, 'w:gridSpan'))) || 1),
      ...(merge ? { merge: val(merge) === 'restart' ? 'restart' : 'continue' } : {}),
    };
  }

  function block(node: Node) {
    for (const item of node.children) {
      if (item.name === 'w:p') {
        const text = paragraph(item);
        if (text) out.push(text);
      } else if (item.name === 'w:tbl') {
        const rows = item.children
          .filter((row) => row.name === 'w:tr')
          .map((row) => row.children.filter((cell) => cell.name === 'w:tc').map(tableCell));
        const lines = rows
          .map((cells) => cells.map((cell) => cell.lines.join(' ').replace(/\n/g, ' ')))
          .filter((cells) => cells.some(Boolean))
          .map((cells) => `| ${cells.join(' | ')} |`);
        // Bir xanalı «cədvəl» sadəcə çərçivədir.
        if (rows.length > 1 || (rows[0]?.length ?? 0) > 1) {
          tableCount += 1;
          out.push(`[CƏDVƏL ${tableCount}]`);
          // İç-içə cədvəl düzgün çəkilmir — belə sualda şəkli müəllim əlavə edir.
          if (!findAll(item, 'w:tbl').length) {
            const grid = child(item, 'w:tblGrid');
            tables[tableCount] = {
              widths: (grid?.children ?? []).filter((column) => column.name === 'w:gridCol').map((column) => Number(column.attrs['w:w']) || 0),
              rows,
            };
          }
        }
        out.push(...lines);
      } else if (item.name === 'w:sdt' || item.name === 'w:sdtContent' || item.name === 'w:ins') block(item);
    }
  }
  block(child(child(parseXml(xml), 'w:document'), 'w:body') ?? { name: '', attrs: {}, children: [], text: '' });

  // MathType düsturları mətn deyil, köhnə formatlı şəkildir: AI onları görmür.
  if (unreadable >= 3) {
    throw new ExamDocxError(
      'Bu Word faylındakı düsturlar oxunmayan formatdadır (MathType). Faylı Word-də PDF kimi saxlayıb PDF-i seçin.',
    );
  }
  const text = out.join('\n');
  if (text.length < 20) throw new ExamDocxError('Word faylında mətn tapılmadı. Səhifələrin şəklini və ya PDF-ini seçin.');
  if (text.length > MAX_TEXT) throw new ExamDocxError('Fayl çox uzundur. Testi iki hissəyə bölüb ayrı-ayrı seçin.');
  return { text, pictures, tables };
}
