import { useEffect, useRef, useState } from 'react';
import { examsApi } from '../../../../api';
import { fileUrl } from '../../../../api/client';
import { apiErrorMessage } from '../../../../hooks/useApiError';
import {
  ANSWER_FORMAT,
  answerError,
  defaultHint,
  isOpen,
  isWritten,
  KIND_LABELS,
  parseMatch,
  revealsAnswer,
} from '../../../../lib/openAnswer';
import type { ExamQuestionKind } from '../../../../types';
import { OpenAnswerField } from '../../../exams/OpenAnswerField';
import { Button } from '../../../ui/Button';
import { Chip } from '../../../ui/Chip';
import { ErrorNote } from '../../../ui/ErrorNote';
import { Input } from '../../../ui/Input';
import { MathText } from '../../../ui/MathText';
import { Textarea } from '../../../ui/Textarea';
import { DEFAULT_POINTS, letter, type QuestionContent } from './draft';
import { PointsSelect } from './PointsSelect';
import { useFormulaTools } from './useFormulaTools';

const MAX_IMAGE_MB = 5;
const MAX_OPTIONS = 5;
const MAX_PASSAGE = 8000;
const EMPTY = {
  /** null — ortaq mətn yoxdur. */
  passage: null as string | null,
  text: '',
  options: ['', '', '', ''],
  correct: null as number | null,
  image: null as QuestionContent['image'],
  kind: 'Closed' as ExamQuestionKind,
  answer: '',
  hint: '',
  orderMatters: false,
  points: DEFAULT_POINTS,
};

const KINDS: { kind: ExamQuestionKind; info: string; placeholder: string }[] = [
  { kind: 'Closed', info: 'Şagird variantlardan birini seçir.', placeholder: 'Məs. H2O molekulunda neçə atom var?' },
  {
    kind: 'Number',
    info: 'Şagird cavabı bir ədəd kimi yazır.',
    placeholder: 'Məs. 5 mol suyun kütləsini (q) hesablayın.',
  },
  {
    kind: 'Choice',
    info: 'Şagird düzgün bəndlərin nömrələrini yazır. Bəndləri sualda nömrələyin.',
    placeholder: 'Turşuları seçin:\n1. HCl\n2. NaOH\n3. H2SO4',
  },
  {
    kind: 'Match',
    info: 'Şagird hər rəqəmin yanına uyğun hərfləri yazır. Hər iki sütunu sualda yazın.',
    placeholder: 'Uyğunluğu müəyyən edin:\n1. Oksid\n2. Turşu\na) HCl\nb) CO2',
  },
  {
    kind: 'Written',
    info: 'Şagird cavabını yazır və ya dəftərdə yazıb şəklini yükləyir. Siz oxuyub balını verirsiniz, nəticə özü hesablanır. Situasiya, izah və həll sualları üçündür.',
    placeholder: 'Situasiyanı və sualı yazın.',
  },
];

interface Props {
  title: string;
  /** Doludursa mövcud sual düzəldilir. */
  editing: QuestionContent | null;
  onSave: (question: QuestionContent) => void;
  onCancelEdit: () => void;
  /** Yarımçıq sual varmı — sınaq saxlanmazdan əvvəl xəbərdarlıq üçün. */
  onDirtyChange: (dirty: boolean) => void;
  /** Təlim imtahanında nəticə dərhal çıxır — yazılı sual olmur. */
  allowWritten?: boolean;
  /** DİM sınağında balı format müəyyən edir. */
  fixedPoints?: boolean;
}

