import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ksqApi } from '../../../../api';
import { apiErrorMessage } from '../../../../hooks/useApiError';
import { useToast } from '../../../../hooks/useToast';
import { formatScore } from '../../../../lib/ksq';
import { buildResultsXlsx, downloadBlob, safeFileName } from '../../../../lib/ksqExport';
import type { KsqProfile, KsqResult, KsqTest } from '../../../../types';
import { Button } from '../../../ui/Button';
import { EmptyState } from '../../../ui/EmptyState';
import { ErrorNote } from '../../../ui/ErrorNote';
import { Select } from '../../../ui/Select';
import { Spinner } from '../../../ui/Spinner';
import { StatCard } from '../../../ui/StatCard';
import { AnalysisPanel } from './AnalysisPanel';

/** Sinif filtri: "sinif yazılmayıb" seçimi. */
const NO_CLASS = '__none';

const emptyProfile: KsqProfile = { school: '', teacher: '', classSizes: [] };

interface ResultsPanelProps {
  tests: KsqTest[];
  /** Tab görünəndə siyahı yenilənir — Yoxla-da saxlanan nəticələr dərhal görünsün. */
  active: boolean;
  onTestSaved: (test: KsqTest) => void;
}

function inClass(result: KsqResult, filter: string) {
  if (!filter) return true;
  return filter === NO_CLASS ? !result.sinif.trim() : result.sinif === filter;
}

export function ResultsPanel({ tests, active, onTestSaved }: ResultsPanelProps) {
  const { toast } = useToast();

  // Artifaktdakı kimi: susmaya görə ən son yaradılan test seçilir.
  const [testId, setTestId] = useState(() => tests[tests.length - 1]?.id ?? '');
  const [sinif, setSinif] = useState('');
  const [items, setItems] = useState<KsqResult[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [assignClass, setAssignClass] = useState('');
  const [profile, setProfile] = useState<KsqProfile>(emptyProfile);
  const profileLoaded = useRef(false);
  const profileTimer = useRef<number | undefined>(undefined);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await ksqApi.results({ testId: testId || undefined });
      setItems(data.items);
    } catch (err) {
      setError(apiErrorMessage(err, 'Nəticələr yüklənmədi.'));
    } finally {
      setLoading(false);
    }
  }, [testId]);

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
  const rows = useMemo(
    () =>
      all
        .filter((r) => inClass(r, sinif))
        .sort((a, b) => (a.ad || '').localeCompare(b.ad || '', 'az', { numeric: true })),
    [all, sinif],
  );

  const test = tests.find((t) => t.id === testId) ?? null;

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
    const value = assignClass.trim();
    if (!value) {
      toast('Sinfi yazın.');
      return;
    }
    if (!testId) return;
    try {
      const updated = await ksqApi.assignClass(testId, value);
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
      const blob = await buildResultsXlsx(test, sorted, title);
      downloadBlob(blob, safeFileName(`${test?.name ?? 'ksq'}${sinif && sinif !== NO_CLASS ? '_' + sinif : ''}_netice`, '.xlsx'));
      toast('Excel faylı yükləndi');
    } catch {
      toast('Fayl yaradılmadı.');
    }
  }

  // Təhlil sinif üzrə aparılır: bir neçə sinif varsa və filtr seçilməyibsə, sinif seçmək istənir.
  const analysis = useMemo(() => {
    if (!test) return null;
    const withAnswers = all.filter((r) => r.cavablar.length > 0);
    if (!withAnswers.length) return null;
    const named = [...new Set(withAnswers.map((r) => r.sinif.trim()).filter(Boolean))];
    if (!sinif && named.length > 1) return { pick: true as const };
    const effective =
      sinif || (named.length === 1 && !withAnswers.some((r) => !r.sinif.trim()) ? named[0] : '');
    const list = withAnswers.filter((r) => inClass(r, effective));
    return { pick: false as const, rows: list, sinif: effective === NO_CLASS ? '' : effective };
  }, [test, all, sinif]);

  const average = rows.length ? rows.reduce((t, r) => t + r.bal, 0) / rows.length : 0;
  const best = rows.length ? Math.max(...rows.map((r) => r.bal)) : 0;

  return (
    <div className="space-y-5">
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

        {loading && !items ? (
          <Spinner />
        ) : rows.length === 0 ? (
          <EmptyState
            title="Hələ yoxlanmış kart yoxdur"
            text="Saxladığınız nəticələr burada görünəcək."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead className="border-b border-brand-borderLight text-[12px] uppercase tracking-[.06em] text-brand-faint">
                <tr>
                  <th className="px-2 py-3 font-semibold">Şagird</th>
                  <th className="px-2 py-3 font-semibold">Var.</th>
                  <th className="px-2 py-3 font-semibold">Bal</th>
                  <th className="px-2 py-3 font-semibold">Səhv suallar</th>
                  <th className="px-2 py-3" aria-label="Əməliyyat" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-brand-borderLight last:border-0">
                    <td className="px-2 py-3">
                      <p className="font-medium text-brand-navy">{r.ad || 'Adsız şagird'}</p>
                      <p className="text-xs text-brand-faint">
                        {[r.sinif, testId ? '' : r.test, r.kod ? `Kod ${r.kod}` : ''].filter(Boolean).join(' · ')}
                      </p>
                    </td>
                    <td className="px-2 py-3 font-heading font-semibold">{r.variant}</td>
                    <td className="whitespace-nowrap px-2 py-3 font-heading font-bold text-brand-navy">
                      {formatScore(r.bal)}
                      <span className="font-semibold text-brand-faint">/{formatScore(r.max)}</span>
                    </td>
                    <td className="px-2 py-3 text-brand-slate">{r.sehv.length ? r.sehv.join(', ') : '—'}</td>
                    <td className="px-2 py-3 text-right">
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
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Button variant="secondary" onClick={handleExport} disabled={rows.length === 0}>
          Excel cədvəli kimi yüklə
        </Button>
      </div>

      {test && analysis?.pick && (
        <div className="card text-sm text-brand-slate">
          <h3 className="mb-2 font-heading text-[12px] font-semibold uppercase tracking-[.07em] text-brand-faint">
            KSQ təhlili
          </h3>
          Təhlil sinif üzrə aparılır. Yuxarıdan sinfi seçin.
        </div>
      )}

      {test && analysis && !analysis.pick && analysis.rows.length > 0 && (
        <AnalysisPanel
          key={`${test.id}|${analysis.sinif}`}
          test={test}
          rows={analysis.rows}
          sinif={analysis.sinif}
          profile={profile}
          onProfileChange={changeProfile}
          onTestSaved={onTestSaved}
        />
      )}
    </div>
  );
}
