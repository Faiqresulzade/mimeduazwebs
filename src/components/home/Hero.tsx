import { Link } from 'react-router-dom';
import { Button } from '../ui/Button';
import { fileUrl } from '../../api/client';
import { formatNumber, formatPrice } from '../../lib/format';
import type { PlatformStats, Training } from '../../types';

interface HeroProps {
  stats: PlatformStats | null;
  /** Ən yeni aktiv təlim — posteri ilk ekranda göstərilir. Yoxdursa yerində statistika qalır. */
  latest: Training | null;
}

export function Hero({ stats, latest }: HeroProps) {
  const items = [
    { label: 'Hazır resurs', value: stats ? formatNumber(stats.resourceCount) : '—' },
    { label: 'Qeydiyyatlı müəllim', value: stats ? formatNumber(stats.teacherCount) : '—' },
    { label: 'Aktiv təlim', value: stats ? formatNumber(stats.trainingCount) : '—' },
    { label: 'Müəllifə gedən pay', value: '80%' },
  ];

  const statCards = (
    <dl className={`grid grid-cols-2 gap-3 lg:gap-4 ${latest ? 'lg:col-span-2 lg:grid-cols-4' : ''}`}>
      {items.map((item) => (
        <div key={item.label} className="card p-5">
          <dt className="text-[13px] font-medium text-brand-muted">{item.label}</dt>
          <dd className="mt-1.5 font-heading text-[22px] font-bold text-brand-navy lg:text-3xl">
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );

  return (
    <section className="lg:border-b lg:border-brand-borderLight lg:bg-brand-surface">
      <div
        className={`shell grid gap-4 pb-4 pt-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,.9fr)] lg:items-center lg:gap-10 ${
          latest ? 'lg:py-12' : 'lg:py-20'
        }`}
      >
        <div>
          <p className="font-heading text-xs font-bold uppercase tracking-[.08em] text-brand-blue lg:text-[13px]">
            Müəllimlər üçün platforma
          </p>
          <h1 className="mt-3 font-heading text-[28px] font-bold leading-[34px] text-brand-navy lg:mt-4 lg:text-[44px] lg:leading-tight">
            Öyrən, materialını hazırla,
            <br className="hidden lg:block" /> paylaş və qazan.
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-[22px] text-brand-ink lg:mt-5 lg:text-base lg:leading-relaxed">
            mimedu.az müəllimlərin təlim keçdiyi, öz dərs materiallarını yüklədiyi və
            digər müəllimlərin hazırladığı resursları tapdığı yerdir. Hər təlimin sonunda
            koda görə yoxlanılan sertifikat verilir.
          </p>

          <div className="mt-3 flex flex-wrap gap-3 lg:mt-7">
            <Link to="/telimler">
              <Button>Təlimlərə bax</Button>
            </Link>
            <Link to="/resurslar">
              <Button variant="secondary">Resurs Bankı</Button>
            </Link>
          </div>
        </div>

        {/* Telefonda poster mətndən əvvəl gəlir — sayt açılan kimi görünsün. */}
        {latest?.posterUrl && (
          <Link
            to={`/telimler/${latest.id}`}
            className="card card-hover order-first mx-auto block w-full max-w-[400px] !p-3 lg:order-none"
          >
            <img
              src={fileUrl(latest.posterUrl)}
              alt={`${latest.name} — poster`}
              className="block h-auto w-full rounded-xl"
            />
            <span className="mt-3 flex items-center justify-between gap-3 px-1">
              <span className="min-w-0">
                <span className="block text-xs font-bold uppercase tracking-[.08em] text-brand-blue">
                  Yeni təlim
                </span>
                <span className="block font-heading text-[15px] font-semibold leading-snug text-brand-navy">
                  {latest.name}
                </span>
              </span>
              <span className="shrink-0 font-heading text-lg font-bold text-brand-navy">
                {formatPrice(latest.price)}
              </span>
            </span>
          </Link>
        )}

        {statCards}
      </div>
    </section>
  );
}
