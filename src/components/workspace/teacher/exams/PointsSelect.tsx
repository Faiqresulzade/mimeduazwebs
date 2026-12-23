const CHOICES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25, 30, 50, 100];

/** Sualın balı siyahıdan seçilir. */
export function PointsSelect({
  label,
  value,
  disabled = false,
  onChange,
}: {
  label: string;
  value: number;
  disabled?: boolean;
  onChange: (points: number) => void;
}) {
  const choices = CHOICES.includes(value) ? CHOICES : [...CHOICES, value].sort((a, b) => a - b);
  return (
    <label className="inline-flex items-center gap-2 text-[13px] font-semibold text-brand-slate">
      {label}
      <select
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="min-h-[40px] rounded-lg border border-brand-border bg-white px-3 text-base font-semibold text-brand-ink focus:border-brand-blue lg:text-sm"
      >
        {choices.map((points) => (
          <option key={points} value={points}>
            {points} bal
          </option>
        ))}
      </select>
    </label>
  );
}
