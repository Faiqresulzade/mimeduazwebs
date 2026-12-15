import { useRef } from 'react';
import { computeScore, formatScore, keyReady, KSQ_VARIANTS, variantKey } from '../../../../lib/ksq';
import type { KsqLetter, KsqTest, KsqVariant } from '../../../../types';
import { Button } from '../../../ui/Button';
import { BubbleRow } from './BubbleRow';
import { AI_MAX_IMAGES, QuotaNote, useKsqQuota } from './quota';
import type { OpenCheck, Scan } from './scan';

interface ScanCardProps {
  scan: Scan;
  test: KsqTest;
  onChange: (patch: Partial<Scan>) => void;
  /** `withoutName` — müəllim adsız saxlamağı təsdiqləyib. */
  onSave: (withoutName?: boolean) => void;
  onRetry: () => void;
  onRemove: () => void;
  /** Açıq sualı AI ilə meyara görə (yenidən) yoxla. */
  onGrade: (openIndex: number) => void;
  /** Açıq sualın cavab səhifəsinin əlavə şəkli. */
  onAddExtra: (files: File[]) => void;
}

const fieldClass =
  'w-full rounded-xl border border-brand-border bg-white px-3 py-2 text-sm text-brand-ink placeholder:text-brand-faint focus:border-brand-blue disabled:bg-brand-chipBg';

const pillBase = 'status-badge gap-1.5';

function Spin() {
  return (
    <span aria-hidden className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
  );
}

function StatusPill({ scan }: { scan: Scan }) {
  const blanks = scan.blank.filter(Boolean).length;
  const blankText = blanks ? ` · ${blanks} boş` : '';
  let label: string;
  let className: string;

  if (scan.saved) {
    label = 'Saxlanıb';
    className = 'bg-online-bg text-online-text';
  } else if (scan.status === 'waiting') {
    label = 'Növbədə';
    className = 'bg-brand-chipBg text-brand-muted';
  } else if (scan.status === 'processing') {
    label = 'Oxunur…';
    className = 'bg-online-bg text-online-text';
  } else if (scan.status === 'error') {
    label = 'Oxunmadı';
    className = 'bg-danger-bg text-danger-text';
  } else if (scan.unsure.length > 0) {
    label = `Yoxlayın: ${scan.unsure.length} sual aydın deyil${blankText}`;
    className = 'bg-paid-bg text-paid-text';
  } else if (scan.eminlik === 'aşağı') {
    label = `Şəkil zəifdir, yoxlayın${blankText}`;
    className = 'bg-paid-bg text-paid-text';
  } else {
    label = `Oxundu${blankText}`;
    className = 'bg-live-bg text-live-text';
  }

  return (
    <span className={`${pillBase} ${className}`}>
      {scan.status === 'processing' && !scan.saved && <Spin />}
      {label}
    </span>
  );
}

function CheckPill({ check, max }: { check: OpenCheck | null; max: number }) {
  if (!check) return null;
  if (check.status === 'run') {
    return (
      <span className={`${pillBase} bg-online-bg text-online-text`}>
        <Spin /> AI meyara görə yoxlayır…
      </span>
    );
  }
  if (check.status === 'nf') return <span className={`${pillBase} bg-paid-bg text-paid-text`}>Cavab şəkildə tapılmadı</span>;
  if (check.status === 'err') return <span className={`${pillBase} bg-danger-bg text-danger-text`}>{check.err}</span>;
  const low = Boolean(check.eminlik) && check.eminlik !== 'yüksək';
  return (
    <span className={`${pillBase} ${low ? 'bg-paid-bg text-paid-text' : 'bg-live-bg text-live-text'}`}>
      {check.manual ? 'Müəllim düzəldib' : `AI: ${formatScore(check.bal ?? 0)} / ${max}`}
      {check.eminlik ? ` · əminlik: ${check.eminlik}` : ''}
    </span>
  );
}

