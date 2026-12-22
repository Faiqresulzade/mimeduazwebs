import { useState, type FormEvent } from 'react';
import { adminApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import type { AiLimits, AiUsageSummary } from '../../../types';
import { Button } from '../../ui/Button';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';

const FIELDS: { key: keyof AiLimits; label: string; hint: string }[] = [
  { key: 'cardsPerMonth', label: 'Kart oxuma', hint: 'ayda, hər müəllimə' },
  { key: 'openGradeTotal', label: 'Açıq sual yoxlaması', hint: 'cəmi, hər müəllimə' },
  { key: 'solveTotal', label: 'Sual vərəqindən açar', hint: 'cəmi, hər müəllimə' },
  { key: 'keyExtractPerMonth', label: 'Açarı fayldan oxuma', hint: 'ayda, hər müəllimə' },
  { key: 'criteriaPerMonth', label: 'Meyarı şəkildən oxuma', hint: 'ayda, hər müəllimə' },
  { key: 'standardsPerMonth', label: 'Standartları oxuma', hint: 'ayda, hər müəllimə' },
  { key: 'examImportPerMonth', label: 'Sınağı fayldan oxuma', hint: 'ayda, hər müəllimə' },
  { key: 'globalDailyRequests', label: 'Bütün sayt', hint: 'gündə, hamı birlikdə' },
];

const toText = (limits: AiLimits) =>
  Object.fromEntries(
    [...FIELDS.map((f) => f.key), 'monthlyBudgetUsd' as const].map((key) => [key, String(limits[key])]),
  ) as Record<keyof AiLimits, string>;

/** Ümumi AI limitləri və aylıq xərc həddi — saxlanan kimi işləyir. */
export function AiLimitsForm({ limits, onSaved }: { limits: AiLimits; onSaved: (summary: AiUsageSummary) => void }) {
  const { toast } = useToast();
  const [values, setValues] = useState(() => toText(limits));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (key: keyof AiLimits, value: string) => setValues((current) => ({ ...current, [key]: value }));

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const budget = Number(values.monthlyBudgetUsd.replace(',', '.'));
    if (!Number.isFinite(budget) || budget < 1 || budget > 1000) {
      setError('Aylıq xərc həddi 1-1000 dollar aralığında olmalıdır.');
      return;
    }
    for (const field of FIELDS) {
      const min = field.key === 'globalDailyRequests' ? 1 : 0;
      if (!/^\d+$/.test(values[field.key].trim()) || Number(values[field.key]) < min || Number(values[field.key]) > 10000) {
        setError(`${field.label}: ${min}-10000 aralığında tam ədəd yazın.`);
        return;
      }
    }

    setSaving(true);
    try {
      const payload = Object.fromEntries(FIELDS.map((f) => [f.key, Number(values[f.key])]));
      const summary = await adminApi.updateAiLimits({ ...payload, monthlyBudgetUsd: budget } as AiLimits);
      setValues(toText(summary.limits));
      onSaved(summary);
      toast('Limitlər yadda saxlanıldı.');
    } catch (err) {
      setError(apiErrorMessage(err, 'Limitlər saxlanmadı.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-4">
      <div>
        <h3 className="font-heading text-base font-semibold text-brand-navy">Limitlər</h3>
        <p className="mt-1 text-[13px] text-brand-muted">
          Dəyişiklik dərhal işləyir. Müəllim limitləri admin hesabına aid deyil, saytın ümumi limitləri isə aiddir.
        </p>
      </div>

      <div className="max-w-xs">
        <Input
          name="monthlyBudgetUsd"
          inputMode="decimal"
          label="Aylıq xərc həddi ($)"
          value={values.monthlyBudgetUsd}
          onChange={(e) => set('monthlyBudgetUsd', e.target.value)}
          hint="80%-də sizə bildiriş gəlir, dolanda AI ayın sonuna qədər dayanır."
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {FIELDS.map((field) => (
          <Input
            key={field.key}
            name={field.key}
            inputMode="numeric"
            label={field.label}
            hint={field.hint}
            value={values[field.key]}
            onChange={(e) => set(field.key, e.target.value)}
          />
        ))}
      </div>

      <ErrorNote message={error} />
      <Button type="submit" size="sm" disabled={saving}>
        {saving ? 'Saxlanılır…' : 'Yadda saxla'}
      </Button>
    </form>
  );
}
