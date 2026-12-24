import { useState } from 'react';
import { computeScore, formatScore, isManualResult, keyReady, KSQ_VARIANTS, normalize, normalizeClass, scoreFromWrong, sum, variantKey } from '../../../../lib/ksq';
import type { KsqLetter, KsqResult, KsqTest, KsqVariant, SaveKsqResultRequest } from '../../../../types';
import { Button } from '../../../ui/Button';
import { BubbleRow } from './BubbleRow';
import { WrongGrid } from './WrongGrid';

const fieldClass =
  'w-full rounded-xl border border-brand-border bg-white px-3 py-2 text-base text-brand-ink placeholder:text-brand-faint focus:border-brand-blue lg:text-sm';

interface ResultEditorProps {
  result: KsqResult;
  test: KsqTest;
  classes: string[];
  saving: boolean;
  onSave: (request: SaveKsqResultRequest) => void;
  onCancel: () => void;
}

/** Saxlanmış nəticəni düzəltmək: ad, sinif, variant, cavablar, açıq sualların balı. AI-a sorğu getmir. */
export function ResultEditor({ result, test, classes, saving, onSave, onCancel }: ResultEditorProps) {
  const closed = test.closedPoints.length;
  const open = test.openPoints.length;
  const [ad, setAd] = useState(result.ad);
  const [sinif, setSinif] = useState(result.sinif);
  const [variant, setVariant] = useState<KsqVariant>(result.variant);
  const [cavablar, setCavablar] = useState<(KsqLetter | null)[]>(() => normalize(result.cavablar, closed, null));
  const [aciq, setAciq] = useState<(number | null)[]>(() =>
    normalize(result.aciq.map((v) => (v === null || v === undefined ? null : Number(v))), open, null),
  );

  /** Hazır nəticədə hərf yoxdur — səhv sualların nömrələri düzəldilir, açar lazım deyil. */
  const manual = isManualResult(result);
  const [wrong, setWrong] = useState<number[]>(() => result.sehv.filter((n) => n <= closed));

  const key = variantKey(test, variant);
  const ready = manual || keyReady(key, closed);
  const score = manual
    ? {
        bal: scoreFromWrong(test.closedPoints, test.openPoints, wrong, aciq),
        max: sum(test.closedPoints) + sum(test.openPoints),
      }
    : computeScore(test.closedPoints, test.openPoints, key, cavablar, aciq);

  function setOpen(index: number, raw: string) {
    const next = [...aciq];
    next[index] = raw === '' ? null : Math.max(0, Math.min(test.openPoints[index], Number(raw)));
    setAciq(next);
  }

  return (
    <div className="space-y-4 rounded-xl border border-brand-blue/30 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-heading text-[13px] font-semibold uppercase tracking-[.06em] text-brand-faint">
          Nəticəni redaktə et
        </p>
        <p className="font-heading text-2xl font-bold text-brand-navy">
          {ready ? formatScore(score.bal) : '—'}{' '}
          <span className="text-sm font-semibold text-brand-muted">/ {formatScore(score.max)}</span>
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <label className="block">
          <span className="mb-1.5 block font-heading text-[13px] font-semibold text-brand-slate">Şagirdin adı və soyadı</span>
          <input className={fieldClass} maxLength={200} value={ad} onChange={(e) => setAd(e.target.value)} autoFocus={!result.ad} />
        </label>
        <label className="block">
          <span className="mb-1.5 block font-heading text-[13px] font-semibold text-brand-slate">Sinif</span>
          <input
            className={fieldClass}
            maxLength={20}
            list="ksqEditClasses"
            autoComplete="off"
            value={sinif}
            onChange={(e) => setSinif(e.target.value)}
            onBlur={(e) => setSinif(normalizeClass(e.target.value))}
          />
          <datalist id="ksqEditClasses">
            {classes.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[13px] text-brand-muted">
        <span>Variant:</span>
        {KSQ_VARIANTS.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setVariant(v)}
            disabled={!manual && !keyReady(variantKey(test, v), closed)}
            className={`h-9 min-w-[44px] rounded-full border px-3 font-heading font-semibold transition disabled:opacity-40 ${
              variant === v ? 'border-brand-navy bg-brand-navy text-white' : 'border-brand-border bg-white text-brand-slate'
            }`}
          >
            {v}
          </button>
        ))}
      </div>

      {manual ? (
        <WrongGrid count={closed} wrong={wrong} onChange={setWrong} />
      ) : (
      <div>
        {cavablar.map((answer, i) => (
          <BubbleRow
            key={i}
            number={i + 1}
            value={answer}
            correct={ready ? key[i] : null}
            onChange={(letter) => {
              const next = [...cavablar];
              next[i] = letter;
              setCavablar(next);
            }}
            aside={
              <span className="inline-block min-w-[32px] text-right font-heading text-[12px] text-brand-faint">
                {ready && answer && answer === key[i] ? `+${test.closedPoints[i]}` : '0'}
              </span>
            }
          />
        ))}
      </div>
      )}

      {open > 0 && (
        <div className="flex flex-wrap gap-3">
          {aciq.map((v, j) => (
            <label key={j} className="flex items-center gap-2 text-[13px] text-brand-muted">
              Açıq {closed + j + 1}:
              <input
                type="number"
                min={0}
                max={test.openPoints[j]}
                step={0.5}
                value={v ?? ''}
                onChange={(e) => setOpen(j, e.target.value)}
                className="w-20 rounded-lg border border-brand-border bg-white px-2 py-1.5 text-center text-base text-brand-ink focus:border-brand-blue lg:text-[13px]"
              />
              / {test.openPoints[j]}
            </label>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={saving || !ready}
          onClick={() =>
            onSave({
              testId: test.id,
              sinif: normalizeClass(sinif),
              ad: ad.trim(),
              variant,
              kod: result.kod,
              cavablar: manual ? [] : cavablar,
              aciq,
              ...(manual ? { sehv: wrong } : {}),
            })
          }
        >
          {saving ? 'Saxlanılır…' : 'Yadda saxla'}
        </Button>
        <Button size="sm" variant="secondary" onClick={onCancel} disabled={saving}>
          Ləğv et
        </Button>
      </div>
    </div>
  );
}
