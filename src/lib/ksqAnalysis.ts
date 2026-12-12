import type { KsqResult, KsqTest } from '../types';
import { variantKey } from './ksq';

/**
 * KSQ təhlili — claude.ai-dəki KSQ artifaktının `analyze` / `autoText` funksiyaları ilə eyni hesablama.
 * Açıq sualda "düzgün" — tam bal alan; uğur faizi = toplanan bal ÷ mümkün bal × 100.
 */

export type AnalysisLang = 'az' | 'ru';

export interface QuestionStat {
  no: number;
  type: 'q' | 'a';
  ok: number;
  wrong: number;
  blank: number;
  rate: number;
  top: { o: string; c: number } | null;
  earned: number;
  possible: number;
  std: string[];
}

export interface StandardStat {
  s: string;
  earned: number;
  possible: number;
  qs: QuestionStat[];
  p: number;
}

export interface Analysis {
  n: number;
  Q: number;
  nc: number;
  no: number;
  bands: { a: number; b: number; c: number }[];
  g3: number;
  g4: number;
  qs: QuestionStat[];
  dist: { a: number; b: number; c: number }[];
  stds: StandardStat[];
  avg: number;
  hi: number;
  lo: number;
  max: number;
  mens: number;
  keyf: number;
  weakStudents: string[];
}

export interface AnalysisTexts {
  t1: string;
  t2: string;
  t3: string;
  t4: string;
}

export const pc = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export const splitStd = (s: string | undefined) =>
  String(s ?? '')
    .split(/[,;\s]+/)
    .map((x) => x.trim().replace(/\.$/, ''))
    .filter((x) => /\d/.test(x));

/** Qiymət: 0–30% → 2, 31–60% → 3, 61–80% → 4, 81–100% → 5. */
export function grade(result: Pick<KsqResult, 'bal' | 'max'>): number {
  const p = result.max ? Math.round((result.bal / result.max) * 100) : 0;
  return p <= 30 ? 2 : p <= 60 ? 3 : p <= 80 ? 4 : 5;
}

export function level(p: number, lang: AnalysisLang): string {
  if (lang === 'ru') {
    return p >= 80
      ? 'Высокий — хорошо усвоено'
      : p >= 50
        ? 'Средний — усвоено частично'
        : 'Низкий — требуется дополнительная работа';
  }
  return p >= 80
    ? 'Yüksək — yaxşı mənimsənilib'
    : p >= 50
      ? 'Orta — qismən mənimsənilib'
      : 'Aşağı — əlavə iş tələb olunur';
}