export function ScanCard({ scan, test, onChange, onSave, onRetry, onRemove, onGrade, onAddExtra }: ScanCardProps) {
  const closedCount = test.closedPoints.length;
  const key = variantKey(test, scan.variant);
  const ready = keyReady(key, closedCount);
  const busy = scan.status === 'waiting' || scan.status === 'processing';
  const locked = busy || scan.saved || scan.saving;
  const extraInput = useRef<HTMLInputElement>(null);
  const { canUse } = useKsqQuota();
  const canGrade = canUse('openGrade');
  const imageCount = (scan.file ? 1 : 0) + scan.extra.length;

  const score = computeScore(test.closedPoints, test.openPoints, key, scan.cavablar, scan.aciq);
  const anyCriteria = test.openQuestions.some((q) => q.meyar.trim());

  function setAnswer(index: number, letter: KsqLetter | null) {
    const next = [...scan.cavablar];
    next[index] = letter;
    const blank = [...scan.blank];
    blank[index] = letter === null;
    onChange({ cavablar: next, blank, unsure: scan.unsure.filter((n) => n !== index + 1) });
  }

  function setOpen(index: number, raw: string) {
    const next = [...scan.aciq];
    next[index] = raw === '' ? null : Math.max(0, Math.min(test.openPoints[index], Number(raw)));
    const checks = [...scan.checks];
    const check = checks[index];
    if (check?.status === 'done') checks[index] = { ...check, manual: true };
    onChange({ aciq: next, checks });
  }

  return (
    <article className="card space-y-4 p-4 sm:p-5">
      <div className="flex gap-3">
        {scan.previewUrl ? (
          <button
            type="button"
            onClick={() => onChange({ expanded: !scan.expanded })}
            aria-label={scan.expanded ? 'Şəkli kiçilt' : 'Şəkli böyüt'}
            className="h-24 w-[72px] shrink-0 overflow-hidden rounded-lg border border-brand-border bg-brand-chipBg"
          >
            <img src={scan.previewUrl} alt="Kartın şəkli" className="h-full w-full object-cover" />
          </button>
        ) : (
          <div className="flex h-24 w-[72px] shrink-0 items-center justify-center rounded-lg border border-dashed border-brand-border bg-brand-chipBg px-1 text-center text-[11px] text-brand-faint">
            Əllə daxil edilir
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusPill scan={scan} />
            {!busy && (
              <p className="font-heading text-2xl font-bold text-brand-navy">
                {ready ? formatScore(score.bal) : '—'}{' '}
                <span className="text-sm font-semibold text-brand-muted">/ {formatScore(score.max)}</span>
              </p>
            )}
          </div>
          <input
            className={fieldClass}
            placeholder="Şagirdin adı və soyadı"
            aria-label="Şagirdin adı və soyadı"
            maxLength={200}
            value={scan.ad}
            disabled={locked}
            onChange={(e) => onChange({ ad: e.target.value, askName: false })}
          />
          {scan.sinif && (
            <p className="text-[13px] text-brand-muted">
              Sinif: <b className="text-brand-slate">{scan.sinif}</b>
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-brand-muted">
            <span>Variant:</span>
            {KSQ_VARIANTS.map((v: KsqVariant) => {
              const enabled = keyReady(variantKey(test, v), closedCount);
              return (
                <button
                  key={v}
                  type="button"
                  disabled={locked || !enabled}
                  aria-pressed={scan.variant === v}
                  onClick={() => onChange({ variant: v })}
                  className={`h-8 min-w-[36px] rounded-pill border px-3 font-heading text-[13px] font-semibold transition disabled:opacity-40 ${
                    scan.variant === v
                      ? 'border-brand-blue bg-brand-blue text-white'
                      : 'border-brand-border bg-white text-brand-slate'
                  }`}
                >
                  {v}
                </button>
              );
            })}
            <input
              className={`${fieldClass} ml-auto w-32 py-1.5`}
              placeholder="Kod"
              aria-label="Kod"
              maxLength={50}
              value={scan.kod}
              disabled={locked}
              onChange={(e) => onChange({ kod: e.target.value })}
            />
          </div>
        </div>
      </div>

      {scan.expanded && scan.previewUrl && (
        <button
          type="button"
          onClick={() => onChange({ expanded: false })}
          className="block w-full overflow-hidden rounded-xl border border-brand-border"
        >
          <img src={scan.previewUrl} alt="Kartın şəkli (böyük)" className="w-full" />
        </button>
      )}

      {!busy && (
        <>
          {scan.error && <p className="rounded-xl bg-danger-bg px-3 py-2 text-[13px] text-danger-text">{scan.error}</p>}
          {scan.qeyd && <p className="text-[13px] text-brand-muted">{scan.qeyd}</p>}
          {!ready && (
            <p className="text-[13px] text-danger-text">
              {scan.variant} variantının açarı hazır deyil — Açar bölməsində tamamlayın.
            </p>
          )}

          <fieldset disabled={locked} className="grid grid-cols-1 gap-x-6 gap-y-1 lg:grid-cols-2">
            {scan.cavablar.map((answer, i) => {
              const correct = ready && answer !== null && answer === key[i];
              return (
                <BubbleRow
                  key={i}
                  number={i + 1}
                  value={answer}
                  correct={ready ? key[i] : null}
                  unsure={scan.unsure.includes(i + 1)}
                  onChange={(letter) => setAnswer(i, letter)}
                  aside={
                    <span className="inline-block min-w-[32px] text-right font-heading text-[12px] text-brand-faint">
                      {correct ? `+${test.closedPoints[i]}` : answer === null && scan.blank[i] ? 'boş' : '0'}
                    </span>
                  }
                />
              );
            })}
          </fieldset>

          {test.openPoints.length > 0 && (
            <div className="space-y-3">
              {test.openPoints.map((max, j) => {
                const number = closedCount + j + 1;
                const check = scan.checks[j] ?? null;
                const criteria = Boolean(test.openQuestions[j]?.meyar.trim());
                return (
                  <div key={j} className="space-y-2 border-t border-brand-borderLight pt-3">
                    <div className="flex flex-wrap items-center gap-2 text-sm text-brand-slate">
                      <span className="font-heading font-semibold">Açıq {number}:</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={max}
                        step={0.5}
                        placeholder="0"
                        disabled={locked}
                        aria-label={`${number}. açıq sualın balı`}
                        value={scan.aciq[j] ?? ''}
                        onChange={(e) => setOpen(j, e.target.value)}
                        className="w-20 rounded-lg border border-brand-border bg-white px-2 py-1.5 text-center text-[13px] text-brand-ink focus:border-brand-blue disabled:bg-brand-chipBg"
                      />
                      <span className="text-brand-faint">/ {max}</span>
                      <CheckPill check={check} max={max} />
                    </div>

                    {check?.status === 'done' && (check.items?.length ?? 0) > 0 && (
                      <details className="rounded-xl bg-brand-chipBg px-3 py-2 text-[13px]">
                        <summary className="cursor-pointer text-brand-ink">Bal bölgüsü və izah</summary>
                        <ul className="mt-2 space-y-1.5 pl-4">
                          {check.items!.map((item, k) => (
                            <li key={k} className="list-disc text-brand-slate">
                              <strong>
                                {formatScore(item.bal)}/{formatScore(item.max)}
                              </strong>{' '}
                              — {item.meyar}
                              {item.izah && <div className="text-brand-muted">{item.izah}</div>}
                            </li>
                          ))}
                        </ul>
                        {check.oxunan && <p className="mt-2 text-brand-muted">Oxunan cavab: “{check.oxunan}”</p>}
                        {check.qeyd && <p className="mt-1 text-brand-muted">{check.qeyd}</p>}
                      </details>
                    )}

                    {check?.status === 'nf' && (
                      <p className="text-[13px] text-brand-muted">
                        Bu sualın cavabı şəkildə görünmür. Şagirdin yazdığı səhifənin şəklini əlavə edin.
                        {check.qeyd ? ` ${check.qeyd}` : ''}
                      </p>
                    )}

                    {criteria ? (
                      !scan.saved && (
                        <div className="space-y-1.5">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => onGrade(j)}
                            disabled={check?.status === 'run' || scan.saving || !canGrade || imageCount === 0}
                          >
                            {check?.status === 'done' ? 'Yenidən yoxla' : 'AI ilə yoxla'}
                          </Button>
                          <QuotaNote feature="openGrade" />
                        </div>
                      )
                    ) : (
                      !scan.saved && (
                        <div className="space-y-1.5">
                          <Button size="sm" variant="secondary" disabled>
                            AI ilə yoxla
                          </Button>
                          <p className="text-[13px] text-paid-text">
                            Avtomatik yoxlama üçün Açar bölməsində bu sualın meyar cədvəlini yükləyin (şəkil) və ya
                            əllə yazın.
                          </p>
                        </div>
                      )
                    )}
                  </div>
                );
              })}

              {anyCriteria && !scan.saved && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => extraInput.current?.click()}
                    disabled={imageCount >= AI_MAX_IMAGES}
                  >
                    + Açıq sualın cavab səhifəsinin şəkli
                  </Button>
                  <span className="text-[13px] text-brand-muted">
                    {scan.extra.length > 0 ? `${scan.extra.length} əlavə şəkil · ` : ''}bir yoxlamaya ən çox{' '}
                    {AI_MAX_IMAGES} şəkil
                  </span>
                  <input
                    ref={extraInput}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files ?? []);
                      e.target.value = '';
                      onAddExtra(files);
                    }}
                  />
                </div>
              )}
            </div>
          )}

          <p className="text-[12px] text-brand-faint">
            Yaşıl — düz, qırmızı — səhv, yaşıl haşiyə — düzgün cavab, "boş" — şagird cavab verməyib (0 bal). Səhv
            oxunubsa, qabarcığa toxunub düzəldin.
          </p>
        </>
      )}

      {scan.askName && !scan.saved && (
        <div className="space-y-2 rounded-xl border border-paid-text/30 bg-paid-bg px-4 py-3 text-sm text-paid-text">
          <p>Şagirdin adı yazılmayıb. Adı yuxarıdakı xanaya yazın və ya adsız saxlayın (adı sonra Nəticələr bölməsində yaza bilərsiniz).</p>
          <Button size="sm" variant="secondary" onClick={() => onSave(true)} disabled={scan.saving}>
            Adsız saxla
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {!scan.saved && (
          <Button size="sm" onClick={() => onSave()} disabled={busy || scan.saving || !ready || scan.checks.some((c) => c?.status === 'run')}>
            {scan.saving ? 'Saxlanılır…' : 'Saxla'}
          </Button>
        )}
        {scan.status === 'error' && !scan.saved && (
          <Button size="sm" variant="secondary" onClick={onRetry}>
            Yenidən oxu
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={onRemove} disabled={scan.status === 'processing'}>
          Sil
        </Button>
        {ready && !busy && score.sehv.length > 0 && (
          <span className="ml-auto text-[13px] text-brand-muted">Səhv: {score.sehv.join(', ')}</span>
        )}
      </div>
    </article>
  );
}
