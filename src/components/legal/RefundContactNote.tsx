import { Link } from 'react-router-dom';
import { SELLER_PHONE, SELLER_PHONE_HREF, SUPPORT_EMAIL } from '../../data/legal';

/** «Alışın geri qaytarılması» — müraciət yolu. Hüquqi səhifələrdə eyni mətn göstərilir. */
export function RefundContactNote() {
  return (
    <div className="rounded-xl bg-brand-chipBg p-4 text-sm leading-relaxed text-brand-ink">
      <p className="font-heading font-semibold text-brand-navy">Alışın geri qaytarılması</p>
      <p className="mt-1.5">
        Alışı geri qaytarmaq üçün bizimlə əlaqə saxlayın:{' '}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="text-brand-blue underline">
          {SUPPORT_EMAIL}
        </a>{' '}
        və ya{' '}
        <a href={`tel:${SELLER_PHONE_HREF}`} className="text-brand-blue underline">
          {SELLER_PHONE}
        </a>
        . Müraciətdə sifariş nömrəsini (məs. MIM-1234) və səbəbi qeyd edin. Hansı hallarda pulun
        qaytarıldığı{' '}
        <Link to="/geri-qaytarma" className="text-brand-blue underline">
          Geri qaytarma siyasəti
        </Link>
        ndə yazılıb.
      </p>
    </div>
  );
}