export function analyze(test: KsqTest, rows: KsqResult[]): Analysis {
  const nc = test.closedPoints.length;
  const no = test.openPoints.length;
  const Q = nc + no;
  const n = rows.length;
  const prc = (r: KsqResult) => (r.max ? (r.bal / r.max) * 100 : 0);

  const bands = [
    [0, 30],
    [31, 60],
    [61, 80],
    [81, 100],
  ].map(([a, b]) => ({
    a,
    b,
    c: rows.filter((r) => {
      const p = Math.round(prc(r));
      return p >= a && p <= b;
    }).length,
  }));

  const g3 = rows.filter((r) => grade(r) >= 3).length;
  const g4 = rows.filter((r) => grade(r) >= 4).length;
  const keyOf = (r: KsqResult) => variantKey(test, r.variant);

  const qs: QuestionStat[] = [];
  for (let i = 0; i < nc; i++) {
    let ok = 0;
    let blank = 0;
    const wrongOpt: Record<string, number> = {};
    rows.forEach((r) => {
      const a = r.cavablar[i];
      const k = keyOf(r)[i];
      if (!a) blank++;
      else if (a === k) ok++;
      else wrongOpt[a] = (wrongOpt[a] ?? 0) + 1;
    });
    const top = Object.entries(wrongOpt).sort((x, y) => y[1] - x[1])[0];
    qs.push({
      no: i + 1,
      type: 'q',
      ok,
      wrong: n - ok - blank,
      blank,
      rate: pc(ok, n),
      top: top ? { o: top[0], c: top[1] } : null,
      earned: ok * test.closedPoints[i],
      possible: n * test.closedPoints[i],
      std: splitStd(test.closedStandards[i]),
    });
  }

  for (let j = 0; j < no; j++) {
    const m = test.openPoints[j];
    let full = 0;
    let blank = 0;
    let total = 0;
    rows.forEach((r) => {
      const v = r.aciq[j];
      if (v === null || v === undefined) blank++;
      else {
        total += Number(v) || 0;
        if (Number(v) >= m) full++;
      }
    });
    qs.push({
      no: nc + j + 1,
      type: 'a',
      ok: full,
      wrong: n - full - blank,
      blank,
      rate: pc(total, m * n),
      top: null,
      earned: total,
      possible: m * n,
      std: splitStd(test.openStandards[j]),
    });
  }

  const counts = rows.map((r) => {
    let c = 0;
    for (let i = 0; i < nc; i++) {
      const a = r.cavablar[i];
      if (a && a === keyOf(r)[i]) c++;
    }
    for (let j = 0; j < no; j++) {
      if (Number(r.aciq[j]) >= test.openPoints[j]) c++;
    }
    return c;
  });

  const f4 = Math.floor(Q * 0.4);
  const f6 = Math.floor(Q * 0.6);
  const f8 = Math.floor(Q * 0.8);
  const dist = [
    [0, f4],
    [f4 + 1, f6],
    [f6 + 1, f8],
    [f8 + 1, Q],
  ].map(([a, b]) => ({ a, b, c: counts.filter((c) => c >= a && c <= b).length }));

  const stdMap = new Map<string, Omit<StandardStat, 'p'>>();
  qs.forEach((q) =>
    q.std.forEach((s) => {
      const e = stdMap.get(s) ?? { s, earned: 0, possible: 0, qs: [] };
      e.earned += q.earned;
      e.possible += q.possible;
      e.qs.push(q);
      stdMap.set(s, e);
    }),
  );
  const stds = [...stdMap.values()]
    .map((e) => ({ ...e, p: pc(e.earned, e.possible) }))
    .sort((a, b) => a.s.localeCompare(b.s, undefined, { numeric: true }));

  const bals = rows.map((r) => r.bal);
  return {
    n,
    Q,
    nc,
    no,
    bands,
    g3,
    g4,
    qs,
    dist,
    stds,
    avg: n ? bals.reduce((a, b) => a + b, 0) / n : 0,
    hi: n ? Math.max(...bals) : 0,
    lo: n ? Math.min(...bals) : 0,
    max: rows[0]?.max || 100,
    mens: pc(g3, n),
    keyf: pc(g4, n),
    weakStudents: rows
      .filter((r) => grade(r) === 2)
      .map((r) => r.ad || 'Adsız şagird')
      .sort((a, b) => a.localeCompare(b, 'az')),
  };
}

export function autoText(A: Analysis, lang: AnalysisLang): AnalysisTexts {
  return lang === 'ru' ? autoTextRu(A) : autoTextAz(A);
}

function autoTextAz(A: Analysis): AnalysisTexts {
  const qn = (qs: QuestionStat[]) => qs.map((q) => q.no).join(', ');
  const good = A.stds.filter((s) => s.p >= 80);
  const weak = A.stds.filter((s) => s.p < 60).sort((a, b) => a.p - b.p);
  const hardQ = A.qs.filter((q) => q.rate < 50).sort((a, b) => a.rate - b.rate);

  const t1 = A.stds.length
    ? good.length
      ? good.map((s) => `${s.s} standartı üzrə mənimsəmə ${s.p}% (sual ${qn(s.qs)}).`).join('\n')
      : 'Bu qiymətləndirmədə heç bir standart üzrə mənimsəmə 80%-ə çatmayıb. Ən yüksək nəticə: ' +
        [...A.stds]
          .sort((a, b) => b.p - a.p)
          .slice(0, 2)
          .map((s) => `${s.s} — ${s.p}%`)
          .join(', ') +
        '.'
    : A.qs
        .filter((q) => q.rate >= 80)
        .map((q) => `Sual ${q.no} — uğur ${q.rate}%`)
        .join('\n') || '—';

  const typ = (q: QuestionStat) =>
    q.top
      ? ` Sual ${q.no} üzrə şagirdlərin ${pc(q.wrong, A.n)}%-i səhv cavab verib, ən çox ${q.top.o} variantı seçilib (${q.top.c} şagird).`
      : q.type === 'a'
        ? ` Sual ${q.no} (açıq) üzrə uğur ${q.rate}%.`
        : '';

  const t2 = A.stds.length
    ? weak.length
      ? weak
          .map(
            (s) =>
              `${s.s} standartı üzrə şagirdlərin çoxu çətinlik çəkib — mənimsəmə ${s.p}%.` +
              s.qs
                .filter((q) => q.rate < 60)
                .map(typ)
                .join(''),
          )
          .join('\n')
      : 'Heç bir standart üzrə mənimsəmə 60%-dən aşağı deyil.'
    : hardQ.map((q) => `Sual ${q.no} — uğur ${q.rate}%.` + typ(q)).join('\n') || '—';

  const t3 = hardQ.length
    ? hardQ
        .map((q) => `Sual ${q.no}${q.std.length ? ' (' + q.std.join(', ') + ')' : ''} — uğur ${q.rate}%`)
        .join('\n')
    : 'Uğur faizi 50%-dən aşağı olan sual yoxdur.';

  const steps: string[] = [];
  weak.forEach((s) => {
    const low = s.qs.filter((q) => q.rate < 60);
    steps.push(
      `${s.s} standartı üzrə təkrar izah, əlavə tapşırıqlar və qısa formativ yoxlama aparılsın (sual ${qn(low.length ? low : s.qs)}).`,
    );
  });
  if (A.weakStudents.length) {
    steps.push(
      `0–30 bal toplayan şagirdlərlə (${A.weakStudents.join(', ')}) ${
        weak.length ? weak.map((s) => s.s).join(', ') + ' standartları' : 'çətin suallar'
      } üzrə fərdi iş aparılsın.`,
    );
  }
  if (!steps.length) {
    steps.push(
      'Nəticələr qənaətbəxşdir; növbəti mövzuya keçilə, yüksək nəticə göstərən şagirdlərə əlavə yaradıcı tapşırıqlar verilə bilər.',
    );
  }

  return { t1, t2, t3, t4: steps.join('\n') };
}

