import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { formatPrice } from '../../lib/format';

/** Poster neçə millisaniyədən bir dəyişsin. */
const INTERVAL_MS = 4000;
const SWIPE_PX = 40;

export interface PosterSlide {
  id: string;
  to: string;
  name: string;
  /** 4:5 sahəni dolduran şəkil və ya üzlük. */
  poster: ReactNode;
  meta: ReactNode;
  /** null — hələ satışda deyil, qiymətin yerində «Tezliklə» yazılır. */
  price: number | null;
  cta: string;
}

interface Props {
  label: string;
  items: PosterSlide[];
  className?: string;
}

/** Poster şəkli: karuselin 4:5 sahəsinə kəsilmədən yerləşir. */
export function PosterImage({ src, name, first = false }: { src: string; name: string; first?: boolean }) {
  return (
    <img
      src={src}
      alt={`${name} — poster`}
      draggable={false}
      // İlk poster ekranda dərhal görünür — brauzer onu birinci yükləsin.
      fetchPriority={first ? 'high' : 'auto'}
      loading={first ? 'eager' : 'lazy'}
      decoding="async"
      className="block aspect-[4/5] w-full rounded-xl object-contain"
    />
  );
}

/** Təlimlər yüklənənə qədər karuselin ölçüsündə boş yer. */
export function PosterPlaceholder({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden data-keep-clear="" className={`mx-auto w-full max-w-[400px] ${className}`}>
      <div className="card animate-pulse !p-3">
        <div className="aspect-[4/5] w-full rounded-xl bg-brand-chipBg" />
        <div className="mt-3 h-[19px] w-3/4 rounded bg-brand-chipBg" />
        <div className="mt-1.5 h-[17px] w-1/2 rounded bg-brand-chipBg" />
        <div className="mt-3 h-10 w-full rounded-pill bg-brand-chipBg" />
      </div>
    </div>
  );
}

/**
 * Ana səhifədəki posterlər. Bir dənədirsə sabit durur, bir neçəsi varsa öz-özünə sürüşür.
 * Üstünə gələndə, klaviatura fokusunda və vərəq gizli olanda dayanır; telefonda barmaqla çəkilir.
 */
export function PosterCarousel({ label, items, className = '' }: Props) {
  const count = items.length;
  const many = count > 1;

  // Sonda birincinin surəti durur: axırıncıdan birinciyə də geri qaçmadan, irəli sürüşür.
  const slides = many ? [...items, items[0]] : items;

  const [index, setIndex] = useState(0);
  const [animate, setAnimate] = useState(true);
  const [paused, setPaused] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const active = count ? index % count : 0;

  const goTo = useCallback((next: number) => {
    setAnimate(true);
    setIndex(next);
  }, []);

  useEffect(() => {
    if (!many || paused) return;
    // Telefonunda/kompüterində hərəkəti azaldan istifadəçi üçün avtomatik sürüşmə yoxdur.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timer = window.setTimeout(() => {
      if (!document.hidden) goTo(active + 1);
      else setIndex((current) => (current === count ? 0 : current));
    }, INTERVAL_MS);

    return () => window.clearTimeout(timer);
  }, [active, count, goTo, many, paused]);

  // Gizli vərəqdə taymer dayanır — istifadəçi qayıdanda yenidən başlasın.
  useEffect(() => {
    const onVisibility = () => setPaused(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  function settle() {
    if (index !== count) return;
    setAnimate(false);
    setIndex(0);
  }

  function onTouchEnd(x: number, y: number) {
    const start = touch.current;
    touch.current = null;
    setPaused(false);
    if (!start || !many) return;

    const dx = x - start.x;
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(y - start.y)) return;
    goTo(dx < 0 ? active + 1 : (active - 1 + count) % count);
  }

  if (!count) return null;

  return (
    <section
      aria-label={label}
      data-keep-clear=""
      className={`mx-auto w-full min-w-0 max-w-[400px] ${className}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={(event) => setPaused(event.target.matches(':focus-visible'))}
      onBlur={() => setPaused(false)}
      onTouchStart={(event) => {
        touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
        setPaused(true);
      }}
      onTouchEnd={(event) => onTouchEnd(event.changedTouches[0].clientX, event.changedTouches[0].clientY)}
      onTouchCancel={() => setPaused(false)}
    >
      <div className="card overflow-hidden !p-0">
        <div
          className={`flex touch-pan-y ${animate ? 'transition-transform duration-700 ease-in-out' : ''}`}
          style={{ transform: `translateX(-${index * 100}%)` }}
          onTransitionEnd={(event) => {
            if (event.target === event.currentTarget) settle();
          }}
        >
          {slides.map((slide, position) => (
            <Link
              key={`${slide.id}-${position}`}
              to={slide.to}
              aria-hidden={position !== index}
              tabIndex={position === index ? 0 : -1}
              draggable={false}
              className="block w-full shrink-0 p-3"
            >
              {slide.poster}
              <span className="mt-3 block px-1">
                <span className="block truncate font-heading text-[15px] font-semibold leading-snug text-brand-navy">
                  {slide.name}
                </span>
                <span className="mt-0.5 block truncate text-[13px] text-brand-muted">{slide.meta}</span>
                <span className="mt-3 flex items-center justify-between gap-3">
                  <span className="font-heading text-xl font-bold text-brand-navy">{slide.price === null ? 'Tezliklə' : formatPrice(slide.price)}</span>
                  <span className="inline-flex h-10 items-center rounded-pill bg-brand-yellow px-6 text-sm font-semibold text-brand-navy">
                    {slide.cta}
                  </span>
                </span>
              </span>
            </Link>
          ))}
        </div>
      </div>

      {many && (
        <div className="mt-2 flex justify-center">
          {items.map((item, position) => (
            <button
              key={item.id}
              type="button"
              aria-label={`${position + 1}: ${item.name}`}
              aria-current={position === active}
              onClick={() => goTo(position)}
              className="flex h-8 items-center px-1.5"
            >
              <span
                className={`block h-2 rounded-full transition-all duration-300 ${
                  position === active ? 'w-6 bg-brand-blue' : 'w-2 bg-brand-border'
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
