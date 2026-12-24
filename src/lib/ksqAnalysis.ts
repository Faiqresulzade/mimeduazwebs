import type { KsqResult, KsqTest } from '../types';
import { isManualResult, variantKey } from './ksq';

/**
 * KSQ təhlili — claude.ai-dəki KSQ artifaktının `analyze` / `autoText` funksiyaları ilə eyni hesablama.
 * Açıq sualda "düzgün" — tam bal alan; uğur faizi = toplanan bal ÷ mümkün bal × 100.
 */

export type AnalysisLang = 'az' | 'ru';

/** Bir variant (qrup) üzrə sualın göstəriciləri. */
export interface GroupQuestionStat {
  n: number;
  rate: number;
  top: { o: string; c: number } | null;
  wrong: number;
}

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
  /** Variant üzrə (A, B…) — yalnız birdən çox variant olanda doludur. */
  byGroup: Record<string, GroupQuestionStat>;
  /** Variantlar arasında uğur fərqi 25%-dən çoxdur. */
  divergent: boolean;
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
  /** Variantlar (qruplar) və şagird sayı, sıra ilə. Bir variant olanda təkdir. */
  groups: { label: string; n: number }[];
  /** Hazır nəticələrin sayı: onlarda cavabsız suallar və seçilən səhv variant bilinmir. */
  manual: number;
}

/**
 * Təhlilə daxil olan bir nəticə: şagird ÖZ testinin açarı, balları və standartları ilə hesablanır.
 * `group` — variant etiketi (A, B…): birləşdirilmiş testlərdə testin variantı, tək testdə şagirdin variantı.
 */
export interface AnalysisEntry {
  result: KsqResult;
  test: KsqTest;
  group: string;
}

/** Variantlar arasında bu faizdən çox uğur fərqi "çətinlik eyni olmaya bilər" kimi qeyd olunur. */
export const DIVERGENCE_THRESHOLD = 25;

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

/** Tək test üçün: şagirdin variantı qrup sayılır (A və B bir testdədirsə, təhlil sinif üzrə birgə çıxır). */
export function entriesForTest(test: KsqTest, rows: KsqResult[]): AnalysisEntry[] {
  return rows.map((result) => ({ result, test, group: result.variant }));
}

