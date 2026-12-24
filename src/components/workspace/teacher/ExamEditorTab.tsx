import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { examsApi, trainingsApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { useSellerState } from '../../../hooks/useVerification';
import { DIM_FORMAT, dimCounts, formatParts, graduationFormat, isDimFormat } from '../../../lib/dim';
import { GRADES } from '../../../lib/constants';
import { ANSWER_FORMAT, answerError, isOpen, isWritten, KIND_LABELS } from '../../../lib/openAnswer';
import { Button } from '../../ui/Button';
import { Chip } from '../../ui/Chip';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';
import { MathText } from '../../ui/MathText';
import { Select } from '../../ui/Select';
import { Spinner } from '../../ui/Spinner';
import { SubjectSelect } from '../../ui/SubjectSelect';
import { BecomeAuthorPrompt } from './BecomeAuthorPrompt';
import { SellerGate } from './SellerGate';
import {
  countQuestions,
  draftFrom,
  emptyDraft,
  fixFormulas,
  isUnanswered,
  letter,
  loadDraft,
  EXAM_MODES,
  isNewDraftId,
  modeOf,
  modePatch,
  pointsOf,
  questionNumbers,
  storeDraft,
  toSections,
  totalPoints,
  type DraftQuestion,
  type ExamDraft,
  type ExamMode,
  type QuestionContent,
} from './exams/draft';
import { ExamPassage } from '../../exams/ExamPassage';
import { ExamSaleGate } from './exams/ExamSaleGate';
import { DimSetup } from './exams/DimSetup';
import { ExamImportCard } from './exams/ExamImportCard';
import { PointsSelect } from './exams/PointsSelect';
import { QuestionImage } from './exams/QuestionImage';
import { QuestionForm } from './exams/QuestionForm';
import { TrainingExamCard } from './exams/TrainingExamCard';

/** Yeni sınaq (`/yeni`, `/yeni?nusxe=ID`) və redaktə (`/:id/redakte`). */
export default function ExamEditorTab() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const copyOf = params.get('nusxe');
  const trainingOf = params.get('telim');
  const nov = params.get('nov');
  const mode = EXAM_MODES.find((item) => item.mode === nov)?.mode ?? 'adi';
  const slot = params.get('qaralama');
  const newDraftId = isNewDraftId(slot) ? slot : 'yeni';
  const { user, canPublishResources } = useAuth();

  if (!canPublishResources || !user) return <BecomeAuthorPrompt />;
  // Başqa sınağa keçəndə forma sıfırdan qurulsun.
  return (
    <Editor
      key={`${id ?? 'yeni'}-${copyOf ?? ''}-${trainingOf ?? ''}-${newDraftId}-${mode}`}
      userId={user.id}
      examId={id}
      copyOf={copyOf}
      trainingOf={trainingOf}
      newDraftId={newDraftId}
      mode={mode}
    />
  );
}

interface EditorProps {
  userId: string;
  examId?: string;
  copyOf: string | null;
  /** Yeni təlim imtahanı (`/yeni?telim=ID`). */
  trainingOf: string | null;
  /** Yeni sınağın qaralama yeri və növü (`/yeni?nov=blok&qaralama=yeni-2`). */
  newDraftId: string;
  mode: ExamMode;
}

