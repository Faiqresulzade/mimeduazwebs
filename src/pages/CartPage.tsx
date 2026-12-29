import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { paymentsApi } from '../api';
import { useAuth } from '../hooks/useAuth';
import { needsPhoneFor } from '../hooks/useAddToCart';
import { useCart } from '../hooks/useCart';
import { useToast } from '../hooks/useToast';
import { apiErrorMessage } from '../hooks/useApiError';
import { CartItemRow } from '../components/cart/CartItemRow';
import { ShippingForm } from '../components/cart/ShippingForm';
import { CardBrands } from '../components/legal/CardBrands';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorNote } from '../components/ui/ErrorNote';
import { PhoneForm } from '../components/ui/PhoneForm';
import { Spinner } from '../components/ui/Spinner';
import { formatPrice } from '../lib/format';
import { buildClientInfo, submitPaymentForm } from '../lib/payment';
import { CARD_ACCEPTANCE_NOTE, MERCHANT_NAME } from '../data/legal';
import type { PaymentConfig, Shipping } from '../types';

const link = 'text-brand-blue underline';

const SHIPPING_KEY = 'mimedu.cart.shipping';

/** Yazılan ünvan bankdan geri qayıdanda itməsin; brauzer vərəqi bağlananda silinir. */
function readShipping(): Partial<Shipping> {
  try {
    return JSON.parse(sessionStorage.getItem(SHIPPING_KEY) ?? '{}') as Partial<Shipping>;
  } catch {
    return {};
  }
}

/**
 * Səbət və ödənişə keçid. Kart məlumatı bu səhifədə daxil EDİLMİR — "Kartla ödə" istifadəçini
 * AzeriCard-ın təhlükəsiz səhifəsinə yönləndirir. Pulsuz səbət dərhal tamamlanır.
 */