export function QuestionForm({ title, editing, onSave, onCancelEdit, onDirtyChange, allowWritten = true, fixedPoints = false }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const tools = useFormulaTools();
  const [state, setState] = useState(EMPTY);
  /** Oxu mətni bağlanana qədər növbəti suallara da keçir. */
  const carried = useRef<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    tools.forget();
    setError(null);
    setState(
      editing
        ? {
            passage: editing.passage ?? null,
            text: editing.questionText,
            options: [...editing.options, ...EMPTY.options].slice(0, Math.max(4, editing.options.length)),
            correct: editing.correctOptionIndex,
            image: editing.image,
            kind: editing.kind ?? 'Closed',
            answer: editing.correctAnswer ?? '',
            hint: editing.answerHint ?? '',
            orderMatters: Boolean(editing.orderMatters),
            points: isWritten(editing.kind) ? (editing.points ?? DEFAULT_POINTS) : DEFAULT_POINTS,
          }
        : { ...EMPTY, passage: carried.current },
    );
    // Yalnız başqa suala keçəndə.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  const dirty = Boolean(
    (state.passage?.trim() && state.passage !== carried.current) || state.text.trim() || state.image || state.answer.trim() || state.options.some((option) => option.trim()),
  );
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
    const passage = state.passage?.trim() ? tools.convert('passage', state.passage.trim()) : null;
    if (!editing) carried.current = passage;
    if (isWritten(state.kind)) {
      onSave({
        questionText: text,
        passage,
        image: state.image,
        options: [],
        correctOptionIndex: -1,
        kind: 'Written',
        correctAnswer: tools.convert('sample', state.answer.trim()) || null,
        points: state.points,
      });
      return clear(state.kind);
    }
    if (isOpen(state.kind)) {
      const problem = answerError(state.kind, state.answer);
      if (problem) return setError(problem);
      const orderMatters = state.kind === 'Choice' && state.orderMatters;
      if (revealsAnswer(state.kind, state.answer, state.hint, orderMatters))
        return setError('Nümunə düzgün cavabın özüdür, şagird onu görəcək. Başqa nümunə yazın.');
      onSave({
        questionText: text,
        passage,
        image: state.image,
        options: [],
        correctOptionIndex: -1,
        kind: state.kind,
        correctAnswer: state.answer.trim(),
        answerHint: state.hint.trim() || null,
        orderMatters,
      });
      // Eyni tipli suallar adətən ardıcıl yazılır.
      return clear(state.kind);
    }

    const filled = state.options
      .map((option, index) => ({ text: tools.convert(`option-${index}`, option.trim()), index }))
      .filter((option) => option.text);
    if (filled.length < 2) return setError('Ən azı iki variant yazın.');
    const correctOptionIndex = filled.findIndex((option) => option.index === state.correct);
    if (correctOptionIndex < 0) return setError('Düzgün cavabı işarələyin: variantın yanındakı hərfə toxunun.');

    onSave({
      questionText: text,
        passage,
      image: state.image,
      options: filled.map((option) => option.text),
      correctOptionIndex,
    });
    clear('Closed');
  }

  function clear(kind: ExamQuestionKind) {
    tools.forget();
    setState({ ...EMPTY, kind, passage: carried.current });
    setError(null);
  }

  const info = KINDS.find((item) => item.kind === state.kind)!;
  const openKind = isOpen(state.kind) ? state.kind : null;
  const written = isWritten(state.kind);

  const preview = [state.text, ...(written ? [state.answer] : openKind ? [] : state.options)].some((value) => value.includes('$'));

  return (
    <div className="card space-y-4" id="sual-formasi">
      <h3 className="font-heading text-base font-bold text-brand-navy">{title}</h3>

      <div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Sualın tipi">
          {KINDS.filter((item) => allowWritten || item.kind !== 'Written').map((item) => (
            <Chip
              key={item.kind}
              active={item.kind === state.kind}
              onClick={() => setState((current) => ({ ...current, kind: item.kind }))}
            >
              {KIND_LABELS[item.kind]}
            </Chip>
          ))}
        </div>
        <p className="mt-2 text-[13px] text-brand-muted">{info.info}</p>
      </div>

      <div className="sticky top-14 z-10 lg:top-16">{tools.toolbar}</div>

      {state.passage === null ? (
        <Button size="sm" variant="secondary" onClick={() => setState((current) => ({ ...current, passage: '' }))}>
          Oxu mətni əlavə et
        </Button>
      ) : (
        <div className="space-y-2">
          <Textarea
            name="passage"
            label="Oxu mətni (bir neçə suala aid ortaq mətn)"
            rows={8}
            maxLength={MAX_PASSAGE}
            {...tools.bind('passage', state.passage, (passage) => setState((current) => ({ ...current, passage })))}
            placeholder="Mətni bura yazın və ya yapışdırın."
            hint={
              editing
                ? 'Mətndəki düzəliş bu mətnin bütün suallarına keçəcək.'
                : 'Mətn növbəti suallara da aid olacaq, yenidən yazmayın. Mətnin sualları bitəndə onu bağlayın.'
            }
          />
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              if (!editing) carried.current = null;
              setState((current) => ({ ...current, passage: null }));
            }}
          >
            {editing ? 'Bu sualı mətndən ayır' : 'Mətni bağla'}
          </Button>
        </div>
      )}

      <Textarea
        name="questionText"
        label="Sual"
        rows={openKind === 'Choice' || openKind === 'Match' || written ? 6 : 3}
        maxLength={2000}
        {...tools.bind('question', state.text, (text) => setState((current) => ({ ...current, text })))}
        placeholder={info.placeholder}
        hint="H2O, CO2 kimi yazın — indeks özü düşəcək. Başqa yerdə x₂ və ya x² basın, rəqəmi yazın, sonra düyməni yenidən basın."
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

      {openKind && (
        <div className="space-y-4">
          <Input
            name="correctAnswer"
            label="Düzgün cavab"
            autoComplete="off"
            maxLength={200}
            value={state.answer}
            onChange={(event) => setState((current) => ({ ...current, answer: event.target.value }))}
            placeholder={`məs. ${ANSWER_FORMAT[openKind]}`}
          />
          {openKind === 'Choice' && (
            <label className="flex min-h-[44px] items-center gap-3 text-sm text-brand-slate">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand-blue"
                checked={state.orderMatters}
                onChange={(event) => setState((current) => ({ ...current, orderMatters: event.target.checked }))}
              />
              Sırası vacibdir (düzgün ardıcıllıqla yazmalıdır)
            </label>
          )}
          <Input
            name="answerHint"
            label="Şagird üçün nümunə (istəyə bağlı)"
            autoComplete="off"
            maxLength={100}
            value={state.hint}
            onChange={(event) => setState((current) => ({ ...current, hint: event.target.value }))}
            placeholder={defaultHint(openKind, state.answer, state.orderMatters)}
            hint="Boş saxlasanız, sistem bu nümunəni özü göstərəcək."
          />
          <div className="rounded-xl border border-dashed border-brand-border p-4">
            <span className="block text-xs font-semibold text-brand-faint">Şagird cavab yerini belə görəcək</span>
            <OpenAnswerField
              kind={openKind}
              hint={state.hint.trim() || defaultHint(openKind, state.answer, state.orderMatters)}
              orderMatters={state.orderMatters}
              matchKeys={
                openKind === 'Match' ? parseMatch(state.answer || ANSWER_FORMAT.Match).map((pair) => pair.key) : []
              }
              value=""
              label="Nümunə"
              disabled
            />
          </div>
        </div>
      )}

      {written && (
        <div className="space-y-4">
          {!fixedPoints && <PointsSelect
            label="Ən yüksək bal:"
            value={state.points}
            onChange={(points) => setState((current) => ({ ...current, points }))}
          />}
          <Textarea
            name="sampleAnswer"
            label="Nümunə cavab və ya meyar (istəyə bağlı)"
            rows={4}
            maxLength={2000}
            {...tools.bind('sample', state.answer, (answer) => setState((current) => ({ ...current, answer })))}
            hint="Yoxlayanda yanınızda görünəcək. Şagird sınaq vaxtı bunu görmür."
          />
        </div>
      )}

      {!openKind && !written && (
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
                      {...tools.bind(`option-${index}`, option, (value) => setOption(index, value))}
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
      )}

      {preview && (
        <div className="space-y-1 rounded-xl bg-brand-chipBg px-4 py-3 text-sm text-brand-navy">
          <span className="block text-xs font-semibold text-brand-faint">Şagird belə görəcək</span>
          <MathText text={state.text} className="block whitespace-pre-line" />
          {(openKind || written ? [] : state.options).map((option, index) =>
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
