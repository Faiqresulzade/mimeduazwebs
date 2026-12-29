import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { booksApi } from '../../api';
import type { Book } from '../../types';
import { BookCard } from '../books/BookCard';
import { buttonClasses } from '../ui/buttonStyles';

const CACHE_KEY = 'mimedu.home.books';

/** Əvvəlki girişdəki kitablar — təkrar girəndə bölmə sonradan peyda olub səhifəni tərpətmir. */
function readCached(): Book[] {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '[]') as Book[];
  } catch {
    return [];
  }
}

/** Ana səhifədə çap kitabları. Saytda kitab yoxdursa, görünmür. */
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
    <section className="shell py-6 lg:pb-4 lg:pt-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-heading text-[22px] font-bold text-brand-navy lg:text-3xl">Kitablarımız</h2>
          <p className="mt-2 max-w-xl text-[15px] leading-[22px] text-brand-ink lg:text-base lg:leading-relaxed">
            Yeni dərsliklər əsasında hazırlanan çap vəsaitləri. İstənilən bölgəyə poçtla göndəririk.
          </p>
        </div>
        <Link to="/kitablar" className={buttonClasses('primary', 'md')}>
          Bütün kitablar
        </Link>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:mt-8 lg:grid-cols-4 lg:gap-5">
        {books.slice(0, 4).map((book) => (
          <BookCard key={book.id} book={book} />
        ))}
      </div>
    </section>
  );
}
