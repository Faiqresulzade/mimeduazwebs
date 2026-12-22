import type { ExamResultRow, ExamResults } from '../types';
import { colName, packSheet, type Cell } from './ksqExport';

const LETTERS = 'ABCDEFGHIJ';

export const statusText = (row: ExamResultRow) =>
  row.status === 'InProgress' ? 'İşləyir' : row.status === 'Expired' ? 'Vaxtı bitib' : `${row.scorePercent}%`;

export const minutes = (seconds: number) => Math.max(1, Math.round(seconds / 60));

/** Sualı düz cavablandıranların faizi — yalnız bitirənlər üzrə. */
export function questionPercent(rows: ExamResultRow[], index: number, correct: number) {
  const done = rows.filter((row) => row.status === 'Submitted');
  if (done.length === 0) return null;
  return Math.round((done.filter((row) => row.answers[index] === correct).length * 100) / done.length);
}

/** Nəticələr cədvəli: hər şagirdin hər sualda seçdiyi hərf, düz (yaşıl) və səhv (qırmızı). */
export function buildExamXlsx(results: ExamResults, rows: ExamResultRow[], title: string): Promise<Blob> {
  const sheet: Cell[][] = [];
  const head = ['№', 'Ad və soyad', 'Sinif', 'Bal (%)', 'Düz cavab', 'Vaxt (dəq)'];
  const first = head.length;

  sheet.push([{ v: title, st: 9 }]);
  sheet.push([...head.map((v) => ({ v, st: 1 })), ...results.questions.map((_, i) => ({ v: i + 1, st: 1 }))]);
  sheet.push([
    { v: '', st: 7 },
    { v: 'Düzgün cavab', st: 7 },
    ...Array.from({ length: first - 2 }, () => ({ v: '', st: 6 })),
    ...results.questions.map((question) => ({ v: LETTERS[question.correctOptionIndex] ?? '', st: 6 })),
  ]);

  rows.forEach((row, index) => {
    const done = row.status === 'Submitted';
    sheet.push([
      { v: index + 1, st: 2 },
      { v: row.name, st: 3 },
      { v: row.className ?? 'sayt', st: 2 },
      { v: done ? row.scorePercent : statusText(row), st: 8 },
      { v: done ? row.correctCount : '', st: 2 },
      { v: done ? minutes(row.elapsedSeconds) : '', st: 2 },
      ...results.questions.map((question, i) => {
        const picked = row.answers[i];
        return { v: picked >= 0 ? (LETTERS[picked] ?? '') : '–', st: picked === question.correctOptionIndex ? 4 : 5 };
      }),
    ]);
  });

  sheet.push([
    { v: '', st: 7 },
    { v: 'Düz cavab verənlər (%)', st: 7 },
    ...Array.from({ length: first - 2 }, () => ({ v: '', st: 6 })),
    ...results.questions.map((question, i) => ({ v: questionPercent(rows, i, question.correctOptionIndex) ?? '', st: 6 })),
  ]);

  const last = first + results.questions.length;
  return packSheet({
    sheet,
    merges: [`A1:${colName(Math.max(last - 1, 5))}1`],
    cols: [
      '<col min="1" max="1" width="4" customWidth="1"/>',
      '<col min="2" max="2" width="28" customWidth="1"/>',
      '<col min="3" max="6" width="9" customWidth="1"/>',
      `<col min="7" max="${last}" width="5" customWidth="1"/>`,
    ].join(''),
    xSplit: 2,
    ySplit: 2,
  });
}
