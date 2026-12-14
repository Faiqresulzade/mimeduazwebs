import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ksqApi } from '../../../../api';
import { apiErrorMessage } from '../../../../hooks/useApiError';
import { useToast } from '../../../../hooks/useToast';
import { docxText, DocxError, isDocx } from '../../../../lib/docx';
import {
  detectFormat,
  downscaleImage,
  KSQ_CUSTOM,
  KSQ_MAX_CLOSED,
  KSQ_MAX_OPEN,
  KSQ_NEW_CLOSED_POINTS,
  KSQ_NEW_OPEN_POINTS,
  KSQ_PRESETS,
  KSQ_VARIANTS,
  keyReady,
  normalize,
  presetMatches,
  sum,
  type KsqFormat,
} from '../../../../lib/ksq';
import { applyKeyVariant, emptyOpenQuestion, resizeDraft } from '../../../../lib/ksqAi';
import type { KsqLetter, KsqOpenQuestion, KsqTest, KsqVariant, SaveKsqTestRequest } from '../../../../types';
import { Button } from '../../../ui/Button';
import { Chip } from '../../../ui/Chip';
import { ErrorNote } from '../../../ui/ErrorNote';
import { Input } from '../../../ui/Input';
import { Select } from '../../../ui/Select';
import { BubbleRow } from './BubbleRow';
import { OpenQuestionEditor } from './OpenQuestionEditor';
import { AI_MAX_IMAGES, QuotaNote, useKsqQuota } from './quota';

const NEW_TEST = '';

/** AI xərcini azaltmaq üçün bütün şəkillər eyni ölçüdə göndərilir (uzun tərəf 1600 px). */
const SHEET_IMAGE_SIDE = 1600;

type Status = { lines: { text: string; warn?: boolean }[]; busy?: boolean } | null;

function emptyDraft(): SaveKsqTestRequest {
  const preset = KSQ_PRESETS[0];
  return {
    name: '',
    closedPoints: [...preset.closed],
    openPoints: [...preset.open],
    keyA: normalize([], preset.closed.length, null),
    keyB: normalize([], preset.closed.length, null),
    closedStandards: normalize([], preset.closed.length, ''),
    openStandards: normalize([], preset.open.length, ''),
    openQuestions: preset.open.map(emptyOpenQuestion),
    fenn: '',
    ksqNo: '',
  };
}

function toDraft(test: KsqTest): SaveKsqTestRequest {
  return {
    name: test.name,
    closedPoints: [...test.closedPoints],
    openPoints: [...test.openPoints],
    keyA: [...test.keyA],
    keyB: [...test.keyB],
    closedStandards: [...test.closedStandards],
    openStandards: [...test.openStandards],
    openQuestions: test.openQuestions.map((q) => ({ ...q })),
    fenn: test.fenn,
    ksqNo: test.ksqNo,
  };
}

const aiErrorText = (error: unknown) =>
  error instanceof DocxError ? error.message : apiErrorMessage(error, 'Alınmadı, yenidən cəhd edin.');

interface KeyPanelProps {
  tests: KsqTest[];
  onSaved: (test: KsqTest) => void;
  onDeleted: (id: string) => void;
}

