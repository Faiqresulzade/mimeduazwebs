import { GOOGLE_PLAY_URL } from '../../data/social';
import { Icon } from './Icon';

export function GooglePlayLink({ className = '' }: { className?: string }) {
  return (
    <a
      href={GOOGLE_PLAY_URL}
      target="_blank"
      rel="noopener noreferrer"
      data-keep-clear=""
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-pill bg-brand-navy px-5 py-2.5 font-heading text-sm font-semibold text-white transition hover:bg-brand-navyDeep ${className}`}
    >
      <Icon name="google-play" size={20} className="text-brand-yellow" />
      Google Play-dən yüklə
    </a>
  );
}
