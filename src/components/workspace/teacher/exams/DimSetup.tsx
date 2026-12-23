import { DIM_FORMAT, dimCounts, isDimFormat } from '../../../../lib/dim';
import type { DraftSection, ExamDraft } from './draft';

const MODES = [
  {
    isDim: false,
    title: 'Adi sınaq və testlər',
    hint: 'Səhv düzü aparmır. Sertifikat sınağı, KSQ, BSQ və gündəlik testlər üçün. Nəticə faizlə çıxır.',
  },
  {
    isDim: true,
    title: 'DİM qəbul sınağı',
    hint: '4 səhv 1 düzü aparır. Nəticə 100 və ya 150 bal üzərindən çıxır.',
  },
];

const MAXES = [
  { max: 100, hint: 'fənnin əmsalı 1 (kimya: I qrup)' },
  { max: 150, hint: 'fənnin əmsalı 1,5 (kimya: IV qrup)' },
];

const PARTS = [
  { key: 'closed', label: 'Qapalı' },
  { key: 'coded', label: 'Kodlaşdırılan (məsələ, seçim, uyğunluq)' },
  { key: 'written', label: 'Yazılı' },
] as const;

/** Adi sınaq, yoxsa DİM qəbul sınağı; DİM-də hər fənnin balı (100/150) və 30-luq formatın dolması. */
export function DimSetup({
  draft,
  locked,
  onDim,
  onMax,
}: {
  draft: ExamDraft;
  locked: boolean;
  onDim: (isDim: boolean) => void;
  onMax: (section: number, max: number) => void;
}) {
  const several = draft.sections.length > 1;
  const name = (section: DraftSection, index: number) =>
    section.subject || (index === 0 && draft.subject) || `Bölmə ${index + 1}`;

  return (
    <fieldset disabled={locked}>
      <legend className="font-heading text-[13px] font-semibold text-brand-slate">Bal necə hesablansın?</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {MODES.map((mode) => (
          <button
            key={mode.title}
            type="button"
            aria-pressed={draft.isDim === mode.isDim}
            onClick={() => onDim(mode.isDim)}
            className={`rounded-xl border px-4 py-3 text-left transition ${
              draft.isDim === mode.isDim
                ? 'border-brand-blue bg-brand-chipBg'
                : 'border-brand-border bg-white hover:bg-brand-hoverBg'
            }`}
          >
            <span className="block font-heading text-sm font-semibold text-brand-navy">{mode.title}</span>
            <span className="mt-0.5 block text-[13px] text-brand-muted">{mode.hint}</span>
          </button>
        ))}
      </div>
      {draft.isDim && (
        <div className="mt-3 space-y-4 rounded-xl bg-brand-chipBg p-4 text-sm text-brand-slate">
          <p>
            Hər fənndən 30 sual: 22 qapalı, 5 kodlaşdırılan, 3 yazılı. <strong>4 səhv qapalı cavab 1 düzü aparır</strong>,
            boş buraxılan sual bal aparmır. Balı sayt özü hesablayır.
          </p>
          {draft.sections.map((section, index) => {
            const counts = dimCounts(section.questions.map((question) => question.kind));
            return (
              <div key={section.key} className="space-y-2 border-t border-brand-border pt-3">
                <p className="font-heading font-semibold text-brand-navy">
                  {several ? `${name(section, index)}: ən yüksək bal` : 'Ən yüksək bal'}
                </p>
                <div className="flex flex-wrap gap-2">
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
                </div>
                <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
                  {PARTS.map((part) => {
                    const ready = counts[part.key] === DIM_FORMAT[part.key];
                    return (
                      <li key={part.key} className={ready ? 'font-semibold text-free-text' : 'text-brand-slate'}>
                        {part.label}:{' '}
                        <strong>
                          {counts[part.key]} / {DIM_FORMAT[part.key]}
                        </strong>
                        {ready && ' ✓'}
                      </li>
                    );
                  })}
                </ul>
                {section.questions.length > 0 && !isDimFormat(counts) && (
                  <p className="text-[13px] text-brand-muted">
                    Format tam dolmasa da sınaq işləyir: tam cavab yenə {section.dimMax ?? 100} bal olur.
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
