import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ksqApi } from '../../../../api';
import { apiErrorMessage } from '../../../../hooks/useApiError';
import { useToast } from '../../../../hooks/useToast';
import { formatScore, isManualResult, normalizeClass } from '../../../../lib/ksq';
import { buildResultsXlsx, safeFileName } from '../../../../lib/ksqExport';
import { useFileDelivery } from './FileDelivery';
import type { KsqProfile, KsqResult, KsqTest, SaveKsqResultRequest } from '../../../../types';
import { ManualPanel } from './ManualPanel';
import { ResultEditor } from './ResultEditor';
import { Button } from '../../../ui/Button';
import { EmptyState } from '../../../ui/EmptyState';
import { ErrorNote } from '../../../ui/ErrorNote';
import { Select } from '../../../ui/Select';
import { Spinner } from '../../../ui/Spinner';
import { StatCard } from '../../../ui/StatCard';
import { AnalysisPanel } from './AnalysisPanel';
import { Chip } from '../../../ui/Chip';
import type { AnalysisEntry } from '../../../../lib/ksqAnalysis';

/** Sinif filtri: "sinif yazılmayıb" seçimi. */
const NO_CLASS = '__none';

const emptyProfile: KsqProfile = { school: '', teacher: '', classSizes: [] };

interface ResultsPanelProps {
  tests: KsqTest[];
  /** Tab görünəndə siyahı yenilənir — Yoxla-da saxlanan nəticələr dərhal görünsün. */
  active: boolean;
  onTestSaved: (test: KsqTest) => void;
}

/** Adın sonundakı variant hərfi: "9-cu sinif KSQ-1 A" → { base: "9-cu sinif ksq-1", letter: "A" }. */
function splitVariantName(name: string) {
  const m = name.trim().match(/^(.*?)[\s\-_.,(]*(?:variant[ıi]?\s*)?\(?([AB])\)?(?:\s*variant[ıi]?)?\s*$/i);
  if (!m || !m[1].trim()) return null;
  return { base: m[1].trim().toLocaleLowerCase('az'), letter: m[2].toUpperCase() };
}

/** Eyni sual sayı (qapalı və açıq) — birləşdirmək olar. */
function sameShape(a: KsqTest, b: KsqTest) {
  return a.closedPoints.length === b.closedPoints.length && a.openPoints.length === b.openPoints.length;
}

const mergeKey = (id: string) => `ksq_merge_${id}`;

function readMerge(id: string): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(mergeKey(id)) ?? '[]');
    return Array.isArray(raw) ? raw.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeMerge(id: string, ids: string[]) {
  try {
    if (ids.length) localStorage.setItem(mergeKey(id), JSON.stringify(ids));
    else localStorage.removeItem(mergeKey(id));
  } catch {
    /* brauzer yaddaşı yoxdursa birləşmə yalnız bu səhifədə qalır */
  }
}

function inClass(result: KsqResult, filter: string) {
  if (!filter) return true;
  return filter === NO_CLASS ? !result.sinif.trim() : result.sinif === filter;
}

