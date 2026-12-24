import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ksqApi } from '../../../../api';
import { apiErrorMessage } from '../../../../hooks/useApiError';
import { useToast } from '../../../../hooks/useToast';
import {
  detectFormat,
  downscaleImage,
  KSQ_CUSTOM,
  KSQ_LETTERS,
  KSQ_MAX_CLOSED,
  KSQ_MAX_OPEN,
  KSQ_PRESETS,
  KSQ_VARIANTS,
  keyReady,
  normalizeClass,
  sum,
  variantKey,
} from '../../../../lib/ksq';
import { emptyDraft, resizeDraft, toDraft, toLetter } from '../../../../lib/ksqAi';
import { isEmptyRow, newRow, rowFromAi, rowRequest, rowScore, type ManualRow } from '../../../../lib/ksqManual';
import type { KsqTest, KsqVariant, SaveKsqTestRequest } from '../../../../types';
import { Button } from '../../../ui/Button';
import { Chip } from '../../../ui/Chip';
import { ErrorNote } from '../../../ui/ErrorNote';
import { Input } from '../../../ui/Input';
import { Select } from '../../../ui/Select';
import { ManualStudent, type ManualMode } from './ManualStudent';
import { AI_MAX_IMAGES, QuotaNote, useKsqQuota } from './quota';
import { pickStandardFiles, readStandardCodes } from './standards';

const NEW_TEST = '';
/** Serverin bir sorğuya qəbul etdiyi nəticə sayı. */
const MAX_ROWS = 200;

const cellClass =
  'h-11 rounded-xl border border-brand-border bg-white px-2 text-center text-base text-brand-ink focus:border-brand-blue disabled:bg-brand-chipBg disabled:text-brand-muted lg:text-sm';

interface ManualPanelProps {
  tests: KsqTest[];
  initialTestId: string;
  initialClass: string;
  onTestSaved: (test: KsqTest) => void;
  /** Bütün nəticələr saxlanandan sonra. */
  onSaved: (test: KsqTest, sinif: string) => void;
  onClose: () => void;
}

type Note = { text: string; warn?: boolean; busy?: boolean } | null;

const sameList = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Hazır nəticələr: vərəqləri özü yoxlayan müəllim testin ballarını, standartlarını və hər şagirdin səhv
 * suallarını yazır (və ya siyahının şəklindən doldurur). Saxlanandan sonra təhlil, Excel və Word adi qaydadadır.
 */
