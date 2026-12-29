import { useEffect, useState } from 'react';
import { booksApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { whatsappLink } from '../../../data/social';
import { formatDateTime, formatPhone, formatPrice } from '../../../lib/format';
import type { BookOrder } from '../../../types';
import { StatusBadge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { buttonClasses } from '../../ui/buttonStyles';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';

const orderText = (order: BookOrder) =>
  [
    `Sifariş ${order.code}`,
    ...order.books.map((book) => `• ${book.name}`),
    order.shipping.name,
    formatPhone(order.shipping.phone),
    [order.shipping.region, order.shipping.postalCode].filter(Boolean).join(', '),
    order.shipping.address,
  ].join('\n');

const buyerText = (order: BookOrder) =>
  `Salam, ${order.shipping.name}. mimedu.az-dan ${order.code} nömrəli kitab sifarişiniz poçta verildi.` +
  (order.trackingCode ? ` İzləmə kodu: ${order.trackingCode}.` : '');

/** Ödənilmiş kitab sifarişləri: göndəriləcəklər yuxarıda. */
export function BookOrders() {
  const { toast } = useToast();
  const [orders, setOrders] = useState<BookOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    booksApi
      .orders()
      .then((data) => !cancelled && setOrders(data))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Kitab sifarişləri yüklənmədi.')));
    return () => {
      cancelled = true;
    };
  }, []);

  async function run(order: BookOrder, action: () => Promise<BookOrder>, done: string) {
    setBusy(order.id);
    try {
      const updated = await action();
      setOrders((current) => (current ?? []).map((item) => (item.id === updated.id ? updated : item)));
      toast(done);
    } catch (err) {
      toast(apiErrorMessage(err, 'Alınmadı. Yenidən cəhd edin.'));
    } finally {
      setBusy(null);
    }
  }

  async function copy(order: BookOrder) {
    try {
      await navigator.clipboard.writeText(orderText(order));
      toast('Sifariş kopyalandı.');
    } catch {
      toast('Kopyalamaq alınmadı.');
    }
  }

  if (error) return <ErrorNote message={error} />;
  const waiting = orders?.filter((order) => !order.shippedAt).length ?? 0;

  return (
    <section className="space-y-4">
      <h2 className="font-heading text-xl font-bold text-brand-navy">
        Kitab sifarişləri{waiting > 0 ? ` · ${waiting} göndəriləcək` : ''}
      </h2>
      {orders?.length === 0 && (
        <p className="text-sm text-brand-muted">Ödənilmiş kitab sifarişləri ünvanı ilə birgə burada görünəcək.</p>
      )}
      {orders?.map((order) => (
        <article key={order.id} className="card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-heading text-lg font-bold text-brand-navy">{order.code}</p>
            <StatusBadge tone={order.shippedAt ? 'free' : 'paid'}>
              {order.shippedAt ? 'Göndərildi' : 'Göndərilməyib'}
            </StatusBadge>
          </div>
          <p className="mt-0.5 text-xs text-brand-faint">Ödənilib: {formatDateTime(order.paidAt)}</p>
          <ul className="mt-3 space-y-1 text-sm font-semibold text-brand-navy">
            {order.books.map((book) => (
              <li key={book.id}>{book.name}</li>
            ))}
          </ul>
          <address className="mt-3 rounded-xl bg-brand-chipBg p-3.5 text-sm not-italic leading-relaxed text-brand-ink">
            <strong>{order.shipping.name}</strong>
            <br />
            <a href={`tel:${order.shipping.phone}`} className="text-brand-blue underline">
              {formatPhone(order.shipping.phone)}
            </a>
            <br />
            {order.shipping.region}
            {order.shipping.postalCode ? `, ${order.shipping.postalCode}` : ' (indeks yazılmayıb)'}
            <br />
            {order.shipping.address}
          </address>
          <p className="mt-2 text-[13px] text-brand-muted">Alınan çatdırılma haqqı: {formatPrice(order.deliveryAmount)}</p>
          {order.shippedAt && (
            <p className="mt-1 text-[13px] text-brand-muted">
              Göndərilib: {formatDateTime(order.shippedAt)}
              {order.trackingCode ? ` · izləmə kodu ${order.trackingCode}` : ''}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-end gap-2">
            {order.shippedAt ? (
              <>
                <a
                  href={whatsappLink(order.shipping.phone, buyerText(order))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClasses('primary', 'sm')}
                >
                  WhatsApp-da xəbər ver
                </a>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy === order.id}
                  onClick={() => run(order, () => booksApi.undoShipped(order.id), 'Geri alındı.')}
                >
                  Geri al
                </Button>
              </>
            ) : (
              <>
                <div className="w-full sm:w-56">
                  <Input
                    name={`track-${order.id}`}
                    label="İzləmə kodu (istəyə bağlı)"
                    maxLength={50}
                    value={codes[order.id] ?? ''}
                    onChange={(e) => setCodes((current) => ({ ...current, [order.id]: e.target.value }))}
                  />
                </div>
                <Button
                  disabled={busy === order.id}
                  onClick={() =>
                    run(
                      order,
                      () => booksApi.markShipped(order.id, codes[order.id]?.trim() || null),
                      'Göndərildi. Alıcıya bildiriş getdi.',
                    )
                  }
                >
                  Göndərildi
                </Button>
              </>
            )}
            <Button size="sm" variant="secondary" onClick={() => copy(order)}>
              Kopyala
            </Button>
          </div>
        </article>
      ))}
    </section>
  );
}
