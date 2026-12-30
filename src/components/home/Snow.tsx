import { useEffect, useRef } from 'react';

/** Qar 10 yanvar 2027-nin sonunadək (Bakı vaxtı) yağır, sonra özü yox olur. */
const SNOW_UNTIL = Date.parse('2027-01-11T00:00:00+04:00');
/** Ağ fonda açıq mavi, firuzəyi bloklarda ağ. */
const ON_LIGHT = 'rgba(120,185,212,.6)';
const ON_WAVE = 'rgba(255,255,255,.85)';

export function Snow() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const active = Date.now() < SNOW_UNTIL;

  useEffect(() => {
    const node = canvas.current;
    const ctx = node?.getContext('2d');
    if (!node || !ctx || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let width = 0;
    let height = 0;
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      node.width = width * ratio;
      node.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const flakes = Array.from({ length: width < 1024 ? 26 : 50 }, () => ({
      x: Math.random(),
      y: Math.random() * height,
      radius: 1.4 + Math.random() * 2.2,
      speed: 18 + Math.random() * 26,
      phase: Math.random() * Math.PI * 2,
    }));

    let frame = 0;
    let last = performance.now();
    let listed = -Infinity;
    let waves: Element[] = [];

    const draw = (now: number) => {
      const step = Math.min((now - last) / 1000, 0.1);
      last = now;
      // Bölmələr sonradan yüklənir — siyahı saniyədə bir yenilənir.
      if (now - listed > 1000) {
        waves = [...document.querySelectorAll('main .bg-brand-wave:not(.flip-face)')];
        listed = now;
      }
      const boxes = waves.map((wave) => wave.getBoundingClientRect());

      ctx.clearRect(0, 0, width, height);
      for (const flake of flakes) {
        flake.y += flake.speed * step;
        if (flake.y > height + 5) {
          flake.y = -5;
          flake.x = Math.random();
        }
        const x = flake.x * width + Math.sin(now / 1600 + flake.phase) * 14;
        const onWave = boxes.some((b) => x > b.left && x < b.right && flake.y > b.top && flake.y < b.bottom);
        ctx.fillStyle = onWave ? ON_WAVE : ON_LIGHT;
        ctx.beginPath();
        ctx.arc(x, flake.y, flake.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    };
  }, []);

  if (!active) return null;
  return <canvas ref={canvas} aria-hidden className="pointer-events-none fixed inset-0 z-10 h-full w-full" />;
}
