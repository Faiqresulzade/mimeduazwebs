import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ksqApi } from '../../../../api';
import { apiErrorMessage } from '../../../../hooks/useApiError';
import { useToast } from '../../../../hooks/useToast';
import { docxText, isDocx } from '../../../../lib/docx';
import { downscaleImage, formatScore } from '../../../../lib/ksq';
import {
  analyze,
  autoText,
  groupTops,
  level,
  type AnalysisEntry,
  type AnalysisLang,
  type AnalysisTexts,
} from '../../../../lib/ksqAnalysis';
import { buildAnalysisDocx } from '../../../../lib/ksqExport';
import { useFileDelivery } from './FileDelivery';
import type { KsqProfile, KsqTest, SaveKsqTestRequest } from '../../../../types';
import { Button } from '../../../ui/Button';
import { Chip } from '../../../ui/Chip';
import { Input } from '../../../ui/Input';
import { AI_MAX_IMAGES, QuotaNote, useKsqQuota } from './quota';

const LANG_KEY = 'ksq_analysis_lang';

function readLang(): AnalysisLang {
  try {
    return localStorage.getItem(LANG_KEY) === 'ru' ? 'ru' : 'az';
  } catch {
    return 'az';
  }
}

function toRequest(test: KsqTest): SaveKsqTestRequest {
  return {
    name: test.name,
    closedPoints: test.closedPoints,
    openPoints: test.openPoints,
    keyA: test.keyA,
    keyB: test.keyB,
    closedStandards: test.closedStandards,
    openStandards: test.openStandards,
    openQuestions: test.openQuestions,
    fenn: test.fenn,
    ksqNo: test.ksqNo,
  };
}

const th = 'border border-brand-borderLight bg-online-bg px-2 py-1.5 text-left text-[12px] font-semibold text-brand-navy';
const td = 'border border-brand-borderLight px-2 py-1.5 align-top';
const textareaClass =
  'w-full rounded-xl border border-brand-border bg-white px-3 py-2 text-sm leading-relaxed text-brand-ink focus:border-brand-blue';

interface AnalysisPanelProps {
  /** Əsas test (fənn, KSQ №, standartlar bunda saxlanır). */
  test: KsqTest;
  /** Təhlilə daxil olan nəticələr — hər biri öz testi və variantı ilə. */
  entries: AnalysisEntry[];
  /** Ekranda göstərilən sinif ("" — sinif yazılmayıb). */
  sinif: string;
  profile: KsqProfile;
  onProfileChange: (profile: KsqProfile) => void;
  onTestSaved: (test: KsqTest) => void;
}

