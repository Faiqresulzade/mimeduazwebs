import { MathText } from '../ui/MathText';

interface WithPassage {
  passage?: string | null;
}

/**
 * Ardıcıl sualların ortaq mətni (oxu mətni): birinci sualın üstündə bir dəfə göstərilir,
 * qalanlarında ona qayıdan düymə olur.
 */
export function ExamPassage({
  questions,
  index,
  number,
  scope,
}: {
  questions: WithPassage[];
  index: number;
  /** Sualın sınaqdakı nömrəsi (1-dən). */
  number: number;
  /** Səhifədə təkrarlanmayan ad (bölmənin id-si). */
  scope: string | number;
}) {
  const passage = questions[index].passage;
  if (!passage) return null;

  let first = index;
  while (first > 0 && questions[first - 1].passage === passage) first--;
  const id = `metn-${scope}-${first}`;

  if (first < index)
    return (
      <button
        type="button"
        className="min-h-[44px] text-sm font-semibold text-brand-blue"
        onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })}
      >
        ↑ Mətnə bax
      </button>
    );

  let last = index;
  while (last + 1 < questions.length && questions[last + 1].passage === passage) last++;
  return (
    <div id={id} className="scroll-mt-32 rounded-2xl border border-brand-border bg-white p-5">
      <p className="font-heading text-[13px] font-bold text-brand-slate">
        {last > index ? `${number}–${number + last - index} nömrəli suallar bu mətnə aiddir` : `${number} nömrəli sual bu mətnə aiddir`}
      </p>
      <MathText text={passage} className="mt-3 block whitespace-pre-line text-base leading-relaxed text-brand-ink" />
    </div>
  );
}
