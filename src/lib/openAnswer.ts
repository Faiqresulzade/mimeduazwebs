import type { ExamQuestionKind, OpenQuestionKind } from '../types';

/**
 * Kodlaşdırılan açıq cavablar. Balı server verir (`OpenAnswer.cs`); burada eyni oxunuş qaydaları yalnız
 * müəllimə «cavab uyğun deyil», şagirdə «sistem bunu tanımır» demək üçündür.
 */

export const KIND_LABELS: Record<ExamQuestionKind, string> = {
  Closed: 'Qapalı',
  Number: 'Məsələ',
  Choice: 'Seçim',
  Match: 'Uyğunluq',
  Written: 'Yazılı cavab',
};

export const isOpen = (kind: ExamQuestionKind | undefined): kind is OpenQuestionKind =>
  kind !== undefined && kind !== 'Closed' && kind !== 'Written';

/** Şagird sözlə yazır, balı müəllim verir. */
export const isWritten = (kind: ExamQuestionKind | undefined) => kind === 'Written';

export const MAX_WRITTEN = 4000;

/** 1.5 → «1,5» */
export const formatPoints = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',');

/** Düzgün cavab müəllimə belə yazdırılır. */
export const ANSWER_FORMAT: Record<OpenQuestionKind, string> = {
  Number: '12,5',
  Choice: '1,2,4',
  Match: '1-a,c; 2-b; 3-d',
};

const fold = (text: string) =>
  text.replace(/[İı]/g, 'i').toLowerCase().replace(/а/g, 'a').replace(/с/g, 'c').replace(/е/g, 'e');

function parseNumber(text: string): [number, number] | null {
  const clean = text.replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/,/g, '.');
  const match = /^(?:[^\d=+-]*=)?([+-]?\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?[^\d]*$/.exec(clean);
  if (!match) return null;
  const bottom = match[2] ? Number(match[2]) : 1;
  return bottom === 0 ? null : [Number(match[1]), bottom];
}

function parseChoice(text: string): string[] {
  let tokens = (fold(text).match(/[\p{L}\d]+/gu) ?? []).filter((token) => token !== 'və');
  if (tokens.length === 1) tokens = [...tokens[0]];
  return [...new Set(tokens)];
}

export function parseMatch(text: string): { key: string; values: string }[] {
  const clean = fold(text);
  const first = /[\p{L}\d]/u.exec(clean)?.[0];
  if (!first) return [];
  const byDigit = /\d/.test(first);
  const pairs = new Map<string, Set<string>>();
  for (const match of clean.matchAll(byDigit ? /(\d+)(\D*)/g : /(\p{L})(\P{L}*)/gu)) {
    const values = pairs.get(match[1]) ?? new Set<string>();
    for (const value of match[2].match(byDigit ? /\p{L}/gu : /\d/g) ?? []) values.add(value);
    pairs.set(match[1], values);
  }
  return [...pairs]
    .sort(([a], [b]) => a.length - b.length || (a < b ? -1 : 1))
    .map(([key, values]) => ({ key, values: [...values].sort().join(',') }));
}

function same(kind: OpenQuestionKind, a: string, b: string, orderMatters: boolean): boolean {
  if (kind === 'Number') {
    const [x, y] = [parseNumber(a), parseNumber(b)];
    return Boolean(x && y && x[0] * y[1] === y[0] * x[1]);
  }
  const text = (value: string) =>
    kind === 'Match'
      ? JSON.stringify(parseMatch(value))
      : JSON.stringify(orderMatters ? parseChoice(value) : parseChoice(value).sort());
  return text(a) === text(b);
}

/** Düzgün cavab bu tipə uyğun deyilsə izah, uyğundursa null. */
export function answerError(kind: OpenQuestionKind, answer: string): string | null {
  if (!answer.trim()) return 'Düzgün cavabı yazın.';
  if (kind === 'Number' && !parseNumber(answer)) return 'Məsələnin cavabı bir ədəd olmalıdır, məsələn: 12,5.';
  if (kind === 'Choice' && parseChoice(answer).length === 0) return 'Seçim cavabını belə yazın: 1,2,4.';
  if (kind === 'Match') {
    const pairs = parseMatch(answer);
    if (pairs.length === 0 || pairs.some((pair) => !pair.values))
      return 'Uyğunluq cavabını belə yazın: 1-a,c; 2-b; 3-d.';
  }
  return null;
}

/** Nümunə düzgün cavabın özü ola bilməz — şagird onu görür. */
export const revealsAnswer = (kind: OpenQuestionKind, answer: string, hint: string, orderMatters: boolean) =>
  Boolean(hint.trim()) && same(kind, answer, hint, orderMatters);

/** Şagirdə göstəriləcək hazır nümunə (serverdəki ilə eyni seçim). */
export function defaultHint(kind: OpenQuestionKind, answer: string, orderMatters: boolean): string {
  const letters = kind === 'Choice' && parseChoice(answer).some((token) => /\p{L}/u.test(token[0]));
  const samples =
    kind === 'Number'
      ? ['12,5', '0,25']
      : kind === 'Match'
        ? ['1-a,c; 2-b; 3-d', '1-b; 2-a,d; 3-c']
        : orderMatters
          ? letters
            ? ['b,a,c', 'c,a,b']
            : ['2,1,3', '3,1,2']
          : letters
            ? ['a,c,d', 'b,c,e']
            : ['1,3,5', '2,3,4'];
  return samples.find((sample) => !same(kind, answer, sample, orderMatters)) ?? samples[0];
}

/** Şagirdin yazısını sistem oxuya bilirmi. Boş cavab xəbərdarlıq deyil. */
export function readable(kind: OpenQuestionKind, text: string): boolean {
  if (!text.trim()) return true;
  if (kind === 'Number') return parseNumber(text) !== null;
  if (kind === 'Match') return parseMatch(text).every((pair) => pair.values);
  return parseChoice(text).length > 0;
}

export function rule(kind: OpenQuestionKind, orderMatters: boolean): string {
  if (kind === 'Number') return 'Yalnız ədəd yazılır, ölçü vahidi yazılmır.';
  if (kind === 'Match') return 'Hər rəqəmin yanına uyğun hərflər yazılır.';
  return orderMatters ? 'Vergüllə ayrılır, sırası vacibdir.' : 'Vergüllə ayrılır, sırası fərq etmir.';
}
