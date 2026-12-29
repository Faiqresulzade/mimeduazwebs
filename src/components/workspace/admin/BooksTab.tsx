import { useEffect, useState, type FormEvent } from 'react';
import { booksApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { formatPrice } from '../../../lib/format';
import type { Book } from '../../../types';
import { BookCover } from '../../books/BookCover';
import { StatusBadge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';
import { Spinner } from '../../ui/Spinner';
import { SubjectSelect } from '../../ui/SubjectSelect';
import { Textarea } from '../../ui/Textarea';
import { BookOrders } from './BookOrders';

/** Admin: çap kitabları və poçtla göndəriləcək sifarişlər. */
export default function BooksTab() {
  const { toast } = useToast();
  const [books, setBooks] = useState<Book[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  async function load() {
    try {
      setBooks(await booksApi.all());
    } catch (err) {
      setError(apiErrorMessage(err, 'Kitablar yüklənmədi.'));
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function run(action: () => Promise<unknown>, done: string) {
    try {
      await action();
      toast(done);
      await load();
    } catch (err) {
      toast(apiErrorMessage(err, 'Alınmadı. Yenidən cəhd edin.'));
    }
  }

  function saved() {
    setEditing(null);
    toast('Saxlanıldı.');
    void load();
  }

  if (error) return <ErrorNote message={error} />;
  if (!books) return <Spinner />;

  return (
    <div className="space-y-8">
      <BookOrders />
      <section className="space-y-4">
        <h2 className="font-heading text-xl font-bold text-brand-navy">Kitablar</h2>
        {editing === 'new' ? (
          <BookForm onSaved={saved} onCancel={() => setEditing(null)} />
        ) : (
          <Button onClick={() => setEditing('new')}>Yeni kitab</Button>
        )}

        {books.length === 0 && editing !== 'new' && (
          <EmptyState title="Hələ kitab yoxdur" text="«Yeni kitab» düyməsi ilə birincisini əlavə edin." />
        )}

        {books.map((book) =>
          editing === book.id ? (
            <BookForm key={book.id} book={book} onSaved={saved} onCancel={() => setEditing(null)} />
          ) : (
            <article key={book.id} className="card flex gap-4">
              <div className="w-20 shrink-0 sm:w-28">
                {book.coverUrl ? (
                  <BookCover book={book} />
                ) : (
                  <span className="flex aspect-[210/297] items-center justify-center rounded-lg bg-brand-chipBg p-2 text-center text-xs text-brand-muted">
                    Üz qabığı yoxdur
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <StatusBadge tone={book.isPublished ? 'free' : 'neutral'}>
                  {book.isPublished ? 'Saytdadır' : 'Gizlidir'}
                </StatusBadge>
                <h3 className="mt-2 font-heading text-lg font-semibold text-brand-navy">{book.title}</h3>
                <p className="mt-1 text-[13px] text-brand-muted">
                  {book.subject} · {formatPrice(book.price)} · çatdırılma {formatPrice(book.deliveryFee)}, başqa kitabla
                  birgə +{formatPrice(book.extraDeliveryFee)}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <label className="inline-flex min-h-[36px] cursor-pointer items-center rounded-pill border border-brand-border px-3.5 font-heading text-[13px] font-semibold text-brand-slate hover:bg-brand-hoverBg">
                    {book.coverUrl ? 'Şəkli dəyiş' : 'Üz qabığı yüklə'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = '';
                        if (file) void run(() => booksApi.uploadCover(book.id, file), 'Üz qabığı yükləndi.');
                      }}
                    />
                  </label>
                  <Button size="sm" variant="secondary" onClick={() => setEditing(book.id)}>
                    Düzəlt
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (window.confirm(`«${book.title}» silinsin?`)) {
                        void run(() => booksApi.remove(book.id), 'Kitab silindi.');
                      }
                    }}
                  >
                    Sil
                  </Button>
                </div>
                <p className="mt-2 text-xs text-brand-faint">A4 üz qabığı kəsilmədən yerləşir · jpg, png, webp · maks. 5 MB</p>
              </div>
            </article>
          ),
        )}
      </section>
    </div>
  );
}

const toNumber = (text: string) => Number(text.replace(',', '.'));

function BookForm({ book, onSaved, onCancel }: { book?: Book; onSaved: () => void; onCancel: () => void }) {
  const [title, setTitle] = useState(book?.title ?? '');
  const [subject, setSubject] = useState(book?.subject ?? '');
  const [description, setDescription] = useState(book?.description ?? '');
  const [contents, setContents] = useState(book?.contents.join('\n') ?? '');
  const [price, setPrice] = useState(book ? String(book.price) : '');
  const [delivery, setDelivery] = useState(String(book?.deliveryFee ?? 3));
  const [extra, setExtra] = useState(book ? String(book.extraDeliveryFee) : '');
  const [isPublished, setIsPublished] = useState(book?.isPublished ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const numbers = [toNumber(price), toNumber(delivery), toNumber(extra.trim() || delivery)];
    if (!price.trim() || !delivery.trim() || numbers.some(Number.isNaN)) {
      setError('Qiyməti və çatdırılma haqqını rəqəmlə yazın.');
      return;
    }
    const payload = {
      title,
      subject,
      description,
      contents: contents.split('\n'),
      price: numbers[0],
      deliveryFee: numbers[1],
      extraDeliveryFee: numbers[2],
      isPublished,
    };
    setSaving(true);
    try {
      if (book) await booksApi.update(book.id, payload);
      else await booksApi.create(payload);
      onSaved();
    } catch (err) {
      setError(apiErrorMessage(err, 'Saxlanmadı.'));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-4">
      <h3 className="font-heading text-lg font-semibold text-brand-navy">{book ? 'Kitabı düzəlt' : 'Yeni kitab'}</h3>
      <Input
        name="book-title"
        label="Kitabın adı"
        value={title}
        maxLength={180}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Kimya qeydləri"
      />
      <SubjectSelect name="book-subject" label="Fənn" value={subject} onChange={setSubject} />
      <Textarea
        name="book-description"
        label="Kitab haqqında"
        rows={5}
        maxLength={3000}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <Textarea
        name="book-contents"
        label="Kitabda nə var"
        rows={5}
        value={contents}
        onChange={(e) => setContents(e.target.value)}
        hint="Hər sətirdə bir maddə. İstəyə bağlıdır."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Input
          name="book-price"
          label="Kitabın qiyməti (₼)"
          inputMode="decimal"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
        <Input
          name="book-delivery"
          label="Çatdırılma haqqı (₼)"
          inputMode="decimal"
          value={delivery}
          onChange={(e) => setDelivery(e.target.value)}
          hint="Kitab tək göndəriləndə."
        />
        <Input
          name="book-extra"
          label="Başqa kitabla birgə (₼)"
          inputMode="decimal"
          value={extra}
          onChange={(e) => setExtra(e.target.value)}
          hint="Eyni bağlamada hər əlavə kitab üçün. Boş qalsa, tək göndərmə haqqı ilə eynidir."
        />
      </div>
      <label className="flex min-h-[44px] items-center gap-3 text-sm font-medium text-brand-navy">
        <input
          type="checkbox"
          checked={isPublished}
          onChange={(e) => setIsPublished(e.target.checked)}
          className="h-5 w-5 accent-brand-blue"
        />
        Saytda göstər
      </label>
      <ErrorNote message={error} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving}>
          {saving ? 'Saxlanılır…' : 'Saxla'}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          İmtina
        </Button>
      </div>
    </form>
  );
}
