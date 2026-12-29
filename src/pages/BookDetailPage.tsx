import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { booksApi } from '../api';
import { BookCover } from '../components/books/BookCover';
import { StatusBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { buttonClasses } from '../components/ui/buttonStyles';
import { ErrorNote } from '../components/ui/ErrorNote';
import { Icon } from '../components/ui/Icon';
import { Spinner } from '../components/ui/Spinner';
import { useAddToCart } from '../hooks/useAddToCart';
import { apiErrorMessage } from '../hooks/useApiError';
import { useCart } from '../hooks/useCart';
import { formatPrice } from '../lib/format';
import type { Book } from '../types';

const MARKER = /^\s*[-–—•▪*~]+\s*/;

/** Admin sətirləri «-» və ya «▪» ilə yazıbsa, işarə atılır; işarəsiz sətir başlıq kimi görünür. */
function contentLines(lines: string[]) {
  const marked = lines.some((line) => MARKER.test(line));
  return lines.map((line) => ({ text: line.replace(MARKER, ''), plain: marked && !MARKER.test(line) }));
}

export default function BookDetailPage() {
  const { id = '' } = useParams();
  const [book, setBook] = useState<Book | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { add, pendingId } = useAddToCart();
  const { items } = useCart();

  useEffect(() => {
    let cancelled = false;
    setBook(null);
    setError(null);
    booksApi
      .get(id)
      .then((data) => !cancelled && setBook(data))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Kitab tapılmadı.')));
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (error) {
    return (
      <div className="page">
        <ErrorNote message={error} />
      </div>
    );
  }
  if (!book) return <Spinner />;
  const inCart = items.some((item) => item.itemType === 'Book' && item.itemId === book.id);

  return (
    <div className="page">
      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:gap-10">
        <BookCover book={book} className="mx-auto max-w-[260px] md:max-w-none" />
        <div className="space-y-5">
          <div className="card">
            <StatusBadge tone="info">{book.subject}</StatusBadge>
            <h1 className="mt-3 font-heading text-2xl font-bold text-brand-navy lg:text-3xl">{book.title}</h1>
            <p className="mt-3 font-heading text-3xl font-bold text-brand-navy">{formatPrice(book.price)}</p>
            <p className="mt-1 text-sm text-brand-muted">
              {book.deliveryFee > 0 ? `Çatdırılma haqqı (poçt): ${formatPrice(book.deliveryFee)}` : 'Çatdırılma pulsuzdur'}
            </p>
            {inCart ? (
              <Link to="/sebet" className={buttonClasses('primary', 'md', true, 'mt-4')}>
                Səbətdədir, sifarişə keç
              </Link>
            ) : (
              <Button fullWidth className="mt-4" disabled={pendingId === book.id} onClick={() => add('Book', book.id)}>
                Səbətə əlavə et
              </Button>
            )}
            <p className="mt-3 text-[13px] leading-relaxed text-brand-muted">
              Ünvanı və sayı səbətdə yazırsınız. Kitab istənilən bölgəyə poçtla göndərilir.{' '}
              <Link to="/xidmetin-teqdimi" className="text-brand-blue underline">
                Çatdırılma qaydası
              </Link>
            </p>
          </div>
          <div className="card">
            <h2 className="font-heading text-lg font-bold text-brand-navy">Kitab haqqında</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-brand-ink">{book.description}</p>
          </div>
          {book.contents.length > 0 && (
            <div className="card">
              <h2 className="font-heading text-lg font-bold text-brand-navy">Kitabda nə var</h2>
              <ul className="mt-3 space-y-2.5 text-sm text-brand-ink">
                {contentLines(book.contents).map((line, index) =>
                  line.plain ? (
                    <li key={index} className="pt-1 font-semibold text-brand-navy">
                      {line.text}
                    </li>
                  ) : (
                    <li key={index} className="flex gap-2.5">
                      <Icon name="check-decagram" size={20} className="shrink-0 text-brand-blue" />
                      <span className="min-w-0">{line.text}</span>
                    </li>
                  ),
                )}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
