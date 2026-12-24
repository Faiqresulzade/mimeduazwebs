interface WrongGridProps {
  /** Qapalı sualların sayı. */
  count: number;
  /** Səhv sualların nömrələri (1-dən). */
  wrong: number[];
  onChange: (wrong: number[]) => void;
}

/** Sual nömrələri: şagirdin səhv etdiyi suala toxunulur, təkrar toxunmaq ləğv edir. */
export function WrongGrid({ count, wrong, onChange }: WrongGridProps) {
  return (
    <div className="space-y-2">
      <p className="text-[13px] text-brand-muted">Səhv etdiyi suallara toxunun</p>
      <div className="grid max-w-[420px] grid-cols-7 gap-1.5">
        {Array.from({ length: count }, (_, i) => i + 1).map((n) => {
          const bad = wrong.includes(n);
          return (
            <button
              key={n}
              type="button"
              aria-pressed={bad}
              aria-label={`${n}. sual səhvdir`}
              onClick={() => onChange(bad ? wrong.filter((x) => x !== n) : [...wrong, n].sort((a, b) => a - b))}
              className={`h-11 rounded-xl border font-heading text-[15px] font-semibold transition ${
                bad
                  ? 'border-danger-text bg-danger-text text-white'
                  : 'border-brand-border bg-white text-brand-slate hover:border-[#bddae5] hover:bg-brand-hoverBg'
              }`}
            >
              {n}
            </button>
          );
        })}
      </div>
    </div>
  );
}
