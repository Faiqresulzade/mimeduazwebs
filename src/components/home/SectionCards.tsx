import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { homeSections } from '../../data/static';
import { Icon } from '../ui/Icon';

const HINT_STEP_MS = 220;
const HINT_HOLD_MS = 1300;

/** Toxunanda çevrilən kartlar: üzdə ad, arxada izah və keçid. Bölmə ilk dəfə görünəndə bir dəfə özləri çevrilir. */
export function SectionCards() {
  const [flipped, setFlipped] = useState<string[]>([]);
  const grid = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  const stopHint = () => {
    timers.current.forEach(window.clearTimeout);
    timers.current = [];
  };

  useEffect(() => {
    const node = grid.current;
    if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        homeSections.forEach((section, index) => {
          const start = 300 + index * HINT_STEP_MS;
          timers.current.push(
            window.setTimeout(() => setFlipped((list) => [...list, section.to]), start),
            window.setTimeout(() => setFlipped((list) => list.filter((to) => to !== section.to)), start + HINT_HOLD_MS),
          );
        });
      },
      { threshold: 0.35 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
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
              <div className={`flip-inner relative h-full ${open ? '[transform:rotateY(180deg)]' : ''}`}>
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
