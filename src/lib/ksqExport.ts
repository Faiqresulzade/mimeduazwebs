import JSZip from 'jszip';
import type { KsqResult, KsqTest } from '../types';
import { isManualResult, sum, variantKey } from './ksq';
import { grade, level, type Analysis, type AnalysisLang, type AnalysisTexts } from './ksqAnalysis';

/** Excel üçün bir şagird: öz testi (silinibsə null) və variant etiketi. */
export interface ExportEntry {
  result: KsqResult;
  test: KsqTest | null;
  group: string;
}

/**
 * KSQ nəticələrinin Excel (.xlsx) və təhlilin Word (.docx) faylı — claude.ai-dəki KSQ artifaktı ilə
 * eyni tərtibat. Fayllar brauzerdə yaradılır, serverə heç nə getmir.
 */

const MIME: Record<string, string> = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

/** iPhone/iPad (iPadOS özünü Mac kimi təqdim edir). */
export function isIOS() {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/** Instagram, Facebook, WhatsApp və s. daxili brauzerləri — orada fayl yükləmə çox vaxt işləmir. */
export function isInAppBrowser() {
  if (typeof navigator === 'undefined') return false;
  return /Instagram|FBAN|FBAV|FB_IAB|WhatsApp|Line\/|TikTok|Snapchat|Telegram/i.test(navigator.userAgent);
}

/** iOS bəzi fayl adlarında Azərbaycan hərflərini sevmir — latın hərfli ad. */
function asciiName(name: string) {
  const map: Record<string, string> = { ə: 'e', Ə: 'E', ı: 'i', İ: 'I', ş: 's', Ş: 'S', ç: 'c', Ç: 'C', ğ: 'g', Ğ: 'G', ö: 'o', Ö: 'O', ü: 'u', Ü: 'U' };
  return name.replace(/[əƏıİşŞçÇğĞöÖüÜ]/g, (c) => map[c] ?? c).replace(/[^A-Za-z0-9._-]/g, '_');
}

function typed(blob: Blob, fileName: string) {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  const type = MIME[ext] ?? (blob.type || 'application/octet-stream');
  return { name: asciiName(fileName), type, blob: blob.type === type ? blob : new Blob([blob], { type }) };
}

export function downloadBlob(blob: Blob, fileName: string) {
  const f = typed(blob, fileName);
  const url = URL.createObjectURL(f.blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = f.name;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  // iOS faylı gec götürür — link tez silinsə, yükləmə alınmır.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function shareFile(blob: Blob, fileName: string): Promise<'done' | 'cancelled' | 'needs-tap' | 'unsupported'> {
  const f = typed(blob, fileName);
  let file: File;
  try {
    file = new File([f.blob], f.name, { type: f.type });
  } catch {
    return Promise.resolve('unsupported');
  }
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (!nav.share || !nav.canShare?.({ files: [file] })) return Promise.resolve('unsupported');
  return nav.share({ files: [file], title: f.name }).then(
    () => 'done' as const,
    (e: unknown) => {
      const n = (e as { name?: string })?.name;
      if (n === 'AbortError') return 'cancelled' as const;
      return 'needs-tap' as const;
    },
  );
}

/**
 * Faylı istifadəçiyə verir. iPhone/iPad-də paylaşma pəncərəsi açılır (oradan "Fayllarda saxla",
 * WhatsApp və s.). iOS fayl hazırlanana qədər toxunuşu "unudursa", 'needs-tap' qaytarır — onda
 * ekranda "Faylı aç" düyməsi göstərilməli və `deliverFileNow` həmin toxunuşda çağırılmalıdır.
 */
export async function deliverFile(blob: Blob, fileName: string): Promise<'done' | 'cancelled' | 'needs-tap'> {
  if (isIOS()) {
    const r = await shareFile(blob, fileName);
    if (r !== 'unsupported') return r;
  }
  downloadBlob(blob, fileName);
  return 'done';
}

/** Düymə toxunuşunun içində, heç nə gözləmədən çağırılır (iOS üçün). */
export function deliverFileNow(blob: Blob, fileName: string): Promise<unknown> {
  if (isIOS()) {
    return shareFile(blob, fileName).then((r) => {
      if (r === 'unsupported' || r === 'needs-tap') downloadBlob(blob, fileName);
    });
  }
  downloadBlob(blob, fileName);
  return Promise.resolve();
}

export function safeFileName(base: string, ext: string) {
  return (
    base
      .replace(/[^\p{L}\p{N} _-]/gu, '')
      .trim()
      .replace(/\s+/g, '_') + ext
  );
}

const xmlEscape = (s: unknown) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

export function colName(n: number) {
  let s = '';
  let x = n + 1;
  while (x > 0) {
    const m = (x - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    x = Math.floor((x - 1) / 26);
  }
  return s;
}

/* ---------------------------------------------------------------- Excel */

export interface Cell {
  v: string | number;
  st: number;
}

/**
 * Nəticələr cədvəli: hər sual üçün "Cav." və "+/−" sütunu, açar sətirləri, sualın balı,
 * şagirdlər (bal, faiz, qiymət) və sonda hər sual üzrə düz cavab verənlərin sayı/faizi.
 */
export async function buildResultsXlsx(entries: ExportEntry[], title: string): Promise<Blob> {
  const rows = entries.map((e) => e.result);
  // Sütunlar əsas (ilk) testə görə; birləşdirilmiş testlərdə sual sayı eynidir.
  const test = entries.find((e) => e.test)?.test ?? null;
  const nc = test ? test.closedPoints.length : Math.max(...rows.map((r) => Math.max(r.cavablar.length, ...r.sehv)));
  const no = test ? test.openPoints.length : Math.max(0, ...rows.map((r) => r.aciq.length));
  /** Hər şagird ÖZ testinin, öz variantının açarı ilə. */
  const keyOf = (e: ExportEntry, i: number) => (e.test ? (variantKey(e.test, e.result.variant)[i] ?? '') : '');
  const maxTotal = test ? sum(test.closedPoints) + sum(test.openPoints) : rows[0]?.max || 100;

  // stillər: 1 başlıq, 2 xana, 3 sola, 4 plus, 5 mənfi, 6 açar, 7 açar adı, 8 qalın rəqəm, 9 başlıq, 10 kiçik kursiv
  const sheet: Cell[][] = [];
  const merges: string[] = [];
  const cell = (r: number, c: number, v: string | number, st: number) => {
    (sheet[r] = sheet[r] ?? [])[c] = { v, st };
  };

  const FIX = 4;
  const qCol = (i: number) => FIX + i * 2;
  const lastQ = FIX + (nc + no) * 2;
  const totC = lastQ;
  const faizC = lastQ + 1;
  const qiyC = lastQ + 2;
  const lastC = qiyC;

  let r = 0;
  cell(r, 0, `${title} · nəticələr`, 9);
  merges.push(`A1:${colName(lastC)}1`);
  r++;

  const h1 = r;
  const h2 = r + 1;
  ['№', 'Şagirdin adı və soyadı', 'Sinif', 'Variant'].forEach((x, c) => {
    cell(h1, c, x, 1);
    cell(h2, c, '', 1);
    merges.push(`${colName(c)}${h1 + 1}:${colName(c)}${h2 + 1}`);
  });
  for (let i = 0; i < nc + no; i++) {
    const c = qCol(i);
    const open = i >= nc;
    // Birləşdirilmiş testlərdə hər testin standartı fərqli ola bilər — hamısı göstərilir.
    const std = [
      ...new Set(
        entries
          .filter((e) => e.test)
          .map((e) => (open ? e.test!.openStandards[i - nc] : e.test!.closedStandards[i]) ?? '')
          .map((x) => x.trim())
          .filter(Boolean),
      ),
    ].join(', ');
    cell(h1, c, `${i + 1}${open ? ' (açıq)' : ''}${std ? '\n' + std : ''}`, 1);
    cell(h1, c + 1, '', 1);
    merges.push(`${colName(c)}${h1 + 1}:${colName(c + 1)}${h1 + 1}`);
    cell(h2, c, open ? 'Bal' : 'Cav.', 1);
    cell(h2, c + 1, '+/−', 1);
  }
  (
    [
      ['Bal', totC],
      ['Faiz', faizC],
      ['Qiymət', qiyC],
    ] as const
  ).forEach(([x, c]) => {
    cell(h1, c, x, 1);
    cell(h2, c, '', 1);
    merges.push(`${colName(c)}${h1 + 1}:${colName(c)}${h2 + 1}`);
  });
  r += 2;

  // Açar sətirləri: hər variant (birləşdirilmiş testlərdə hər test) üçün ayrıca.
  const keyRows = [...new Set(entries.map((e) => e.group))]
    .sort((a, b) => a.localeCompare(b, 'az'))
    .map((label) => entries.find((e) => e.group === label && e.test)!)
    // Hazır nəticələrdə açar yazılmaya bilər — onda boş açar sətri göstərilmir.
    .filter((e) => e && variantKey(e.test!, e.result.variant).some(Boolean));

  keyRows.forEach((sample) => {
    const v = sample.group;
    const t = sample.test!;
    cell(r, 0, '', 7);
    cell(r, 1, `AÇAR — ${v} variantı`, 7);
    cell(r, 2, '', 7);
    cell(r, 3, v, 6);
    for (let i = 0; i < nc + no; i++) {
      const c = qCol(i);
      const open = i >= nc;
      cell(r, c, open ? (t.openPoints[i - nc] ?? '') : keyOf(sample, i), 6);
      cell(r, c + 1, '+', 6);
    }
    cell(r, totC, maxTotal, 6);
    cell(r, faizC, '100%', 6);
    cell(r, qiyC, 5, 6);
    r++;
  });

  if (test) {
    cell(r, 0, '', 7);
    cell(r, 1, 'Sualın balı', 7);
    cell(r, 2, '', 7);
    cell(r, 3, '', 7);
    for (let i = 0; i < nc + no; i++) {
      const c = qCol(i);
      const open = i >= nc;
      cell(r, c, open ? test.openPoints[i - nc] : test.closedPoints[i], 6);
      merges.push(`${colName(c)}${r + 1}:${colName(c + 1)}${r + 1}`);
      cell(r, c + 1, '', 6);
    }
    cell(r, totC, maxTotal, 6);
    cell(r, faizC, '', 6);
    cell(r, qiyC, '', 6);
    r++;
  }

  const plusCount = new Array<number>(nc + no).fill(0);
  entries.forEach((entry, k) => {
    const s = entry.result;
    cell(r, 0, k + 1, 2);
    cell(r, 1, s.ad || 'Adsız şagird', 3);
    cell(r, 2, s.sinif || '', 2);
    cell(r, 3, entry.group || s.variant || '', 2);
    for (let i = 0; i < nc; i++) {
      const a = s.cavablar[i];
      const key = keyOf(entry, i);
      const ok = key && !isManualResult(s) ? Boolean(a) && a === key : !s.sehv.includes(i + 1);
      cell(r, qCol(i), a || '—', 2);
      cell(r, qCol(i) + 1, ok ? '+' : '−', ok ? 4 : 5);
      if (ok) plusCount[i]++;
    }
    for (let j = 0; j < no; j++) {
      const v = s.aciq[j];
      const m = entry.test ? entry.test.openPoints[j] : null;
      const c = qCol(nc + j);
      const num = v === null || v === undefined ? null : Number(v);
      const mark = num === null || num === 0 ? '−' : m !== null && num >= m ? '+' : '±';
      cell(r, c, num === null ? '—' : num, 2);
      cell(r, c + 1, mark, mark === '+' ? 4 : mark === '−' ? 5 : 2);
      if (mark === '+') plusCount[nc + j]++;
    }
    cell(r, totC, s.bal, 8);
    cell(r, faizC, `${s.max ? Math.round((s.bal / s.max) * 100) : 0}%`, 2);
    cell(r, qiyC, grade(s), 8);
    r++;
  });

  cell(r, 0, '', 1);
  cell(r, 1, 'Düz cavab verənlər (+)', 1);
  cell(r, 2, '', 1);
  cell(r, 3, '', 1);
  for (let i = 0; i < nc + no; i++) {
    const c = qCol(i);
    cell(r, c, plusCount[i], 1);
    cell(r, c + 1, `${Math.round((plusCount[i] / rows.length) * 100)}%`, 1);
  }
  const avg = rows.reduce((a, b) => a + b.bal, 0) / rows.length;
  cell(r, totC, Math.round(avg * 10) / 10, 1);
  cell(r, faizC, '', 1);
  cell(r, qiyC, '', 1);
  r++;
  cell(
    r + 1,
    1,
    '"+" — düz cavab, "−" — səhv və ya cavabsız, "±" — açıq sualda qismən bal. Alt sətirdə hər sual üzrə düz cavab verənlərin sayı və faizi.',
    10,
  );

  const cols = [
    '<col min="1" max="1" width="4" customWidth="1"/>',
    '<col min="2" max="2" width="26" customWidth="1"/>',
    '<col min="3" max="4" width="7" customWidth="1"/>',
    `<col min="5" max="${lastQ}" width="5.6" customWidth="1"/>`,
    `<col min="${totC + 1}" max="${lastC + 1}" width="7" customWidth="1"/>`,
  ].join('');

  return packSheet({ sheet, merges, cols, xSplit: 2, ySplit: h2 + 1, tallRow: h1 });
}

interface SheetInput {
  sheet: Cell[][];
  merges: string[];
  /** `<col …/>` elementləri. */
  cols: string;
  /** Dondurulan sütun və sətir sayı. */
  xSplit: number;
  ySplit: number;
  tallRow?: number;
}

/** Hazır xanalardan .xlsx (stillər: 1 başlıq, 2 xana, 3 sola, 4 düz, 5 səhv, 6–7 açar, 8 qalın, 9 ad, 10 qeyd). */
export function packSheet({ sheet, merges, cols, xSplit, ySplit, tallRow }: SheetInput): Promise<Blob> {
  const rowsXml = sheet
    .map((row, ri) =>
      !row
        ? ''
        : `<row r="${ri + 1}"${ri === tallRow ? ' ht="32" customHeight="1"' : ''}>${row
            .map((cl, ci) => {
              if (!cl) return '';
              const ref = colName(ci) + (ri + 1);
              if (typeof cl.v === 'number') return `<c r="${ref}" s="${cl.st}"><v>${cl.v}</v></c>`;
              return `<c r="${ref}" s="${cl.st}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(cl.v)}</t></is></c>`;
            })
            .join('')}</row>`,
    )
    .join('');

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0"><pane xSplit="${xSplit}" ySplit="${ySplit}" topLeftCell="${colName(xSplit)}${ySplit + 1}" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${rowsXml}</sheetData>${merges.length ? `<mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}<pageSetup orientation="landscape" paperSize="9" fitToWidth="1" fitToHeight="0"/></worksheet>`;

  const bd =
    '<border><left style="thin"><color rgb="FF808080"/></left><right style="thin"><color rgb="FF808080"/></right><top style="thin"><color rgb="FF808080"/></top><bottom style="thin"><color rgb="FF808080"/></bottom><diagonal/></border>';
  const fill = (c: string) =>
    `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`;
  const C = 'alignment horizontal="center" vertical="center" wrapText="1"';
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="6"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF006100"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF9C0006"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font><font><i/><sz val="9"/><color rgb="FF595959"/><name val="Calibri"/></font></fonts>
<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill('E7E6E6')}${fill('C6EFCE')}${fill('FFC7CE')}${fill('FFF2CC')}</fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>${bd}</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="11">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><${C}/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><${C}/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><${C}/></xf>
<xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><${C}/></xf>
<xf numFmtId="0" fontId="1" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><${C}/></xf>
<xf numFmtId="0" fontId="1" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><${C}/></xf>
<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1"/>
</cellXfs></styleSheet>`;

  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
  );
  zip.file(
    '_rels/.rels',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  );
  zip.file(
    'xl/workbook.xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Nəticələr" sheetId="1" r:id="rId1"/></sheets></workbook>',
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
  );
  zip.file('xl/worksheets/sheet1.xml', sheetXml);
  zip.file('xl/styles.xml', styles);

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

