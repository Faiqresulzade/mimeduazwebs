import { subjectLabel } from '../../../../lib/constants';
import { DIM_FORMAT, dimCounts, graduationFormat, isDimFormat } from '../../../../lib/dim';
import { EXAM_MODES, type DraftSection, type ExamDraft, type ExamMode } from './draft';

const MAXES = [
  { max: 100, hint: 'fənnin əmsalı 1 (kimya: I qrup)' },
  { max: 150, hint: 'fənnin əmsalı 1,5 (kimya: IV qrup)' },
];

const PARTS = [
  { key: 'closed', label: 'Qapalı' },
  { key: 'coded', label: 'Kodlaşdırılan (məsələ, seçim, uyğunluq)' },
  { key: 'written', label: 'Yazılı' },
] as const;

/** Sınağın üç növü; blokda hər fənnin balı (100/150), DİM formatlarında sual sayının dolması. */
export function DimSetup({
  draft,
  locked,
  mode,
  onMode,
  onMax,
}: {
  draft: ExamDraft;
  locked: boolean;
  mode: ExamMode;
  onMode: (mode: ExamMode) => void;
  onMax: (section: number, max: number) => void;
}) {
  const several = draft.sections.length > 1;
  const name = (section: DraftSection, index: number) =>
    subjectLabel(section.subject || (index === 0 ? draft.subject : '')) || `Bölmə ${index + 1}`;

  return (
    <fieldset disabled={locked}>
      <legend className="font-heading text-[13px] font-semibold text-brand-slate">Sınağın növü</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        {EXAM_MODES.map((item) => (
          <button
            key={item.mode}
            type="button"
            aria-pressed={item.mode === mode}
            onClick={() => onMode(item.mode)}
            className={`rounded-xl border px-4 py-3 text-left transition ${
              item.mode === mode
                ? 'border-brand-blue bg-brand-chipBg'
                : 'border-brand-border bg-white hover:bg-brand-hoverBg'
            }`}
          >
            <span className="block font-heading text-sm font-semibold text-brand-navy">{item.title}</span>
            <span className="mt-0.5 block text-[13px] text-brand-muted">{item.hint}</span>
          </button>
        ))}
      </div>
      {draft.isDim && (
        <div className="mt-3 space-y-4 rounded-xl bg-brand-chipBg p-4 text-sm text-brand-slate">
          {draft.isGraduation ? (
            <p>
              Hər fənn 100 baldır, <strong>səhv cavab düzü aparmır</strong>. Yazılı sual iki qapalı sual qədər baldır. Balı sayt
              özü hesablayır. Fənn: Azərbaycan dili (rus bölməsində Rus dili) və ya Riyaziyyat.
            </p>
          ) : (
            <p>
              Hər fənndən 30 sual: 22 qapalı, 5 kodlaşdırılan, 3 yazılı.{' '}
              <strong>4 səhv qapalı cavab 1 düzü aparır</strong>, boş buraxılan sual bal aparmır. Balı sayt özü hesablayır.
            </p>
          )}
          {draft.isGraduation && draft.grade !== 9 && draft.grade !== 11 && (
            <p className="font-semibold text-paid-text">Yuxarıda sinfi seçin: 9-cu və ya 11-ci sinif.</p>
          )}
          {draft.sections.map((section, index) => {
            const subject = section.subject || draft.subject;
            const format = draft.isGraduation ? graduationFormat(draft.grade, subject) : DIM_FORMAT;
            if (!format)
              return subject && (draft.grade === 9 || draft.grade === 11) ? (
                <p key={section.key} className="font-semibold text-paid-text">
                  {name(section, index)}: buraxılışda hələlik yalnız tədris dili və riyaziyyat var.
                </p>
              ) : null;
            const counts = dimCounts(section.questions.map((question) => question.kind));
            return (
              <div key={section.key} className="space-y-2 border-t border-brand-border pt-3">
                <p className="font-heading font-semibold text-brand-navy">
                  {draft.isGraduation
                    ? `${name(section, index)}, ${draft.grade === 9 ? '9-cu' : '11-ci'} sinif: 100 bal`
                    : several
                      ? `${name(section, index)}: ən yüksək bal`
                      : 'Ən yüksək bal'}
                </p>
                {!draft.isGraduation && <div className="flex flex-wrap gap-2">
                  {MAXES.map((item) => (
                    <button
                      key={item.max}
                      type="button"
                      aria-pressed={section.dimMax === item.max}
                      onClick={() => onMax(section.key, item.max)}
                      className={`rounded-xl border px-4 py-2.5 text-left transition ${
                        section.dimMax === item.max
                          ? 'border-brand-blue bg-white ring-1 ring-brand-blue'
                          : 'border-brand-border bg-white hover:bg-brand-hoverBg'
                      }`}
                    >
                      <span className="block font-heading text-sm font-bold text-brand-navy">{item.max} bal</span>
                      <span className="block text-[13px] text-brand-muted">{item.hint}</span>
                    </button>
                  ))}
                </div>}
                <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
                  {PARTS.filter((part) => format[part.key] > 0 || counts[part.key] > 0).map((part) => {
                    const ready = counts[part.key] === format[part.key];
                    return (
                      <li key={part.key} className={ready ? 'font-semibold text-free-text' : 'text-brand-slate'}>
                        {part.label}:{' '}
                        <strong>
                          {counts[part.key]} / {format[part.key]}
                        </strong>
                        {ready && ' ✓'}
                      </li>
                    );
                  })}
                </ul>
                {section.questions.length > 0 && !isDimFormat(counts, format) && (
                  <p className="text-[13px] text-brand-muted">
                    Format tam dolmasa da sınaq işləyir: tam cavab yenə {draft.isGraduation ? 100 : (section.dimMax ?? 100)} bal olur.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}
