import { fileUrl } from '../../api/client';
import type { Book } from '../../types';
import { Icon } from '../ui/Icon';

/** Kitabın üz qabığı: A4 nisbətində (210×297), kəsilmədən. Şəkil yoxdursa hazır üzlük görünür. */
export function BookCover({ book, className = '' }: { book: Book; className?: string }) {
  if (book.coverUrl) {
    return (
      <img
        src={fileUrl(book.coverUrl)}
        alt={`${book.title} — üz qabığı`}
        loading="lazy"
        decoding="async"
        draggable={false}
        className={`block aspect-[210/297] w-full rounded-lg border border-brand-borderLight bg-white object-contain shadow-card ${className}`}
      />
    );
  }
  return (
    <span
      className={`flex aspect-[210/297] w-full flex-col justify-between rounded-lg bg-brand-wave p-4 text-white shadow-card ${className}`}
    >
      <Icon name="bookshelf" size={30} className="text-brand-goldLight" />
      <span>
        <span className="line-clamp-4 block font-heading text-lg font-bold leading-tight">{book.title}</span>
        <span className="mt-2 block text-[13px] text-white/85">{book.subject}</span>
      </span>
    </span>
  );
}
