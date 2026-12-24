import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { formatDateTime, formatNumber } from '../../../lib/format';
import type { AiFeatureQuota, AiUsageSummary } from '../../../types';
import { Button } from '../../ui/Button';
import { AiLimitsForm } from './AiLimitsForm';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { Spinner } from '../../ui/Spinner';
import { StatCard } from '../../ui/StatCard';

/** Təxmini məzənnə — xərc əsasən dollarla göstərilir, manat yalnız təsəvvür üçündür. */
const USD_TO_AZN = 1.7;

const PERIOD_LABEL: Record<string, string> = { today: 'Bu gün', week: 'Bu həftə', month: 'Bu ay' };

const GRANT_FEATURES: { value: string; label: string; hint: string }[] = [
  { value: 'openGrade', label: 'Açıq sual yoxlaması', hint: 'ümumi (daimi)' },
  { value: 'solve', label: 'Sual vərəqindən açar', hint: 'ümumi (daimi)' },
  { value: 'card', label: 'Kart oxuma', hint: 'yalnız bu ay' },
  { value: 'keyExtract', label: 'Açarı fayldan oxuma', hint: 'yalnız bu ay' },
  { value: 'criteria', label: 'Meyarı şəkildən oxuma', hint: 'yalnız bu ay' },
  { value: 'standards', label: 'Standartları oxuma', hint: 'yalnız bu ay' },
  { value: 'examImport', label: 'Sınağı fayldan oxuma', hint: 'yalnız bu ay' },
  { value: 'classResults', label: 'Sinif siyahısını oxuma', hint: 'yalnız bu ay' },
];

const SHORT: Record<string, string> = {
  card: 'Kart',
  openGrade: 'Açıq',
  solve: 'Həll',
  keyExtract: 'Açar',
  criteria: 'Meyar',
  standards: 'Stand.',
  examImport: 'Sınaq',
  classResults: 'Siyahı',
};

function usd(value: number) {
  if (value === 0) return '$0';
  return value < 0.01 ? `$${value.toFixed(4)}` : `$${value.toFixed(2)}`;
}

function money(value: number) {
  return `${usd(value)} (~${(value * USD_TO_AZN).toFixed(2)} ₼)`;
}

