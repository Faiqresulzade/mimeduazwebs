import { Icon } from './Icon';

/** İxtisası admin tərəfindən yoxlanmış müəllim. `compact` — kartda yalnız nişan. */
export function VerifiedBadge({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <span title="Təsdiqlənmiş müəllim" className="shrink-0 text-free-text">
        <Icon name="check-decagram" size={16} />
        <span className="sr-only">Təsdiqlənmiş müəllim</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-pill bg-free-bg px-2.5 py-1 text-xs font-semibold text-free-text">
      <Icon name="check-decagram" size={14} />
      Təsdiqlənmiş müəllim
    </span>
  );
}
