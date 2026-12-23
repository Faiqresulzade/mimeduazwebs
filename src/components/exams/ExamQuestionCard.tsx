import type { ReactNode } from 'react';
import { fileUrl } from '../../api';
import { dimMark } from '../../lib/dim';
import { defaultHint, formatPoints, isOpen, isWritten, MAX_WRITTEN } from '../../lib/openAnswer';
import type { ExamQuestionKind } from '../../types';
import { MathText } from '../ui/MathText';
import { OpenAnswerField } from './OpenAnswerField';

interface ExamQuestionCardProps {
  index: number;
  questionText: string;
  imageUrl: string | null;
  options: string[];
  selectedIndex: number | null;
  /** Nəticə ekranında doludur — cavab açarı göstərilir. */
  correctOptionIndex?: number;
  /** Səhv seçimin yanındakı yazı. */
  pickLabel?: string;
  disabled?: boolean;
  onSelect?: (optionIndex: number) => void;
  /** Açıq sual: variant əvəzinə cavab xanası. */
  open?: {
    kind?: ExamQuestionKind;
    hint?: string | null;
    orderMatters?: boolean;
    matchKeys?: string[] | null;
    text: string;
    onChange?: (text: string) => void;
    /** Nəticə ekranında doludur. */
    correctAnswer?: string | null;
    isCorrect?: boolean;
    /** Yazılı sual: qazanılan bal (null — yoxlanmayıb) və ən yüksək bal. */
    points?: number | null;
    maxPoints?: number;
    /** DİM sınağı: yazılı cavab 0–1 şkalası ilə göstərilir. */
    dim?: boolean;
  };
  /** Yazılı cavabın şəkilləri (yükləmək və ya baxmaq). */
  photos?: ReactNode;
  hasPhotos?: boolean;
  /** Müəllimin bal xanası (yazılı cavabın altında). */
  grading?: ReactNode;
}