export function analyze(entries: AnalysisEntry[]): Analysis {
  const first = entries[0]?.test;
  const nc = first ? first.closedPoints.length : 0;
  const no = first ? first.openPoints.length : 0;
  const Q = nc + no;
  const n = entries.length;
  const rows = entries.map((e) => e.result);
  const prc = (r: KsqResult) => (r.max ? (r.bal / r.max) * 100 : 0);

  const groupLabels = [...new Set(entries.map((e) => e.group))].sort((a, b) => a.localeCompare(b, 'az'));
  const groups = groupLabels.map((label) => ({ label, n: entries.filter((e) => e.group === label).length }));
  const multi = groups.length > 1;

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
  const keyOf = (e: AnalysisEntry) => variantKey(e.test, e.result.variant);

  const topOf = (counts: Record<string, number>) => {
    const top = Object.entries(counts).sort((x, y) => y[1] - x[1])[0];
    return top ? { o: top[0], c: top[1] } : null;
  };

  /** Standart kodları: hər test öz standartları ilə (birləşdirilmiş testlərdə fərqli ola bilər). */
  const stdCodes = (i: number) => {
    const codes = new Set<string>();
    entries.forEach((e) =>
      splitStd(i < nc ? e.test.closedStandards[i] : e.test.openStandards[i - nc]).forEach((c) => codes.add(c)),
    );
    return [...codes].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  };

  const stdMap = new Map<string, Omit<StandardStat, 'p'>>();
  const addStd = (codes: string[], earned: number, possible: number, q: QuestionStat) =>
    codes.forEach((code) => {
      const e = stdMap.get(code) ?? { s: code, earned: 0, possible: 0, qs: [] };
      e.earned += earned;
      e.possible += possible;
      if (!e.qs.includes(q)) e.qs.push(q);
      stdMap.set(code, e);
    });

  const qs: QuestionStat[] = [];

  for (let i = 0; i < nc; i++) {
    const q: QuestionStat = {
      no: i + 1, type: 'q', ok: 0, wrong: 0, blank: 0, rate: 0, top: null,
      earned: 0, possible: 0, std: stdCodes(i), byGroup: {}, divergent: false,
    };
    const wrongAll: Record<string, number> = {};
    const per: Record<string, { n: number; ok: number; wrong: number; counts: Record<string, number> }> = {};

    entries.forEach((e) => {
      const a = e.result.cavablar[i];
      const k = keyOf(e)[i];
      const points = e.test.closedPoints[i] ?? 0;
      const g = (per[e.group] ??= { n: 0, ok: 0, wrong: 0, counts: {} });
      g.n++;
      q.possible += points;
      let earned = 0;
      if (isManualResult(e.result)) {
        if (e.result.sehv.includes(i + 1)) g.wrong++;
        else {
          q.ok++;
          g.ok++;
          earned = points;
        }
      } else if (!a) q.blank++;
      else if (a === k) {
        q.ok++;
        g.ok++;
        earned = points;
      } else {
        wrongAll[a] = (wrongAll[a] ?? 0) + 1;
        g.counts[a] = (g.counts[a] ?? 0) + 1;
        g.wrong++;
      }
      q.earned += earned;
      addStd(splitStd(e.test.closedStandards[i]), earned, points, q);
    });

    q.wrong = n - q.ok - q.blank;
    q.rate = pc(q.ok, n);
    q.top = multi ? null : topOf(wrongAll);
    if (multi) {
      Object.entries(per).forEach(([label, g]) => {
        q.byGroup[label] = { n: g.n, rate: pc(g.ok, g.n), top: topOf(g.counts), wrong: g.wrong };
      });
    }
    qs.push(q);
  }

  for (let j = 0; j < no; j++) {
    const i = nc + j;
    const q: QuestionStat = {
      no: i + 1, type: 'a', ok: 0, wrong: 0, blank: 0, rate: 0, top: null,
      earned: 0, possible: 0, std: stdCodes(i), byGroup: {}, divergent: false,
    };
    const per: Record<string, { n: number; earned: number; possible: number; full: number; wrong: number }> = {};

    entries.forEach((e) => {
      const max = e.test.openPoints[j] ?? 0;
      const v = e.result.aciq[j];
      const g = (per[e.group] ??= { n: 0, earned: 0, possible: 0, full: 0, wrong: 0 });
      g.n++;
      g.possible += max;
      q.possible += max;
      let earned = 0;
      if (v === null || v === undefined) q.blank++;
      else {
        earned = Number(v) || 0;
        if (earned >= max) {
          q.ok++;
          g.full++;
        } else g.wrong++;
      }
      q.earned += earned;
      g.earned += earned;
      addStd(splitStd(e.test.openStandards[j]), earned, max, q);
    });

    q.wrong = n - q.ok - q.blank;
    q.rate = pc(q.earned, q.possible);
    if (multi) {
      Object.entries(per).forEach(([label, g]) => {
        q.byGroup[label] = { n: g.n, rate: pc(g.earned, g.possible), top: null, wrong: g.wrong };
      });
    }
    qs.push(q);
  }

  qs.forEach((q) => {
    const rates = Object.values(q.byGroup)
      .filter((g) => g.n > 0)
      .map((g) => g.rate);
    q.divergent = rates.length > 1 && Math.max(...rates) - Math.min(...rates) > DIVERGENCE_THRESHOLD;
  });

  const counts = entries.map((e) => {
    let c = 0;
    for (let i = 0; i < nc; i++) {
      const a = e.result.cavablar[i];
      if (isManualResult(e.result) ? !e.result.sehv.includes(i + 1) : a && a === keyOf(e)[i]) c++;
    }
    for (let j = 0; j < no; j++) {
      if (Number(e.result.aciq[j]) >= (e.test.openPoints[j] ?? 0)) c++;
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
    groups,
    manual: rows.filter(isManualResult).length,
  };
}

/** "A: 80%, B: 45%" — variant üzrə uğur. */
export function groupRates(q: QuestionStat): string {
  return Object.entries(q.byGroup)
    .filter(([, g]) => g.n)
    .sort(([a], [b]) => a.localeCompare(b, 'az'))
    .map(([label, g]) => `${label}: ${g.rate}%`)
    .join(', ');
}

/** "A: C (4), B: D (3)" — hər variant üzrə ən çox seçilən səhv. */
export function groupTops(q: QuestionStat): string {
  return Object.entries(q.byGroup)
    .filter(([, g]) => g.top)
    .sort(([a], [b]) => a.localeCompare(b, 'az'))
    .map(([label, g]) => `${label}: ${g.top!.o} (${g.top!.c})`)
    .join(', ');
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
    A.groups.length > 1
      ? q.type === 'a'
        ? ` Sual ${q.no} (açıq) üzrə uğur: ${groupRates(q)}.`
        : ` Sual ${q.no} üzrə ${Object.entries(q.byGroup)
            .filter(([, g]) => g.n)
            .map(([label, g]) =>
              `${label} variantında şagirdlərin ${pc(g.wrong, g.n)}%-i səhv cavab verib` +
              (g.top ? `, ən çox ${g.top.o} seçilib (${g.top.c} şagird)` : ''),
            )
            .join('; ')}.`
      : q.top
        ? ` Sual ${q.no} üzrə şagirdlərin ${pc(q.wrong, A.n)}%-i səhv cavab verib, ən çox ${q.top.o} variantı seçilib (${q.top.c} şagird).`
        : q.type === 'a'
          ? ` Sual ${q.no} (açıq) üzrə uğur ${q.rate}%.`
          : A.manual && q.wrong
            ? ` Sual ${q.no} üzrə şagirdlərin ${pc(q.wrong, A.n)}%-i səhv cavab verib.`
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

  const divergent = A.qs.filter((q) => q.divergent);
  const t2v = divergent.length
    ? `${t2}\nVariantlar arasında uğur fərqi 25%-dən çox olan suallar: ${divergent
        .map((q) => `${q.no} (${groupRates(q)})`)
        .join('; ')}. Bu sualların çətinliyi variantlarda eyni olmaya bilər.`
    : t2;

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

  return { t1, t2: t2v, t3, t4: steps.join('\n') };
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
    A.groups.length > 1
      ? q.type === 'a'
        ? ` Задание ${q.no} (открытое): успешность ${groupRates(q)}.`
        : ` По заданию ${q.no}: ${Object.entries(q.byGroup)
            .filter(([, g]) => g.n)
            .map(([label, g]) =>
              `в варианте ${label} неверно ответили ${pc(g.wrong, g.n)}% учащихся` +
              (g.top ? `, чаще всего выбирали ${g.top.o} (${g.top.c} уч.)` : ''),
            )
            .join('; ')}.`
      : q.top
        ? ` По заданию ${q.no} неверно ответили ${pc(q.wrong, A.n)}% учащихся, чаще всего выбирали вариант ${q.top.o} (${q.top.c} уч.).`
        : q.type === 'a'
          ? ` Задание ${q.no} (открытое): успешность ${q.rate}%.`
          : A.manual && q.wrong
            ? ` По заданию ${q.no} неверно ответили ${pc(q.wrong, A.n)}% учащихся.`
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

  const divergent = A.qs.filter((q) => q.divergent);
  const t2v = divergent.length
    ? `${t2}\nЗадания, в которых успешность вариантов различается более чем на 25%: ${divergent
        .map((q) => `${q.no} (${groupRates(q)})`)
        .join('; ')}. Сложность этих заданий в вариантах может быть неодинаковой.`
    : t2;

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

  return { t1, t2: t2v, t3, t4: steps.join('\n') };
}
