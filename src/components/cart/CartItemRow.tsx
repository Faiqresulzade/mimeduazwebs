import type { CartItem } from '../../types';
import { formatPrice } from '../../lib/format';
import { StatusBadge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';

interface CartItemRowProps {
  item: CartItem;
  removing?: boolean;
  onRemove: () => void;
  /** Yalnız kitabda: sayı dəyişir. */
  onQuantity?: (quantity: number) => void;
}

export function CartItemRow({ item, removing, onRemove, onQuantity }: CartItemRowProps) {
  const quantity = item.quantity ?? 1;
  return (
    <li className="flex flex-wrap items-center gap-4 border-b border-brand-borderLight px-5 py-4 last:border-b-0">
      <div className="min-w-0 flex-1">
        <StatusBadge tone="neutral">
          {item.itemType === 'Training'
            ? 'Təlim'
            : item.itemType === 'Exam'
              ? 'Sınaq'
              : item.itemType === 'Folder'
                ? 'Qovluq'
                : item.itemType === 'Book'
                  ? 'Kitab'
                  : 'Resurs'}
        </StatusBadge>
        <p className="mt-2 font-heading text-[15px] font-semibold text-brand-navy">
          {item.name}
        </p>
      </div>
      {item.itemType === 'Book' && onQuantity && (
        <div className="flex items-center gap-1 rounded-pill border border-brand-border">
          <button
            type="button"
            aria-label="Sayı azalt"
            disabled={removing || quantity <= 1}
            onClick={() => onQuantity(quantity - 1)}
            className="flex h-11 w-11 items-center justify-center rounded-full text-brand-slate hover:bg-brand-hoverBg disabled:opacity-40"
          >
            <Icon name="minus" size={18} />
          </button>
          <span className="min-w-[1.5rem] text-center font-heading text-sm font-semibold text-brand-navy">{quantity}</span>
          <button
            type="button"
            aria-label="Sayı artır"
            disabled={removing || quantity >= 20}
            onClick={() => onQuantity(quantity + 1)}
            className="flex h-11 w-11 items-center justify-center rounded-full text-brand-slate hover:bg-brand-hoverBg disabled:opacity-40"
          >
            <Icon name="plus" size={18} />
          </button>
        </div>
      )}
      <span className="font-heading font-bold text-brand-navy">
        {formatPrice(item.price)}
      </span>
      <Button variant="danger" size="sm" disabled={removing} onClick={onRemove}>
        Sil
      </Button>
    </li>
  );
}
