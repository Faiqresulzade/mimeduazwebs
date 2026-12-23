import { DIM_MARKS } from '../../lib/dim';
import { formatPoints } from '../../lib/openAnswer';

/** Bundan böyük balda düymələr əvəzinə yalnız xana göstərilir. */
const MAX_BUTTONS = 5;

/** Yazılı cavabın balı: 0-dan tam bala qədər düymələr və kəsr bal üçün xana (1,5). */
export function PointsPicker({
  label,
  max,
  value,
  dim = false,
  onChange,
}: {
  label: string;
  max: number;
  /** DİM şkalası: 0, 1/3, 1/2, 2/3, 1. */
  dim?: boolean;
  /** Yazılan mətn; boş — yoxlanmayıb. */
  value: string;
  onChange: (value: string) => void;
}) {
  if (dim) {
    return (
      <div className="rounded-xl bg-brand-chipBg px-4 py-3">
        <p className="font-heading text-[13px] font-bold text-brand-slate">DİM şkalası ilə qiymətləndirin</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {DIM_MARKS.map((mark) => {
            const active = value.trim() !== '' && Math.abs(Number(value.replace(',', '.')) - mark.points) < 0.02;
            return (
              <button
                key={mark.label}
                type="button"
                aria-pressed={active}
                aria-label={`${label}: ${mark.label}`}
                onClick={() => onChange(formatPoints(mark.points))}
                className={`h-11 min-w-[52px] rounded-full border px-3 font-heading text-base font-bold transition ${
                  active
                    ? 'border-brand-blue bg-brand-blue text-white'
                    : 'border-brand-border bg-white text-brand-navy hover:bg-brand-hoverBg'
                }`}
              >
                {mark.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-brand-chipBg px-4 py-3">
      <p className="font-heading text-[13px] font-bold text-brand-slate">Bal verin (ən çox {max})</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {max <= MAX_BUTTONS &&
          Array.from({ length: max + 1 }, (_, points) => {
            const active = value.trim() !== '' && Number(value.replace(',', '.')) === points;
            return (
              <button
                key={points}
                type="button"
                aria-pressed={active}
                aria-label={`${label}: ${points} bal`}
                onClick={() => onChange(String(points))}
                className={`h-11 w-11 rounded-full border font-heading text-base font-bold transition ${
                  active
                    ? 'border-brand-blue bg-brand-blue text-white'
                    : 'border-brand-border bg-white text-brand-navy hover:bg-brand-hoverBg'
                }`}
              >
                {points}
              </button>
            );
          })}
        <input
          aria-label={`${label}, bal`}
          inputMode="decimal"
          autoComplete="off"
          maxLength={6}
          placeholder={max <= MAX_BUTTONS ? `məs. ${formatPoints(max - 0.5)}` : `0–${max}`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 w-24 rounded-xl border border-brand-border bg-white px-3 text-base font-semibold text-brand-ink placeholder:font-normal placeholder:text-brand-faint focus:border-brand-blue"
        />
      </div>
    </div>
  );
}
