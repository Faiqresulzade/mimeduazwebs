import { useEffect, useRef, useState } from 'react';
import { buildDurationLabel, daysBetween, daysFromLabel } from '../../../lib/trainingDuration';
import { Input } from '../../ui/Input';

interface Props {
  /** Sahə adlarının unikal olması üçün. */
  name: string;
  metaLabel: string;
  durationHours: number;
  startDate: string;
  endDate: string;
  onChange: (value: { metaLabel: string; durationHours: number }) => void;
}

/**
 * Gün × gündəlik saat = ümumi saat. Bazadakı `metaLabel` və `durationHours` bundan hesablanır;
 * toxunulmasa əvvəlki dəyərlər (məs. "18 dərs") olduğu kimi qalır. Gün sayı tarixlərdən də dolur.
 */
export function DurationFields({ name, metaLabel, durationHours, startDate, endDate, onChange }: Props) {
  const [days, setDays] = useState(() => {
    const known = daysFromLabel(metaLabel) ?? daysBetween(startDate, endDate);
    return known ? String(known) : '';
  });
  const [perDay, setPerDay] = useState(() =>
    days && durationHours ? String(Math.round((durationHours / Number(days)) * 100) / 100) : '',
  );

  function update(nextDays: string, nextPerDay: string) {
    setDays(nextDays);
    setPerDay(nextPerDay);
    const total = Math.round(Number(nextDays) * Number(nextPerDay));
    // Natamam daxil edilibsə boş etiket — forma "müddəti yazın" deyir.
    if (Number(nextDays) >= 1 && total >= 1) {
      onChange({ metaLabel: buildDurationLabel(Number(nextDays), total), durationHours: total });
    } else {
      onChange({ metaLabel: '', durationHours: 0 });
    }
  }

  const fromDates = daysBetween(startDate, endDate);
  const previous = useRef(fromDates);
  useEffect(() => {
    if (fromDates === previous.current) return;
    previous.current = fromDates;
    if (fromDates) update(String(fromDates), perDay);
    // Yalnız tarix dəyişəndə; əl ilə yazılan gün sayı sonra saxlanılır.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromDates]);

  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <Input
          name={`days-${name}`}
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          label="Neçə gün"
          value={days}
          onChange={(event) => update(event.target.value, perDay)}
          placeholder="5"
        />
        <Input
          name={`perday-${name}`}
          type="number"
          inputMode="decimal"
          min={0.5}
          step="any"
          label="Gündə neçə saat"
          value={perDay}
          onChange={(event) => update(days, event.target.value)}
          placeholder="2"
        />
      </div>
      <p className="mt-2 rounded-xl bg-brand-chipBg px-4 py-2.5 text-[13px] text-brand-slate">
        {durationHours > 0 && metaLabel ? (
          <>
            Saytda: <strong>{metaLabel}</strong>. Sertifikatda: <strong>{durationHours} saat</strong>.
          </>
        ) : (
          'Gün və gündəlik saatı yazın — ümumi saat özü hesablanacaq.'
        )}
      </p>
    </div>
  );
}