/* ---------------------------------------------------------------- Word (təhlil) */

const WNS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

interface RunOptions {
  b?: boolean;
  i?: boolean;
  sz?: number;
  center?: boolean;
  before?: number;
  after?: number;
}

function wr(text: string, o: RunOptions = {}) {
  return `<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>${o.b ? '<w:b/>' : ''}${o.i ? '<w:i/>' : ''}<w:sz w:val="${o.sz ?? 22}"/></w:rPr><w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r>`;
}

export function wp(text: unknown, o: RunOptions = {}) {
  const lines = String(text ?? '').split('\n');
  return `<w:p><w:pPr>${o.center ? '<w:jc w:val="center"/>' : ''}<w:spacing w:before="${o.before ?? 0}" w:after="${o.after ?? 60}"/></w:pPr>${lines
    .map((l, i) => (i ? '<w:r><w:br/></w:r>' : '') + wr(l, o))
    .join('')}</w:p>`;
}

type WCell = string | number | { t: string | number; b?: boolean; c?: boolean };

export function wtable(rows: WCell[][], widths: number[], o: { head?: boolean; sz?: number } = {}) {
  const b =
    '<w:top w:val="single" w:sz="4" w:color="000000"/><w:left w:val="single" w:sz="4" w:color="000000"/><w:bottom w:val="single" w:sz="4" w:color="000000"/><w:right w:val="single" w:sz="4" w:color="000000"/><w:insideH w:val="single" w:sz="4" w:color="000000"/><w:insideV w:val="single" w:sz="4" w:color="000000"/>';
  return `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a, c) => a + c, 0)}" w:type="dxa"/><w:tblBorders>${b}</w:tblBorders><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths
    .map((w) => `<w:gridCol w:w="${w}"/>`)
    .join('')}</w:tblGrid>${rows
    .map(
      (row, ri) =>
        `<w:tr>${row
          .map((c, ci) => {
            const cellValue = c !== null && typeof c === 'object' ? c : { t: c };
            const head = (o.head !== false && ri === 0) || Boolean(cellValue.b);
            return `<w:tc><w:tcPr><w:tcW w:w="${widths[ci]}" w:type="dxa"/>${
              ri === 0 && o.head !== false ? '<w:shd w:val="clear" w:color="auto" w:fill="E7E6E6"/>' : ''
            }</w:tcPr>${wp(cellValue.t, { b: head, after: 0, sz: o.sz ?? 20, center: cellValue.c })}</w:tc>`;
          })
          .join('')}</w:tr>`,
    )
    .join('')}</w:tbl>${wp('', { after: 60 })}`;
}

