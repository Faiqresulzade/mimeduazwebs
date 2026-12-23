import type { ExamResultRow, ExamResults } from '../types';
import { dimScoreLabel, formatDim } from './dim';
import { formatDate } from './format';
import { isOpen, isWritten } from './openAnswer';
import { grade } from './ksqAnalysis';
import { colName, packDocx, packSheet, wp, wtable, type Cell } from './ksqExport';

const LETTERS = 'ABCDEFGHIJ';

/** Bitirib və bütün yazılı cavabları yoxlanıb — balı yekundur. */
export const isFinal = (row: ExamResultRow) => row.status === 'Submitted' && !row.pendingCount;

export const statusText = (row: ExamResultRow) =>
  row.status === 'InProgress'
    ? 'İşləyir'
    : row.status === 'Expired'
      ? 'Vaxtı bitib'
      : row.pendingCount
        ? 'Yoxlanmayıb'
        : typeof row.dimScore === 'number'
          ? formatDim(row.dimScore)
          : `${row.scorePercent}%`;

/** Qiymət KSQ-dakı şkala ilədir: 0–30% → 2, 31–60% → 3, 61–80% → 4, 81–100% → 5. */
const mark = (row: ExamResultRow) => grade({ bal: row.scorePercent, max: 100 });

/** Çap siyahısı jurnal kimi əlifba sırası ilədir. */
export const byName = (a: ExamResultRow, b: ExamResultRow) => a.name.localeCompare(b.name, 'az', { numeric: true });

export const minutes = (seconds: number) => Math.max(1, Math.round(seconds / 60));

/** Sualı düz cavablandıranların faizi — yalnız bitirənlər üzrə. Yazılı sualda yığılan balın orta faizi. */
export function questionPercent(rows: ExamResultRow[], index: number, question: ExamResults['questions'][number]) {
  const done = rows.filter((row) => row.status === 'Submitted');
  if (isWritten(question.kind)) {
    const points = done.map((row) => row.points?.[index]).filter((value): value is number => typeof value === 'number');
    if (points.length === 0) return null;
    return Math.round((points.reduce((a, b) => a + b, 0) * 100) / (points.length * (question.maxPoints ?? 1)));
  }
  if (done.length === 0) return null;
  return Math.round((done.filter((row) => row.answers[index] === question.correctOptionIndex).length * 100) / done.length);
}

/** Nəticələr cədvəli: hər şagirdin hər sualda seçdiyi hərf, düz (yaşıl) və səhv (qırmızı). */
export function buildExamXlsx(results: ExamResults, rows: ExamResultRow[], title: string): Promise<Blob> {
  const sheet: Cell[][] = [];
  const dim = Boolean(results.dimMax);
  // KSQ qiymət şkalası DİM balına aid deyil: əvəzinə səhv qapalı cavabların sayı.
  const head = ['№', 'Ad və soyad', 'Sinif', dim ? dimScoreLabel(results.isGraduation) : 'Bal (%)', dim ? 'Səhv' : 'Qiymət', 'Düz cavab', 'Vaxt (dəq)'];
  const first = head.length;

  sheet.push([{ v: title, st: 9 }]);
  sheet.push([...head.map((v) => ({ v, st: 1 })), ...results.questions.map((_, i) => ({ v: i + 1, st: 1 }))]);
  sheet.push([
    { v: '', st: 7 },
    { v: 'Düzgün cavab', st: 7 },
    ...Array.from({ length: first - 2 }, () => ({ v: '', st: 6 })),
    ...results.questions.map((question) => ({
      v: isWritten(question.kind) ? `ən çox ${question.maxPoints} bal` : isOpen(question.kind) ? (question.correctAnswer ?? '') : (LETTERS[question.correctOptionIndex] ?? ''),
      st: 6,
    })),
  ]);

  rows.forEach((row, index) => {
    const done = row.status === 'Submitted';
    const final = isFinal(row);
    sheet.push([
      { v: index + 1, st: 2 },
      { v: row.name, st: 3 },
      { v: row.className ?? 'sayt', st: 2 },
      { v: final ? (row.dimScore ?? row.scorePercent) : statusText(row), st: 8 },
      { v: final ? (dim ? (row.wrongCount ?? 0) : mark(row)) : '', st: 8 },
      { v: done ? row.correctCount : '', st: 2 },
      { v: done ? minutes(row.elapsedSeconds) : '', st: 2 },
      ...results.questions.map((question, i) => {
        const picked = row.answers[i];
        if (isWritten(question.kind)) {
          const points = row.points?.[i];
          return typeof points === 'number' && done
            ? { v: points, st: points === question.maxPoints ? 4 : 5 }
            : { v: done ? 'yoxlanmayıb' : '–', st: 2 };
        }
        const given = isOpen(question.kind) ? row.texts?.[i] : LETTERS[picked];
        return { v: picked >= 0 ? (given ?? '') : '–', st: picked === question.correctOptionIndex ? 4 : 5 };
      }),
    ]);
  });

  sheet.push([
    { v: '', st: 7 },
    { v: 'Düz cavab verənlər (%)', st: 7 },
    ...Array.from({ length: first - 2 }, () => ({ v: '', st: 6 })),
    ...results.questions.map((question, i) => ({
      v: questionPercent(rows, i, question) ?? '',
      st: 6,
    })),
  ]);

  const last = first + results.questions.length;
  return packSheet({
    sheet,
    merges: [`A1:${colName(Math.max(last - 1, 6))}1`],
    cols: [
      '<col min="1" max="1" width="4" customWidth="1"/>',
      '<col min="2" max="2" width="28" customWidth="1"/>',
      '<col min="3" max="7" width="9" customWidth="1"/>',
      ...results.questions.map(
        (question, i) =>
          `<col min="${first + 1 + i}" max="${first + 1 + i}" width="${isOpen(question.kind) || isWritten(question.kind) ? 16 : 5}" customWidth="1"/>`,
      ),
    ].join(''),
    xSplit: 2,
    ySplit: 2,
  });
}

