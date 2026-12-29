import { useEffect, useState } from 'react';
import { booksApi } from '../api';
import { BookCard } from '../components/books/BookCard';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorNote } from '../components/ui/ErrorNote';
import { Icon, type IconName } from '../components/ui/Icon';
import { Spinner } from '../components/ui/Spinner';
import { apiErrorMessage } from '../hooks/useApiError';
import type { Book } from '../types';

const steps: { icon: IconName; text: string }[] = [
  { icon: 'cart-outline', text: 'Kitabı səbətə əlavə edin' },
  { icon: 'clipboard-text-outline', text: 'Bölgənizi və ünvanınızı yazıb ödəyin' },
  { icon: 'check-decagram', text: 'Kitabı poçtla göndəririk' },
];

export default function BooksPage() {
  const [books, setBooks] = useState<Book[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    booksApi
      .list()
      .then((data) => !cancelled && setBooks(data))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Kitablar yüklənmədi.')));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="page">
      <header className="max-w-2xl">
        <h1 className="hidden font-heading text-3xl font-bold text-brand-navy lg:block">Kitablar</h1>
        <p className="text-sm leading-relaxed text-brand-muted lg:mt-3">
          Yeni dərsliklər əsasında hazırlanan çap vəsaitləri. Azərbaycanın istənilən bölgəsinə poçtla göndərilir, çatdırılma
          qiymətə daxildir.
        </p>
      </header>
      <ol className="mt-5 grid gap-2 text-sm text-brand-ink sm:grid-cols-3 lg:mt-6">
        {steps.map((step) => (
          <li key={step.text} className="flex items-center gap-2.5 rounded-xl bg-brand-chipBg px-4 py-3">
            <Icon name={step.icon} size={20} className="shrink-0 text-brand-blue" />
            {step.text}
          </li>
        ))}
      </ol>
      <div className="mt-5 lg:mt-8">
        {error ? (
          <ErrorNote message={error} />
        ) : books === null ? (
          <Spinner />
        ) : books.length === 0 ? (
          <EmptyState title="Kitablar tezliklə burada olacaq" />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
            {books.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