function autoTextRu(A: Analysis): AnalysisTexts {
  const qn = (qs: QuestionStat[]) => qs.map((q) => q.no).join(', ');
  const good = A.stds.filter((s) => s.p >= 80);
  const weak = A.stds.filter((s) => s.p < 60).sort((a, b) => a.p - b.p);
  const hardQ = A.qs.filter((q) => q.rate < 50).sort((a, b) => a.rate - b.rate);

  const t1 = A.stds.length
    ? good.length
      ? good.map((s) => `Стандарт ${s.s}: усвоение ${s.p}% (задания ${qn(s.qs)}).`).join('\n')
      : 'Ни по одному стандарту усвоение не достигло 80%. Наиболее высокие результаты: ' +
        [...A.stds]
          .sort((a, b) => b.p - a.p)
          .slice(0, 2)
          .map((s) => `${s.s} — ${s.p}%`)
          .join(', ') +
        '.'
    : A.qs
        .filter((q) => q.rate >= 80)
        .map((q) => `Задание ${q.no} — успешность ${q.rate}%`)
        .join('\n') || '—';

  const typ = (q: QuestionStat) =>
    q.top
      ? ` По заданию ${q.no} неверно ответили ${pc(q.wrong, A.n)}% учащихся, чаще всего выбирали вариант ${q.top.o} (${q.top.c} уч.).`
      : q.type === 'a'
        ? ` Задание ${q.no} (открытое): успешность ${q.rate}%.`
        : '';

  const t2 = A.stds.length
    ? weak.length
      ? weak
          .map(
            (s) =>
              `По стандарту ${s.s} большинство учащихся испытывали затруднения — усвоение ${s.p}%.` +
              s.qs
                .filter((q) => q.rate < 60)
                .map(typ)
                .join(''),
          )
          .join('\n')
      : 'Ни по одному стандарту усвоение не ниже 60%.'
    : hardQ.map((q) => `Задание ${q.no} — успешность ${q.rate}%.` + typ(q)).join('\n') || '—';

  const t3 = hardQ.length
    ? hardQ
        .map((q) => `Задание ${q.no}${q.std.length ? ' (' + q.std.join(', ') + ')' : ''} — успешность ${q.rate}%`)
        .join('\n')
    : 'Заданий с успешностью ниже 50% нет.';

  const steps: string[] = [];
  weak.forEach((s) => {
    const w = s.qs.filter((q) => q.rate < 60);
    steps.push(
      `По стандарту ${s.s} провести повторное объяснение, дополнительные задания и короткую формативную проверку (задания ${qn(w.length ? w : s.qs)}).`,
    );
  });
  if (A.weakStudents.length) {
    steps.push(
      `С учащимися, набравшими 0–30 баллов (${A.weakStudents.join(', ')}), провести индивидуальную работу по ${
        weak.length ? 'стандартам ' + weak.map((s) => s.s).join(', ') : 'трудным заданиям'
      }.`,
    );
  }
  if (!steps.length) {
    steps.push(
      'Результаты удовлетворительные; можно переходить к следующей теме, учащимся с высокими результатами предложить дополнительные творческие задания.',
    );
  }

  return { t1, t2, t3, t4: steps.join('\n') };
}