export function ResultsPanel({ tests, active, onTestSaved }: ResultsPanelProps) {
  const { toast } = useToast();
  const { deliver, panel: filePanel } = useFileDelivery(toast);

  // Artifaktdakı kimi: susmaya görə ən son yaradılan test seçilir.
  const [testId, setTestId] = useState(() => tests[tests.length - 1]?.id ?? '');
  const [sinif, setSinif] = useState('');
  const [items, setItems] = useState<KsqResult[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [assignClass, setAssignClass] = useState('');
  /** Redaktə olunan nəticə. */
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  /** Başqa sinfə köçürmək üçün seçilmiş nəticələr. */
  const [selected, setSelected] = useState<string[]>([]);
  const [moveTo, setMoveTo] = useState('');
  const [moving, setMoving] = useState(false);
  /** "Hazır nəticələri daxil et" açıqdır. */
  const [manualOpen, setManualOpen] = useState(false);
  const autoClassFor = useRef('');
  const [profile, setProfile] = useState<KsqProfile>(emptyProfile);
  const profileLoaded = useRef(false);
  const profileTimer = useRef<number | undefined>(undefined);
  /** Seçilmiş testlə birləşdirilən digər testlər (A/B ayrı saxlanıbsa). Brauzerdə yadda qalır. */
  const [merged, setMerged] = useState<string[]>(() => (testId ? readMerge(testId) : []));

  useEffect(() => {
    setMerged(testId ? readMerge(testId).filter((id) => tests.some((t) => t.id === id)) : []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testId]);

  const mergedKey = merged.join(',');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const ids = testId ? [testId, ...mergedKey.split(',').filter(Boolean)] : [];
      if (ids.length <= 1) {
        const data = await ksqApi.results({ testId: testId || undefined });
        setItems(data.items);
      } else {
        const lists = await Promise.all(ids.map((id) => ksqApi.results({ testId: id })));
        setItems(lists.flatMap((l) => l.items));
      }
    } catch (err) {
      setError(apiErrorMessage(err, 'Nəticələr yüklənmədi.'));
    } finally {
      setLoading(false);
    }
  }, [testId, mergedKey]);

  useEffect(() => {
    if (active) void load();
  }, [active, load]);

  useEffect(() => {
    if (!active || profileLoaded.current) return;
    profileLoaded.current = true;
    ksqApi
      .profile()
      .then(setProfile)
      .catch(() => {
        /* profil yoxdursa boş sahələrlə davam edilir */
      });
  }, [active]);

  // Filtrdəki test silinibsə ən son testə keçilir.
  useEffect(() => {
    if (testId && !tests.some((t) => t.id === testId)) setTestId(tests[tests.length - 1]?.id ?? '');
  }, [tests, testId]);

  /** Profil dəyişikliyi bir az gözləyib saxlanılır — hər hərfdə sorğu getməsin. */
  function changeProfile(next: KsqProfile) {
    setProfile(next);
    window.clearTimeout(profileTimer.current);
    profileTimer.current = window.setTimeout(() => {
      ksqApi.saveProfile(next).catch((err) => toast(apiErrorMessage(err, 'Məlumatlar saxlanmadı.')));
    }, 800);
  }

  const all = useMemo(() => items ?? [], [items]);
  const classes = useMemo(
    () => [...new Set(all.map((r) => r.sinif).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'az')),
    [all],
  );
  const hasNoClass = all.some((r) => !r.sinif.trim());

  // Sinif filtri susmaya görə son yoxlanan sinif olur (Yoxla bölməsində yazılan).
  useEffect(() => {
    if (!items || autoClassFor.current === testId) return;
    autoClassFor.current = testId;
    let last = '';
    try {
      last = localStorage.getItem('ksq_last_class') ?? '';
    } catch {
      /* yoxdursa susmaya görə qalır */
    }
    if (last && classes.includes(last)) setSinif(last);
  }, [items, classes, testId]);

  // Filtr dəyişəndə seçim sıfırlanır.
  useEffect(() => {
    setSelected([]);
    setEditingId(null);
  }, [testId, sinif]);
  const rows = useMemo(
    () =>
      all
        .filter((r) => inClass(r, sinif))
        .sort((a, b) => (a.ad || '').localeCompare(b.ad || '', 'az', { numeric: true })),
    [all, sinif],
  );

  const test = tests.find((t) => t.id === testId) ?? null;
  const testById = useMemo(() => new Map(tests.map((t) => [t.id, t])), [tests]);
  const mergedTests = useMemo(
    () => merged.map((id) => testById.get(id)).filter((t): t is KsqTest => Boolean(t)),
    [merged, testById],
  );
  const isMerged = Boolean(test) && mergedTests.length > 0;

  /** Birləşdirməyə uyğun testlər: sual sayı eyni; adı "…A"/"…B" kimi uyğun gələn tövsiyə olunur. */
  const candidates = useMemo(() => {
    if (!test) return [];
    const own = splitVariantName(test.name);
    return tests
      .filter((t) => t.id !== test.id && sameShape(t, test))
      .map((t) => {
        const other = splitVariantName(t.name);
        return { test: t, recommended: Boolean(own && other && own.base === other.base && own.letter !== other.letter) };
      })
      .sort((a, b) => Number(b.recommended) - Number(a.recommended) || a.test.name.localeCompare(b.test.name, 'az'));
  }, [test, tests]);

  function toggleMerge(id: string) {
    if (!testId) return;
    const next = merged.includes(id) ? merged.filter((x) => x !== id) : [...merged, id];
    setMerged(next);
    writeMerge(testId, next);
  }

  /**
   * Variant etiketi: birləşdirilmiş testlərdə testin adındakı hərf (A/B; yoxdursa testin adı),
   * tək testdə şagirdin öz variantı.
   */
  const groupOf = useCallback(
    (r: KsqResult) => {
      if (!isMerged) return r.variant;
      const t = testById.get(r.testId);
      const all = [test!, ...mergedTests];
      const letters = all.map((x) => splitVariantName(x.name)?.letter ?? null);
      const unique = letters.every(Boolean) && new Set(letters).size === letters.length;
      if (!t) return r.variant;
      return unique ? splitVariantName(t.name)!.letter : t.name;
    },
    [isMerged, testById, test, mergedTests],
  );

  const entriesFor = useCallback(
    (list: KsqResult[]): AnalysisEntry[] =>
      list
        .map((r) => ({ result: r, test: testById.get(r.testId) ?? test, group: groupOf(r) }))
        .filter((e): e is AnalysisEntry => Boolean(e.test)),
    [testById, test, groupOf],
  );

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`${name || 'Bu şagirdin'} nəticəsi silinsin?`)) return;
    try {
      await ksqApi.deleteResult(id);
      setItems((current) => (current ? current.filter((r) => r.id !== id) : current));
      toast('Nəticə silindi.');
    } catch (err) {
      toast(apiErrorMessage(err, 'Nəticə silinmədi.'));
    }
  }

  async function handleAssign() {
    const value = normalizeClass(assignClass);
    if (!value) {
      toast('Sinfi yazın.');
      return;
    }
    if (!testId) return;
    try {
      // Birləşdirilmiş testlərin sinifsiz nəticələri də eyni sinfə aid edilir.
      let updated = 0;
      for (const id of [testId, ...merged]) updated += await ksqApi.assignClass(id, value);
      setAssignClass('');
      await load();
      setSinif(value);
      toast(`${updated} nəticə ${value} sinfinə aid edildi`);
    } catch (err) {
      toast(apiErrorMessage(err, 'Sinfə aid edilmədi.'));
    }
  }

  async function handleExport() {
    if (!rows.length) {
      toast('Yükləmək üçün nəticə yoxdur.');
      return;
    }
    const title = (test?.name ?? 'Bütün testlər') + (sinif && sinif !== NO_CLASS ? ` — ${sinif}` : '');
    const sorted = [...rows].sort(
      (a, b) => a.sinif.localeCompare(b.sinif, 'az') || (a.ad || '').localeCompare(b.ad || '', 'az', { numeric: true }),
    );
    try {
      const entries = sorted.map((r) => ({ result: r, test: testById.get(r.testId) ?? test, group: groupOf(r) }));
      const blob = await buildResultsXlsx(entries, isMerged ? `${title} (birləşdirilmiş)` : title);
      await deliver(blob, safeFileName(`${test?.name ?? 'ksq'}${sinif && sinif !== NO_CLASS ? '_' + sinif : ''}_netice`, '.xlsx'), 'Excel faylı yükləndi');
    } catch {
      toast('Fayl yaradılmadı.');
    }
  }

  // Təhlil sinif üzrə aparılır: bir neçə sinif varsa və filtr seçilməyibsə, sinif seçmək istənir.
  const analysis = useMemo(() => {
    if (!test) return null;
    // Hazır nəticələr də daxildir: onlarda hərf yoxdur, düz/səhv `sehv`-dən götürülür.
    const withAnswers = all;
    if (!withAnswers.length) return null;
    const named = [...new Set(withAnswers.map((r) => r.sinif.trim()).filter(Boolean))];
    if (!sinif && named.length > 1) return { pick: true as const };
    const effective =
      sinif || (named.length === 1 && !withAnswers.some((r) => !r.sinif.trim()) ? named[0] : '');
    const list = withAnswers.filter((r) => inClass(r, effective));
    return { pick: false as const, entries: entriesFor(list), sinif: effective === NO_CLASS ? '' : effective };
  }, [test, all, sinif, entriesFor]);

  /** Adsız nəticələr "Adsız şagird 1, 2…" kimi nömrələnir ki, bir-birindən seçilsin. */
  const unnamedNo = useMemo(() => {
    const map = new Map<string, number>();
    rows.filter((r) => !r.ad.trim()).forEach((r, i) => map.set(r.id, i + 1));
    return map;
  }, [rows]);

  /** Nəticəni yenidən saxlayır (bal serverdə yenidən hesablanır), sonra köhnəsini silir. */
  async function replaceResult(old: KsqResult, request: SaveKsqResultRequest) {
    const saved = await ksqApi.saveResult(request);
    try {
      await ksqApi.deleteResult(old.id);
    } catch {
      toast('Köhnə nəticə silinmədi — siyahıda iki dəfə görünə bilər, artığını silin.');
    }
    return saved;
  }

  async function handleEditSave(old: KsqResult, request: SaveKsqResultRequest) {
    setEditSaving(true);
    try {
      const saved = await replaceResult(old, request);
      setItems((current) => (current ? [saved, ...current.filter((r) => r.id !== old.id)] : current));
      setEditingId(null);
      toast('Nəticə yeniləndi.');
    } catch (err) {
      toast(apiErrorMessage(err, 'Nəticə saxlanmadı.'));
    } finally {
      setEditSaving(false);
    }
  }

  async function handleMove() {
    const target = normalizeClass(moveTo);
    if (!target) {
      toast('Hansı sinfə köçürüləcəyini yazın.');
      return;
    }
    const list = rows.filter((r) => selected.includes(r.id));
    if (!list.length) return;
    setMoving(true);
    let moved = 0;
    try {
      for (const r of list) {
        await replaceResult(r, {
          testId: r.testId,
          sinif: target,
          ad: r.ad,
          variant: r.variant,
          kod: r.kod,
          cavablar: r.cavablar,
          aciq: r.aciq,
          ...(isManualResult(r) ? { sehv: r.sehv } : {}),
        });
        moved++;
      }
      toast(`${moved} nəticə ${target} sinfinə köçürüldü.`);
    } catch (err) {
      toast(apiErrorMessage(err, `${moved} nəticə köçürüldü, qalanları köçürülmədi.`));
    } finally {
      setMoving(false);
      setSelected([]);
      setMoveTo('');
      await load();
    }
  }

  /** Hazır nəticələr saxlanandan sonra həmin test və sinif açılır, təhlil dərhal görünür. */
  function handleManualSaved(saved: KsqTest, savedClass: string) {
    try {
      localStorage.setItem('ksq_last_class', savedClass);
    } catch {
      /* yaddaş yoxdursa sinif onsuz da aşağıda seçilir */
    }
    autoClassFor.current = saved.id;
    setManualOpen(false);
    setSinif(savedClass);
    if (saved.id === testId) void load();
    else {
      setItems(null);
      setTestId(saved.id);
    }
  }

  const average = rows.length ? rows.reduce((t, r) => t + r.bal, 0) / rows.length : 0;
  const best = rows.length ? Math.max(...rows.map((r) => r.bal)) : 0;

  if (manualOpen) {
    return (
      <ManualPanel
        tests={tests}
        initialTestId={testId}
        initialClass={sinif === NO_CLASS ? '' : sinif}
        onTestSaved={onTestSaved}
        onSaved={handleManualSaved}
        onClose={() => setManualOpen(false)}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-3 rounded-2xl border border-[#bddae5] bg-online-bg p-5 sm:flex sm:items-center sm:justify-between sm:gap-6 sm:space-y-0">
        <div>
          <h3 className="font-heading text-base font-bold text-brand-navy">Vərəqləri özünüz yoxlamısınız?</h3>
          <p className="mt-1 text-sm text-brand-slate">
            Sinfin nəticəsini əllə yazın və ya siyahının şəklini çəkin. Təhlil, Excel və Word eyni qaydada hazırlanacaq.
          </p>
        </div>
        <Button className="w-full shrink-0 sm:w-auto" onClick={() => setManualOpen(true)}>
          Hazır nəticələri daxil et
        </Button>
      </div>

      <div className="card space-y-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Select
            name="ksqResultTest"
            label="Test"
            value={testId}
            onChange={(e) => {
              setTestId(e.target.value);
              setSinif('');
            }}
          >
            <option value="">Bütün testlər</option>
            {tests.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
          <Select name="ksqResultClass" label="Sinif" value={sinif} onChange={(e) => setSinif(e.target.value)}>
            <option value="">Bütün siniflər</option>
            {classes.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            {hasNoClass && <option value={NO_CLASS}>Sinif yazılmayıb</option>}
          </Select>
        </div>

        {test && candidates.length > 0 && (
          <div className="space-y-2 rounded-xl border border-brand-borderLight bg-brand-chipBg/60 px-4 py-3">
            <p className="font-heading text-[13px] font-semibold text-brand-navy">Variantları birləşdir</p>
            <p className="text-[13px] text-brand-muted">
              A və B variantları ayrı test kimi saxlanıbsa, digər variantı seçin — nəticələr, təhlil, Word və Excel
              bütün sinif üzrə birlikdə çıxacaq. Hər şagird öz testinin açarı ilə hesablanır.
            </p>
            <div className="flex flex-wrap gap-2">
              {candidates.map(({ test: t, recommended }) => (
                <Chip key={t.id} active={merged.includes(t.id)} onClick={() => toggleMerge(t.id)}>
                  {merged.includes(t.id) ? '✓ ' : '+ '}
                  {t.name}
                  {recommended ? ' (tövsiyə)' : ''}
                </Chip>
              ))}
            </div>
            {isMerged && (
              <p className="text-[12px] text-brand-faint">
                Birləşdirilib: {[test, ...mergedTests].map((t) => t.name).join(' + ')}. Ləğv etmək üçün düyməyə yenidən
                basın.
              </p>
            )}
          </div>
        )}

        {sinif === NO_CLASS && rows.length > 0 && testId && (
          <div className="space-y-2 rounded-xl bg-paid-bg px-4 py-3 text-sm text-brand-slate">
            <p>
              Bu nəticələrdə sinif yazılmayıb. Sinfi yazıb bu nəticələri ona aid edin — sonra sinif üzrə təhlil
              açılacaq.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={20}
                placeholder="məs. 9B"
                value={assignClass}
                onChange={(e) => setAssignClass(e.target.value)}
                className="w-32 rounded-xl border border-brand-border bg-white px-3 py-2 text-sm text-brand-ink focus:border-brand-blue"
              />
              <Button size="sm" onClick={handleAssign}>
                Sinfə aid et
              </Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <StatCard label="Şagird" value={String(rows.length)} />
          <StatCard label="Orta bal" value={rows.length ? formatScore(Math.round(average * 10) / 10) : '—'} />
          <StatCard label="Ən yüksək" value={rows.length ? formatScore(best) : '—'} />
        </div>

        <ErrorNote message={error} />

        {unnamedNo.size > 0 && (
          <div className="rounded-xl bg-paid-bg px-4 py-3 text-sm text-paid-text">
            {unnamedNo.size} nəticədə şagirdin adı yazılmayıb. Sətirdəki "Redaktə et" ilə adı yaza bilərsiniz.
          </div>
        )}

        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-brand-borderLight bg-brand-chipBg/60 px-4 py-3 text-sm text-brand-slate">
            <span>Seçilmiş {selected.length} nəticəni</span>
            <input
              type="text"
              maxLength={20}
              placeholder="məs. 9B"
              list="ksqMoveClasses"
              autoComplete="off"
              value={moveTo}
              onChange={(e) => setMoveTo(e.target.value)}
              className="w-28 rounded-xl border border-brand-border bg-white px-3 py-2 text-base text-brand-ink focus:border-brand-blue lg:text-sm"
            />
            <datalist id="ksqMoveClasses">
              {classes.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <span>sinfinə</span>
            <Button size="sm" onClick={handleMove} disabled={moving}>
              {moving ? 'Köçürülür…' : 'Köçür'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected([])} disabled={moving}>
              Seçimi ləğv et
            </Button>
          </div>
        )}

        {loading && !items ? (
          <Spinner />
        ) : rows.length === 0 ? (
          <EmptyState
            title="Hələ nəticə yoxdur"
            text="Yoxladığınız kartlar və əllə daxil etdiyiniz nəticələr burada görünəcək."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead className="border-b border-brand-borderLight text-[12px] uppercase tracking-[.06em] text-brand-faint">
                <tr>
                  <th className="w-8 px-1 py-3">
                    <input
                      type="checkbox"
                      aria-label="Hamısını seç"
                      className="h-4 w-4"
                      checked={rows.length > 0 && selected.length === rows.length}
                      onChange={(e) => setSelected(e.target.checked ? rows.map((r) => r.id) : [])}
                    />
                  </th>
                  <th className="px-2 py-3 font-semibold">Şagird</th>
                  <th className="px-2 py-3 font-semibold">Var.</th>
                  <th className="px-2 py-3 font-semibold">Bal</th>
                  <th className="px-2 py-3 font-semibold">Səhv suallar</th>
                  <th className="px-2 py-3" aria-label="Əməliyyat" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <Fragment key={r.id}>
                  <tr className={`border-b border-brand-borderLight last:border-0 ${r.ad.trim() ? '' : 'bg-paid-bg/60'}`}>
                    <td className="px-1 py-3 align-top">
                      <input
                        type="checkbox"
                        aria-label={`${r.ad || 'Adsız şagird'} seç`}
                        className="mt-1 h-4 w-4"
                        checked={selected.includes(r.id)}
                        onChange={(e) =>
                          setSelected((cur) => (e.target.checked ? [...cur, r.id] : cur.filter((x) => x !== r.id)))
                        }
                      />
                    </td>
                    <td className="px-2 py-3">
                      <p className="font-medium text-brand-navy">
                        {r.ad || `Adsız şagird ${unnamedNo.get(r.id) ?? ''}`.trim()}
                        {!r.ad.trim() && <span className="ml-2 text-xs font-normal text-paid-text">Ad yazılmayıb</span>}
                      </p>
                      <p className="text-xs text-brand-faint">
                        {[r.sinif, testId ? '' : r.test, r.kod ? `Kod ${r.kod}` : ''].filter(Boolean).join(' · ')}
                      </p>
                    </td>
                    <td className="px-2 py-3 font-heading font-semibold">{groupOf(r)}</td>
                    <td className="whitespace-nowrap px-2 py-3 font-heading font-bold text-brand-navy">
                      {formatScore(r.bal)}
                      <span className="font-semibold text-brand-faint">/{formatScore(r.max)}</span>
                    </td>
                    <td className="px-2 py-3 text-brand-slate">{r.sehv.length ? r.sehv.join(', ') : '—'}</td>
                    <td className="whitespace-nowrap px-2 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setEditingId(editingId === r.id ? null : r.id)}
                        disabled={!testById.get(r.testId)}
                        className="mr-1 rounded-full px-3 py-2 text-[13px] font-semibold text-brand-blue transition hover:bg-brand-chipBg disabled:opacity-40"
                      >
                        Redaktə et
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(r.id, r.ad)}
                        aria-label={`${r.ad || 'Nəticəni'} sil`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-danger-text transition hover:bg-danger-bg"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                  {editingId === r.id && testById.get(r.testId) && (
                    <tr>
                      <td colSpan={6} className="px-0 pb-4">
                        <ResultEditor
                          result={r}
                          test={testById.get(r.testId)!}
                          classes={classes}
                          saving={editSaving}
                          onSave={(req) => void handleEditSave(r, req)}
                          onCancel={() => setEditingId(null)}
                        />
                      </td>
                    </tr>
                  )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Button variant="secondary" onClick={handleExport} disabled={rows.length === 0}>
          Excel cədvəli kimi yüklə
        </Button>
        {filePanel}
      </div>

      {test && analysis?.pick && (
        <div className="card text-sm text-brand-slate">
          <h3 className="mb-2 font-heading text-[12px] font-semibold uppercase tracking-[.07em] text-brand-faint">
            KSQ təhlili
          </h3>
          Təhlil sinif üzrə aparılır. Yuxarıdan sinfi seçin.
        </div>
      )}

      {test && analysis && !analysis.pick && analysis.entries.length > 0 && (
        <AnalysisPanel
          key={`${test.id}|${mergedKey}|${analysis.sinif}`}
          test={test}
          entries={analysis.entries}
          sinif={analysis.sinif}
          profile={profile}
          onProfileChange={changeProfile}
          onTestSaved={onTestSaved}
        />
      )}
    </div>
  );
}
