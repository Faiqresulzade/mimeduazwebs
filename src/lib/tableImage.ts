import type { DocxTable } from './examDocx';

/**
 * Word cədvəlini şəkil kimi çəkir: xanalar, birləşmiş xanalar, indeks və qüvvət yerində qalır.
 * Çəkilə bilməyən düstur (kəsr, kök) varsa null — şəkli müəllim özü yükləyir.
 */

const WIDTH = 900;
const SIZE = 22;
const LINE = 32;
const PAD_X = 12;
const PAD_Y = 10;
/** İki qat aydınlıq — telefonda böyüdəndə də oxunur. */
const SCALE = 2;
const FONT = 'Inter, "Segoe UI", Roboto, Arial, sans-serif';

type Shift = 'normal' | 'sup' | 'sub';
interface Piece {
  text: string;
  shift: Shift;
}
type Item = { line: Piece[]; width: number } | { image: ImageBitmap; width: number; height: number };

const GREEK: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', Delta: 'Δ', delta: 'δ', lambda: 'λ', mu: 'μ', nu: 'ν', pi: 'π', rho: 'ρ',
  sigma: 'σ', omega: 'ω', Omega: 'Ω', varphi: 'φ', phi: 'φ', theta: 'θ', eta: 'η', cdot: '·', times: '×',
  to: '→', rightarrow: '→', rightleftharpoons: '⇌', leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠',
  approx: '≈', pm: '±', circ: '°', degree: '°', infty: '∞',
};

