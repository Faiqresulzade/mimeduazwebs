import { useEffect, useRef, useState } from 'react';
import { examsApi } from '../../../../api';
import { fileUrl } from '../../../../api/client';
import { apiErrorMessage } from '../../../../hooks/useApiError';
import { Button } from '../../../ui/Button';
import { ErrorNote } from '../../../ui/ErrorNote';
import { Input } from '../../../ui/Input';
import { MathText } from '../../../ui/MathText';
import { Textarea } from '../../../ui/Textarea';
import { letter, type QuestionContent } from './draft';
import { useFormulaTools } from './useFormulaTools';

const MAX_IMAGE_MB = 5;
const MAX_OPTIONS = 5;
const EMPTY = { text: '', options: ['', '', '', ''], correct: null as number | null, image: null as QuestionContent['image'] };

interface Props {
  title: string;
  /** Doludursa mövcud sual düzəldilir. */
  editing: QuestionContent | null;
  onSave: (question: QuestionContent) => void;
  onCancelEdit: () => void;
  /** Yarımçıq sual varmı — sınaq saxlanmazdan əvvəl xəbərdarlıq üçün. */
  onDirtyChange: (dirty: boolean) => void;
}

export function QuestionForm({ title, editing, onSave, onCancelEdit, onDirtyChange }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const tools = useFormulaTools();
  const [state, setState] = useState(EMPTY);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    tools.forget();
    setError(null);
    setState(
      editing
        ? {
            text: editing.questionText,
            options: [...editing.options, ...EMPTY.options].slice(0, Math.max(4, editing.options.length)),
            correct: editing.correctOptionIndex,
            image: editing.image,
          }
        : EMPTY,
    );
    // Yalnız başqa suala keçəndə.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  const dirty = Boolean(state.text.trim() || state.image || state.options.some((option) => option.trim()));
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  const setOption = (index: number, value: string) =>
    setState((current) => ({ ...current, options: current.options.map((item, i) => (i === index ? value : item)) }));

  async function upload(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      setError(`Şəkil ${MAX_IMAGE_MB} MB-dan böyük ola bilməz.`);
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const image = await examsApi.uploadImage(file);
      setState((current) => ({ ...current, image: { path: image.imagePath, url: image.imageUrl } }));
    } catch (err) {
      setError(apiErrorMessage(err, 'Şəkil yüklənmədi.'));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function save() {
    // Klaviatura açıqkən «Əlavə et» basılarsa sahədən çıxış hadisəsi gecikə bilər.
    const text = tools.convert('question', state.text.trim());
    if (!text && !state.image) return setError('Sualı yazın və ya şəkil əlavə edin.');
    const filled = state.options
      .map((option, index) => ({ text: tools.convert(`option-${index}`, option.trim()), index }))
      .filter((option) => option.text);
    if (filled.length < 2) return setError('Ən azı iki variant yazın.');
    const correctOptionIndex = filled.findIndex((option) => option.index === state.correct);
    if (correctOptionIndex < 0) return setError('Düzgün cavabı işarələyin: variantın yanındakı hərfə toxunun.');

    onSave({ questionText: text, image: state.image, options: filled.map((option) => option.text), correctOptionIndex });
    tools.forget();
    setState(EMPTY);
    setError(null);
  }

  const preview = [state.text, ...state.options].some((value) => value.includes('$'));

  return (
    <div className="card space-y-4" id="sual-formasi">
      <h3 className="font-heading text-base font-bold text-brand-navy">{title}</h3>

      <div className="sticky top-14 z-10 lg:top-16">{tools.toolbar}</div>

      <Textarea
        name="questionText"
        label="Sual"
        rows={3}
        maxLength={2000}
        value={state.text}
        onChange={(event) => setState((current) => ({ ...current, text: event.target.value }))}
        {...tools.bind('question', (text) => setState((current) => ({ ...current, text })))}
        placeholder="Məs. H2O molekulunda neçə atom var?"
        hint="H2O, CO2 kimi yazın — indeks özü düşəcək. Başqa yerdə rəqəmdən sonra x₂ və ya x² basın."
      />

      {state.image && (
        <div className="flex flex-wrap items-start gap-3">
          <img
            src={fileUrl(state.image.url)}
            alt="Sualın şəkli"
            className="max-h-44 rounded-xl border border-brand-border"
          />
          <Button size="sm" variant="ghost" onClick={() => setState((current) => ({ ...current, image: null }))}>
            Şəkli sil
          </Button>
        </div>
      )}
      <div>
        <input
          ref={fileRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp"
          className="hidden"
          onChange={(event) => upload(event.target.files?.[0])}
        />
        <Button size="sm" variant="secondary" disabled={uploading} onClick={() => fileRef.current?.click()}>
          {uploading ? 'Şəkil yüklənir…' : state.image ? 'Şəkli dəyiş' : 'Şəkil əlavə et'}
        </Button>
      </div>

      <fieldset>
        <legend className="font-heading text-[13px] font-semibold text-brand-slate">
          Variantlar — düzgün cavabın hərfinə toxunun
        </legend>
        <div className="mt-2 space-y-2">
          {state.options.map((option, index) => {
            const correct = state.correct === index;
            return (
              <div key={index} className="flex items-center gap-2">
                <button
                  type="button"
                  aria-pressed={correct}
                  aria-label={`${letter(index)} düzgün cavabdır`}
                  onClick={() => setState((current) => ({ ...current, correct: index }))}
                  className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border font-heading text-sm font-bold transition ${
                    correct
                      ? 'border-free-text bg-free-bg text-free-text'
                      : 'border-brand-border bg-white text-brand-slate hover:bg-brand-hoverBg'
                  }`}
                >
                  {letter(index)}
                </button>
                <div className="min-w-0 flex-1">
                  <Input
                    name={`option-${index}`}
                    aria-label={`Variant ${letter(index)}`}
                    value={option}
                    onChange={(event) => setOption(index, event.target.value)}
                    {...tools.bind(`option-${index}`, (value) => setOption(index, value))}
                  />
                </div>
              </div>
            );
          })}
        </div>
        {state.options.length < MAX_OPTIONS && (
          <button
            type="button"
            className="mt-2 min-h-[44px] text-sm font-semibold text-brand-blue"
            onClick={() => setState((current) => ({ ...current, options: [...current.options, ''] }))}
          >
            + {letter(state.options.length)} variantı
          </button>
        )}
      </fieldset>

      {preview && (
        <div className="space-y-1 rounded-xl bg-brand-chipBg px-4 py-3 text-sm text-brand-navy">
          <span className="block text-xs font-semibold text-brand-faint">Şagird belə görəcək</span>
          <MathText text={state.text} className="block" />
          {state.options.map((option, index) =>
            option ? (
              <span key={index} className="block">
                {letter(index)}) <MathText text={option} />
              </span>
            ) : null,
          )}
        </div>
      )}

      <ErrorNote message={error} />

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" disabled={uploading} onClick={save}>
          {editing ? 'Dəyişikliyi saxla' : 'Sualı əlavə et'}
        </Button>
        {editing && (
          <Button variant="ghost" onClick={onCancelEdit}>
            İmtina
          </Button>
        )}
      </div>
    </div>
  );
}
