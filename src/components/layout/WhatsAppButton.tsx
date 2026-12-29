import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { WHATSAPP_URL } from '../../data/social';
import { ChatIcon } from '../ui/SocialIcons';

/** Sual verə biləcəyi səhifələr — imtahan, ödəniş və giriş zamanı düymə mane olmasın. */
const VISIBLE = /^\/($|telimler(\/[^/]+)?$|sinaqlar(\/[^/]+)?$|resurslar$|haqqimizda$|elaqe$)/;

/** Üstünə düşmək olmayan yerlər: «Yazıl», «Səbətə əlavə et» kimi düymələr və ana səhifənin posteri. */
const KEEP_CLEAR = '[data-keep-clear]';
const GAP_PX = 8;
/** Yer boşalandan sonra bir az gözləyir — sürüşdürəndə düymə yanıb-sönməsin. */
const SHOW_DELAY_MS = 250;

export function WhatsAppButton() {
  const { pathname } = useLocation();
  const visible = VISIBLE.test(pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname);
  const link = useRef<HTMLAnchorElement>(null);
  const [covering, setCovering] = useState(true);

  useEffect(() => {
    if (!visible) return;
    setCovering(true);
    let frame = 0;
    let timer = 0;

    function measure() {
      frame = 0;
      const own = link.current?.getBoundingClientRect();
      if (!own) return;
      const hit = [...document.querySelectorAll(KEEP_CLEAR)].some((element) => {
        const box = element.getBoundingClientRect();
        return (
          box.width > 0 &&
          box.left < own.right + GAP_PX &&
          box.right > own.left - GAP_PX &&
          box.top < own.bottom + GAP_PX &&
          box.bottom > own.top - GAP_PX
        );
      });
      window.clearTimeout(timer);
      if (hit) setCovering(true);
      else timer = window.setTimeout(() => setCovering(false), SHOW_DELAY_MS);
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    // Məlumat yüklənəndə səhifənin hündürlüyü dəyişir — yenidən ölçülür.
    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      observer.disconnect();
    };
  }, [visible, pathname]);

  if (!visible) return null;

  return (
    <a
      ref={link}
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="WhatsApp-da yazın"
      className={`fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-30 inline-flex h-12 items-center gap-2 rounded-full bg-[#0b7a4b] px-3.5 text-sm font-semibold text-white shadow-lg transition-all duration-200 hover:bg-[#08633c] lg:bottom-6 lg:right-6 lg:px-5 ${
        covering ? 'invisible opacity-0' : 'visible opacity-100'
      }`}
    >
      <ChatIcon />
      <span className="hidden lg:inline">WhatsApp-da yazın</span>
    </a>
  );
}