function QuotaChips({ quotas }: { quotas: AiFeatureQuota[] }) {
  return (
    <div className="flex flex-wrap gap-1">
      {quotas.map((q) => (
        <span
          key={q.feature}
          title={`${q.label}: ${q.used} istifadə, ${q.remaining} qalıb (${q.period === 'month' ? 'bu ay' : 'ümumi'})`}
          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            q.remaining <= 0 ? 'bg-danger-bg text-danger-text' : 'bg-brand-chipBg text-brand-slate'
          }`}
        >
          {SHORT[q.feature] ?? q.label} {q.remaining}/{q.limit}
        </span>
      ))}
    </div>
  );
}

/** AI xərci: bu gün / həftə / ay, müəllimlər üzrə istifadə, son sorğular və müəllimə əlavə limit. */
export default function AiUsageTab() {
  const { toast } = useToast();
  const [data, setData] = useState<AiUsageSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [feature, setFeature] = useState('openGrade');
  const [amount, setAmount] = useState('100');
  const [note, setNote] = useState('');
  const [granting, setGranting] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    adminApi
      .aiUsage()
      .then((summary) => {
        setData(summary);
        setError(null);
      })
      .catch((err) => setError(apiErrorMessage(err, 'AI xərci yüklənmədi.')))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => load(), [load]);

  async function grant(event: React.FormEvent) {
    event.preventDefault();
    const value = Math.round(Number(amount));
    if (!email.trim()) return toast('Müəllimin e-poçtunu yazın.');
    if (!Number.isFinite(value) || value < 1) return toast('Əlavə sayı 1 və ya daha çox olsun.');

    setGranting(true);
    try {
      const quota = await adminApi.grantAiQuota({ email: email.trim(), feature, amount: value, note: note.trim() || undefined });
      const item = quota.features.find((f) => f.feature === feature);
      toast(item ? `Əlavə olundu: ${item.label} — indi ${item.remaining}/${item.limit} qalıb.` : 'Əlavə olundu.');
      setNote('');
      load();
    } catch (err) {
      toast(apiErrorMessage(err, 'Limit artırılmadı.'));
    } finally {
      setGranting(false);
    }
  }

  if (loading && !data) return <Spinner />;
  if (error && !data) return <ErrorNote message={error} />;
  if (!data) return null;

  const limits = data.limits;
  const monthSpent = data.totals.find((t) => t.period === 'month')?.costUsd ?? 0;
  const budgetPercent = Math.min(100, (monthSpent / limits.monthlyBudgetUsd) * 100);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-bold text-brand-navy">AI xərci və limitləri</h2>
          <p className="mt-1.5 text-sm text-brand-muted">
            Model: <strong className="text-brand-navy">{data.model}</strong> (OpenRouter). Xərc OpenRouter-in
            qaytardığı rəqəmdir; qaytarmayanda token sayına görə təxmini hesablanır.
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={load} disabled={loading}>
          {loading ? 'Yenilənir…' : 'Yenilə'}
        </Button>
      </div>

      {data.budgetPausedThisMonth && (
        <div className="rounded-2xl border border-danger-text/30 bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <strong>Aylıq xərc həddi ({usd(limits.monthlyBudgetUsd)}) doldu.</strong> AI gələn ayın 1-nə qədər hamı üçün
          dayanıb. Davam etməsi üçün aşağıda həddi artırın.
        </div>
      )}

      {data.globalPausedToday && (
        <div className="rounded-2xl border border-danger-text/30 bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <strong>Bu gün saytın gündəlik AI limiti ({limits.globalDailyRequests} sorğu) doldu</strong>
          {data.globalPausedAt ? ` — saat ${formatDateTime(data.globalPausedAt)}` : ''}. AI funksiyaları sabaha qədər
          hamı üçün dayandırılıb; müəllimlər cavabları və balları əllə qeyd edə bilirlər.
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {data.totals.map((t) => (
          <StatCard
            key={t.period}
            label={PERIOD_LABEL[t.period] ?? t.period}
            value={money(t.costUsd)}
            hint={`${formatNumber(t.requests)} sorğu${t.failed ? ` (${t.failed} uğursuz)` : ''} · ${formatNumber(
              t.promptTokens + t.completionTokens,
            )} token`}
          />
        ))}
      </div>

      <div className="card space-y-2 text-sm text-brand-slate">
        <div className="flex flex-wrap justify-between gap-2">
          <span>
            Bu ayın xərci: <strong className="text-brand-navy">{usd(monthSpent)}</strong> / {usd(limits.monthlyBudgetUsd)}
          </span>
          <span>
            Bu gün: <strong className="text-brand-navy">{data.todayRequests}</strong> / {limits.globalDailyRequests} sorğu
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-brand-chipBg">
          <div
            className={`h-full rounded-full ${budgetPercent >= 80 ? 'bg-danger-text' : 'bg-brand-blue'}`}
            style={{ width: `${budgetPercent}%` }}
          />
        </div>
      </div>

      <AiLimitsForm limits={limits} onSaved={setData} />

      <form onSubmit={grant} className="card space-y-3">
        <h3 className="font-heading text-base font-semibold text-brand-navy">Müəllimə əlavə limit</h3>
        <p className="text-[13px] text-brand-muted">
          Məs. ödəniş edən müəllimə +100 açıq sual yoxlaması. Açıq sual və açar həlli üçün əlavə daimidir, aylıq
          funksiyalar üçün yalnız bu ay keçərlidir.
        </p>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_110px]">
          <Input
            name="grantEmail"
            type="email"
            label="Müəllimin e-poçtu"
            placeholder="muellim@gmail.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Select name="grantFeature" label="Funksiya" value={feature} onChange={(e) => setFeature(e.target.value)}>
            {GRANT_FEATURES.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label} — {f.hint}
              </option>
            ))}
          </Select>
          <Input
            name="grantAmount"
            type="number"
            min={1}
            max={10000}
            label="Əlavə say"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <Input
          name="grantNote"
          label="Qeyd (istəyə bağlı)"
          placeholder="məs. ödəniş, dekabr"
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <Button type="submit" size="sm" disabled={granting}>
          {granting ? 'Əlavə olunur…' : 'Limiti artır'}
        </Button>
      </form>

      <div className="card space-y-3">
        <h3 className="font-heading text-base font-semibold text-brand-navy">Funksiyalar üzrə (bu ay)</h3>
        {data.featuresThisMonth.length === 0 ? (
          <p className="text-sm text-brand-muted">Bu ay hələ AI sorğusu olmayıb.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[360px] text-left text-sm">
              <thead className="border-b border-brand-borderLight text-[12px] uppercase tracking-[.06em] text-brand-faint">
                <tr>
                  <th className="px-2 py-2 font-semibold">Funksiya</th>
                  <th className="px-2 py-2 font-semibold">Sorğu</th>
                  <th className="px-2 py-2 font-semibold">Xərc</th>
                </tr>
              </thead>
              <tbody>
                {data.featuresThisMonth.map((f) => (
                  <tr key={f.feature} className="border-b border-brand-borderLight last:border-0">
                    <td className="px-2 py-2">{f.label}</td>
                    <td className="px-2 py-2">{formatNumber(f.requests)}</td>
                    <td className="px-2 py-2 font-semibold text-brand-navy">{money(f.costUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card space-y-3">
        <h3 className="font-heading text-base font-semibold text-brand-navy">Müəllimlər</h3>
        {data.teachers.length === 0 ? (
          <EmptyState title="Hələ istifadə yoxdur" text="Müəllimlər AI funksiyalarından istifadə edəndə burada görünəcək." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-brand-borderLight text-[12px] uppercase tracking-[.06em] text-brand-faint">
                <tr>
                  <th className="px-2 py-2 font-semibold">Müəllim</th>
                  <th className="px-2 py-2 font-semibold">Bu ay sorğu</th>
                  <th className="px-2 py-2 font-semibold">Bu ay xərc</th>
                  <th className="px-2 py-2 font-semibold">Cəmi xərc</th>
                  <th className="px-2 py-2 font-semibold">Qalan limitlər</th>
                  <th className="px-2 py-2 font-semibold">Son istifadə</th>
                </tr>
              </thead>
              <tbody>
                {data.teachers.map((t) => (
                  <tr key={t.userId} className="border-b border-brand-borderLight align-top last:border-0">
                    <td className="px-2 py-2">
                      <p className="font-medium text-brand-navy">{t.fullName}</p>
                      <button
                        type="button"
                        className="text-xs text-brand-blue hover:underline"
                        onClick={() => setEmail(t.email)}
                        title="Əlavə limit formasına yaz"
                      >
                        {t.email}
                      </button>
                    </td>
                    <td className="px-2 py-2">{t.requestsThisMonth}</td>
                    <td className="px-2 py-2 font-semibold text-brand-navy">{usd(t.costThisMonthUsd)}</td>
                    <td className="px-2 py-2">{usd(t.costTotalUsd)}</td>
                    <td className="px-2 py-2">
                      <QuotaChips quotas={t.quotas} />
                    </td>
                    <td className="whitespace-nowrap px-2 py-2 text-brand-muted">
                      {t.lastUsedAt ? formatDateTime(t.lastUsedAt) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card space-y-3">
        <h3 className="font-heading text-base font-semibold text-brand-navy">Son sorğular</h3>
        {data.recent.length === 0 ? (
          <p className="text-sm text-brand-muted">Hələ sorğu yoxdur.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead className="border-b border-brand-borderLight text-[11px] uppercase tracking-[.06em] text-brand-faint">
                <tr>
                  <th className="px-2 py-2 font-semibold">Tarix</th>
                  <th className="px-2 py-2 font-semibold">Müəllim</th>
                  <th className="px-2 py-2 font-semibold">Funksiya</th>
                  <th className="px-2 py-2 font-semibold">Model</th>
                  <th className="px-2 py-2 font-semibold">Token</th>
                  <th className="px-2 py-2 font-semibold">Xərc</th>
                </tr>
              </thead>
              <tbody>
                {data.recent.map((r, i) => (
                  <tr key={i} className="border-b border-brand-borderLight last:border-0">
                    <td className="whitespace-nowrap px-2 py-1.5">{formatDateTime(r.createdAt)}</td>
                    <td className="px-2 py-1.5">{r.fullName ?? '—'}</td>
                    <td className="px-2 py-1.5">
                      {r.label}
                      {!r.success && <span className="ml-1 text-danger-text">(uğursuz)</span>}
                      {r.images > 0 && <span className="text-brand-faint"> · {r.images} şəkil</span>}
                    </td>
                    <td className="px-2 py-1.5 text-brand-muted">{r.model}</td>
                    <td className="px-2 py-1.5">{formatNumber(r.promptTokens + r.completionTokens)}</td>
                    <td className="px-2 py-1.5">
                      {usd(r.costUsd)}
                      {r.costEstimated && <span className="text-brand-faint"> ~</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