export function KeyPanel({ tests, onSaved, onDeleted }: KeyPanelProps) {
  const { toast } = useToast();
  const { canUse, refresh: refreshQuota } = useKsqQuota();

  const [selectedId, setSelectedId] = useState<string>(() => tests[0]?.id ?? NEW_TEST);
  const [draft, setDraft] = useState<SaveKsqTestRequest>(() => (tests[0] ? toDraft(tests[0]) : emptyDraft()));
  const [format, setFormat] = useState<KsqFormat>(() => detectFormat(draft.closedPoints, draft.openPoints));
  const [dirty, setDirty] = useState(false);
  const [variant, setVariant] = useState<KsqVariant>('A');
  const [closedInput, setClosedInput] = useState(String(draft.closedPoints.length));
  const [openInput, setOpenInput] = useState(String(draft.openPoints.length));
  const [allClosed, setAllClosed] = useState('');
  const [allOpen, setAllOpen] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** AI-ın həll edəndə əmin olmadığı suallar (variant üzrə, 0-dan indeks). */
  const [doubt, setDoubt] = useState<Record<KsqVariant, number[]>>({ A: [], B: [] });
  /** Açıq sual redaktorlarını test dəyişəndə sıfırlamaq üçün. */
  const [editorKey, setEditorKey] = useState(0);

  const [keyStatus, setKeyStatus] = useState<Status>(null);
  const [solveFiles, setSolveFiles] = useState<File[]>([]);
  const [solveStatus, setSolveStatus] = useState<Status>(null);

  const keyFileInput = useRef<HTMLInputElement>(null);
  const solveCamera = useRef<HTMLInputElement>(null);
  const solveGallery = useRef<HTMLInputElement>(null);

  // Seçilmiş test kənarda silinibsə (məs. başqa tabda) yeni qaralamaya keçirik.
  useEffect(() => {
    if (selectedId !== NEW_TEST && !tests.some((t) => t.id === selectedId)) {
      load(tests[0]?.id ?? NEW_TEST);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tests]);

  const closedCount = draft.closedPoints.length;
  const openCount = draft.openPoints.length;
  const key = variant === 'A' ? draft.keyA : draft.keyB;
  const doubtSet = new Set(doubt[variant]);

  const totals = useMemo(
    () => ({ closed: sum(draft.closedPoints), open: sum(draft.openPoints) }),
    [draft.closedPoints, draft.openPoints],
  );
  const total = totals.closed + totals.open;

  function replaceDraft(next: SaveKsqTestRequest, options: { dirty: boolean }) {
    setDraft(next);
    setFormat(detectFormat(next.closedPoints, next.openPoints));
    setClosedInput(String(next.closedPoints.length));
    setOpenInput(String(next.openPoints.length));
    setDirty(options.dirty);
    setEditorKey((k) => k + 1);
  }

  function load(id: string) {
    const test = tests.find((t) => t.id === id);
    setSelectedId(id);
    replaceDraft(test ? toDraft(test) : emptyDraft(), { dirty: false });
    setVariant('A');
    setDoubt({ A: [], B: [] });
    setError(null);
  }

  function confirmDiscard() {
    return !dirty || window.confirm('Yadda saxlanmamış dəyişikliklər itəcək. Davam edilsin?');
  }

  function update(patch: Partial<SaveKsqTestRequest>) {
    setDraft((current) => ({ ...current, ...patch }));
    setDirty(true);
  }

  /**
   * Bal və ya say dəyişəndə: preset aktivdirsə və yeni massivlər ona artıq
   * uyğun gəlmirsə, chip avtomatik Sərbəst-ə keçir.
   */
  function applyPoints(closedPoints: number[], openPoints: number[]) {
    setDraft((current) => ({
      ...resizeDraft(current, closedPoints.length, openPoints.length),
      closedPoints,
      openPoints,
    }));
    if (format !== KSQ_CUSTOM && !presetMatches(format, closedPoints, openPoints)) {
      setFormat(KSQ_CUSTOM);
    }
    setDirty(true);
  }

  /** Preset seçiləndə onun say və balları tətbiq olunur; mövcud sualların cavabları qalır. */
  function selectPreset(index: number) {
    const preset = KSQ_PRESETS[index];
    setFormat(index);
    applyPoints([...preset.closed], [...preset.open]);
    setClosedInput(String(preset.closed.length));
    setOpenInput(String(preset.open.length));
  }

  /**
   * Say sahəsi: boş və ya rəqəm olmayan yazı nəzərə alınmır (blur-da əvvəlki dəyər qayıdır),
   * rəqəm isə tam ədədə yuvarlaqlaşdırılıb min/max arasına salınır.
   */
  function handleCountChange(
    raw: string,
    setRaw: (value: string) => void,
    min: number,
    max: number,
    apply: (count: number) => void,
  ) {
    const value = Number(raw);
    if (raw.trim() === '' || !Number.isFinite(value)) {
      setRaw(raw);
      return;
    }
    const count = Math.min(max, Math.max(min, Math.round(value)));
    setRaw(String(count));
    apply(count);
  }

  function resizeClosed(count: number) {
    applyPoints(normalize(draft.closedPoints, count, KSQ_NEW_CLOSED_POINTS), draft.openPoints);
  }

  function resizeOpen(count: number) {
    applyPoints(draft.closedPoints, normalize(draft.openPoints, count, KSQ_NEW_OPEN_POINTS));
  }

  /** Sərbəst formatda: bütün qapalı / açıq suallara eyni bal. */
  function applyAll() {
    if (allClosed === '' && allOpen === '') {
      toast('Bal yazın.');
      return;
    }
    const clamp = (raw: string) => Math.max(0, Math.min(100, Math.round(Number(raw) || 0)));
    applyPoints(
      allClosed === '' ? draft.closedPoints : draft.closedPoints.map(() => clamp(allClosed)),
      allOpen === '' ? draft.openPoints : draft.openPoints.map(() => clamp(allOpen)),
    );
    toast('Ballar tətbiq olundu — lazım olan sualları ayrıca dəyişə bilərsiniz.');
  }

  function setAnswer(index: number, letter: KsqLetter | null) {
    const field = variant === 'A' ? 'keyA' : 'keyB';
    setDraft((current) => {
      const next = [...current[field]];
      next[index] = letter;
      return { ...current, [field]: next };
    });
    setDoubt((current) => ({ ...current, [variant]: current[variant].filter((i) => i !== index) }));
    setDirty(true);
  }

  /** Bal: tam ədəd, 0–100. Boş sahə 0 sayılır ki, NaN heç vaxt saxlanmasın. */
  function setPoint(field: 'closedPoints' | 'openPoints', index: number, raw: string) {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    const value = Math.max(0, Math.min(100, Math.round(parsed)));

    const next = [...draft[field]];
    next[index] = value;
    if (field === 'closedPoints') applyPoints(next, draft.openPoints);
    else applyPoints(draft.closedPoints, next);
  }

  function setStandard(field: 'closedStandards' | 'openStandards', index: number, value: string) {
    setDraft((current) => {
      const next = [...current[field]];
      next[index] = value;
      return { ...current, [field]: next };
    });
    setDirty(true);
  }

  function setOpenQuestion(index: number, patch: Partial<KsqOpenQuestion>) {
    setDraft((current) => ({
      ...current,
      openQuestions: current.openQuestions.map((q, j) => (j === index ? { ...q, ...patch } : q)),
    }));
    setDirty(true);
  }

  /**
   * Fayldan/vərəqdən oxunan açar saxlanmış, açarı dolu testin üstünə yazılmır —
   * yeni test başlanır (artifaktdakı kimi).
   */
  function baseForImport(): SaveKsqTestRequest | null {
    if (!confirmDiscard()) return null;
    const saved = selectedId !== NEW_TEST;
    const hasKey = draft.keyA.some(Boolean) || draft.keyB.some(Boolean);
    if (saved && hasKey) {
      setSelectedId(NEW_TEST);
      return emptyDraft();
    }
    return draft;
  }

  async function handleKeyFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length) return;

    let working = baseForImport();
    if (!working) return;

    const lines: { text: string; warn?: boolean }[] = [];
    let lastVariant: KsqVariant | null = null;
    const nextDoubt = { ...doubt };

    for (const file of files) {
      setKeyStatus({ lines: [...lines, { text: `${file.name} oxunur…` }], busy: true });
      try {
        let result;
        if (isDocx(file)) {
          result = await ksqApi.aiKey('extract', [], await docxText(file));
        } else if (file.type.startsWith('image/')) {
          result = await ksqApi.aiKey('extract', [await downscaleImage(file, SHEET_IMAGE_SIDE)]);
        } else {
          lines.push({ text: `${file.name}: bu fayl növü oxunmur — .docx və ya şəkil seçin.`, warn: true });
          continue;
        }

        const found = Array.isArray(result.variantlar) ? result.variantlar : [];
        let applied = 0;
        for (const v of found) {
          const done = applyKeyVariant(working, v, lastVariant ?? variant);
          if (!done) continue;
          working = done.draft;
          nextDoubt[done.variant] = [];
          lastVariant = done.variant;
          applied++;
          const miss = done.total - done.filled;
          lines.push({
            text: `${file.name}: ${done.variant} variantı — ${done.filled}/${done.total} cavab doldu${
              miss ? ` (${miss} sual boş qaldı, özünüz qeyd edin)` : ''
            }`,
            warn: miss > 0,
          });
        }
        if (!applied) {
          lines.push({ text: `${file.name}: açar tapılmadı.${result.qeyd ? ' ' + result.qeyd : ''}`, warn: true });
        } else if (result.qeyd) {
          lines.push({ text: result.qeyd });
        }
      } catch (err) {
        lines.push({ text: `${file.name}: ${aiErrorText(err)}`, warn: true });
      }
    }

    refreshQuota();
    if (lastVariant) {
      replaceDraft(working, { dirty: true });
      setVariant(lastVariant);
      setDoubt(nextDoubt);
      const t = sum(working.closedPoints) + sum(working.openPoints);
      lines.push({
        text: `Ümumi bal: ${t}${t !== 100 ? ' (100 deyil — balları yoxlayın)' : ''}. Cavabları yoxlayıb "Açarı yadda saxla" düyməsini basın.`,
        warn: t !== 100,
      });
    }
    setKeyStatus({ lines });
  }

  function addSolveFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []).filter((f) => f.type.startsWith('image/') || isDocx(f));
    event.target.value = '';
    setSolveFiles((current) => {
      const next = [...current, ...files];
      if (next.length > AI_MAX_IMAGES) toast(`Bir dəfəyə ən çox ${AI_MAX_IMAGES} səhifə göndərilir.`);
      return next.slice(0, AI_MAX_IMAGES);
    });
    setSolveStatus(null);
  }

  async function solve() {
    const working = baseForImport();
    if (!working) return;

    setSolveStatus({ lines: [{ text: 'Suallar həll olunur… bu 1–2 dəqiqə çəkə bilər.' }], busy: true });
    try {
      const images = await Promise.all(
        solveFiles.filter((f) => f.type.startsWith('image/')).map((f) => downscaleImage(f, SHEET_IMAGE_SIDE)),
      );
      let text = '';
      for (const doc of solveFiles.filter(isDocx)) text += `\n\n--- ${doc.name} ---\n${await docxText(doc)}`;

      const result = await ksqApi.aiKey('solve', images, text.trim() || undefined);
      const lines: { text: string; warn?: boolean }[] = [];
      let next = working;
      let last: KsqVariant | null = null;
      const nextDoubt: Record<KsqVariant, number[]> = { A: [], B: [] };

      for (const v of Array.isArray(result.variantlar) ? result.variantlar : []) {
        const done = applyKeyVariant(next, v, last ?? variant, true);
        if (!done) continue;
        next = done.draft;
        nextDoubt[done.variant] = done.doubt;
        last = done.variant;
        const numbers = done.doubt.map((i) => i + 1);
        lines.push({
          text:
            `${done.variant} variantı — ${done.filled}/${done.total} sualın cavabı çıxarıldı.` +
            (numbers.length
              ? ` Yoxlayın: ${numbers.join(', ')}-ci suallar (AI tam əmin deyil).`
              : ' Bütün suallarda əmindir, yenə də nəzər salın.'),
          warn: numbers.length > 0,
        });
      }

      if (!last) {
        setSolveStatus({
          lines: [{ text: `Suallar tapılmadı. Daha aydın şəkil çəkin.${result.qeyd ? ' ' + result.qeyd : ''}`, warn: true }],
        });
        return;
      }

      if (result.qeyd) lines.push({ text: result.qeyd });
      const t = sum(next.closedPoints) + sum(next.openPoints);
      lines.push({
        text: `Ümumi bal: ${t}${t !== 100 ? ' (100 deyil — balları yoxlayın)' : ''}. Cavabları yoxlayıb "Açarı yadda saxla" basın.`,
        warn: t !== 100,
      });

      replaceDraft(next, { dirty: true });
      setVariant(last);
      setDoubt(nextDoubt);
      setSolveFiles([]);
      setSolveStatus({ lines });
    } catch (err) {
      setSolveStatus({ lines: [{ text: aiErrorText(err), warn: true }] });
    } finally {
      refreshQuota();
    }
  }

  async function handleSave() {
    setError(null);
    if (!draft.name.trim()) {
      setError('Testin adını yazın — nəticələr bu adla qruplaşdırılır.');
      return;
    }

    setSaving(true);
    try {
      const payload: SaveKsqTestRequest = {
        ...draft,
        name: draft.name.trim(),
        closedStandards: draft.closedStandards.map((s) => s.trim()),
        openStandards: draft.openStandards.map((s) => s.trim()),
      };
      const saved =
        selectedId === NEW_TEST ? await ksqApi.createTest(payload) : await ksqApi.updateTest(selectedId, payload);
      onSaved(saved);
      setSelectedId(saved.id);
      setDraft(toDraft(saved));
      setFormat(detectFormat(saved.closedPoints, saved.openPoints));
      setDirty(false);
      const ready = KSQ_VARIANTS.filter((v) => keyReady(v === 'A' ? saved.keyA : saved.keyB, saved.closedPoints.length));
      toast(
        ready.length
          ? `Yadda saxlandı: ${ready.join(' və ')} variantı hazırdır. İndi "Yoxla" bölməsinə keçin.`
          : 'Yadda saxlandı. Yoxlamaq üçün ən azı bir variantın bütün cavablarını qeyd edin.',
      );
    } catch (err) {
      setError(apiErrorMessage(err, 'Açar yadda saxlanmadı.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (selectedId === NEW_TEST) {
      load(tests[0]?.id ?? NEW_TEST);
      return;
    }
    const test = tests.find((t) => t.id === selectedId);
    if (!window.confirm(`"${test?.name ?? ''}" testi və onun bütün nəticələri silinsin?`)) return;

    try {
      await ksqApi.deleteTest(selectedId);
      onDeleted(selectedId);
      load(tests.find((t) => t.id !== selectedId)?.id ?? NEW_TEST);
      toast('Test silindi.');
    } catch (err) {
      toast(apiErrorMessage(err, 'Test silinmədi.'));
    }
  }

  const missing = key.filter((x) => !x).length;

  return (
    <div className="space-y-5">
      {/* Saxlanmış testlər */}
      <div className="card space-y-3">
        <h3 className="font-heading text-[12px] font-semibold uppercase tracking-[.07em] text-brand-faint">
          Saxlanmış testlər
        </h3>
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[200px] flex-1">
            <Select
              name="ksqSavedTest"
              aria-label="Saxlanmış testlər"
              value={selectedId}
              onChange={(e) => confirmDiscard() && load(e.target.value)}
            >
              {selectedId === NEW_TEST && (
                <option value={NEW_TEST}>{draft.name.trim() || 'Yeni test'} (saxlanmayıb)</option>
              )}
              {tests.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </div>
          <Button
            variant="secondary"
            onClick={() => confirmDiscard() && load(NEW_TEST)}
            disabled={selectedId === NEW_TEST && !dirty}
          >
            + Yeni test
          </Button>
          <Button variant="danger" onClick={handleDelete}>
            Sil
          </Button>
        </div>
        <p className="text-[13px] text-brand-muted">
          Hər test öz açarı ilə ayrıca saxlanır, yenisini əlavə edəndə köhnələr itmir. Eyni testi bir neçə
          sinifdə istifadə etmək olar — sinfi "Yoxla" bölməsində yazın.
        </p>
      </div>

      {/* Açarı fayldan doldur */}
      <div className="card space-y-3">
        <h3 className="font-heading text-[12px] font-semibold uppercase tracking-[.07em] text-brand-faint">
          Açarı fayldan doldur
        </h3>
        <p className="text-[13px] text-brand-muted">
          KSQ-nin Word faylını (.docx) və ya açar səhifəsinin şəklini seçin. A və B fayllarını birlikdə seçə
          bilərsiniz. Testin adı, sual sayı, ballar, standartlar və düzgün cavablar özü doldurulur.
        </p>
        <Button
          variant="secondary"
          onClick={() => keyFileInput.current?.click()}
          disabled={keyStatus?.busy || !canUse('keyExtract')}
        >
          Word faylı və ya şəkil seç
        </Button>
        <QuotaNote feature="keyExtract" />
        <input
          ref={keyFileInput}
          type="file"
          multiple
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*"
          className="hidden"
          onChange={handleKeyFiles}
        />
        <StatusLines status={keyStatus} />
      </div>

      {/* Sual vərəqindən açar çıxar */}
      <div className="card space-y-3">
        <h3 className="font-heading text-[12px] font-semibold uppercase tracking-[.07em] text-brand-faint">
          Sual vərəqindən açar çıxar
        </h3>
        <p className="text-[13px] text-brand-muted">
          Açarı olmayan test üçün: sual vərəqinin şəklini çəkin (ən çox {AI_MAX_IMAGES} səhifə). AI sualları həll edib
          düzgün cavabları qeyd edir. Əmin olmadığı suallar sarı rənglə göstərilir — açarı saxlamazdan əvvəl
          onları mütləq yoxlayın. Açıq sualların meyarını AI yazmır — onu aşağıda şəkillə və ya əllə özünüz daxil edirsiniz.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => solveCamera.current?.click()} disabled={solveStatus?.busy || !canUse('solve')}>
            Vərəqin şəklini çək
          </Button>
          <Button
            variant="secondary"
            onClick={() => solveGallery.current?.click()}
            disabled={solveStatus?.busy || !canUse('solve')}
          >
            Şəkilləri seç
          </Button>
        </div>
        <QuotaNote feature="solve" />
        <input ref={solveCamera} type="file" accept="image/*" capture="environment" className="hidden" onChange={addSolveFiles} />
        <input ref={solveGallery} type="file" accept="image/*,.docx" multiple className="hidden" onChange={addSolveFiles} />
        {solveFiles.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex-1 text-[13px] text-brand-muted">
              {solveFiles.length} səhifə seçildi. Bütün səhifələri əlavə edib "Açarı çıxar" basın.
            </span>
            <Button size="sm" onClick={solve} disabled={solveStatus?.busy || !canUse('solve')}>
              Açarı çıxar
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setSolveFiles([]);
                setSolveStatus(null);
              }}
              disabled={solveStatus?.busy}
            >
              Təmizlə
            </Button>
          </div>
        )}
        <StatusLines status={solveStatus} />
      </div>

      {/* Test */}
      <div className="card space-y-4">
        <h3 className="font-heading text-[12px] font-semibold uppercase tracking-[.07em] text-brand-faint">Test</h3>
        <Input
          name="ksqTestName"
          label="Testin adı"
          placeholder="məs. 9-cu sinif KSQ-1"
          maxLength={200}
          value={draft.name}
          onChange={(e) => update({ name: e.target.value })}
        />

        <div>
          <span className="mb-1.5 block font-heading text-[13px] font-semibold text-brand-slate">
            Format (bal bölgüsü)
          </span>
          <div className="flex flex-wrap gap-2">
            {KSQ_PRESETS.map((preset, index) => (
              <Chip key={preset.label} active={format === index} onClick={() => selectPreset(index)}>
                {preset.label}
              </Chip>
            ))}
            <Chip active={format === KSQ_CUSTOM} onClick={() => setFormat(KSQ_CUSTOM)}>
              Sərbəst
            </Chip>
          </div>
        </div>

        {format === KSQ_CUSTOM ? (
          <div className="space-y-3">
            <p className="text-[13px] text-brand-muted">
              Sual sayını yazın, sonra balları bir dəfəyə verin və ya aşağıda hər sualın yanında ayrıca dəyişin.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Input
                name="ksqClosedCount"
                type="number"
                inputMode="numeric"
                label="Qapalı sual sayı"
                min={1}
                max={KSQ_MAX_CLOSED}
                value={closedInput}
                onChange={(e) => handleCountChange(e.target.value, setClosedInput, 1, KSQ_MAX_CLOSED, resizeClosed)}
                onBlur={() => setClosedInput(String(closedCount))}
              />
              <Input
                name="ksqOpenCount"
                type="number"
                inputMode="numeric"
                label="Açıq sual sayı"
                min={0}
                max={KSQ_MAX_OPEN}
                value={openInput}
                onChange={(e) => handleCountChange(e.target.value, setOpenInput, 0, KSQ_MAX_OPEN, resizeOpen)}
                onBlur={() => setOpenInput(String(openCount))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                name="ksqAllClosed"
                type="number"
                inputMode="numeric"
                label="Qapalı sualların hər birinə bal"
                placeholder="məs. 5"
                min={0}
                max={100}
                value={allClosed}
                onChange={(e) => setAllClosed(e.target.value)}
              />
              <Input
                name="ksqAllOpen"
                type="number"
                inputMode="numeric"
                label="Açıq sualların hər birinə bal"
                placeholder="məs. 10"
                min={0}
                max={100}
                value={allOpen}
                onChange={(e) => setAllOpen(e.target.value)}
              />
            </div>
            <Button size="sm" variant="secondary" onClick={applyAll}>
              Balları tətbiq et
            </Button>
          </div>
        ) : (
          <p className="text-xs text-brand-faint">Sual sayını dəyişmək üçün "Sərbəst" formatını seçin.</p>
        )}
      </div>

      {/* Düzgün cavablar */}
      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-heading text-[12px] font-semibold uppercase tracking-[.07em] text-brand-faint">
            Düzgün cavablar
          </h3>
          <div className="flex gap-2">
            {KSQ_VARIANTS.map((v) => (
              <Chip key={v} active={variant === v} onClick={() => setVariant(v)}>
                {v} variantı
                {keyReady(v === 'A' ? draft.keyA : draft.keyB, closedCount) ? ' ✓' : ''}
              </Chip>
            ))}
          </div>
        </div>
        <p className="text-[13px] text-brand-muted">
          Hər sualın düzgün cavabına toxunun. Sağda — sualın balı və standartı, dəyişmək olar. Sarı sətirlər —
          AI-ın əmin olmadığı suallar; yoxlayıb düzgün cavaba toxunun.
        </p>

        <div className="grid grid-cols-1 gap-x-6 gap-y-1 lg:grid-cols-2">
          {draft.closedPoints.map((points, i) => (
            <BubbleRow
              key={i}
              number={i + 1}
              value={key[i] ?? null}
              unsure={doubtSet.has(i)}
              unsureTitle="AI bu sualda tam əmin deyil — yoxlayın"
              onChange={(letter) => setAnswer(i, letter)}
              aside={
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100}
                    aria-label={`${i + 1}. sualın balı`}
                    value={points}
                    onChange={(e) => setPoint('closedPoints', i, e.target.value)}
                    className="w-12 rounded-lg border border-brand-border bg-white px-1.5 py-1.5 text-center text-[13px] text-brand-ink focus:border-brand-blue"
                  />
                  <input
                    type="text"
                    maxLength={60}
                    placeholder="st."
                    aria-label={`${i + 1}. sualın standartı`}
                    value={draft.closedStandards[i] ?? ''}
                    onChange={(e) => setStandard('closedStandards', i, e.target.value)}
                    className="w-16 rounded-lg border border-brand-border bg-white px-1.5 py-1.5 text-center text-[12px] text-brand-ink focus:border-brand-blue"
                  />
                </div>
              }
            />
          ))}
        </div>

        {openCount > 0 && (
          <div className="space-y-3" key={editorKey}>
            {draft.openPoints.map((points, j) => (
              <OpenQuestionEditor
                key={j}
                number={closedCount + j + 1}
                maxPoints={points}
                standard={draft.openStandards[j] ?? ''}
                question={draft.openQuestions[j] ?? emptyOpenQuestion()}
                onPoints={(raw) => setPoint('openPoints', j, raw)}
                onStandard={(value) => setStandard('openStandards', j, value)}
                onQuestion={(patch) => setOpenQuestion(j, patch)}
              />
            ))}
          </div>
        )}

        <div className="rounded-xl bg-brand-chipBg px-4 py-3 text-sm text-brand-slate">
          <p>
            Ümumi bal: <strong className="text-brand-navy">{total}</strong>
            {total !== 100 && <span className="font-medium text-paid-text"> (100 deyil)</span>} · {variant}{' '}
            variantında işarələnməmiş: <strong className="text-brand-navy">{missing}</strong>
          </p>
        </div>

        <ErrorNote message={error} />

        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Saxlanılır…' : 'Açarı yadda saxla'}
          </Button>
          {dirty && <span className="text-[13px] text-paid-text">Yadda saxlanmayıb</span>}
        </div>
      </div>
    </div>
  );
}

function StatusLines({ status }: { status: Status }) {
  if (!status || status.lines.length === 0) return null;
  return (
    <div aria-live="polite" className="space-y-1 text-[13px]">
      {status.lines.map((line, i) => (
        <p key={i} className={line.warn ? 'text-paid-text' : 'text-brand-slate'}>
          {status.busy && i === status.lines.length - 1 && (
            <span
              aria-hidden
              className="mr-1.5 inline-block h-3 w-3 animate-spin rounded-full border-2 border-brand-blue border-t-transparent align-[-2px]"
            />
          )}
          {line.text}
        </p>
      ))}
    </div>
  );
}
