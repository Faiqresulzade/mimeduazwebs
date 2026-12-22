import type { OpenQuestionKind } from '../../types';
import { parseMatch, readable, rule } from '../../lib/openAnswer';

interface OpenAnswerFieldProps {
  kind: OpenQuestionKind;
  /** Cavabın yazılış nümunəsi. */
  hint: string;
  orderMatters: boolean;
  matchKeys: string[];
  value: string;
  label: string;
  disabled?: boolean;
  onChange?: (value: string) => void;
}

const box =
  'min-h-[48px] rounded-xl border border-brand-border bg-white px-4 py-3 text-base font-semibold text-brand-ink placeholder:font-normal placeholder:text-brand-faint focus:border-brand-blue disabled:opacity-80';

/** «1-a,c; 2-b» ↔ xanalar. Yazılan mətn olduğu kimi qalır ki, şagird yazarkən vergülü itməsin. */
function readBoxes(value: string, keys: string[]): Record<string, string> {
  const parts = value.split(';').map((part) => part.trim());
  return Object.fromEntries(
    keys.map((key) => [key, parts.find((part) => part.startsWith(`${key}-`))?.slice(key.length + 1) ?? '']),
  );
}

/** Açıq sualın cavab xanası: nümunə həm xanada, həm altında görünür. */
export function OpenAnswerField({
  kind,
  hint,
  orderMatters,
  matchKeys,
  value,
  label,
  disabled = false,
  onChange,
}: OpenAnswerFieldProps) {
  const boxes = kind === 'Match' && matchKeys.length > 0;
  const values = boxes ? readBoxes(value, matchKeys) : {};
  // Uyğunluqda nümunə xanalara bölünür: «1-a,c; 2-b» → «a,c», «b».
  const samples = boxes ? Object.fromEntries(parseMatch(hint).map((pair) => [pair.key, pair.values])) : {};

  function setBox(key: string, text: string) {
    const next = { ...values, [key]: text.replace(/;/g, ',') };
    onChange?.(
      matchKeys
        .filter((item) => next[item].trim())
        .map((item) => `${item}-${next[item]}`)
        .join('; '),
    );
  }

  return (
    <div className="mt-4">
      <p className="rounded-xl bg-brand-chipBg px-4 py-2.5 text-sm text-brand-slate">
        Cavabı belə yazın: <strong className="text-brand-navy">{hint}</strong>
        <span className="mt-0.5 block text-[13px] text-brand-muted">{rule(kind, orderMatters)}</span>
      </p>
      {boxes ? (
        <div className="mt-3 space-y-2">
          {matchKeys.map((key) => (
            <label key={key} className="flex items-center gap-3">
              <span className="w-8 shrink-0 text-right font-heading text-base font-bold text-brand-blue">{key} –</span>
              <input
                className={`${box} min-w-0 flex-1 sm:max-w-xs`}
                aria-label={`${label}, ${key}`}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={30}
                disabled={disabled}
                placeholder={samples[key] ? `məs. ${samples[key]}` : ''}
                value={values[key]}
                onChange={(event) => setBox(key, event.target.value)}
              />
            </label>
          ))}
        </div>
      ) : (
        <input
          className={`${box} mt-3 w-full sm:max-w-xs`}
          aria-label={label}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={100}
          disabled={disabled}
          placeholder={`məs. ${hint}`}
          value={value}
          onChange={(event) => onChange?.(event.target.value)}
        />
      )}
      {!readable(kind, value) && (
        <p className="mt-2 text-[13px] font-medium text-danger-text">Sistem bu yazını tanımır. Nümunədəki kimi yazın.</p>
      )}
    </div>
  );
}