function Editor({ userId, examId, copyOf, trainingOf, newDraftId, mode }: EditorProps) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const sellerState = useSellerState();
  const [canSellExams, setCanSellExams] = useState<boolean | null>(null);
  const draftId = examId ?? (copyOf ? `nusxe-${copyOf}` : trainingOf ? `telim-${trainingOf}` : newDraftId);

  const [draft, setDraft] = useState<ExamDraft>(emptyDraft);
  /** Təlimin yekun imtahanıdır: kataloqa düşmür, keçən təlimin sertifikatını alır. */
  const [trainingId, setTrainingId] = useState<string | null>(trainingOf);
  const [restored, setRestored] = useState(false);
  /** Sınağı işləyən var — suallar dəyişdirilmir. */
  const [locked, setLocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sectionKey, setSectionKey] = useState(1);
  const [editing, setEditing] = useState<{ section: number; question: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  /** Oxunan faylın səhifələri: cədvəl və qrafiki əl ilə kəsmək üçün. */
  const [pages, setPages] = useState<Blob[]>([]);
  const questionDirty = useRef(false);
  const savedRef = useRef(false);
  const touched = useRef(false);

  const load = useCallback(
    async (ignoreStored: boolean) => {
      const stored = ignoreStored ? null : loadDraft(userId, draftId);
      const source = examId ?? copyOf;
      let next = stored ?? { ...emptyDraft(), ...modePatch(trainingOf ? 'adi' : mode) };
      let isLocked = false;
      if (source) {
        const content = await examsApi.content(source);
        if (examId) setTrainingId(content.trainingId ?? null);
        isLocked = Boolean(examId) && content.attemptCount > 0;
        // Bu arada kimsə işləyibsə, saxlanmış sual dəyişiklikləri artıq göndərilə bilməz.
        if (!stored || isLocked) next = draftFrom(content, !examId);
      } else if (trainingOf && !stored) {
        const training = await trainingsApi.get(trainingOf);
        next = {
          ...next,
          name: `${training.name.slice(0, 170)}: yekun imtahan`,
          description: 'Təlimin yekun imtahanı. Keçid balını yığan təlimin sertifikatını alır.',
          subject: 'Təlim',
          durationMinutes: '30',
          passPercent: '60',
          isPrivate: true,
        };
      }
      touched.current = false;
      setDraft(next);
      setLocked(isLocked);
      setRestored(Boolean(stored) && !isLocked);
      setSectionKey(next.sections[0]?.key ?? 1);
      setEditing(null);
    },
    [userId, draftId, examId, copyOf, trainingOf, mode],
  );

  useEffect(() => {
    let cancelled = false;
    load(false)
      .catch((err) => !cancelled && setLoadError(apiErrorMessage(err, 'Sınaq açılmadı.')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [load]);

  // Hər dəyişiklik qaralamaya yazılır — səhifə bağlansa da itmir.
  useEffect(() => {
    if (loading || savedRef.current || !touched.current) return;
    storeDraft(userId, draftId, draft);
  }, [draft, loading, userId, draftId]);

  const change = useCallback((patch: Partial<ExamDraft> | ((current: ExamDraft) => ExamDraft)) => {
    touched.current = true;
    setDraft((current) => (typeof patch === 'function' ? patch(current) : { ...current, ...patch }));
  }, []);

  const total = countQuestions(draft);
  const section = draft.sections.find((item) => item.key === sectionKey) ?? draft.sections[0];
  const editingQuestion = useMemo(
    () =>
      editing
        ? (draft.sections
            .find((item) => item.key === editing.section)
            ?.questions.find((item) => item.key === editing.question) ?? null)
        : null,
    // Sual mətni formada dəyişir — burada yalnız hansı sualın açıldığı vacibdir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editing],
  );
  const onDirtyChange = useCallback((dirty: boolean) => {
    questionDirty.current = dirty;
  }, []);

  function saveQuestion(content: QuestionContent) {
    change((current) => {
      if (editing) {
        const old = editingQuestion?.passage;
        return {
          ...current,
          sections: current.sections.map((item) =>
            item.key === editing.section
              ? {
                  ...item,
                  questions: item.questions.map((question) =>
                    question.key === editing.question
                      ? { ...content, points: content.points ?? question.points, key: question.key }
                      : // Ortaq mətnin düzəlişi onun bütün suallarına keçir.
                        old && content.passage && question.passage === old
                        ? { ...question, passage: content.passage }
                        : question,
                  ),
                }
              : item,
          ),
        };
      }
      return {
        ...current,
        nextKey: current.nextKey + 1,
        sections: current.sections.map((item) =>
          item.key === section.key
            ? { ...item, questions: [...item.questions, { ...content, key: current.nextKey }] }
            : item,
        ),
      };
    });
    toast(editing ? 'Sual dəyişdirildi.' : `Sual əlavə edildi (cəmi ${total + 1}).`);
    setEditing(null);
  }

  function addImported(items: Omit<DraftQuestion, 'key'>[]) {
    change((current) => ({
      ...current,
      nextKey: current.nextKey + items.length,
      sections: current.sections.map((item) =>
        item.key === section.key
          ? {
              ...item,
              questions: [...item.questions, ...items.map((question, index) => ({ ...fixFormulas(question, item.subject || current.subject), key: current.nextKey + index }))],
            }
          : item,
      ),
    }));
  }

  /** Əvvəl oxunmuş sualların indeksləri — faylı yenidən oxutmaq (limit) lazım olmasın. */
  function fixAllFormulas() {
    const fixed = draft.sections.map((item) => ({
      ...item,
      questions: item.questions.map((question) => fixFormulas(question, item.subject || draft.subject)),
    }));
    const text = (question: DraftQuestion) =>
      JSON.stringify([question.questionText, question.passage, question.options, question.correctAnswer]);
    const count = fixed.reduce(
      (sum, item, at) =>
        sum + item.questions.filter((question, index) => text(question) !== text(draft.sections[at].questions[index])).length,
      0,
    );
    if (count > 0) change({ sections: fixed });
    toast(count > 0 ? `${count} sualda indekslər düzəldildi. Baxıb yadda saxlayın.` : 'Düzəldiləsi indeks tapılmadı.');
  }

  function patchQuestion(sectionId: number, questionId: number, patch: Partial<DraftQuestion>) {
    change((current) => ({
      ...current,
      sections: current.sections.map((item) =>
        item.key === sectionId
          ? {
              ...item,
              questions: item.questions.map((question) =>
                question.key === questionId ? { ...question, ...patch } : question,
              ),
            }
          : item,
      ),
    }));
  }

  function editQuestion(sectionId: number, questionId: number) {
    if (questionDirty.current && !window.confirm('Formadakı yarımçıq sual itəcək. Davam edilsin?')) return;
    setSectionKey(sectionId);
    setEditing({ section: sectionId, question: questionId });
    document.getElementById('sual-formasi')?.scrollIntoView({ behavior: 'smooth' });
  }

  function removeQuestion(sectionId: number, questionId: number) {
    if (!window.confirm('Sual silinsin?')) return;
    if (editing?.question === questionId) setEditing(null);
    change((current) => ({
      ...current,
      sections: current.sections.map((item) =>
        item.key === sectionId
          ? { ...item, questions: item.questions.filter((question) => question.key !== questionId) }
          : item,
      ),
    }));
  }

  function moveQuestion(sectionId: number, index: number, step: number) {
    change((current) => ({
      ...current,
      sections: current.sections.map((item) => {
        if (item.key !== sectionId) return item;
        const questions = [...item.questions];
        [questions[index], questions[index + step]] = [questions[index + step], questions[index]];
        return { ...item, questions };
      }),
    }));
  }

  function addSection() {
    const key = draft.nextKey;
    change((current) => ({
      ...current,
      nextKey: key + 1,
      sections: [...current.sections, { key, subject: '', questions: [] }],
    }));
    setSectionKey(key);
    setEditing(null);
  }

  function removeSection(key: number) {
    const target = draft.sections.find((item) => item.key === key);
    if (target?.questions.length && !window.confirm('Bölmə sualları ilə birlikdə silinsin?')) return;
    const rest = draft.sections.filter((item) => item.key !== key);
    change({ sections: rest });
    setSectionKey(rest[0].key);
    setEditing(null);
  }

  async function discard() {
    if (!window.confirm('Qaralama silinsin və əvvəldən başlansın?')) return;
    storeDraft(userId, draftId, null);
    setLoading(true);
    try {
      await load(true);
    } catch (err) {
      setLoadError(apiErrorMessage(err, 'Sınaq açılmadı.'));
    } finally {
      setLoading(false);
    }
  }

  async function save() {
    const duration = Number(draft.durationMinutes);
    const pass = Number(draft.passPercent);
    const price = Number(draft.price.replace(',', '.'));
    // Blok və buraxılış sınaqları yalnız pulsuzdur.
    const paid = draft.isPaid && !draft.isPrivate && !draft.isDim;

    if (draft.name.trim().length < 3) return setError('Sınağın adını yazın.');
    if (!draft.subject.trim()) return setError('Fənni seçin.');
    if (!Number.isInteger(duration) || duration < 1 || duration > 600) return setError('Vaxt 1–600 dəqiqə olmalıdır.');
    if (!Number.isInteger(pass) || pass < 1 || pass > 100) return setError('Keçid balı 1–100% olmalıdır.');
    if (draft.isPrivate === null) return setError('Sınağın kim üçün olduğunu seçin.');
    if (paid && sellerState !== 'Approved' && sellerState !== 'loading')
      return setError('Ödənişli satış üçün əvvəlcə müəllim təsdiqindən keçin və ya sınağı pulsuz edin.');
    if (paid && canSellExams === false)
      return setError('Sınaq satmaq üçün administratorun icazəsi lazımdır. İcazə istəyin və ya sınağı pulsuz edin.');
    if (paid && !(price > 0)) return setError('Ödənişli sınağın qiymətini yazın.');
    if (total === 0) return setError('Ən azı bir sual əlavə edin.');
    const filled = draft.sections.filter((item) => item.questions.length > 0);
    const formats = filled.map((item) =>
      draft.isGraduation ? graduationFormat(draft.grade, item.subject.trim() || draft.subject.trim()) : DIM_FORMAT,
    );
    if (draft.isGraduation && draft.grade !== 9 && draft.grade !== 11)
      return setError('Buraxılış sınağı üçün sinfi seçin: 9-cu və ya 11-ci sinif.');
    if (draft.isGraduation && formats.some((format) => !format))
      return setError('Buraxılışda hələlik tədris dili (Azərbaycan dili, Rus dili) və riyaziyyat var. Fənni dəyişin.');
    if (draft.isDim && !draft.isGraduation && filled.some((item) => !item.dimMax))
      return setError('Blok sınağında fənnin ən yüksək balını seçin: 100 və ya 150.');
    if (questionDirty.current && !locked)
      return setError('Yazdığınız sual hələ siyahıya düşməyib. «Sualı əlavə et» basın və ya formanı təmizləyin.');

    if (!locked) {
      const unanswered = questionNumbers(draft, isUnanswered);
      if (unanswered.length)
        return setError(`Bu suallarda düzgün cavabı işarələyin və ya yazın: ${unanswered.join(', ')}.`);
      if (trainingId && questionNumbers(draft, (question) => isWritten(question.kind)).length)
        return setError('Təlimin imtahanında yazılı sual olmur, çünki nəticə dərhal çıxır. Yazılı sualları silin.');
      const odd = draft.isDim
        ? formats.find(
            (format, index) =>
              format && !isDimFormat(dimCounts(filled[index].questions.map((question) => question.kind)), format),
          )
        : null;
      if (odd && !window.confirm(`Sualların sayı DİM formatından (${formatParts(odd)}) fərqlidir. Yenə də saxlanılsın?`)) return;
      const noImage = questionNumbers(draft, (question) => Boolean(question.needsImage));
      if (noImage.length && !window.confirm(`Bu suallarda cədvəl və ya qrafikin şəkli çatmır: ${noImage.join(', ')}. Yenə də saxlanılsın?`)) return;
    }

    const meta = {
      name: draft.name.trim(),
      description: draft.description.trim() || `${draft.subject.trim()} üzrə sınaq.`,
      subject: draft.subject.trim(),
      grade: draft.grade,
      durationMinutes: duration,
      passPercent: pass,
      isPrivate: draft.isPrivate,
      isPaid: paid,
      price: paid ? price : 0,
    };

    setSaving(true);
    setError(null);
    try {
      let targetId = examId;
      if (examId) {
        if (!locked) await examsApi.saveSections(examId, { sections: toSections(draft) });
        await examsApi.update(examId, meta);
      } else {
        targetId = (await examsApi.create({
          ...meta,
          ...(trainingId ? { trainingId } : {}),
          sections: toSections(draft),
        })).id;
      }
      savedRef.current = true;
      storeDraft(userId, draftId, null);
      toast(
        trainingId
          ? 'İmtahan hazırdır. Təlimə yazılanlar onu təlimin səhifəsində görür.'
          : draft.isPrivate
          ? 'Sınaq hazırdır. İndi sinfinizi əlavə edin.'
          : examId && locked
            ? 'Yadda saxlanıldı.'
            : 'Sınaq moderasiyaya göndərildi.',
      );
      navigate(`/panel/sinaqlarim/${targetId}`, { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err, 'Sınaq yadda saxlanmadı.'));
      setSaving(false);
    }
  }

  if (loading) return <Spinner />;
  if (loadError) return <ErrorNote message={loadError} />;

  let number = 0;

  return (
    <section className="space-y-6">
      <div>
        <Link to={examId ? `/panel/sinaqlarim/${examId}` : trainingId ? '/admin/telimler' : '/panel/sinaqlarim'} className="text-sm font-semibold text-brand-blue">
          &larr; {examId ? 'Sınağa qayıt' : trainingId ? 'Təlimlər' : 'Sınaqlarım'}
        </Link>
        <h2 className="mt-2 font-heading text-xl font-bold text-brand-navy">
          {trainingId ? 'Təlimin yekun imtahanı' : examId ? 'Sınağı düzəlt' : 'Yeni sınaq'}
        </h2>
        {trainingId && (
          <p className="mt-1.5 text-sm text-brand-muted">
            Yalnız təlimə yazılanlar verir. Keçid balını yığan sertifikatı avtomatik alır, yığmayan 24 saat sonra yenidən
            cəhd edir.
          </p>
        )}
        {restored && (
          <p className="mt-2 rounded-xl bg-brand-chipBg px-4 py-3 text-sm text-brand-slate">
            Yarımçıq qalan qaralamanız açıldı.{' '}
            <button type="button" className="font-semibold text-brand-blue underline" onClick={discard}>
              Sil, əvvəldən başla
            </button>
          </p>
        )}
        {locked && (
          <p className="mt-2 rounded-xl bg-brand-chipBg px-4 py-3 text-sm text-brand-slate">
            Bu sınağı işləyənlər var, ona görə sualları dəyişmək olmur.{' '}
            <Link to={`/panel/sinaqlarim/yeni?nusxe=${examId}`} className="font-semibold text-brand-blue underline">
              Nüsxəsini çıxarıb
            </Link>{' '}
            onu düzəldə bilərsiniz.
          </p>
        )}
      </div>

      <div className="card space-y-4">
        <Input
          name="examName"
          label="Sınağın adı"
          maxLength={200}
          value={draft.name}
          onChange={(event) => change({ name: event.target.value })}
          placeholder="KSQ-2, turşular və əsaslar"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          {!trainingId && (
            <>
          <SubjectSelect
            name="examSubject"
            label="Fənn"
            value={draft.subject}
            onChange={(subject) => change({ subject })}
          />
          <Select
            name="examGrade"
            label="Sinif"
            value={draft.grade ?? ''}
            onChange={(event) => change({ grade: event.target.value ? Number(event.target.value) : null })}
          >
            <option value="">Sinif göstərilməsin</option>
            {GRADES.map((item) => (
              <option key={item} value={item}>
                {item}-ci sinif
              </option>
            ))}
          </Select>
            </>
          )}
          <Input
            name="durationMinutes"
            type="number"
            inputMode="numeric"
            min={1}
            max={600}
            label="Vaxt (dəqiqə)"
            value={draft.durationMinutes}
            onChange={(event) => change({ durationMinutes: event.target.value })}
          />
          <Input
            name="passPercent"
            type="number"
            inputMode="numeric"
            min={1}
            max={100}
            label="Keçid balı (%)"
            value={draft.passPercent}
            onChange={(event) => change({ passPercent: event.target.value })}
          />
        </div>

        {!trainingId && <fieldset>
          <legend className="font-heading text-[13px] font-semibold text-brand-slate">Kim üçündür?</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {[
              {
                value: true,
                title: 'Yalnız öz sinfim üçün',
                hint: 'Dərhal hazır olur. Şagird kodla girir, hesab açmır. Kataloqda görünmür.',
              },
              {
                value: false,
                title: 'Saytda hamı üçün',
                hint: 'Moderasiyadan sonra «Sınaqlar» bölməsində görünür. Sinfinizə də verə bilərsiniz.',
              },
            ].map((option) => (
              <button
                key={String(option.value)}
                type="button"
                aria-pressed={draft.isPrivate === option.value}
                onClick={() => change({ isPrivate: option.value })}
                className={`rounded-xl border px-4 py-3 text-left transition ${
                  draft.isPrivate === option.value
                    ? 'border-brand-blue bg-brand-chipBg'
                    : 'border-brand-border bg-white hover:bg-brand-hoverBg'
                }`}
              >
                <span className="block font-heading text-sm font-semibold text-brand-navy">{option.title}</span>
                <span className="mt-0.5 block text-[13px] text-brand-muted">{option.hint}</span>
              </button>
            ))}
          </div>
        </fieldset>}

        {!trainingId && (
          <DimSetup
            draft={draft}
            locked={locked}
            mode={modeOf(draft)}
            onMode={(next) => change(modePatch(next))}
            onMax={(key, dimMax) =>
              change((current) => ({
                ...current,
                sections: current.sections.map((item) => (item.key === key ? { ...item, dimMax } : item)),
              }))
            }
          />
        )}

        {draft.isPrivate === false && (
          <>
            <Input
              name="examDescription"
              label="Təsvir (istəyə bağlı)"
              maxLength={2000}
              value={draft.description}
              onChange={(event) => change({ description: event.target.value })}
              placeholder="Hansı mövzuları əhatə edir?"
            />
            <p className="text-[13px] text-brand-slate">
              DİM toplusunun, kitabın və ya başqa müəllimin testini icazəsiz hamıya açmaq olmaz: belə sınaq təsdiqlənmir. Öz
              sinfiniz üçün «Yalnız öz sinfim üçün» seçin.
            </p>
            {draft.isDim ? (
              <p className="rounded-xl bg-brand-chipBg px-4 py-3 text-sm text-brand-slate">
                Blok və buraxılış sınaqları saytda pulsuzdur.
              </p>
            ) : (
            <div className="rounded-xl bg-brand-chipBg p-4">
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={draft.isPaid}
                  onChange={(event) => change({ isPaid: event.target.checked })}
                  className="h-4 w-4 accent-brand-blue"
                />
                <span className="font-heading text-sm font-semibold text-brand-slate">Ödənişli sınaq</span>
              </label>
              {draft.isPaid && <SellerGate state={sellerState} />}
              {draft.isPaid && sellerState === 'Approved' && <ExamSaleGate onAllowed={setCanSellExams} />}
              {draft.isPaid && (
                <div className="mt-4">
                  <Input
                    name="examPrice"
                    inputMode="decimal"
                    label="Qiymət (₼)"
                    value={draft.price}
                    onChange={(event) => change({ price: event.target.value })}
                    hint="Satışın 80%-i sizə hesablanır, ondan vergi tutulur. 20% platformaya gedir."
                  />
                </div>
              )}
            </div>
            )}
          </>
        )}
      </div>

      {!locked && (
        <>
          {trainingId && <TrainingExamCard trainingId={trainingId} onImport={addImported} />}
          {!trainingId && <div className="card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-heading text-base font-bold text-brand-navy">Bölmələr</h3>
              <Button variant="secondary" size="sm" onClick={addSection}>
                Bölmə əlavə et
              </Button>
            </div>
            <p className="mt-1 text-[13px] text-brand-muted">
              Sınaq bir fəndəndirsə, bölmə əlavə etməyə ehtiyac yoxdur.
            </p>
            {draft.sections.length > 1 && (
              <>
                <div className="mt-4 flex flex-wrap gap-2">
                  {draft.sections.map((item, index) => (
                    <Chip
                      key={item.key}
                      active={item.key === section.key}
                      onClick={() => {
                        setSectionKey(item.key);
                        setEditing(null);
                      }}
                    >
                      {item.subject || (index === 0 && draft.subject) || `Bölmə ${index + 1}`} ({item.questions.length})
                    </Chip>
                  ))}
                </div>
                <div className="mt-4 space-y-3 border-t border-brand-borderLight pt-4">
                  <SubjectSelect
                    key={section.key}
                    name="sectionSubject"
                    label="Bölmənin fənni"
                    value={section.subject}
                    onChange={(subject) =>
                      change((current) => ({
                        ...current,
                        sections: current.sections.map((item) =>
                          item.key === section.key ? { ...item, subject } : item,
                        ),
                      }))
                    }
                  />
                  <Button size="sm" variant="danger" onClick={() => removeSection(section.key)}>
                    Bölməni sil
                  </Button>
                </div>
              </>
            )}
          </div>}

          <ExamImportCard onImport={addImported} onPages={setPages} />

          <QuestionForm
            allowWritten={!trainingId}
            fixedPoints={draft.isDim}
            title={
              editing
                ? 'Sualı düzəlt'
                : draft.sections.length > 1
                  ? `Yeni sual — ${section.subject || draft.subject || 'bölmə'}`
                  : 'Yeni sual'
            }
            editing={editingQuestion}
            onSave={saveQuestion}
            onCancelEdit={() => setEditing(null)}
            onDirtyChange={onDirtyChange}
          />
        </>
      )}

      {total > 0 && (
        <div className="card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-heading text-base font-bold text-brand-navy">Suallar ({total})</h3>
            {!locked && (
              <Button size="sm" variant="secondary" disabled={editing !== null} onClick={fixAllFormulas}>
                İndeksləri düzəlt (H₂O)
              </Button>
            )}
          </div>
          {!draft.isDim && <label className="mt-3 flex items-start gap-3 rounded-xl border border-brand-border px-4 py-3">
            <input
              type="checkbox"
              className="mt-0.5 h-5 w-5 shrink-0 accent-brand-blue"
              checked={draft.customPoints}
              disabled={locked}
              onChange={(event) => change({ customPoints: event.target.checked })}
            />
            <span>
              <span className="block font-heading text-sm font-semibold text-brand-navy">Sualların balını özüm seçim</span>
              <span className="mt-0.5 block text-[13px] text-brand-muted">
                {draft.customPoints
                  ? 'Hər sualın balını yanındakı siyahıdan seçin.'
                  : 'Seçməsəniz, hər sual 1 baldır. Yazılı sualın balını onsuz da siz seçirsiniz.'}{' '}
                Cəmi: <strong>{totalPoints(draft)} bal</strong>
              </span>
            </span>
          </label>}
          <div className="mt-4 space-y-5">
            {draft.sections
              .filter((item) => item.questions.length > 0)
              .map((item) => (
                <div key={item.key}>
                  {draft.sections.length > 1 && (
                    <p className="font-heading text-sm font-bold text-brand-slate">{item.subject || draft.subject}</p>
                  )}
                  <ol className="mt-2 space-y-2">
                    {item.questions.map((question, index) => (
                      <li key={question.key} className="space-y-2">
                        <ExamPassage questions={item.questions} index={index} number={number + 1} scope={`qaralama-${item.key}`} />
                        <div className="rounded-xl bg-brand-chipBg p-4">
                        <div className="flex gap-3">
                          <span className="font-heading text-sm font-bold text-brand-blue">{++number}.</span>
                          <div className="min-w-0 flex-1 text-sm text-brand-ink">
                            <MathText text={question.questionText} className="block whitespace-pre-line font-medium text-brand-navy" />
                            <QuestionImage
                              question={question}
                              locked={locked}
                              pages={pages}
                              onChange={(patch) => patchQuestion(item.key, question.key, patch)}
                            />
                            {!draft.isDim && (draft.customPoints || isWritten(question.kind)) && (
                              <div className="mt-2">
                                <PointsSelect
                                  label={isWritten(question.kind) ? 'Ən yüksək bal:' : 'Bal:'}
                                  disabled={locked}
                                  value={pointsOf(draft, question)}
                                  onChange={(points) => patchQuestion(item.key, question.key, { points })}
                                />
                              </div>
                            )}
                            {isWritten(question.kind) && (
                              <div className="mt-2">
                                <p className="text-[13px] font-semibold text-brand-slate">Yazılı cavab: balı yoxlayanda siz verirsiniz.</p>
                                {question.correctAnswer && (
                                  <p className="mt-2 whitespace-pre-line text-[13px] text-brand-muted">
                                    Nümunə cavab: <MathText text={question.correctAnswer} />
                                  </p>
                                )}
                              </div>
                            )}
                            {!isOpen(question.kind) && !isWritten(question.kind) && question.correctOptionIndex < 0 && (
                              <p className="mt-2 text-[13px] font-semibold text-paid-text">Düzgün cavabın üstünə toxunun:</p>
                            )}
                            {isOpen(question.kind) && (
                              <div className="mt-2 max-w-sm">
                                <Input
                                  name={`answer-${question.key}`}
                                  label={`${KIND_LABELS[question.kind]}: düzgün cavab${question.orderMatters ? ' (sırası vacibdir)' : ''}`}
                                  autoComplete="off"
                                  maxLength={200}
                                  disabled={locked}
                                  placeholder={`məs. ${ANSWER_FORMAT[question.kind]}`}
                                  value={question.correctAnswer ?? ''}
                                  onChange={(event) =>
                                    patchQuestion(item.key, question.key, { correctAnswer: event.target.value })
                                  }
                                />
                                {answerError(question.kind, question.correctAnswer ?? '') && (
                                  <p className="mt-1 text-[13px] font-semibold text-paid-text">
                                    {answerError(question.kind, question.correctAnswer ?? '')}
                                  </p>
                                )}
                              </div>
                            )}
                            <ul className="mt-1">
                              {question.options.map((option, optionIndex) => (
                                <li key={optionIndex}>
                                  <button
                                    type="button"
                                    disabled={locked}
                                    aria-pressed={optionIndex === question.correctOptionIndex}
                                    onClick={() => patchQuestion(item.key, question.key, { correctOptionIndex: optionIndex })}
                                    className={`min-h-[36px] w-full rounded-lg px-2 py-1 text-left enabled:hover:bg-brand-hoverBg ${
                                      optionIndex === question.correctOptionIndex ? 'font-semibold text-free-text' : ''
                                    }`}
                                  >
                                    {letter(optionIndex)}) <MathText text={option} />
                                    {optionIndex === question.correctOptionIndex && ' ✓'}
                                  </button>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                        {!locked && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            <Button size="sm" variant="secondary" onClick={() => editQuestion(item.key, question.key)}>
                              Düzəlt
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label="Yuxarı"
                              disabled={index === 0}
                              onClick={() => moveQuestion(item.key, index, -1)}
                            >
                              ↑
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label="Aşağı"
                              disabled={index === item.questions.length - 1}
                              onClick={() => moveQuestion(item.key, index, 1)}
                            >
                              ↓
                            </Button>
                            <Button size="sm" variant="danger" onClick={() => removeQuestion(item.key, question.key)}>
                              Sil
                            </Button>
                          </div>
                        )}
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
          </div>
        </div>
      )}

      <div className="space-y-3">
        <ErrorNote message={error} />
        <Button disabled={saving} onClick={save}>
          {saving ? 'Saxlanılır…' : examId ? 'Yadda saxla' : trainingId ? 'İmtahanı hazırla' : draft.isPrivate ? 'Sınağı hazırla' : 'Sınağı saxla'}
        </Button>
        <p className="text-[13px] text-brand-faint">
          Yazdıqlarınız bu cihazda qaralama kimi saxlanılır — sonra davam edə bilərsiniz.
        </p>
      </div>
    </section>
  );
}
