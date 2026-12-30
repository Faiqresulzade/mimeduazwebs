import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { homeSections } from '../../data/static';
import { Icon } from '../ui/Icon';

const HINT_STEP_MS = 280;
const HINT_HOLD_MS = 2200;
/** Sonra bölmə ekranda qaldıqca kartlar bir-bir çevrilməyə davam edir. */
const LOOP_MS = 2600;
/** Telefonda toxunuşdan sonra `:hover` ilişib qalır — yalnız siçanı olan cihazda nəzərə alınır. */
const HOVER = window.matchMedia('(hover: hover)');

/** Toxunanda çevrilən kartlar: üzdə ad, arxada izah və keçid. Ekranda olduqca özləri növbə ilə çevrilir; toxunandan sonra dayanır. */
export function SectionCards() {
  const [flipped, setFlipped] = useState<string[]>([]);
  const grid = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const loop = useRef(0);
  const touched = useRef(false);
  const hint = useRef<IntersectionObserver | null>(null);

  const stopHint = () => {
    hint.current?.disconnect();
    window.clearInterval(loop.current);
    touched.current = true;
    timers.current.forEach(window.clearTimeout);
    timers.current = [];
  };

  useEffect(() => {
    const node = grid.current;
    if (!node) return;

    // Hər kart ekrana çatanda növbə ilə çevrilir, arxasını göstərib qayıdır.
    const cards = [...node.children];
    let next = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          observer.unobserve(entry.target);
          const { to } = homeSections[cards.indexOf(entry.target)];
          const now = performance.now();
          const start = Math.max(now + 350, next);
          next = start + HINT_STEP_MS;
          timers.current.push(
            window.setTimeout(() => setFlipped((list) => [...list, to]), start - now),
            window.setTimeout(() => setFlipped((list) => list.filter((item) => item !== to)), start - now + HINT_HOLD_MS),
          );
        });
      },
      // Aşağıda telefonun alt menyusu var — kart onun altından çıxandan sonra çevrilsin.
      { threshold: 0.7, rootMargin: '0px 0px -64px 0px' },
    );
    hint.current = observer;
    cards.forEach((card) => observer.observe(card));

    touched.current = false;
    let turn = 0;
    const visibility = new IntersectionObserver(([entry]) => {
      window.clearInterval(loop.current);
      if (!entry.isIntersecting || touched.current) return;
      loop.current = window.setInterval(() => {
        // Birinci dövrə (kartların öz növbəsi) bitməyibsə və ya kompüterdə siçan üstündədirsə gözləyir.
        if (performance.now() < next + HINT_HOLD_MS || document.hidden || HOVER.matches && node.matches(':hover')) return;
        setFlipped([homeSections[turn % homeSections.length].to]);
        turn += 1;
      }, LOOP_MS);
    });
    visibility.observe(node);
    return () => {
      visibility.disconnect();
      stopHint();
    };
  }, []);

  return (
    <section className="shell py-4 lg:py-16">
      <h2 className="font-heading text-[22px] font-bold text-brand-navy lg:text-3xl">Saytda nə var</h2>
      <div ref={grid} className="mt-4 grid grid-cols-2 gap-3 lg:mt-8 lg:grid-cols-3 lg:gap-4">
        {homeSections.map((section) => {
          const open = flipped.includes(section.to);
          return (
            <div key={section.to} className="h-[176px] [perspective:900px] lg:h-[200px]">
              <div data-open={open} className={`flip-inner relative h-full ${open ? '[transform:rotateY(180deg)]' : ''}`}>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-hidden={open}
                  tabIndex={open ? -1 : 0}
                  onClick={() => {
                    stopHint();
                    setFlipped([section.to]);
                  }}
                  className={`flip-face absolute inset-0 flex flex-col items-start justify-between rounded-2xl border border-brand-goldBorder bg-brand-surface p-4 text-left transition-shadow hover:shadow-card lg:p-6 ${
                    open ? 'pointer-events-none' : ''
                  }`}
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-tile text-brand-goldLight">
                    <Icon name={section.icon} size={26} />
                  </span>
                  <span className="font-heading text-base font-semibold leading-snug text-brand-navy lg:text-xl">
                    {section.title}
                  </span>
                </button>
                <Link
                  to={section.to}
                  aria-hidden={!open}
                  tabIndex={open ? 0 : -1}
                  className={`flip-face absolute inset-0 flex flex-col justify-between rounded-2xl bg-brand-wave p-4 text-white [transform:rotateY(180deg)] lg:p-6 ${
                    open ? '' : 'pointer-events-none'
                  }`}
                >
                  <span className="text-[13px] leading-[19px] lg:text-base lg:leading-relaxed">{section.text}</span>
                  <span className="text-sm font-semibold text-brand-yellow">Bölməyə keç →</span>
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