export default function CartPage() {
  const { items, total, deliveryTotal, loading, setQuantity, removeItem, checkout } = useCart();
  const { user, isPupil } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [config, setConfig] = useState<PaymentConfig | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [shipping, setShipping] = useState<Shipping>(() => ({
    name: isPupil ? '' : (user?.fullName ?? ''),
    phone: isPupil ? '' : (user?.phoneNumber ?? ''),
    region: '',
    address: '',
    postalCode: '',
    ...readShipping(),
  }));
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptDigital, setAcceptDigital] = useState(false);
  const [parentConsent, setParentConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    paymentsApi
      .config()
      .then((data) => !cancelled && setConfig(data))
      .catch(() => !cancelled && setConfig({ enabled: false, currency: 'AZN', termsVersion: '' }));
    return () => {
      cancelled = true;
    };
  }, []);

  const isFree = total <= 0;
  const paymentsEnabled = config?.enabled ?? false;
  // Nömrə qaydasından əvvəl səbətə atılan təlimlər üçün.
  const needsPhone = !user?.phoneNumber && items.some((item) => needsPhoneFor(item.itemType));
  const hasBooks = items.some((item) => item.itemType === 'Book');
  const hasDigital = items.some((item) => item.itemType !== 'Book');
  const accepted = acceptTerms && (acceptDigital || !hasDigital) && (parentConsent || !isPupil);
  const shippingReady =
    !hasBooks || [shipping.name, shipping.phone, shipping.region, shipping.address].every((text) => text.trim());
  const canSubmit = !needsPhone && shippingReady && (isFree || (paymentsEnabled && accepted));

  function changeShipping(next: Shipping) {
    setShipping(next);
    try {
      sessionStorage.setItem(SHIPPING_KEY, JSON.stringify(next));
    } catch {
      // Yaddaş bağlıdırsa ünvan yalnız bu səhifədə qalır.
    }
  }

  async function handleQuantity(cartItemId: string, quantity: number) {
    setRemovingId(cartItemId);
    try {
      await setQuantity(cartItemId, quantity);
    } catch (err) {
      toast(apiErrorMessage(err, 'Say dəyişmədi.'));
    } finally {
      setRemovingId(null);
    }
  }

  async function handleRemove(cartItemId: string) {
    setRemovingId(cartItemId);
    try {
      await removeItem(cartItemId);
      toast('Səbətdən silindi.');
    } catch (err) {
      toast(apiErrorMessage(err, 'Silmək alınmadı.'));
    } finally {
      setRemovingId(null);
    }
  }

  async function handleCheckout() {
    setError(null);
    setSubmitting(true);
    try {
      const result = await checkout({
        acceptTerms: isFree || accepted,
        clientInfo: isFree ? undefined : buildClientInfo(),
        shipping: hasBooks ? shipping : undefined,
      });

      if (result.payment) {
        // Səhifə banka keçir - submitting vəziyyəti saxlanılır ki, təkrar basılmasın.
        submitPaymentForm(result.payment);
        return;
      }

      toast(`Sifariş ${result.order.code} tamamlandı.`);
      navigate('/sifarisler');
      setSubmitting(false);
    } catch (err) {
      setError(apiErrorMessage(err, 'Sifariş yaradılmadı.'));
      setSubmitting(false);
    }
  }

  if (loading && items.length === 0) return <Spinner />;

  return (
    <div className="page">
      <h1 className="hidden font-heading text-3xl font-bold text-brand-navy lg:block">Səbət</h1>

      {items.length === 0 ? (
        <div className="lg:mt-8">
          <EmptyState
            title="Səbətiniz boşdur"
            text={
              isPupil
                ? 'Kitab və ya ödənişli sınaq əlavə edib ödənişə keçə bilərsiniz.'
                : 'Təlim və ya ödənişli resurs əlavə edib ödənişə keçə bilərsiniz.'
            }
            action={
              <div className="mt-2 flex flex-wrap justify-center gap-2">
                {isPupil ? (
                  <Link to="/sinaqlar">
                    <Button size="sm">Sınaqlara bax</Button>
                  </Link>
                ) : (
                  <>
                <Link to="/telimler">
                  <Button size="sm">Təlimlərə bax</Button>
                </Link>
                <Link to="/resurslar">
                  <Button size="sm" variant="secondary">
                    Resurs Bankı
                  </Button>
                </Link>
                  </>
                )}
              </div>
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 lg:mt-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
          <div className="space-y-4 lg:space-y-6">
          <ul className="card !p-0">
            {items.map((item) => (
              <CartItemRow
                key={item.id}
                item={item}
                removing={removingId === item.id}
                onRemove={() => handleRemove(item.id)}
                onQuantity={(quantity) => handleQuantity(item.id, quantity)}
              />
            ))}
          </ul>
          {hasBooks && <ShippingForm value={shipping} onChange={changeShipping} forPupil={isPupil} />}
          </div>

          <div className="card space-y-4 lg:sticky lg:top-24">
            <h2 className="font-heading text-lg font-bold text-brand-navy">Sifarişin xülasəsi</h2>

            <ul className="space-y-1.5 text-sm">
              {items.map((item) => (
                <li key={item.id} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate text-brand-slate">
                    {item.name}
                    {(item.quantity ?? 1) > 1 && ` × ${item.quantity}`}
                  </span>
                  <span className="shrink-0 font-semibold">{formatPrice(item.price)}</span>
                </li>
              ))}
              {hasBooks && (
                <li className="flex justify-between gap-3">
                  <span className="text-brand-slate">Çatdırılma haqqı (poçt)</span>
                  <span className="shrink-0 font-semibold">{formatPrice(deliveryTotal)}</span>
                </li>
              )}
            </ul>

            <div className="flex items-center justify-between border-t border-brand-borderLight pt-3">
              <span className="font-heading text-base font-semibold text-brand-slate">Cəmi</span>
              <span className="font-heading text-2xl font-bold text-brand-navy">{formatPrice(total)}</span>
            </div>

            {!isFree && (
              <>
                <label className="flex items-start gap-2.5 text-[13px] leading-snug text-brand-ink">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 shrink-0 accent-brand-blue"
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                  />
                  <span>
                    <Link to="/istifade-sertleri" target="_blank" className={link}>
                      İstifadə şərtləri
                    </Link>
                    ,{' '}
                    <Link to="/geri-qaytarma" target="_blank" className={link}>
                      Geri qaytarma siyasəti
                    </Link>{' '}
                    və{' '}
                    <Link to="/xidmetin-teqdimi" target="_blank" className={link}>
                      Xidmətin təqdimi qaydaları
                    </Link>{' '}
                    ilə tanış oldum və razıyam.
                  </span>
                </label>
                {isPupil && (
                  <label className="flex items-start gap-2.5 text-[13px] leading-snug text-brand-ink">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 shrink-0 accent-brand-blue"
                      checked={parentConsent}
                      onChange={(e) => setParentConsent(e.target.checked)}
                    />
                    <span>18 yaşım tamamdır və ya bu alışa valideynim (qanuni nümayəndəm) razılıq verib.</span>
                  </label>
                )}
                {hasDigital && <label className="flex items-start gap-2.5 text-[13px] leading-snug text-brand-ink">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 shrink-0 accent-brand-blue"
                    checked={acceptDigital}
                    onChange={(e) => setAcceptDigital(e.target.checked)}
                  />
                  <span>
                    Rəqəmsal məhsula girişin ödənişdən dərhal sonra açılacağını və endirildikdən və
                    ya istifadəyə başlandıqdan sonra pulun qaytarılmadığını başa düşürəm.
                  </span>
                </label>}
              </>
            )}

            {needsPhone && (
              <div className="rounded-xl bg-brand-chipBg p-4">
                <PhoneForm submitLabel="Nömrəni saxla" onSaved={() => toast('Nömrəniz saxlanıldı.')} />
              </div>
            )}

            {!shippingReady && paymentsEnabled && (
              <p className="text-[13px] text-brand-muted">Ödəniş üçün çatdırılma ünvanını tam yazın.</p>
            )}

            <ErrorNote message={error} />

            {!isFree && config && !paymentsEnabled ? (
              <p className="rounded-xl bg-paid-bg px-4 py-3 text-sm font-medium text-paid-text">
                Kartla ödəniş tezliklə aktiv olacaq. Seçiminiz səbətdə qalır — ödəniş açılan kimi buradan
                tamamlaya bilərsiniz.
              </p>
            ) : (
              <Button fullWidth onClick={handleCheckout} disabled={submitting || !config || !canSubmit}>
                {submitting
                  ? isFree
                    ? 'Gözləyin…'
                    : 'Bank səhifəsinə yönləndirilirsiniz…'
                  : isFree
                    ? 'Pulsuz əldə et'
                    : `Kartla ödə · ${formatPrice(total)}`}
              </Button>
            )}

            {!isFree && (
              <div className="space-y-2 border-t border-brand-borderLight pt-3 text-[12px] text-brand-muted">
                <p>
                  Ödəniş AzeriCard-ın təhlükəsiz səhifəsində aparılır — kart məlumatları{' '}
                  {MERCHANT_NAME}-da daxil edilmir və saxlanılmır.{' '}
                  <Link to="/odenis-tehlukesizliyi" target="_blank" className={link}>
                    Ətraflı
                  </Link>
                </p>
                <p className="font-medium text-brand-slate">{CARD_ACCEPTANCE_NOTE}</p>
                <CardBrands compact />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
