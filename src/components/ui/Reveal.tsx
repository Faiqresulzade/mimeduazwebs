import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

const SHIFT = {
  left: { '--reveal-x': '-90px' },
  right: { '--reveal-x': '90px' },
  bottom: {},
} as Record<'left' | 'right' | 'bottom', CSSProperties>;

/** Aşağı sürüşdükcə bölmə bir dəfə yumşaq şəkildə yuxarı qalxıb görünür. Artıq ekranda olana toxunulmur. */
export function Reveal({ children, from = 'bottom' }: { children: ReactNode; from?: 'left' | 'right' | 'bottom' }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = box.current;
    if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (node.getBoundingClientRect().top < window.innerHeight) return;

    node.classList.add('reveal-wait');
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        node.classList.add('reveal-in');
        node.classList.remove('reveal-wait');
      },
      { rootMargin: '0px 0px -90px 0px' },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      node.classList.remove('reveal-wait', 'reveal-in');
    };
  }, []);

  return <div ref={box} style={SHIFT[from]}>{children}</div>;
}