export function ExamQuestionCard({
  index,
  questionText,
  imageUrl,
  options,
  selectedIndex,
  correctOptionIndex,
  pickLabel = 'Sizin cavab',
  disabled = false,
  onSelect,
  open,
  photos,
  hasPhotos = false,
  grading,
}: ExamQuestionCardProps) {
  const reviewing = correctOptionIndex !== undefined;
  const openKind = isOpen(open?.kind) ? open.kind : null;
  const written = isWritten(open?.kind);
  const empty = openKind || written ? !open?.text && !hasPhotos : selectedIndex === null;

  return (
    <article className="card">
      <div className="flex gap-3">
        <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-chipBg font-heading text-[13px] font-bold text-brand-blue">
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          {(open?.maxPoints ?? 1) > 1 && !open?.dim && (
            <span className="mb-1 block text-[13px] font-semibold text-brand-muted">{open?.maxPoints} bal</span>
          )}
          {questionText && (
            <MathText
              text={questionText}
              className="block whitespace-pre-line text-[15px] leading-relaxed text-brand-navy"
            />
          )}

          {imageUrl && (
            <img
              src={fileUrl(imageUrl)}
              alt={`Sual ${index + 1}`}
              loading="lazy"
              className="mt-3 max-h-80 w-auto rounded-xl border border-brand-border"
            />
          )}
        </div>
      </div>

      {open && openKind && !reviewing && (
        <OpenAnswerField
          kind={openKind}
          hint={open.hint || defaultHint(openKind, '', Boolean(open.orderMatters))}
          orderMatters={Boolean(open.orderMatters)}
          matchKeys={open.matchKeys ?? []}
          value={open.text}
          label={`Sual ${index + 1}, cavab`}
          disabled={disabled}
          onChange={open.onChange}
        />
      )}
      {open && openKind && reviewing && (
        <dl className="mt-4 space-y-2 text-sm">
          {open.text && (
            <div
              className={`flex flex-wrap items-baseline justify-between gap-x-3 rounded-xl border px-4 py-3 ${
                open.isCorrect
                  ? 'border-free-text bg-free-bg text-free-text'
                  : 'border-danger-text bg-danger-bg text-danger-text'
              }`}
            >
              <dt className="font-heading text-[13px] font-bold">{pickLabel}</dt>
              <dd className="font-semibold">
                {open.text} {open.isCorrect ? '✓' : '✗'}
              </dd>
            </div>
          )}
          {!open.isCorrect && (
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-xl border border-free-text bg-free-bg px-4 py-3 text-free-text">
              <dt className="font-heading text-[13px] font-bold">Düzgün cavab</dt>
              <dd className="font-semibold">{open.correctAnswer}</dd>
            </div>
          )}
        </dl>
      )}

      {open && written && !reviewing && (
        <div className="mt-4">
          <textarea
            aria-label={`Sual ${index + 1}, yazılı cavab`}
            rows={6}
            maxLength={MAX_WRITTEN}
            disabled={disabled}
            className="w-full rounded-xl border border-brand-border bg-white px-4 py-3 text-base leading-relaxed text-brand-ink placeholder:text-brand-faint focus:border-brand-blue disabled:opacity-80"
            placeholder="Cavabını bura yaz"
            value={open.text}
            onChange={(event) => open.onChange?.(event.target.value)}
          />
          <p className="mt-1.5 text-[13px] text-brand-muted">
            Bura yaz və ya dəftərdə yazıb şəklini yüklə (ən çox 3 şəkil). Cavabı müəllim oxuyub qiymətləndirir.
          </p>
          {photos}
        </div>
      )}
      {open && written && reviewing && (
        <div className="mt-4 space-y-3 text-sm">
          {open.text && (
            <div className="rounded-xl border border-brand-border bg-white px-4 py-3">
              <p className="font-heading text-[13px] font-bold text-brand-faint">{pickLabel}</p>
              <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-brand-ink">{open.text}</p>
            </div>
          )}
          {photos}
          {open.correctAnswer && (
            <div className="rounded-xl bg-free-bg px-4 py-3 text-free-text">
              <p className="font-heading text-[13px] font-bold">Nümunə cavab</p>
              <MathText text={open.correctAnswer} className="mt-1 block whitespace-pre-line" />
            </div>
          )}
          {grading ?? (
            <p className="font-heading text-sm font-bold text-brand-navy">
              {open.points === null || open.points === undefined
                ? 'Müəllim hələ yoxlamayıb'
                : open.dim
                  ? `Qiymət: ${dimMark(open.points)}`
                  : `${formatPoints(open.points)} / ${open.maxPoints ?? 1} bal`}
            </p>
          )}
        </div>
      )}

      {options.length > 0 && (
        <ul className="mt-4 space-y-2">
          {options.map((option, optionIndex) => {
            const selected = selectedIndex === optionIndex;
            const correct = reviewing && correctOptionIndex === optionIndex;
            const wrongPick = reviewing && selected && !correct;

            let tone = 'border-brand-border bg-white hover:bg-brand-hoverBg';
            if (correct) tone = 'border-free-text bg-free-bg';
            else if (wrongPick) tone = 'border-danger-text bg-danger-bg';
            else if (selected) tone = 'border-brand-blue bg-brand-chipBg';

            return (
              <li key={optionIndex}>
                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={selected}
                  onClick={() => onSelect?.(optionIndex)}
                  className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm transition disabled:cursor-default ${tone}`}
                >
                  <span className="font-heading text-[13px] font-bold text-brand-faint">
                    {String.fromCharCode(65 + optionIndex)}
                  </span>
                  <MathText text={option} className="min-w-0 flex-1 text-brand-ink" />
                  {correct && <span className="font-heading text-[13px] font-bold text-free-text">Doğru</span>}
                  {wrongPick && (
                    <span className="font-heading text-[13px] font-bold text-danger-text">{pickLabel}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {reviewing && empty && <p className="mt-3 text-xs text-brand-faint">Bu suala cavab verilməyib.</p>}
    </article>
  );
}