const SUBJECT_RU: Record<string, string> = {
  kimya: 'Химия',
  təbiət: 'Естествознание',
  biologiya: 'Биология',
  fizika: 'Физика',
  informatika: 'Информатика',
  riyaziyyat: 'Математика',
  coğrafiya: 'География',
};

export interface AnalysisDocInput {
  lang: AnalysisLang;
  analysis: Analysis;
  texts: AnalysisTexts;
  testName: string;
  sinif: string;
  school: string;
  teacher: string;
  fenn: string;
  ksqNo: string;
  date: string;
  /** Sinifdə ümumi şagird sayı (bilinmirsə null). */
  size: number | null;
  absent: number | null;
}

/** Hazır mətn və cədvəllərdən .docx (A4). */
export function packDocx(body: string): Promise<Blob> {
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="${WNS}"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="1134" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`;

  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  zip.file(
    '_rels/.rels',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  zip.file('word/document.xml', doc);

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

/** KSQ təhlili sənədi (Azərbaycan və ya rus dilində), A4, Times New Roman. */
export async function buildAnalysisDocx(input: AnalysisDocInput): Promise<{ blob: Blob; fileName: string }> {
  const { analysis: A, texts: T, lang } = input;
  const RU = lang === 'ru';
  const W = RU
    ? {
        title: 'АНАЛИЗ МАЛОГО СУММАТИВНОГО ОЦЕНИВАНИЯ',
        school: 'Школа: ',
        cls: 'Класс: ',
        ksq: 'МСО № ',
        fenn: 'Предмет: ',
        date: 'Дата: ',
        teacher: 'Учитель: ',
        h1: '1. ОБЩИЕ СВЕДЕНИЯ И РЕЗУЛЬТАТЫ',
        intro: (c: string, sz: string | number, n: number, q: number) =>
          `В ходе анализа установлено, что из ${sz} учащихся ${c} класса в малом суммативном оценивании приняли участие ${n}. Оценивание состояло из ${q} заданий.`,
        t1h: ['Показатель', 'Кол-во учащихся', 'Показатель', 'Результат'],
        part: 'Приняли участие',
        abs: 'Не приняли участие',
        avg: 'Средний балл по классу',
        mens: 'Процент усвоения (успеваемости)',
        band: (a: number, b: number) => `Набрали ${a}–${b} баллов`,
        right: ['Процент качества (4 и 5)', 'Наивысший результат', 'Наименьший результат', 'Шкала оценивания'],
        scale: (m: number) => `${m}-балльная`,
        h2: '2. РАСПРЕДЕЛЕНИЕ УЧАЩИХСЯ ПО КОЛИЧЕСТВУ ПРАВИЛЬНЫХ ОТВЕТОВ',
        t2h: ['Количество правильных ответов', 'Количество учащихся', 'Примечание'],
        qrange: (a: number, b: number) => `${a}–${b} заданий`,
        h3: '3. АНАЛИЗ РЕЗУЛЬТАТОВ ПО ЗАДАНИЯМ',
        note3:
          'По каждому заданию указано количество правильных, неправильных ответов и заданий без ответа. Сумма столбцов равна числу участников.',
        t3h: ['№ задания', 'Стандарт', 'Правильный ответ', 'Неправильный ответ', 'Без ответа', 'Процент успешности'],
        open: ' (откр.)',
        h4: '4. АНАЛИЗ ПО СТАНДАРТАМ (НАВЫКАМ)',
        t4h: ['Проверяемый стандарт', 'Задания', 'Уровень усвоения', 'Примечание'],
        h5: '5. ВЫВОДЫ И ДАЛЬНЕЙШАЯ РАБОТА',
        sub: [
          'Стандарты, лучше усвоенные учащимися:',
          'Стандарты, вызвавшие затруднения, и типичные ошибки:',
          'Задания / навыки, требующие дополнительной работы:',
          'Работа с учащимися, испытывающими затруднения, и дальнейшие шаги:',
        ],
        sign: 'Учитель: ',
        signR: 'Подпись: ',
        file: 'MSO_analiz',
      }
    : {
        title: 'KİÇİK SUMMATİV QİYMƏTLƏNDİRMƏNİN TƏHLİLİ',
        school: 'Məktəb: ',
        cls: 'Sinif: ',
        ksq: 'KSQ № ',
        fenn: 'Fənn: ',
        date: 'Tarix: ',
        teacher: 'Müəllim: ',
        h1: '1. ÜMUMİ MƏLUMAT VƏ NƏTİCƏLƏR',
        intro: (c: string, sz: string | number, n: number, q: number) =>
          `Təhlil zamanı müəyyən edilmişdir ki, ${c} sinfində ${sz} şagirddən ${n} nəfəri kiçik summativ qiymətləndirmədə iştirak etmişdir. Qiymətləndirmə ${q} sualdan ibarət olmuşdur.`,
        t1h: ['Göstərici', 'Şagird sayı', 'Göstərici', 'Nəticə'],
        part: 'İştirak edən şagirdlər',
        abs: 'İştirak etməyən şagirdlər',
        avg: 'Sinif üzrə orta bal',
        mens: 'Mənimsəmə faizi (Müvəffəqiyyət faizi)',
        band: (a: number, b: number) => `${a}–${b} bal toplayanlar`,
        right: ['Keyfiyyət faizi (4 və 5)', 'Ən yüksək nəticə', 'Ən aşağı nəticə', 'Qiymətləndirmə şkalası'],
        scale: (m: number) => `${m} ballıq`,
        h2: '2. DÜZGÜN CAVABLANDIRILAN SUALLARIN SAYINA GÖRƏ ŞAGİRDLƏRİN PAYLANMASI',
        t2h: ['Düzgün cavabların sayı', 'Şagirdlərin sayı', 'Qeyd'],
        qrange: (a: number, b: number) => `${a}–${b} sual`,
        h3: '3. SUALLAR ÜZRƏ NƏTİCƏLƏRİN TƏHLİLİ',
        note3:
          'Hər sual üzrə düzgün, səhv və cavabsız cavabların sayı qeyd edilir. Sütunların cəmi iştirak edən şagirdlərin sayına bərabərdir.',
        t3h: ['Sual №', 'Standart', 'Düzgün cavab', 'Səhv cavab', 'Cavabsız', 'Uğur faizi'],
        open: ' (açıq)',
        h4: '4. STANDARTLAR (BACARIQLAR) ÜZRƏ TƏHLİL',
        t4h: ['Yoxlanılan standart', 'Suallar', 'Mənimsəmə səviyyəsi', 'Qeyd'],
        h5: '5. TƏHLİLİN NƏTİCƏSİ VƏ GÖRÜLƏCƏK İŞLƏR',
        sub: [
          'Şagirdlərin daha yaxşı mənimsədikləri standartlar:',
          'Çətinlik çəkdikləri standartlar və yol verilən tipik səhvlər:',
          'Əlavə iş tələb edən suallar / bacarıqlar:',
          'Çətinlik çəkən şagirdlərlə görüləcək işlər və növbəti addımlar:',
        ],
        sign: 'Müəllim: ',
        signR: 'İmza: ',
        file: 'KSQ_tehlil',
      };

  const fenn = RU ? (SUBJECT_RU[input.fenn.trim().toLocaleLowerCase('az')] ?? input.fenn) : input.fenn;
  const H = (x: string) => wp(x, { b: true, sz: 24, before: 160, after: 80 });
  const rv = [`${A.keyf}%`, A.hi, A.lo, W.scale(A.max)];

  let body = wp(W.title, { b: true, sz: 28, center: true, after: 160 });
  body += wtable(
    [
      [
        { t: W.school + input.school, b: true },
        { t: W.cls + input.sinif, b: true },
        { t: W.ksq + input.ksqNo, b: true },
      ],
      [{ t: W.fenn + fenn, b: true }, { t: W.date + input.date, b: true }, { t: '' }],
      [{ t: W.teacher + input.teacher, b: true }, { t: '' }, { t: '' }],
    ],
    [5200, 2400, 2000],
    { head: false },
  );
  body += H(W.h1);
  body += wp(W.intro(input.sinif || '____', input.size ?? '____', A.n, A.Q), { after: 100 });
  const multi = A.groups.length > 1;
  const blankText = (blank: number) => (A.manual === A.n ? '—' : blank);
  if (multi) {
    body += wp(
      RU
        ? `Объединённый анализ: ${A.groups.map((g) => `вариант ${g.label} — ${g.n} уч.`).join(', ')}.`
        : `Birləşdirilmiş təhlil: ${A.groups.map((g) => `${g.label} variantı — ${g.n} şagird`).join(', ')}.`,
      { b: true, after: 100 },
    );
  }
  body += wtable(
    [
      W.t1h,
      [W.part, { t: A.n, c: true }, W.avg, { t: A.avg.toFixed(1), c: true }],
      [W.abs, { t: input.absent ?? '', c: true }, W.mens, { t: `${A.mens}%`, c: true }],
      ...A.bands.map((b, i) => [
        { t: W.band(b.a, b.b), b: true },
        { t: b.c, c: true },
        W.right[i],
        { t: rv[i], c: true },
      ]),
    ],
    [2700, 1700, 3300, 1900],
  );
  body += H(W.h2);
  body += wtable(
    [
      W.t2h,
      ...A.dist.map((d, i) => [W.qrange(d.a, d.b), { t: d.c, c: true }, ['0–40%', '41–60%', '61–80%', '81–100%'][i]]),
    ],
    [3200, 3200, 3200],
  );
  body += H(W.h3);
  body += wp(W.note3, { i: true, sz: 20 });
  const groupHead = multi ? A.groups.map((g) => (RU ? `Успешность, ${g.label}` : `Uğur, ${g.label}`)) : [];
  body += wtable(
    [
      [...W.t3h, ...groupHead],
      ...A.qs.map((q) => [
        { t: q.no + (q.type === 'a' ? W.open : '') + (q.divergent ? ' *' : ''), b: true, c: true },
        { t: q.std.join(', '), c: true },
        { t: q.ok, c: true },
        { t: q.wrong, c: true },
        { t: blankText(q.blank), c: true },
        { t: `${q.rate}%`, c: true },
        ...A.groups.map((g) => ({ t: q.byGroup[g.label] ? `${q.byGroup[g.label].rate}%` : '—', c: true })),
      ]),
    ],
    multi
      ? [800, 1300, 1100, 1100, 1000, 1100, ...A.groups.map(() => Math.floor(3200 / A.groups.length))]
      : [1300, 1700, 1700, 1700, 1500, 1700],
  );
  if (A.manual) {
    body += wp(
      RU
        ? 'В результатах, внесённых учителем вручную, задания без ответа учтены как неправильные.'
        : 'Müəllimin əllə daxil etdiyi nəticələrdə cavabsız suallar səhv cavab kimi göstərilib.',
      { i: true, sz: 20 },
    );
  }
  const divergent = A.qs.filter((q) => q.divergent);
  if (divergent.length) {
    body += wp(
      RU
        ? `* Успешность вариантов различается более чем на 25% (задания ${divergent.map((q) => q.no).join(', ')}): сложность этих заданий в вариантах может быть неодинаковой.`
        : `* Variantlar arasında uğur fərqi 25%-dən çoxdur (sual ${divergent.map((q) => q.no).join(', ')}): bu sualların çətinliyi variantlarda eyni olmaya bilər.`,
      { i: true, sz: 20 },
    );
  }
  body += H(W.h4);
  body += wtable(
    [
      W.t4h,
      ...(A.stds.length
        ? A.stds.map((s) => [
            { t: s.s, b: true },
            s.qs.map((q) => q.no).join(', '),
            { t: `${s.p}%`, c: true },
            level(s.p, lang),
          ])
        : [['', '', '', '']]),
    ],
    [2400, 1800, 2000, 3400],
  );
  body += H(W.h5);
  [T.t1, T.t2, T.t3, T.t4].forEach((x, i) => {
    body += wp(W.sub[i], { b: true, before: 100 });
    body += wp(x || '', { after: 80 });
  });
  body += wp(`${W.sign}${input.teacher || '______________________________'}        ${W.signR}______________`, {
    b: true,
    before: 240,
  });

  const blob = await packDocx(body);
  return { blob, fileName: safeFileName(`${W.file}_${input.testName || 'test'}_${input.sinif}`, '.docx') };
}
