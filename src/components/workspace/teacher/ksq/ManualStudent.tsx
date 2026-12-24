import { formatScore, KSQ_VARIANTS, sum } from '../../../../lib/ksq';
import { cleanLetters, isEmptyRow, rowScore, type ManualRow } from '../../../../lib/ksqManual';
import type { SaveKsqTestRequest } from '../../../../types';
import { Button } from '../../../ui/Button';
import { WrongGrid } from './WrongGrid';

/** Müəllim nəticəni nə ilə yazır: səhv sualların nömrələri və ya şagirdin hərfləri. */
export type ManualMode = 'wrong' | 'letters';

interface ManualStudentProps {
  row: ManualRow;
  index: number;
  draft: SaveKsqTestRequest;
  mode: ManualMode;
  open: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<ManualRow>) => void;
  onRemove: () => void;
}

const fieldClass =
  'w-full rounded-xl border border-brand-border bg-white px-3 py-2.5 text-base text-brand-ink placeholder:text-brand-faint focus:border-brand-blue lg:text-sm';

/** Hazır nəticə siyahısında bir şagird: bağlı halda xülasə, açıq halda redaktə. */
export function ManualStudent({ row, index, draft, mode, open, onToggle, onChange, onRemove }: ManualStudentProps) {
  const closed = draft.closedPoints.length;
  const max = sum(draft.closedPoints) + sum(draft.openPoints);
  const score = rowScore(row, draft);
  const attention = row.doubts.length > 0 || row.missing || score.needsKey;

  function setOpen(j: number, raw: string) {
    const value = Number(raw);
    const next = [...row.aciq];
    next[j] = raw === '' || !Number.isFinite(value) ? null : Math.max(0, Math.min(draft.openPoints[j], value));
    onChange({ aciq: next });
  }

  function resolveDoubt(at: number, pick: number) {
    const doubt = row.doubts[at];
    const doubts = row.doubts.filter((_, i) => i !== at);
    const wrong =
      pick === doubt.n ? row.wrong : [...new Set([...row.wrong.filter((n) => n !== doubt.n), pick])].sort((a, b) => a - b);
    onChange({ doubts, wrong });
  }

  const summary = row.missing
    ? 'Sualların nömrəsi yazılmayıb, özünüz qeyd edin'
    : score.needsKey
      ? 'Cavabları yoxlamaq üçün düzgün cavablar lazımdır'
      : isEmptyRow(row)
        ? 'Hələ yazılmayıb'
        : score.wrong.length
          ? `Səhv: ${score.wrong.join(', ')}`
          : 'Səhvi yoxdur';

  return (
    <div className={`border-b border-brand-borderLight ${attention ? 'bg-paid-bg/60' : ''}`}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex min-h-[64px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition hover:bg-brand-chipBg/60"
      >
        <span className="min-w-0">
          <span className="block font-heading text-[15px] font-semibold text-brand-navy">
            {row.ad.trim() || `${index + 1}. Yeni şagird`}
            {row.variant === 'B' && <span className="ml-2 text-xs font-medium text-brand-muted">B variantı</span>}
          </span>
          <span className={`mt-0.5 block text-[13px] ${attention ? 'text-paid-text' : 'text-brand-muted'}`}>
            {summary}
            {row.doubts.length > 0 && ' · yoxlayın'}
          </span>
        </span>
        <span className="shrink-0 font-heading text-base font-bold text-brand-navy">
          {row.missing || score.needsKey || isEmptyRow(row) ? '—' : formatScore(score.bal)}
          <span className="text-[13px] font-medium text-brand-muted">/{formatScore(max)}</span>
        </span>
      </button>

      {open && (
        <div className="space-y-4 px-4 pb-4 pt-1">
          {row.doubts.map((d, i) => (
            <div key={`${d.n}-${i}`} className="space-y-2 rounded-xl bg-paid-bg px-4 py-3 text-sm text-paid-text">
              <p>
                <strong>Şəkildə aydın deyil:</strong>{' '}
                {d.other !== null ? `${d.n}, yoxsa ${d.other}?` : `${d.n}-ci sualı siyahı ilə tutuşdurun.`}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" className="min-h-[44px]" onClick={() => resolveDoubt(i, d.n)}>
                  {d.other !== null ? `${d.n}-dir` : 'Yoxladım'}
                </Button>
                {d.other !== null && (
                  <Button size="sm" variant="secondary" className="min-h-[44px]" onClick={() => resolveDoubt(i, d.other!)}>
                    {d.other}-dir
                  </Button>
                )}
              </div>
            </div>
          ))}

          <div className="flex items-end gap-2">
            <label className="block min-w-0 flex-1">
              <span className="mb-1.5 block font-heading text-[13px] font-semibold text-brand-slate">Şagirdin adı və soyadı</span>
              <input
                className={fieldClass}
                maxLength={200}
                autoComplete="off"
                value={row.ad}
                onChange={(e) => onChange({ ad: e.target.value })}
              />
            </label>
            <div className="flex gap-1.5" role="group" aria-label="Variant">
              {KSQ_VARIANTS.map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={row.variant === v}
                  aria-label={`${v} variantı`}
                  onClick={() => onChange({ variant: v })}
                  className={`h-11 w-11 rounded-full border font-heading text-sm font-semibold transition ${
                    row.variant === v
                      ? 'border-brand-navy bg-brand-navy text-white'
                      : 'border-brand-border bg-white text-brand-slate hover:bg-brand-hoverBg'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          {mode === 'wrong' ? (
            <WrongGrid
              count={closed}
              wrong={score.wrong}
              onChange={(wrong) => onChange({ wrong, letters: null, missing: false })}
            />
          ) : (
            <label className="block">
              <span className="mb-1.5 block text-[13px] text-brand-muted">
                Cavabları sıra ilə yazın, boş sual üçün tire (-)
              </span>
              <input
                className={`${fieldClass} font-semibold uppercase tracking-[.2em]`}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                value={row.letters ?? ''}
                onChange={(e) => onChange({ letters: cleanLetters(e.target.value, closed), missing: false, doubts: [] })}
              />
              <span className="mt-1.5 block text-xs text-brand-muted">
                {(row.letters ?? '').length}/{closed} cavab
              </span>
            </label>
          )}

          {row.missing && (
            <button
              type="button"
              className="min-h-[44px] text-left text-[13px] font-semibold text-brand-blue underline"
              onClick={() => onChange({ missing: false })}
            >
              Bu şagirdin qapalı suallarda səhvi yoxdur
            </button>
          )}

          {draft.openPoints.map((points, j) => (
            <label key={j} className="flex items-center justify-between gap-3 text-sm font-semibold text-brand-slate">
              {closed + j + 1}-ci sual (açıq), ən çox {points} bal
              <input
                type="number"
                inputMode="decimal"
                min={0}
                max={points}
                step={0.5}
                value={row.aciq[j] ?? ''}
                onChange={(e) => setOpen(j, e.target.value)}
                className="h-11 w-20 rounded-xl border border-brand-border bg-white px-2 text-center text-base text-brand-ink focus:border-brand-blue lg:text-sm"
              />
            </label>
          ))}

          <Button size="sm" variant="danger" onClick={onRemove}>
            Şagirdi siyahıdan çıxar
          </Button>
        </div>
      )}
    </div>
  );
}
