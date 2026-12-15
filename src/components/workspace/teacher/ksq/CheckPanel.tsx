import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ApiError, ksqApi } from '../../../../api';
import { apiErrorMessage } from '../../../../hooks/useApiError';
import { useToast } from '../../../../hooks/useToast';
import { downscaleImage, keyReady, normalize, normalizeClass, readyVariants, variantKey } from '../../../../lib/ksq';
import type { KsqTest, SaveKsqResultRequest } from '../../../../types';
import { Button } from '../../../ui/Button';
import { Input } from '../../../ui/Input';
import { Select } from '../../../ui/Select';
import { ScanCard } from './ScanCard';
import { AI_MAX_IMAGES, QuotaNote, useKsqQuota } from './quota';
import { gradingInProgress, hasAnyAnswer, SCAN_CONCURRENCY, type OpenCheck, type Scan } from './scan';

const LAST_CLASS_KEY = 'ksq_last_class';

interface CheckPanelProps {
  tests: KsqTest[];
  onGoToKey: () => void;
}

/** Limit bitib (429) — şəkil AI-a getməyib, müəllim cavabları əllə qeyd edir. */
const isQuotaError = (error: unknown) => error instanceof ApiError && error.status === 429;

function scanErrorMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 0) {
    return 'Şəbəkə xətası — internet bağlantısını yoxlayıb yenidən cəhd edin.';
  }
  return apiErrorMessage(error, 'Kart oxunmadı. Cavabları əl ilə qeyd edə bilərsiniz.');
}