export function ManualPanel({ tests, initialTestId, initialClass, onTestSaved, onSaved, onClose }: ManualPanelProps) {
  const { toast } = useToast();
  const { canUse, refresh: refreshQuota } = useKsqQuota();

  const [step, setStep] = useState<1 | 2>(1);
  const [testId, setTestId] = useState(() => (tests.some((t) => t.id === initialTestId) ? initialTestId : NEW_TEST));
  const [draft, setDraft] = useState<SaveKsqTestRequest>(() => {
    const test = tests.find((t) => t.id === initialTestId);
    return test ? toDraft(test) : emptyDraft();
  });
  const saved = tests.find((t) => t.id === testId) ?? null;
  const [custom, setCustom] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [keyVariant, setKeyVariant] = useState<KsqVariant>('A');
  const [stdNote, setStdNote] = useState<Note>(null);

  const [sinif, setSinif] = useState(initialClass);
  const [mode, setMode] = useState<ManualMode>('wrong');
  const [rows, setRows] = useState<ManualRow[]>(() => [newRow(draft.openPoints.length)]);
  const [openId, setOpenId] = useState<string | null>(() => rows[0]?.id ?? null);
  const [photos, setPhotos] = useState<string[]>([]);
  const [scanNote, setScanNote] = useState<Note>(null);

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const top = useRef<HTMLDivElement>(null);
  const stdInput = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);

  const closed = draft.closedPoints.length;
  const open = draft.openPoints.length;
  const total = sum(draft.closedPoints) + sum(draft.openPoints);
  const format = detectFormat(draft.closedPoints, draft.openPoints);
  const filled = rows.filter((r) => !isEmptyRow(r));
  const anyKeyReady = KSQ_VARIANTS.some((v) => keyReady(variantKey(draft, v), closed));

  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(() => () => photosRef.current.forEach((url) => URL.revokeObjectURL(url)), []);

  function goTo(next: 1 | 2) {
    setError(null);
    setStep(next);
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'start' }));
  }

  function close() {
    if (filled.length && !window.confirm('Yazdığınız nəticələr saxlanmayıb, itəcək. Çıxılsın?')) return;
    onClose();
  }

  /** Sual sayı dəyişəndə yazılmış şagirdlər yeni saya uyğunlaşdırılır. */
  function applyDraft(next: SaveKsqTestRequest) {
    const c = next.closedPoints.length;
    const o = next.openPoints.length;
    setDraft(next);
    if (c === closed && o === open) return;
    setRows((current) =>
      current.map((r) => ({
        ...r,
        wrong: r.wrong.filter((n) => n <= c),
        letters: r.letters?.slice(0, c) ?? null,
        doubts: r.doubts.filter((d) => d.n <= c && (d.other ?? 0) <= c),
        aciq: next.openPoints.map((max, j) => (r.aciq[j] == null ? null : Math.min(max, r.aciq[j]!))),
      })),
    );
  }

  function chooseTest(id: string) {
    const test = tests.find((t) => t.id === id);
    setTestId(id);
    setCustom(false);
    setShowKey(false);
    setStdNote(null);
    setError(null);
    applyDraft(test ? toDraft(test) : emptyDraft());
  }

  function chooseFormat(value: string) {
    if (value === KSQ_CUSTOM) {
      setCustom(true);
      return;
    }
    const preset = KSQ_PRESETS[Number(value)];
    setCustom(false);
    applyDraft({
      ...resizeDraft(draft, preset.closed.length, preset.open.length),
      closedPoints: [...preset.closed],
      openPoints: [...preset.open],
    });
  }

  function setCount(field: 'closed' | 'open', raw: string) {
    const value = Number(raw);
    if (raw === '' || !Number.isFinite(value)) return;
    const count = Math.round(value);
    applyDraft(
      field === 'closed'
        ? resizeDraft(draft, Math.min(KSQ_MAX_CLOSED, Math.max(1, count)), open)
        : resizeDraft(draft, closed, Math.min(KSQ_MAX_OPEN, Math.max(0, count))),
    );
  }

  function setPoint(i: number, raw: string) {
    const value = Number(raw);
    if (!Number.isFinite(value)) return;
    const points = Math.max(0, Math.min(100, Math.round(value)));
    if (i < closed) {
      applyDraft({ ...draft, closedPoints: draft.closedPoints.map((p, k) => (k === i ? points : p)) });
    } else {
      applyDraft({ ...draft, openPoints: draft.openPoints.map((p, k) => (k === i - closed ? points : p)) });
    }
  }

  function setStandard(i: number, value: string) {
    if (i < closed) {
      setDraft({ ...draft, closedStandards: draft.closedStandards.map((s, k) => (k === i ? value : s)) });
    } else {
      setDraft({ ...draft, openStandards: draft.openStandards.map((s, k) => (k === i - closed ? value : s)) });
    }
  }

  function setKey(i: number, value: string) {
    const field = keyVariant === 'A' ? 'keyA' : 'keyB';
    setDraft({ ...draft, [field]: draft[field].map((l, k) => (k === i ? toLetter(value) : l)) });
  }

  async function readStandards(event: ChangeEvent<HTMLInputElement>) {
    const files = pickStandardFiles(event.target.files);
    event.target.value = '';
    if (!files.length) return;
    setStdNote({ text: 'Standartlar oxunur…', busy: true });
    try {
      const found = await readStandardCodes(files);
      setDraft((current) => ({
        ...current,
        closedStandards: current.closedStandards.map((s, i) => found.get(i + 1) ?? s),
        openStandards: current.openStandards.map((s, j) => found.get(current.closedPoints.length + j + 1) ?? s),
      }));
      setStdNote(
        found.size
          ? { text: `${found.size} sualın standartı oxundu. Yoxlayın.` }
          : { text: 'Sualların yanında standart tapılmadı. Aşağıda özünüz yazın.', warn: true },
      );
    } catch (err) {
      setStdNote({ text: apiErrorMessage(err, 'Oxunmadı. Başqa şəkil və ya Word faylı ilə cəhd edin.'), warn: true });
    } finally {
      refreshQuota();
    }
  }

  function toStudents() {
    if (!draft.name.trim()) {
      setError('Testin adını yazın.');
      return;
    }
    if (total <= 0) {
      setError('Sualların balını yazın.');
      return;
    }
    const hasStandard = [...draft.closedStandards, ...draft.openStandards].some((s) => s.trim());
    if (!hasStandard && !window.confirm('Standartlar yazılmayıb. Onlarsız standartlar üzrə təhlil çıxmayacaq. Davam edilsin?')) {
      return;
    }
    goTo(2);
  }

  function patchRow(id: string, patch: Partial<ManualRow>) {
    setRows((current) => current.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function addRow() {
    const row = newRow(open);
    setRows((current) => [...current, row]);
    setOpenId(row.id);
  }

  async function readList(event: ChangeEvent<HTMLInputElement>) {
    const all = Array.from(event.target.files ?? []).filter((f) => f.type.startsWith('image/'));
    event.target.value = '';
    if (!all.length) return;
    if (all.length > AI_MAX_IMAGES) toast(`Bir dəfəyə ən çox ${AI_MAX_IMAGES} şəkil göndərilir.`);
    const files = all.slice(0, AI_MAX_IMAGES);

    setScanNote({ text: 'Siyahı oxunur… bu bir dəqiqəyə qədər çəkə bilər.', busy: true });
    try {
      const images = await Promise.all(files.map((f) => downscaleImage(f)));
      const result = await ksqApi.aiClassResults(images, closed, open);
      const found = (Array.isArray(result.sagirdler) ? result.sagirdler : [])
        .filter(Boolean)
        .map((s) => rowFromAi(s, draft.closedPoints, draft.openPoints))
        .filter((r) => r.ad || !isEmptyRow(r));
      const extra = result.qeyd ? ` ${result.qeyd}` : '';
      if (!found.length) {
        setScanNote({ text: `Şəkildə şagird siyahısı tapılmadı. Daha aydın şəkil çəkin.${extra}`, warn: true });
        return;
      }

      setRows((current) => [...current.filter((r) => !isEmptyRow(r)), ...found]);
      setPhotos((current) => [...current, ...images.map((image) => URL.createObjectURL(image))]);
      if (!sinif.trim() && result.sinif) setSinif(normalizeClass(String(result.sinif)).slice(0, 20));
      if (found.some((r) => r.letters !== null)) setMode('letters');
      const check = found.filter((r) => r.doubts.length || r.missing).length;
      setOpenId(found.find((r) => r.doubts.length || r.missing)?.id ?? null);
      setScanNote({
        text: `${found.length} şagird oxundu. Siyahı ilə tutuşdurun.${check ? ` ${check} şagirddə yoxlanmalı yer var.` : ''}${extra}`,
        warn: check > 0,
      });
    } catch (err) {
      setScanNote({ text: apiErrorMessage(err, 'Şəkil oxunmadı. Yenidən cəhd edin və ya əllə yazın.'), warn: true });
    } finally {
      refreshQuota();
    }
  }

  function fail(row: ManualRow | null, message: string) {
    setError(message);
    if (row) setOpenId(row.id);
  }

  async function save() {
    setError(null);
    const className = normalizeClass(sinif);
    if (!className) return fail(null, 'Sinfi yazın — təhlil sinif üzrə qurulur.');
    if (!filled.length) return fail(null, 'Ən azı bir şagirdin nəticəsini yazın.');
    if (filled.length > MAX_ROWS) return fail(null, `Bir dəfəyə ən çox ${MAX_ROWS} şagird saxlamaq olar.`);

    const label = (r: ManualRow) => r.ad.trim() || 'Adsız şagird';
    const unnamed = filled.find((r) => !r.ad.trim());
    if (unnamed) return fail(unnamed, 'Şagirdin adını yazın.');
    const doubtful = filled.find((r) => r.doubts.length);
    if (doubtful) return fail(doubtful, `${label(doubtful)}: şəkildə aydın olmayan yeri dəqiqləşdirin.`);
    const missing = filled.find((r) => r.missing);
    if (missing) return fail(missing, `${label(missing)}: səhv sualları qeyd edin.`);
    const noKey = filled.find((r) => rowScore(r, draft).needsKey);
    if (noKey) {
      return fail(noKey, `${label(noKey)}: ${noKey.variant} variantının düzgün cavabları yoxdur. Əvvəlki addımda yazın və ya "Səhv suallar"la qeyd edin.`);
    }

    const warnings: string[] = [];
    const perfect = filled.filter((r) => !rowScore(r, draft).wrong.length).length;
    const noOpen = filled.filter((r) => r.aciq.some((v) => v === null)).length;
    const short = filled.filter((r) => r.letters !== null && r.letters.length < closed).length;
    if (perfect) warnings.push(`${perfect} şagirddə heç bir səhv qeyd olunmayıb.`);
    if (noOpen) warnings.push(`${noOpen} şagirdin açıq sual balı yazılmayıb, 0 sayılacaq.`);
    if (short) warnings.push(`${short} şagirdin cavabları tam deyil, çatmayanlar səhv sayılacaq.`);

    setSaving(true);
    try {
      if (testId !== NEW_TEST) {
        const names = new Set(filled.map((r) => r.ad.trim().toLocaleLowerCase('az')));
        const existing = (await ksqApi.results({ testId, sinif: className })).items;
        const twice = existing.filter((r) => names.has(r.ad.trim().toLocaleLowerCase('az'))).length;
        if (twice) warnings.push(`${twice} şagirdin bu testdə nəticəsi artıq var, iki dəfə sayılacaq.`);
      }
      if (warnings.length && !window.confirm(`${warnings.join('\n')}\n\nSaxlanılsın?`)) return;

      const payload: SaveKsqTestRequest = {
        ...draft,
        name: draft.name.trim(),
        closedStandards: draft.closedStandards.map((s) => s.trim()),
        openStandards: draft.openStandards.map((s) => s.trim()),
      };
      let test = saved;
      if (!test) {
        test = await ksqApi.createTest(payload);
        // Nəticələr saxlanmasa, təkrar cəhd ikinci test yaratmasın.
        onTestSaved(test);
        setTestId(test.id);
      } else if (
        !sameList(test.closedStandards, payload.closedStandards) ||
        !sameList(test.openStandards, payload.openStandards) ||
        !sameList(test.keyA, payload.keyA) ||
        !sameList(test.keyB, payload.keyB)
      ) {
        test = await ksqApi.updateTest(test.id, payload);
        onTestSaved(test);
      }

      const target = test;
      await ksqApi.saveResults(filled.map((r) => rowRequest(r, draft, target.id, className)));
      toast(`${filled.length} şagirdin nəticəsi saxlandı`);
      onSaved(target, className);
    } catch (err) {
      setError(apiErrorMessage(err, 'Nəticələr saxlanmadı. Yazdıqlarınız burada qalır, yenidən cəhd edin.'));
    } finally {
      setSaving(false);
    }
  }

  const header = (title: string, back: string, onBack: () => void) => (
    <div ref={top} className="scroll-mt-24">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[44px] items-center text-sm font-semibold text-brand-blue hover:underline"
      >
        ← {back}
      </button>
      <h3 className="font-heading text-lg font-bold text-brand-navy">{title}</h3>
      <p className="mt-1 text-sm text-brand-muted">
        Addım {step} / 2{step === 2 && ` · ${draft.name.trim()}`}
      </p>
    </div>
  );

  if (step === 1) {
    const key = keyVariant === 'A' ? draft.keyA : draft.keyB;
    return (
      <div className="space-y-5">
        {header('Test və standartlar', 'Nəticələr', close)}

        <div className="card space-y-4">
          <Select name="ksqManualTest" label="Test" value={testId} onChange={(e) => chooseTest(e.target.value)}>
            <option value={NEW_TEST}>+ Yeni test</option>
            {tests.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
          {!saved && (
            <>
              <Input
                name="ksqManualName"
                label="Testin adı"
                placeholder="məs. Kimya KSQ 2"
                maxLength={200}
                value={draft.name}
                onChange={(e) => {
                  setDraft({ ...draft, name: e.target.value });
                  setError(null);
                }}
              />
              <Select
                name="ksqManualFormat"
                label="Sual sayı"
                value={custom ? KSQ_CUSTOM : String(format)}
                onChange={(e) => chooseFormat(e.target.value)}
              >
                {KSQ_PRESETS.map((p, i) => (
                  <option key={p.label} value={i}>
                    {p.closed.length + p.open.length} sual ({p.closed.length} qapalı + {p.open.length} açıq)
                  </option>
                ))}
                <option value={KSQ_CUSTOM}>Sərbəst</option>
              </Select>
              {(custom || format === KSQ_CUSTOM) && (
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    key={`c${closed}`}
                    name="ksqManualClosed"
                    type="number"
                    inputMode="numeric"
                    label="Qapalı sual"
                    min={1}
                    max={KSQ_MAX_CLOSED}
                    defaultValue={closed}
                    onBlur={(e) => setCount('closed', e.target.value)}
                  />
                  <Input
                    key={`o${open}`}
                    name="ksqManualOpen"
                    type="number"
                    inputMode="numeric"
                    label="Açıq sual"
                    min={0}
                    max={KSQ_MAX_OPEN}
                    defaultValue={open}
                    onBlur={(e) => setCount('open', e.target.value)}
                  />
                </div>
              )}
            </>
          )}
        </div>

        <div className="card space-y-4">
          <div>
            <h4 className="font-heading text-base font-bold text-brand-navy">Sualların balı və standartı</h4>
            <p className={`mt-1 text-[13px] ${total === 100 ? 'text-brand-muted' : 'text-paid-text'}`}>
              Cəmi {total} bal{total !== 100 && ' — adətən 100 olur, yoxlayın'}
              {saved && '. Balları "Açar" bölməsində dəyişmək olar.'}
            </p>
          </div>
          <div className="space-y-2">
            <Button
              variant="secondary"
              className="w-full sm:w-auto"
              disabled={stdNote?.busy || !canUse('standards')}
              onClick={() => stdInput.current?.click()}
            >
              {stdNote?.busy ? 'Oxunur…' : 'Standartları şəkildən və ya Word-dən oxu'}
            </Button>
            <QuotaNote feature="standards" />
            <input ref={stdInput} type="file" multiple accept=".docx,image/*" className="hidden" onChange={readStandards} />
            {stdNote && (
              <p role="status" className={`text-[13px] ${stdNote.warn ? 'text-paid-text' : 'text-brand-muted'}`}>
                {stdNote.text}
              </p>
            )}
          </div>

          <label className="flex min-h-[44px] items-center gap-3 text-sm text-brand-slate">
            <input type="checkbox" className="h-5 w-5" checked={showKey} onChange={(e) => setShowKey(e.target.checked)} />
            Düzgün cavabları da yaz (yalnız şagirdlərin hərflərini yazacaqsınızsa lazımdır)
          </label>
          {showKey && (
            <div className="flex gap-2">
              {KSQ_VARIANTS.map((v) => (
                <Chip key={v} active={keyVariant === v} onClick={() => setKeyVariant(v)}>
                  {v} variantı{keyReady(variantKey(draft, v), closed) ? ' ✓' : ''}
                </Chip>
              ))}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex gap-2 font-heading text-[13px] font-semibold text-brand-muted">
              <span className="w-12">Sual</span>
              <span className="w-16 text-center">Bal</span>
              <span className="flex-1">Standart</span>
              {showKey && <span className="w-16 text-center">Cavab</span>}
            </div>
            {[...draft.closedPoints, ...draft.openPoints].map((points, i) => {
              const isOpen = i >= closed;
              return (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-12 font-heading text-[15px] font-bold text-brand-navy">
                    {i + 1}
                    {isOpen && <span className="block text-[12px] font-medium leading-tight text-brand-muted">açıq</span>}
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100}
                    aria-label={`${i + 1}. sualın balı`}
                    disabled={Boolean(saved)}
                    value={points}
                    onChange={(e) => setPoint(i, e.target.value)}
                    className={`${cellClass} w-16`}
                  />
                  <input
                    type="text"
                    maxLength={60}
                    placeholder="məs. 1.1.2"
                    aria-label={`${i + 1}. sualın standartı`}
                    value={(isOpen ? draft.openStandards[i - closed] : draft.closedStandards[i]) ?? ''}
                    onChange={(e) => setStandard(i, e.target.value)}
                    className={`${cellClass} min-w-0 flex-1 !px-3 !text-left`}
                  />
                  {showKey &&
                    (isOpen ? (
                      <span className="w-16 text-center text-brand-faint">—</span>
                    ) : (
                      <select
                        aria-label={`${i + 1}. sualın düzgün cavabı`}
                        value={key[i] ?? ''}
                        onChange={(e) => setKey(i, e.target.value)}
                        className={`${cellClass} w-16 font-semibold`}
                      >
                        <option value="">—</option>
                        {KSQ_LETTERS.map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </select>
                    ))}
                </div>
              );
            })}
          </div>
        </div>

        <ErrorNote message={error} />
        <Button fullWidth onClick={toStudents} disabled={stdNote?.busy}>
          Davam et
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {header('Sinfin nəticəsi', 'Test və standartlar', () => goTo(1))}

      <div className="card space-y-4">
        <div className="max-w-[200px]">
          <Input
            name="ksqManualClass"
            label="Sinif"
            placeholder="məs. 9B"
            maxLength={20}
            autoComplete="off"
            value={sinif}
            onChange={(e) => setSinif(e.target.value)}
            onBlur={(e) => setSinif(normalizeClass(e.target.value))}
          />
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button disabled={scanNote?.busy || !canUse('classResults')} onClick={() => camera.current?.click()}>
              Siyahının şəklini çək
            </Button>
            <Button
              variant="secondary"
              disabled={scanNote?.busy || !canUse('classResults')}
              onClick={() => gallery.current?.click()}
            >
              Şəkil seç
            </Button>
          </div>
          <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={readList} />
          <input ref={gallery} type="file" accept="image/*" multiple className="hidden" onChange={readList} />
          <p className="text-[13px] text-brand-muted">
            Əl yazısı, çap olunmuş cədvəl və ya ekran şəkli olar. Hər adın yanında səhv sualların nömrələri görünsün.
            Əllə yazmaq üçün aşağıdan davam edin.
          </p>
          <QuotaNote feature="classResults" />
        </div>
        {scanNote && (
          <p
            role="status"
            className={`rounded-xl px-4 py-3 text-sm ${scanNote.warn ? 'bg-paid-bg text-paid-text' : 'bg-online-bg text-brand-navy'}`}
          >
            {scanNote.text}
          </p>
        )}
        {photos.length > 0 && (
          <details className="text-sm" open>
            <summary className="min-h-[36px] cursor-pointer font-semibold text-brand-blue">Siyahının şəkli</summary>
            <div className="mt-2 space-y-2">
              {photos.map((url) => (
                <img
                  key={url}
                  src={url}
                  alt="Müəllimin siyahısı"
                  className="max-h-[420px] w-full rounded-xl border border-brand-border object-contain"
                />
              ))}
            </div>
          </details>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Yazma üsulu">
          <Chip active={mode === 'wrong'} onClick={() => setMode('wrong')}>
            Səhv suallar
          </Chip>
          <Chip active={mode === 'letters'} onClick={() => setMode('letters')}>
            Cavab hərfləri
          </Chip>
        </div>
        {mode === 'letters' && !anyKeyReady && (
          <p className="text-[13px] text-paid-text">
            Hərfləri yoxlamaq üçün düzgün cavablar lazımdır: əvvəlki addımda "Düzgün cavabları da yaz" seçin.
          </p>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-brand-border bg-white">
        {rows.map((row, i) => (
          <ManualStudent
            key={row.id}
            row={row}
            index={i}
            draft={draft}
            mode={mode}
            open={openId === row.id}
            onToggle={() => setOpenId(openId === row.id ? null : row.id)}
            onChange={(patch) => patchRow(row.id, patch)}
            onRemove={() => setRows((current) => current.filter((r) => r.id !== row.id))}
          />
        ))}
        <button
          type="button"
          onClick={addRow}
          className="min-h-[52px] w-full font-heading text-sm font-semibold text-brand-blue transition hover:bg-brand-hoverBg"
        >
          + Şagird əlavə et
        </button>
      </div>

      <ErrorNote message={error} />
      <Button fullWidth onClick={() => void save()} disabled={saving || scanNote?.busy}>
        {saving ? 'Saxlanılır…' : `Saxla və təhlili göstər${filled.length ? ` (${filled.length} şagird)` : ''}`}
      </Button>
    </div>
  );
}
