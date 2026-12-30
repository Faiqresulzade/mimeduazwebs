import { useEffect, useRef, useState } from 'react';
import { Icon } from '../ui/Icon';

/** Qar 10 yanvar 2027-nin sonunadək (Bakı vaxtı) yağır, sonra özü yox olur. */
const SNOW_UNTIL = Date.parse('2027-01-11T00:00:00+04:00');
const OFF_KEY = 'mimedu.snow.off';

function readOff() {
  try {
    return localStorage.getItem(OFF_KEY) === '1';
  } catch {
    return false;
  }
}

/** Ağ fonda açıq mavi, firuzəyi bloklarda ağ. */
const ON_LIGHT = 'rgba(74,152,190,.8)';
const ON_WAVE = 'rgba(255,255,255,.95)';

/** Altı şüalı qar dənəciyi; kiçiklər sadəcə nöqtədir. */
function drawFlake(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, turn: number) {
  ctx.beginPath();
  if (radius < 3.5) {
    ctx.arc(x, y, radius * 0.7, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  for (let arm = 0; arm < 6; arm += 1) {
    const angle = turn + (arm * Math.PI) / 3;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    ctx.moveTo(x, y);
    ctx.lineTo(x + cos * radius, y + sin * radius);
    for (const side of [-1, 1]) {
      const branch = angle + side * 0.8;
      ctx.moveTo(x + cos * radius * 0.55, y + sin * radius * 0.55);
      ctx.lineTo(x + cos * radius * 0.55 + Math.cos(branch) * radius * 0.35, y + sin * radius * 0.55 + Math.sin(branch) * radius * 0.35);
    }
  }
  ctx.lineWidth = radius > 6 ? 1.5 : 1.1;
  ctx.stroke();
}

/** Qar və «Qarı söndür» düyməsi. Seçim telefonda yadda qalır; mövsüm bitəndə ikisi də yox olur. */
export function Snow() {
  const [off, setOff] = useState(readOff);
  const season = Date.now() < SNOW_UNTIL && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!season) return null;

  function toggle() {
    setOff(!off);
    try {
      localStorage.setItem(OFF_KEY, off ? '0' : '1');
    } catch {
      // Yaddaş bağlıdırsa seçim yalnız bu səhifə üçün keçərlidir.
    }
  }

  return (
    <>
      {!off && <SnowCanvas />}
      {/* Telefonda səhifənin yuxarısında durur ki, məzmunu örtməsin; kompüterdə küncdədir. */}
      <div className="shell flex justify-end pt-3 lg:fixed lg:bottom-6 lg:left-6 lg:z-20 lg:mx-0 lg:w-auto lg:p-0">
        <button
          type="button"
          onClick={toggle}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-pill border border-brand-border bg-white px-3.5 text-[13px] font-semibold text-brand-blue transition hover:bg-brand-hoverBg lg:min-h-[40px] lg:shadow-card"
        >
          <Icon name={off ? 'snowflake' : 'snowflake-off'} size={18} />
          {off ? 'Qarı yandır' : 'Qarı söndür'}
        </button>
      </div>
    </>
  );
}

function SnowCanvas() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const node = canvas.current;
    const ctx = node?.getContext('2d');
    if (!node || !ctx) return;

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

    const flakes = Array.from({ length: width < 1024 ? 48 : 95 }, () => ({
      x: Math.random(),
      y: Math.random() * height,
      radius: 2 + Math.random() ** 1.6 * 7,
      speed: 28 + Math.random() * 40,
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
        if (flake.y > height + 10) {
          flake.y = -10;
          flake.x = Math.random();
        }
        const x = flake.x * width + Math.sin(now / 1600 + flake.phase) * 14;
        const onWave = boxes.some((b) => x > b.left && x < b.right && flake.y > b.top && flake.y < b.bottom);
        ctx.fillStyle = onWave ? ON_WAVE : ON_LIGHT;
        ctx.strokeStyle = ctx.fillStyle;
        drawFlake(ctx, x, flake.y, flake.radius, now / 2600 + flake.phase);
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvas} aria-hidden className="pointer-events-none fixed inset-0 z-10 h-full w-full" />;
}