export function CheckPanel({ tests, onGoToKey }: CheckPanelProps) {
  const { toast } = useToast();

  const usableTests = useMemo(() => tests.filter((t) => readyVariants(t).length > 0), [tests]);

  const [testId, setTestId] = useState(() => usableTests[0]?.id ?? '');
  const [sinif, setSinif] = useState(() => {
    try {
      return localStorage.getItem(LAST_CLASS_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [knownClasses, setKnownClasses] = useState<string[]>([]);
  const cls = normalizeClass(sinif);
  const sinifInput = useRef<HTMLInputElement>(null);

  // Əvvəl istifadə olunan siniflər — eyni sinif fərqli yazılmasın deyə seçim üçün.
  useEffect(() => {
    ksqApi
      .results()
      .then((list) => setKnownClasses([...new Set(list.classes.map(normalizeClass).filter(Boolean))]))
      .catch(() => {});
  }, []);

  function commitClass(value: string) {
    const next = normalizeClass(value);
    setSinif(next);
    try {
      localStorage.setItem(LAST_CLASS_KEY, next);
    } catch {
      /* brauzer yaddaşı əlçatan deyil */
    }
  }

  /** Sinif yazılmayıbsa kart əlavə olunmur. */
  function requireClass() {
    if (cls) return true;
    toast('Əvvəlcə sinfi yazın — kartlar hansı sinfə aid olduğunu bilsin.');
    sinifInput.current?.focus();
    return false;
  }
  const [scans, setScans] = useState<Scan[]>([]);
  const [bulkSaving, setBulkSaving] = useState(false);

  const { canUse, refresh: refreshQuota } = useKsqQuota();
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);

  const test = usableTests.find((t) => t.id === testId) ?? null;
  const testRef = useRef(test);
  testRef.current = test;

  // Seçilmiş test silinibsə və ya açarı artıq hazır deyilsə, ilk uyğun testə keçirik.
  useEffect(() => {
    if (!usableTests.some((t) => t.id === testId)) setTestId(usableTests[0]?.id ?? '');
  }, [usableTests, testId]);

  // Test dəyişəndə kartların massivləri yeni sual sayına gətirilir.
  useEffect(() => {
    if (!test) return;
    const closed = test.closedPoints.length;
    const open = test.openPoints.length;
    setScans((current) =>
      current.map((scan) =>
        scan.cavablar.length === closed && scan.aciq.length === open
          ? scan
          : {
              ...scan,
              cavablar: normalize(scan.cavablar, closed, null),
              blank: normalize(scan.blank, closed, false),
              aciq: normalize(scan.aciq, open, null),
              checks: normalize(scan.checks, open, null),
            },
      ),
    );
  }, [test]);

  // Önizləmə URL-ləri səhifədən çıxanda azad edilir.
  const scansRef = useRef(scans);
  scansRef.current = scans;
  useEffect(() => () => scansRef.current.forEach((s) => URL.revokeObjectURL(s.previewUrl)), []);

  function patchScan(id: string, patch: Partial<Scan>) {
    setScans((current) => current.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  // Növbə: eyni anda ən çox SCAN_CONCURRENCY şəkil, əlavə olunma sırası ilə.
  useEffect(() => {
    if (!test) return;
    const processing = scans.filter((s) => s.status === 'processing').length;
    const next = scans
      .filter((s) => s.status === 'waiting')
      .slice(0, Math.max(0, SCAN_CONCURRENCY - processing));
    if (next.length === 0) return;

    setScans((current) =>
      current.map((s) => (next.some((n) => n.id === s.id) ? { ...s, status: 'processing' } : s)),
    );
    next.forEach((scan) => void processScan(scan, test));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scans, test]);

  async function processScan(scan: Scan, scanTest: KsqTest) {
    const closed = scanTest.closedPoints.length;
    const open = scanTest.openPoints.length;

    if (!scan.file) return;
    try {
      const image = await downscaleImage(scan.file);
      const result = await ksqApi.scan(image, closed, open);

      // Oxuma vaxtı test dəyişibsə, cavab cari testin ölçüsünə gətirilir.
      const current = testRef.current ?? scanTest;
      const fallbackVariant = readyVariants(current)[0] ?? 'A';

      const closedCount = current.closedPoints.length;
      const bos = new Set(result.bos ?? []);
      // Kartda müəllimin yazdığı açıq sual balı (varsa) — 0 ilə maksimum arasında.
      const aciq = current.openPoints.map((max, j) => {
        const value = result.aciqBal?.[j];
        return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(max, value)) : null;
      });
      const variant =
        result.variant && readyVariants(current).includes(result.variant) ? result.variant : fallbackVariant;

      patchScan(scan.id, {
        status: 'done',
        error: null,
        ad: result.ad ?? '',
        variant,
        kod: result.kod ?? '',
        cavablar: normalize(result.cavablar, closedCount, null),
        blank: Array.from({ length: closedCount }, (_, i) => bos.has(i + 1)),
        aciq,
        unsure: result.unsure.filter((n) => !bos.has(n)),
        eminlik: result.eminlik ?? null,
        qeyd: result.qeyd,
      });
      // Açıq suallar avtomatik yoxlanmır — limitdən yeyilməsin deyə yalnız müəllim düyməni basanda.
    } catch (error) {
      if (isQuotaError(error)) {
        // Limit bitib: kart açıq qalır, cavablar əllə qeyd olunur.
        patchScan(scan.id, { status: 'done', error: null, qeyd: scanErrorMessage(error) });
      } else {
        patchScan(scan.id, { status: 'error', error: scanErrorMessage(error) });
      }
    } finally {
      refreshQuota();
    }
  }

  function hasCriteria(scanTest: KsqTest, j: number) {
    return Boolean(scanTest.openQuestions[j]?.meyar.trim());
  }

  function patchCheck(id: string, j: number, check: OpenCheck | null, aciq?: number | null) {
    setScans((current) =>
      current.map((s) => {
        if (s.id !== id) return s;
        const checks = [...s.checks];
        checks[j] = check;
        const next = { ...s, checks };
        if (aciq !== undefined) {
          const values = [...s.aciq];
          values[j] = aciq;
          next.aciq = values;
        }
        return next;
      }),
    );
  }

  /** Şagirdin açıq suala cavabını müəllimin meyarına görə AI ilə ballayır. */
  async function gradeOpen(scanId: string, j: number) {
    const scanTest = testRef.current;
    const scan = scansRef.current.find((s) => s.id === scanId);
    if (!scanTest || !scan || !hasCriteria(scanTest, j)) return;

    const question = scanTest.openQuestions[j];
    const max = scanTest.openPoints[j];
    const files = [scan.file, ...scan.extra].filter((f): f is File => f !== null).slice(0, AI_MAX_IMAGES);
    if (!files.length) {
      patchCheck(scanId, j, { status: 'err', err: 'Şagirdin cavab səhifəsinin şəklini əlavə edin.' });
      return;
    }
    patchCheck(scanId, j, { status: 'run' });

    try {
      const images = await Promise.all(files.map((f) => downscaleImage(f)));
      const result = await ksqApi.aiGrade(images, {
        questionNo: scanTest.closedPoints.length + j + 1,
        maxPoints: max,
        sual: question.sual,
        meyar: question.meyar,
        cavab: question.cavab,
      });

      const bal = Number(result.bal);
      if (result.tapildi === false || result.bal === null || result.bal === undefined || !Number.isFinite(bal)) {
        patchCheck(scanId, j, { status: 'nf', qeyd: String(result.qeyd ?? '') });
        return;
      }

      const rounded = Math.max(0, Math.min(max, Math.round(bal * 2) / 2));
      patchCheck(
        scanId,
        j,
        {
          status: 'done',
          bal: rounded,
          eminlik: String(result.eminlik ?? ''),
          oxunan: String(result.oxunan ?? '').slice(0, 300),
          qeyd: String(result.qeyd ?? ''),
          items: (Array.isArray(result.meyarlar) ? result.meyarlar : []).slice(0, 12).map((x) => ({
            meyar: String(x?.meyar ?? ''),
            bal: Number(x?.bal) || 0,
            max: Number(x?.max) || 0,
            izah: String(x?.izah ?? ''),
          })),
        },
        rounded,
      );
    } catch (error) {
      patchCheck(scanId, j, { status: 'err', err: apiErrorMessage(error, 'Yoxlama alınmadı, yenidən cəhd edin.') });
    } finally {
      refreshQuota();
    }
  }

  /** Açıq sualın cavabı başqa səhifədədirsə — şəkil əlavə olunur və meyarlı suallar yenidən yoxlanır. */
  /**
   * Açıq sualın cavabı başqa səhifədədirsə şəkil əlavə olunur (kartla birlikdə ən çox AI_MAX_IMAGES).
   * Yoxlama avtomatik başlamır — müəllim "AI ilə yoxla" basanda gedir.
   */
  function addExtra(scanId: string, files: File[]) {
    if (!files.length) return;
    const scan = scansRef.current.find((s) => s.id === scanId);
    if (!scan) return;
    const room = AI_MAX_IMAGES - (scan.file ? 1 : 0) - scan.extra.length;
    if (room <= 0) {
      toast(`Bir yoxlamaya ən çox ${AI_MAX_IMAGES} şəkil göndərilir.`);
      return;
    }
    if (files.length > room) toast(`Bir yoxlamaya ən çox ${AI_MAX_IMAGES} şəkil göndərilir — ilk ${room} şəkil götürüldü.`);
    const accepted = files.slice(0, room);
    setScans((current) => current.map((s) => (s.id === scanId ? { ...s, extra: [...s.extra, ...accepted] } : s)));
    toast('Şəkil əlavə olundu. Açıq sualı yoxlamaq üçün "AI ilə yoxla" basın.');
  }

  function newScan(scanTest: KsqTest, file: File | null, manualNote: string | null): Scan {
    return {
      id: crypto.randomUUID(),
      file,
      previewUrl: file ? URL.createObjectURL(file) : '',
      // Limit bitibsə və ya şəkil yoxdursa kart AI-a getmir — cavablar əllə qeyd olunur.
      status: manualNote !== null ? 'done' : 'waiting',
      error: null,
      ad: '',
      variant: readyVariants(scanTest)[0] ?? 'A',
      kod: '',
      cavablar: normalize([], scanTest.closedPoints.length, null),
      blank: normalize([], scanTest.closedPoints.length, false),
      aciq: normalize([], scanTest.openPoints.length, null),
      checks: normalize<OpenCheck | null>([], scanTest.openPoints.length, null),
      extra: [],
      unsure: [],
      eminlik: null,
      qeyd: manualNote || null,
      saved: false,
      saving: false,
      expanded: false,
    };
  }

  /** Şəkilsiz, AI-sız kart — cavablar əllə qeyd olunur. */
  function addManual() {
    if (!test) return;
    if (!requireClass()) return;
    setScans((current) => [{ ...newScan(test, null, ''), sinif: cls }, ...current]);
  }

  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []).filter((f) => f.type.startsWith('image/'));
    event.target.value = '';
    if (!test || files.length === 0) return;
    if (!requireClass()) return;

    if (!canUse('card')) {
      const note =
        'Kart limiti bitdiyi üçün şəkil AI ilə oxunmadı. Cavabları şəklə baxaraq əllə qeyd edin.';
      setScans((current) => [...files.map((file) => ({ ...newScan(test, file, note), sinif: cls })), ...current]);
      toast('Kart limiti bitib — cavabları əllə qeyd edin.');
      return;
    }

    const added = files.map((file) => ({ ...newScan(test, file, null), sinif: cls }));
    setScans((current) => [...added, ...current]);
    toast(files.length === 1 ? 'Şəkil oxunur…' : `${files.length} şəkil növbəyə əlavə olundu.`);
  }

  function toRequest(scan: Scan, scanTest: KsqTest): SaveKsqResultRequest {
    return {
      testId: scanTest.id,
      sinif: normalizeClass(scan.sinif ?? cls),
      ad: scan.ad.trim(),
      variant: scan.variant,
      kod: scan.kod.trim(),
      cavablar: scan.cavablar,
      aciq: scan.aciq,
    };
  }

  async function saveOne(scan: Scan, withoutName = false) {
    if (!test) return;
    if (!scan.ad.trim() && !withoutName) {
      patchScan(scan.id, { askName: true });
      return;
    }
    patchScan(scan.id, { saving: true });
    try {
      await ksqApi.saveResult(toRequest(scan, test));
      patchScan(scan.id, { saving: false, saved: true, askName: false });
      toast('Nəticə saxlanıldı.');
    } catch (error) {
      patchScan(scan.id, { saving: false });
      toast(apiErrorMessage(error, 'Nəticə saxlanmadı.'));
    }
  }

  const pending = scans.filter(
    (s) => !s.saved && (s.status === 'done' || s.status === 'error') && hasAnyAnswer(s),
  );

  async function saveAll() {
    if (!test) return;
    const grading = pending.filter(gradingInProgress);
    if (grading.length) toast(`${grading.length} kartda açıq sual hələ yoxlanır — onları sonra saxlayın.`);
    const savable = pending.filter(
      (s) => !gradingInProgress(s) && keyReady(variantKey(test, s.variant), test.closedPoints.length),
    );
    const skipped = pending.length - grading.length - savable.length;

    if (savable.length === 0) {
      toast(skipped > 0 ? 'Kartların variant açarı hazır deyil.' : 'Saxlanacaq kart yoxdur.');
      return;
    }
    const unnamed = savable.filter((s) => !s.ad.trim()).length;
    if (unnamed > 0 && !window.confirm(`${unnamed} kartda şagirdin adı yazılmayıb. Yenə də saxlayım? (Adı sonra Nəticələr bölməsində "Redaktə et" ilə yaza bilərsiniz.)`)) {
      return;
    }

    const ids = new Set(savable.map((s) => s.id));
    setBulkSaving(true);
    setScans((current) => current.map((s) => (ids.has(s.id) ? { ...s, saving: true } : s)));

    try {
      await ksqApi.saveResults(savable.map((s) => toRequest(s, test)));
      setScans((current) =>
        current.map((s) => (ids.has(s.id) ? { ...s, saving: false, saved: true } : s)),
      );
      toast(
        skipped > 0
          ? `${savable.length} nəticə saxlanıldı. ${skipped} kartın açarı hazır deyil.`
          : `${savable.length} nəticə saxlanıldı.`,
      );
    } catch (error) {
      setScans((current) => current.map((s) => (ids.has(s.id) ? { ...s, saving: false } : s)));
      toast(apiErrorMessage(error, 'Nəticələr saxlanmadı.'));
    } finally {
      setBulkSaving(false);
    }
  }

  function removeScan(scan: Scan) {
    URL.revokeObjectURL(scan.previewUrl);
    setScans((current) => current.filter((s) => s.id !== scan.id));
  }

  function clearAll() {
    const unsaved = scans.filter((s) => !s.saved && s.status !== 'error').length;
    if (unsaved > 0 && !window.confirm(`Saxlanmamış ${unsaved} kart var. Siyahı təmizlənsin?`)) return;
    // Oxunmaqda olan kartlar siyahıda qalır - cavabları gələndə itməsin.
    scans.filter((s) => s.status !== 'processing').forEach((s) => URL.revokeObjectURL(s.previewUrl));
    setScans((current) => current.filter((s) => s.status === 'processing'));
    toast('Siyahı təmizləndi.');
  }

  if (usableTests.length === 0) {
    return (
      <div className="card space-y-3 text-center">
        <p className="text-sm text-brand-slate">
          Əvvəlcə Açar bölməsində testi yaradın və ən azı bir variantın bütün cavablarını qeyd edin.
        </p>
        <Button onClick={onGoToKey}>Açar bölməsinə keç</Button>
      </div>
    );
  }

  const processingCount = scans.filter((s) => s.status === 'waiting' || s.status === 'processing').length;

  return (
    <div className="space-y-5">
      <div className="card space-y-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px]">
          <Select
            name="ksqCheckTest"
            label="Hansı test yoxlanır"
            value={testId}
            onChange={(e) => setTestId(e.target.value)}
          >
            {usableTests.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
          <Input
            ref={sinifInput}
            name="ksqSinif"
            label="Sinif (məcburi)"
            placeholder="məs. 9A"
            maxLength={20}
            list="ksqKnownClasses"
            autoComplete="off"
            value={sinif}
            onChange={(e) => setSinif(e.target.value)}
            onBlur={(e) => commitClass(e.target.value)}
          />
          <datalist id="ksqKnownClasses">
            {knownClasses.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>

        {cls ? (
          <div className="rounded-xl bg-brand-chipBg px-4 py-3 text-brand-slate">
            Kartlar <b className="font-heading text-lg text-brand-navy">{cls}</b> sinfinə yazılacaq.
            <span className="mt-1 block text-[13px] text-brand-muted">
              Başqa sinfə keçəndə yuxarıda sinfi dəyişin. Siyahıda artıq olan kartlar öz sinfində qalır.
            </span>
          </div>
        ) : (
          <div className="rounded-xl border border-paid-text/30 bg-paid-bg px-4 py-3 text-sm text-paid-text">
            Əvvəlcə sinfi yazın (məs. 9A). Sinif yazılmadan kart əlavə etmək olmur.
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => requireClass() && cameraInput.current?.click()} disabled={!cls}>
            Şəkil çək
          </Button>
          <Button variant="secondary" onClick={() => requireClass() && galleryInput.current?.click()} disabled={!cls}>
            Qalereyadan seç
          </Button>
        </div>
        <QuotaNote feature="card" />
        <Button variant="ghost" size="sm" onClick={addManual} disabled={!cls}>
          + Kartı əllə daxil et (AI-sız)
        </Button>
        <input
          ref={cameraInput}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFiles}
        />
        <input
          ref={galleryInput}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={handleFiles}
        />

        <p className="text-[13px] text-brand-muted">
          Bir neçə şəkli birdən seçə bilərsiniz. İstənilən kart olar: Word faylındakı cavab kartı, ya da
          cavabların test vərəqində dairəyə alındığı səhifə. Kartı düz, yaxşı işıqda və bütöv çəkin.
          Açıq sualı AI yalnız siz "AI ilə yoxla" basanda yoxlayır; balı əllə də yaza bilərsiniz.
        </p>
      </div>

      {scans.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={saveAll} disabled={bulkSaving || pending.length === 0}>
            {bulkSaving ? 'Saxlanılır…' : `Hamısını saxla${pending.length ? ` (${pending.length})` : ''}`}
          </Button>
          <Button variant="secondary" onClick={clearAll}>
            Siyahını təmizlə
          </Button>
          {processingCount > 0 && (
            <span className="text-[13px] text-brand-muted">{processingCount} kart oxunur…</span>
          )}
        </div>
      )}

      {test &&
        scans.map((scan) => (
          <ScanCard
            key={scan.id}
            scan={scan}
            test={test}
            onChange={(patch) => patchScan(scan.id, patch)}
            onSave={(withoutName) => saveOne(scan, withoutName)}
            onRetry={() => patchScan(scan.id, { status: 'waiting', error: null })}
            onRemove={() => removeScan(scan)}
            onGrade={(j) => void gradeOpen(scan.id, j)}
            onAddExtra={(files) => void addExtra(scan.id, files)}
          />
        ))}
    </div>
  );
}
