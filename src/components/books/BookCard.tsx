import { Link } from 'react-router-dom';
import { formatPrice } from '../../lib/format';
import type { Book } from '../../types';
import { BookCover } from './BookCover';

export function BookCard({ book }: { book: Book }) {
  return (
    <article className="card card-hover relative flex flex-col !p-3 lg:!p-4">
      <BookCover book={book} />
      <p className="mt-3 text-[12px] font-semibold text-brand-blue">{book.subject}</p>
      <h3 className="mt-0.5 flex-1 font-heading text-[15px] font-semibold leading-snug text-brand-navy lg:text-base">
        <Link
          to={`/kitablar/${book.id}`}
          className="after:absolute after:inset-0 after:rounded-2xl hover:text-brand-blue"
        >
          {book.title}
        </Link>
      </h3>
      <p className="mt-2 font-heading text-xl font-bold text-brand-navy">{formatPrice(book.price)}</p>
      <p className="text-[12px] text-brand-muted">
        {book.deliveryFee > 0 ? `+ çatdırılma ${formatPrice(book.deliveryFee)}` : 'Çatdırılma pulsuzdur'}
      </p>
    </article>
  );
}