interface ExamDocInput {
  results: ExamResults;
  rows: ExamResultRow[];
  /** Sinfin adı; saytdan işləyənlərdə boş. */
  sinif: string;
  teacher: string;
}

/** Bir sinfin nəticəsi Word-də: ümumi göstəricilər, şagirdlər və suallar üzrə cədvəl. */
export function buildExamResultsDocx({ results, rows, sinif, teacher }: ExamDocInput): Promise<Blob> {
  const done = rows.filter(isFinal);
  const dim = Boolean(results.dimMax);
  const mean = (value: (row: ExamResultRow) => number) => done.reduce((a, row) => a + value(row), 0) / done.length;
  const average = !done.length
    ? '—'
    : dim
      ? `${formatDim(mean((row) => row.dimScore ?? 0))} / ${results.dimMax}`
      : `${Math.round(mean((row) => row.scorePercent))}%`;
  const marks = done.map(mark);
  const share = (from: number) =>
    done.length ? `${Math.round((marks.filter((value) => value >= from).length * 100) / done.length)}%` : '—';
  const dates = rows.map((row) => row.startedAt).sort();
  const c = (t: string | number) => ({ t, c: true });

  const body = [
    wp('SINAĞIN NƏTİCƏLƏRİ', { b: true, sz: 28, center: true, after: 60 }),
    wp(results.examName, { b: true, sz: 24, center: true, after: 160 }),
    wtable(
      [
        [
          { t: `Sinif: ${sinif || '—'}`, b: true },
          { t: `Tarix: ${formatDate(dates[0])}`, b: true },
        ],
        [
          { t: `Müəllim: ${teacher}`, b: true },
          { t: `Sual sayı: ${results.questionCount}`, b: true },
        ],
        [`Bitirən şagird: ${rows.filter((row) => row.status === 'Submitted').length}`, `${dim ? (results.isGraduation ? 'Orta buraxılış balı' : 'Orta DİM balı') : 'Orta bal'}: ${average}`],
        ...(dim ? [] : [[`Müvəffəqiyyət (3, 4, 5): ${share(3)}`, `Keyfiyyət (4 və 5): ${share(4)}`]]),
      ],
      [4800, 4800],
      { head: false },
    ),
    wtable(
      [
        [c('№'), 'Şagirdin adı və soyadı', c('Düz cavab'), c(dim ? dimScoreLabel(results.isGraduation) : 'Bal'), c(dim ? 'Səhv' : 'Qiymət')],
        ...rows.map((row, index) => {
          const ok = isFinal(row);
          return [
            c(index + 1),
            row.name,
            c(ok ? `${row.correctCount} / ${row.questionCount}` : '—'),
            c(statusText(row)),
            ok ? { t: dim ? (row.wrongCount ?? 0) : mark(row), b: true, c: true } : c('—'),
          ];
        }),
      ],
      [700, 4500, 1600, 1500, 1300],
    ),
    done.length
      ? wp('Suallar üzrə', { b: true, sz: 24, before: 120, after: 80 }) +
        wtable(
          [
            [c('Sual №'), c('Tam düz cavab'), c('Səhv, natamam, boş'), c('Uğur faizi')],
            ...results.questions.map((question, i) => {
              const right = done.filter((row) => row.answers[i] === question.correctOptionIndex).length;
              return [
                c(i + 1),
                c(right),
                c(done.length - right),
                c(`${questionPercent(done, i, question) ?? 0}%`),
              ];
            }),
          ],
          [1800, 2600, 2800, 2400],
        )
      : '',
    wp(`Müəllim: ${teacher}        İmza: ______________`, { b: true, before: 240 }),
  ].join('');

  return packDocx(body);
}