/** KSQ təhlili — artifaktdakı 5 bölmə, Azərbaycan və ya rus dilində Word sənədi. */
export function AnalysisPanel({ test, entries, sinif, profile, onProfileChange, onTestSaved }: AnalysisPanelProps) {
  const { toast } = useToast();
  const { deliver, panel: filePanel } = useFileDelivery(toast);
  const [lang, setLang] = useState<AnalysisLang>(readLang);
  const [texts, setTexts] = useState<Record<string, AnalysisTexts>>({});
  const [date, setDate] = useState(() => new Date().toLocaleDateString('az-AZ'));
  const [fenn, setFenn] = useState(test.fenn || 'Kimya');
  const [ksqNo, setKsqNo] = useState(test.ksqNo);
  const [stdStatus, setStdStatus] = useState<{ text: string; warn?: boolean; busy?: boolean } | null>(null);
  const [exporting, setExporting] = useState(false);
  const stdInput = useRef<HTMLInputElement>(null);
  const { canUse, refresh: refreshQuota } = useKsqQuota();

  const A = useMemo(() => analyze(entries), [entries]);
  const multi = A.groups.length > 1;
  const key = `${test.id}|${sinif}|${lang}|${A.n}|${A.groups.map((g) => g.label + g.n).join(',')}`;
  const T = texts[key] ?? autoText(A, lang);
  const RU = lang === 'ru';

  const sizeKey = sinif || '—';
  const size = profile.classSizes.find((c) => c.sinif === sizeKey)?.count ?? null;
  const absent = size ? Math.max(0, size - A.n) : null;
  const hasStd = entries.some((e) => e.test.closedStandards.some(Boolean) || e.test.openStandards.some(Boolean));

  const labels = RU
    ? [
        'Хорошо усвоенные стандарты',
        'Стандарты, вызвавшие затруднения, и типичные ошибки',
        'Задания / навыки, требующие дополнительной работы',
        'Работа с отстающими учащимися и дальнейшие шаги',
      ]
    : [
        'Şagirdlərin daha yaxşı mənimsədikləri standartlar',
        'Çətinlik çəkdikləri standartlar və tipik səhvlər',
        'Əlavə iş tələb edən suallar / bacarıqlar',
        'Çətinlik çəkən şagirdlərlə görüləcək işlər və növbəti addımlar',
      ];

  function chooseLang(next: AnalysisLang) {
    setLang(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      /* brauzer yaddaşı əlçatan deyil — seçim yalnız bu səhifədə qalır */
    }
  }

  function setText(field: keyof AnalysisTexts, value: string) {
    setTexts((current) => ({ ...current, [key]: { ...T, [field]: value } }));
  }

  function setSize(raw: string) {
    const value = Number(raw);
    const others = profile.classSizes.filter((c) => c.sinif !== sizeKey);
    onProfileChange({
      ...profile,
      classSizes: value > 0 ? [...others, { sinif: sizeKey, count: Math.min(200, Math.round(value)) }] : others,
    });
  }

  async function saveTestMeta(patch: Partial<Pick<KsqTest, 'fenn' | 'ksqNo' | 'closedStandards' | 'openStandards'>>) {
    try {
      const saved = await ksqApi.updateTest(test.id, { ...toRequest(test), ...patch });
      onTestSaved(saved);
      return saved;
    } catch (error) {
      toast(apiErrorMessage(error, 'Test yenilənmədi.'));
      return null;
    }
  }

  async function readStandards(event: ChangeEvent<HTMLInputElement>) {
    const all = Array.from(event.target.files ?? []);
    event.target.value = '';
    const docs = all.filter(isDocx);
    const files = [...docs, ...all.filter((f) => f.type.startsWith('image/')).slice(0, AI_MAX_IMAGES)];
    if (!files.length) return;

    setStdStatus({ text: 'Standartlar oxunur…', busy: true });
    try {
      const images = await Promise.all(
        files.filter((f) => f.type.startsWith('image/')).map((f) => downscaleImage(f)),
      );
      let text = '';
      for (const doc of files.filter(isDocx)) text += `\n${await docxText(doc)}`;

      const result = await ksqApi.aiStandards(images, text.trim() || undefined);
      const list = (Array.isArray(result.suallar) ? result.suallar : []).filter((x) => x && Number(x.n) > 0 && x.standart);
      if (!list.length) {
        setStdStatus({ text: 'Sualların yanında standart tapılmadı. Standartları Açar bölməsində əl ilə yazın.', warn: true });
        return;
      }

      const nc = test.closedPoints.length;
      const find = (n: number) => String(list.find((x) => Number(x.n) === n)?.standart ?? '').trim();
      const saved = await saveTestMeta({
        closedStandards: test.closedPoints.map((_, i) => find(i + 1) || test.closedStandards[i] || ''),
        openStandards: test.openPoints.map((_, j) => find(nc + j + 1) || test.openStandards[j] || ''),
      });
      if (saved) {
        setTexts({});
        setStdStatus(null);
        toast(`${list.length} sualın standartı oxundu`);
      }
    } catch (error) {
      setStdStatus({ text: apiErrorMessage(error, 'Oxunmadı. Başqa şəkil və ya Word faylı ilə cəhd edin.'), warn: true });
    } finally {
      refreshQuota();
    }
  }

  async function exportDoc() {
    setExporting(true);
    try {
      const { blob, fileName } = await buildAnalysisDocx({
        lang,
        analysis: A,
        texts: T,
        testName: test.name,
        sinif,
        school: profile.school,
        teacher: profile.teacher,
        fenn,
        ksqNo,
        date,
        size,
        absent,
      });
      await deliver(blob, fileName, 'Təhlil faylı yükləndi');
    } catch {
      toast('Fayl yaradılmadı.');
    } finally {
      setExporting(false);
    }
  }

  const rightCol: [string, string | number][] = [
    ['Keyfiyyət faizi (4 və 5)', `${A.keyf}%`],
    ['Ən yüksək nəticə', formatScore(A.hi)],
    ['Ən aşağı nəticə', formatScore(A.lo)],
    ['Qiymətləndirmə şkalası', `${A.max} ballıq`],
  ];

  return (
    <div className="card space-y-4">
      <h3 className="font-heading text-[12px] font-semibold uppercase tracking-[.07em] text-brand-faint">KSQ təhlili</h3>

      {multi && (
        <div className="rounded-xl bg-online-bg px-4 py-3 text-sm font-semibold text-brand-navy">
          Birləşdirilmiş təhlil: {A.groups.map((g) => `${g.label} variantı — ${g.n} şagird`).join(', ')}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] text-brand-muted">Təhlilin dili (Word faylı və 5-ci bölmənin mətnləri):</span>
        <div className="flex gap-2">
          <Chip active={!RU} onClick={() => chooseLang('az')}>
            Azərbaycan dili
          </Chip>
          <Chip active={RU} onClick={() => chooseLang('ru')}>
            Русский язык
          </Chip>
        </div>
      </div>

      <div className={`rounded-xl px-4 py-3 text-sm ${size ? 'bg-online-bg' : 'bg-paid-bg'} text-brand-slate`}>
        <p>
          <strong>{sinif || 'Bu sinif'}</strong> üzrə <strong>{A.n}</strong> şagirdin nəticəsi yoxlanılıb.
        </p>
        <div className="mt-2 max-w-[260px]">
          <Input
            name="ksqClassSize"
            type="number"
            inputMode="numeric"
            label="Sinifdə ümumi şagird sayı"
            min={A.n}
            max={200}
            placeholder={`məs. ${A.n + 2}`}
            value={size ?? ''}
            onChange={(e) => setSize(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          name="ksqSchool"
          label="Məktəb"
          maxLength={300}
          value={profile.school}
          onChange={(e) => onProfileChange({ ...profile, school: e.target.value })}
        />
        <Input
          name="ksqTeacher"
          label="Müəllim"
          maxLength={200}
          value={profile.teacher}
          onChange={(e) => onProfileChange({ ...profile, teacher: e.target.value })}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_110px_160px]">
        <Input
          name="ksqFenn"
          label="Fənn"
          maxLength={100}
          value={fenn}
          onChange={(e) => setFenn(e.target.value)}
          onBlur={() => fenn !== test.fenn && void saveTestMeta({ fenn })}
        />
        <Input
          name="ksqNo"
          label="KSQ №"
          maxLength={20}
          value={ksqNo}
          onChange={(e) => setKsqNo(e.target.value)}
          onBlur={() => ksqNo !== test.ksqNo && void saveTestMeta({ ksqNo })}
        />
        <Input name="ksqDate" label="Tarix" maxLength={30} value={date} onChange={(e) => setDate(e.target.value)} />
      </div>

      {!hasStd && (
        <div className="space-y-2 rounded-xl bg-paid-bg px-4 py-3 text-sm text-brand-slate">
          <p>
            Standartlar üzrə faiz üçün hər sualın standartı lazımdır. KSQ vərəqini (Word faylı və ya şəkil) seçin —
            sualların yanındakı standartlar oxunacaq.
          </p>
          <Button size="sm" onClick={() => stdInput.current?.click()} disabled={stdStatus?.busy || !canUse('standards')}>
            KSQ vərəqindən standartları oxu
          </Button>
          <QuotaNote feature="standards" />
          <input
            ref={stdInput}
            type="file"
            multiple
            accept=".docx,image/*"
            className="hidden"
            onChange={readStandards}
          />
          {stdStatus && (
            <p className={`text-[13px] ${stdStatus.warn ? 'text-paid-text' : 'text-brand-muted'}`}>{stdStatus.text}</p>
          )}
        </div>
      )}

      <h4 className="pt-2 font-heading text-base font-bold text-brand-navy">1. Ümumi məlumat və nəticələr</h4>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] border-collapse text-sm">
          <tbody>
            <tr>
              <th className={th}>Göstərici</th>
              <th className={th}>Şagird sayı</th>
              <th className={th}>Göstərici</th>
              <th className={th}>Nəticə</th>
            </tr>
            <tr>
              <td className={td}>İştirak edən şagirdlər</td>
              <td className={td}>{A.n}</td>
              <td className={td}>Sinif üzrə orta bal</td>
              <td className={td}>{A.avg.toFixed(1)}</td>
            </tr>
            <tr>
              <td className={td}>İştirak etməyən şagirdlər</td>
              <td className={td}>{absent ?? <span className="text-paid-text">?</span>}</td>
              <td className={td}>Mənimsəmə faizi</td>
              <td className={td}>{A.mens}%</td>
            </tr>
            {A.bands.map((b, i) => (
              <tr key={i}>
                <td className={td}>
                  {b.a}–{b.b} bal toplayanlar
                </td>
                <td className={td}>{b.c}</td>
                <td className={td}>{rightCol[i][0]}</td>
                <td className={td}>{rightCol[i][1]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h4 className="pt-2 font-heading text-base font-bold text-brand-navy">2. Düzgün cavabların sayına görə bölgü</h4>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[360px] border-collapse text-sm">
          <tbody>
            <tr>
              <th className={th}>Düzgün cavabların sayı</th>
              <th className={th}>Şagirdlərin sayı</th>
              <th className={th}>Qeyd</th>
            </tr>
            {A.dist.map((d, i) => (
              <tr key={i}>
                <td className={td}>
                  {d.a}–{d.b} sual
                </td>
                <td className={td}>{d.c}</td>
                <td className={td}>{['0–40%', '41–60%', '61–80%', '81–100%'][i]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h4 className="pt-2 font-heading text-base font-bold text-brand-navy">3. Suallar üzrə nəticələrin təhlili</h4>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-sm">
          <tbody>
            <tr>
              {[
                'Sual №',
                'Standart',
                'Düzgün',
                'Səhv',
                'Cavabsız',
                'Uğur faizi',
                ...(multi ? A.groups.map((g) => `${g.label}: uğur`) : []),
                'Ən çox seçilən səhv',
              ].map((h) => (
                <th key={h} className={th}>
                  {h}
                </th>
              ))}
            </tr>
            {A.qs.map((q) => (
              <tr key={q.no} className={q.rate < 50 ? 'bg-danger-bg' : ''}>
                <td className={td}>
                  <strong>{q.no}</strong>
                  {q.type === 'a' && <span className="text-brand-faint"> açıq</span>}
                </td>
                <td className={td}>{q.std.join(', ') || '—'}</td>
                <td className={td}>{q.ok}</td>
                <td className={td}>{q.wrong}</td>
                <td className={td}>{q.blank}</td>
                <td className={td}>
                  <strong>{q.rate}%</strong>
                </td>
                {multi &&
                  A.groups.map((g) => (
                    <td key={g.label} className={`${td} ${q.divergent ? 'font-semibold text-paid-text' : ''}`}>
                      {q.byGroup[g.label] ? `${q.byGroup[g.label].rate}%` : '—'}
                    </td>
                  ))}
                <td className={td}>{multi ? groupTops(q) || '—' : q.top ? `${q.top.o} (${q.top.c})` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {A.qs.some((q) => q.divergent) && (
        <p className="rounded-xl bg-paid-bg px-3 py-2 text-[13px] text-paid-text">
          Variantlar arasında uğur fərqi 25%-dən çox olan suallar:{' '}
          {A.qs
            .filter((q) => q.divergent)
            .map((q) => q.no)
            .join(', ')}
          . Bu sualların çətinliyi variantlarda eyni olmaya bilər.
        </p>
      )}
      <p className="text-[12px] text-brand-faint">
        {multi && 'Hər şagird öz variantının açarı, balları və standartları ilə hesablanır. '}
        Açıq suallarda "düzgün" — tam bal alanlar; uğur faizi = toplanan balların cəmi ÷ maksimum mümkün bal × 100.
      </p>

      <h4 className="pt-2 font-heading text-base font-bold text-brand-navy">4. Standartlar (bacarıqlar) üzrə təhlil</h4>
      {A.stds.length ? (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-sm">
              <tbody>
                <tr>
                  {['Standart', 'Suallar', 'Mənimsəmə səviyyəsi', 'Qeyd'].map((h) => (
                    <th key={h} className={th}>
                      {h}
                    </th>
                  ))}
                </tr>
                {A.stds.map((s) => (
                  <tr key={s.s} className={s.p < 50 ? 'bg-danger-bg' : ''}>
                    <td className={td}>
                      <strong>{s.s}</strong>
                    </td>
                    <td className={td}>{s.qs.map((q) => q.no).join(', ')}</td>
                    <td className={td}>
                      <strong>{s.p}%</strong>
                    </td>
                    <td className={td}>{level(s.p, 'az')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[12px] text-brand-faint">
            Mənimsəmə = standarta aid suallar üzrə toplanan bal ÷ mümkün bal × 100.
          </p>
        </>
      ) : (
        <p className="text-[13px] text-brand-muted">Standartlar daxil edilməyib.</p>
      )}

      <h4 className="pt-2 font-heading text-base font-bold text-brand-navy">5. Təhlilin nəticəsi və görüləcək işlər</h4>
      {(['t1', 't2', 't3', 't4'] as const).map((field, i) => (
        <label key={field} className="block">
          <span className="mb-1.5 block font-heading text-[13px] font-semibold text-brand-slate">{labels[i]}</span>
          <textarea
            rows={i % 2 ? 4 : 3}
            value={T[field]}
            onChange={(e) => setText(field, e.target.value)}
            className={textareaClass}
          />
        </label>
      ))}

      <div className="flex flex-wrap gap-2">
        <Button onClick={exportDoc} disabled={exporting}>
          {exporting ? 'Fayl hazırlanır…' : RU ? 'Rusca təhlili Word faylı kimi yüklə' : 'Təhlili Word faylı kimi yüklə'}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setTexts((current) => {
              const next = { ...current };
              delete next[key];
              return next;
            });
            toast('Mətnlər yenidən yazıldı');
          }}
        >
          Mətnləri yenidən yaz
        </Button>
      </div>
      {filePanel}
    </div>
  );
}
