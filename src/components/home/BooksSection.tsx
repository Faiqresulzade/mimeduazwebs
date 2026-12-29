import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { booksApi } from '../../api';
import type { Book } from '../../types';
import { formatPrice } from '../../lib/format';
import { BookCover } from '../books/BookCover';
import { buttonClasses } from '../ui/buttonStyles';
import { PosterCarousel, type PosterSlide } from './PosterCarousel';

const CACHE_KEY = 'mimedu.home.books';

/** Əvvəlki girişdəki kitablar — təkrar girəndə bölmə sonradan peyda olub səhifəni tərpətmir. */
function readCached(): Book[] {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '[]') as Book[];
  } catch {
    return [];
  }
}

const bookSlide = (book: Book): PosterSlide => ({
  id: book.id,
  to: `/kitablar/${book.id}`,
  name: book.title,
  poster: <BookCover book={book} />,
  meta: `${book.subject} · ${book.deliveryFee > 0 ? `çatdırılma ${formatPrice(book.deliveryFee)}` : 'çatdırılma pulsuz'}`,
  price: book.price,
  cta: 'Bax',
});

/** Ana səhifədə, özü sürüşən çap kitabları. Saytda kitab yoxdursa, görünmür. */
export function BooksSection() {
  const [books, setBooks] = useState<Book[]>(readCached);

  useEffect(() => {
    let cancelled = false;
    booksApi
      .list()
      .then((data) => {
        if (cancelled) return;
        setBooks(data);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(data));
        } catch {
          // Yaddaş bağlıdırsa bölmə sadəcə yüklənəndən sonra görünür.
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (books.length === 0) return null;

  return (
    <section className="shell grid gap-5 py-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,.9fr)] lg:items-center lg:gap-10 lg:pb-4 lg:pt-16">
      <div>
        <h2 className="font-heading text-[22px] font-bold text-brand-navy lg:text-3xl">Kitablarımız</h2>
        <p className="mt-2 max-w-xl text-[15px] leading-[22px] text-brand-ink lg:mt-4 lg:text-base lg:leading-relaxed">
          Yeni dərsliklər əsasında hazırlanan çap vəsaitləri. İstənilən bölgəyə poçtla göndəririk.
        </p>
        <Link to="/kitablar" className={buttonClasses('primary', 'md', false, 'mt-7 hidden lg:inline-flex')}>
          Bütün kitablar
        </Link>
      </div>
      <PosterCarousel label="Kitablar" items={books.map(bookSlide)} />
    </section>
  );
}
