import { Link } from 'react-router-dom';
import {
  BRAND_FULL_NAME,
  SELLER_PHONE,
  SELLER_PHONE_HREF,
  SUPPORT_EMAIL,
  SUPPORT_HOURS,
} from '../../data/legal';
import { SOCIAL_LINKS } from '../../data/social';
import { GooglePlayLink } from '../ui/GooglePlayLink';
import { Icon } from '../ui/Icon';

/** Sosial şəbəkə işarələri. Ünvanı hələ yazılmayan səhifə görünmür. */
export function SocialLinks({ onDark = false }: { onDark?: boolean }) {
  return (
    <ul className="flex flex-wrap gap-2.5">
      {SOCIAL_LINKS.map((item) => (
        <li key={item.name}>
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={item.name}
            title={item.name}
            className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
              onDark
                ? 'bg-white/15 text-white hover:bg-brand-yellow hover:text-brand-navy'
                : 'bg-brand-blue text-white hover:bg-brand-yellow hover:text-brand-navy'
            }`}
          >
            <Icon name={item.icon} size={22} />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Telefonda footer yoxdur: ana səhifənin sonunda əlaqə məlumatı və sosial şəbəkələr. */
export function ContactBlock() {
  return (
    <section data-keep-clear="" className="shell pb-6 pt-4 lg:hidden">
      <div className="rounded-3xl bg-brand-wave p-5 text-white">
        <h2 className="font-heading text-xl font-bold text-white">Bizimlə əlaqə</h2>
        <p className="mt-0.5 text-sm text-white/85">{BRAND_FULL_NAME}</p>
        <ul className="mt-3 text-[15px]">
          <li>
            <a href={`tel:${SELLER_PHONE_HREF}`} className="flex min-h-[44px] items-center gap-3 font-semibold">
              <Icon name="phone-outline" size={20} className="shrink-0 text-brand-yellow" />
              {SELLER_PHONE}
            </a>
          </li>
          <li>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="flex min-h-[44px] items-center gap-3 break-all">
              <Icon name="email-outline" size={20} className="shrink-0 text-brand-yellow" />
              {SUPPORT_EMAIL}
            </a>
          </li>
          <li className="flex min-h-[44px] items-center gap-3">
            <Icon name="clock-outline" size={20} className="shrink-0 text-brand-yellow" />
            {SUPPORT_HOURS}
          </li>
        </ul>
        <div className="mt-3">
          <SocialLinks onDark />
        </div>
        <GooglePlayLink className="mt-4 w-full [text-shadow:none]" />
        <Link to="/elaqe" className="mt-3 inline-flex min-h-[44px] items-center text-sm font-semibold text-brand-yellow">
          Rekvizitlər və ünvan →
        </Link>
      </div>
    </section>
  );
}