/** Sadə düstur (x^{2}, H_{2}O, \Delta) mətnə çevrilir; qalanı null. */
function plainFormula(latex: string): string | null {
  const text = latex
    .replace(/\\([a-zA-Z]+)\s?/g, (whole, name: string) => GREEK[name] ?? whole)
    .replace(/([_^])([^{\s])/g, '$1{$2}')
    // Word düsturu əsası da mötərizəyə alır: {x}^{2}.
    .replace(/(^|[^_^])\{([^{}]*)\}/g, '$1$2');
  return /\\|\{[^{}]*\{/.test(text) ? null : text;
}

function pieces(source: string): Piece[] | null {
  let failed = false;
  const text = source
    .replace(/[⟦⟧]/g, '')
    .replace(/\$([^$]+)\$/g, (_, latex: string) => {
      const plain = plainFormula(latex);
      if (plain === null) failed = true;
      return plain ?? '';
    });
  if (failed || /\[OXUNMAYAN/.test(text)) return null;
  return text
    .split(/(\^\{[^{}]*\}|_\{[^{}]*\})/)
    .filter(Boolean)
    .map((part) =>
      /^[\^_]\{/.test(part)
        ? { text: part.slice(2, -1), shift: part[0] === '^' ? 'sup' : 'sub' }
        : { text: part, shift: 'normal' },
    );
}

export async function tableToImage(
  table: DocxTable,
  loadPicture: (no: number) => Promise<Blob | null>,
): Promise<Blob | null> {
  if (table.rows.length === 0) return null;
  // Sayt şrifti hələ yüklənməyibsə, ölçülər səhv hesablanmasın.
  await document.fonts?.load(`${SIZE}px Inter`).catch(() => undefined);

  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) return null;
  const font = (shift: Shift) => `${shift === 'normal' ? SIZE : Math.round(SIZE * 0.68)}px ${FONT}`;
  const measure = (piece: Piece) => {
    context.font = font(piece.shift);
    return context.measureText(piece.text).width;
  };

  const columns = Math.max(...table.rows.map((row) => row.reduce((sum, cell) => sum + cell.span, 0)));
  const given = table.widths.slice(0, columns);
  const known = given.length === columns && given.every((width) => width > 0);
  const total = known ? given.reduce((a, b) => a + b, 0) : columns;
  const widths = Array.from({ length: columns }, (_, i) => ((known ? given[i] : 1) / total) * WIDTH);
  const offsets = [0];
  widths.forEach((width, i) => offsets.push(offsets[i] + width));

  /** Sətirlərə bölür; söz xanaya sığmırsa, hərf-hərf keçirilir. */
  function wrap(source: Piece[], max: number): Item[] {
    const out: { line: Piece[]; width: number }[] = [{ line: [], width: 0 }];
    // Boşluqsuz yanaşı duran hissələr (H + ₂ + O) bir sözdür, ortadan bölünmür.
    const words: Piece[][] = [[]];
    for (const piece of source) {
      for (const token of piece.text.split(/(\s+)/)) {
        if (!token) continue;
        if (/^\s+$/.test(token)) words.push([{ text: ' ', shift: 'normal' }], []);
        else words[words.length - 1].push({ text: token, shift: piece.shift });
      }
    }
    for (const word of words.filter((item) => item.length > 0)) {
      const width = word.reduce((sum, piece) => sum + measure(piece), 0);
      let last = out[out.length - 1];
      if (last.width + width > max && last.width > 0) {
        if (word[0].text === ' ') continue;
        last = { line: [], width: 0 };
        out.push(last);
      }
      if (width <= max) {
        last.line.push(...word);
        last.width += width;
        continue;
      }
      for (const piece of word) {
        for (const char of piece.text) {
          const single = { text: char, shift: piece.shift };
          const w = measure(single);
          if (last.width + w > max && last.width > 0) {
            last = { line: [], width: 0 };
            out.push(last);
          }
          last.line.push(single);
          last.width += w;
        }
      }
    }
    return out;
  }

  const images: ImageBitmap[] = [];
  try {
    interface Placed {
      column: number;
      span: number;
      row: number;
      rows: number;
      items: Item[];
      height: number;
    }
    const cells: Placed[] = [];
    const open = new Map<number, Placed>();

    for (const [rowIndex, row] of table.rows.entries()) {
      let column = 0;
      for (const cell of row) {
        const above = open.get(column);
        if (cell.merge === 'continue' && above) {
          above.rows += 1;
          column += cell.span;
          continue;
        }
        const max = offsets[Math.min(columns, column + cell.span)] - offsets[column] - PAD_X * 2;
        const items: Item[] = [];
        for (const paragraph of cell.lines) {
          for (const part of paragraph.split(/(\[ŞƏKİL \d+\])/)) {
            const no = /^\[ŞƏKİL (\d+)\]$/.exec(part)?.[1];
            if (no) {
              const blob = await loadPicture(Number(no));
              if (!blob) return null;
              const image = await createImageBitmap(blob);
              images.push(image);
              const ratio = Math.min(1, max / image.width, 260 / image.height);
              items.push({ image, width: image.width * ratio, height: image.height * ratio });
            } else {
              for (const line of part.split('\n')) {
                if (!line.trim()) continue;
                const parsed = pieces(line.trim());
                if (!parsed) return null;
                items.push(...wrap(parsed, max));
              }
            }
          }
        }
        const height = items.reduce((sum, item) => sum + ('image' in item ? item.height + 6 : LINE), 0) + PAD_Y * 2;
        const placed = { column, span: cell.span, row: rowIndex, rows: 1, items, height };
        cells.push(placed);
        if (cell.merge === 'restart') open.set(column, placed);
        else open.delete(column);
        column += cell.span;
      }
    }

    const heights = table.rows.map(() => LINE + PAD_Y * 2);
    for (const cell of cells) if (cell.rows === 1) heights[cell.row] = Math.max(heights[cell.row], cell.height);
    for (const cell of cells) {
      if (cell.rows === 1) continue;
      const have = heights.slice(cell.row, cell.row + cell.rows).reduce((a, b) => a + b, 0);
      if (cell.height > have) heights[cell.row + cell.rows - 1] += cell.height - have;
    }
    const tops = [0];
    heights.forEach((height, i) => tops.push(tops[i] + height));
    const fullHeight = tops[tops.length - 1];

    const edge = 2;
    const scale = Math.min(SCALE, 4000 / fullHeight);
    canvas.width = Math.round((WIDTH + edge * 2) * scale);
    canvas.height = Math.round((fullHeight + edge * 2) * scale);
    context.scale(scale, scale);
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.translate(edge, edge);
    context.strokeStyle = '#334155';
    context.lineWidth = 1.5;
    context.textBaseline = 'alphabetic';

    for (const cell of cells) {
      const left = offsets[cell.column];
      const width = offsets[Math.min(columns, cell.column + cell.span)] - left;
      const top = tops[cell.row];
      const height = tops[cell.row + cell.rows] - top;
      context.strokeRect(left, top, width, height);
      let y = top + (height - cell.height) / 2 + PAD_Y;
      for (const item of cell.items) {
        let x = left + (width - item.width) / 2;
        if ('image' in item) {
          context.drawImage(item.image, x, y, item.width, item.height);
          y += item.height + 6;
          continue;
        }
        context.fillStyle = '#0f172a';
        for (const piece of item.line) {
          const advance = measure(piece);
          const base = y + LINE * 0.72;
          context.fillText(piece.text, x, piece.shift === 'sup' ? base - SIZE * 0.36 : piece.shift === 'sub' ? base + SIZE * 0.18 : base);
          x += advance;
        }
        y += LINE;
      }
    }
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  } finally {
    images.forEach((image) => image.close());
  }
}
