import { useLocation } from 'react-router-dom';
import { WHATSAPP_URL } from '../../data/social';
import { ChatIcon } from '../ui/SocialIcons';

/** Sual verə biləcəyi səhifələr — imtahan, ödəniş və giriş zamanı düymə mane olmasın. */
const VISIBLE = /^\/($|telimler(\/[^/]+)?$|sinaqlar(\/[^/]+)?$|resurslar$|haqqimizda$|elaqe$)/;

export function WhatsAppButton() {
  const { pathname } = useLocation();
  if (!VISIBLE.test(pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname)) return null;

  return (
    <a
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="WhatsApp-da yazın"
      className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-30 inline-flex h-12 items-center gap-2 rounded-full bg-[#0b7a4b] px-3.5 text-sm font-semibold text-white shadow-lg transition hover:bg-[#08633c] lg:bottom-6 lg:right-6 lg:px-5"
    >
      <ChatIcon />
      <span className="hidden lg:inline">WhatsApp-da yazın</span>
    </a>
  );
}
