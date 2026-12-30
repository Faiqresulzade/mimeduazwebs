import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../ui/Button';
import { PosterCarousel, PosterImage, PosterPlaceholder, type PosterSlide } from './PosterCarousel';
import { GooglePlayLink } from '../ui/GooglePlayLink';
import { fileUrl } from '../../api/client';
import { formatNumber } from '../../lib/format';
import { isRecording, trainingCountdown, trainingDateLabel } from '../../lib/trainingDates';
import { trainingDuration } from '../../lib/trainingDuration';
import type { PlatformStats, Training } from '../../types';

interface HeroProps {
  stats: PlatformStats | null;
  /** Posteri olan aktiv təlimlər, ən yenisi birinci. null — hələ yüklənir; boşdursa yerində statistika qalır. */
  latest: Training[] | null;
}

const MIN_RESOURCES = 20;

function trainingSlide(training: Training, index: number): PosterSlide {
  const countdown = trainingCountdown(training);
  return {
    id: training.id,
    to: `/telimler/${training.id}`,
    name: training.name,
    poster: <PosterImage src={fileUrl(training.posterUrl ?? '')} name={training.name} first={index === 0} />,
    meta: (
      <>
        {isRecording(training) ? 'Videoyazı · istədiyiniz vaxt baxın' : trainingDateLabel(training) ?? trainingDuration(training)}
        {countdown && <strong className="font-semibold text-brand-blue"> · {countdown}</strong>}
      </>
    ),
    price: training.price,
    cta: 'Yazıl',
  };
}

export function Hero({ stats, latest }: HeroProps) {
  // Yüklənərkən də poster yeri saxlanılır — səhifə gözün qabağında dəyişməsin.
  const hasPosters = latest === null || latest.length > 0;
  // Posterlər yaddaşdadırsa telefonda birinci gəlir; ilk girişdə server gec cavab verə bilər,
  // ona görə boş çərçivə yox, başlıq və düymələr yuxarıda durur (sonradan yer dəyişmir).
  const [postersFirst] = useState(Boolean(latest?.length));
  const posterOrder = postersFirst ? 'order-first lg:order-none' : '';
  const items = [
    // Az olanda rəqəm göstərilmir; 20-yə çatanda özü qayıdır.
    ...(stats && stats.resourceCount >= MIN_RESOURCES
      ? [{ label: 'Hazır resurs', value: formatNumber(stats.resourceCount) }]
      : []),
    { label: 'Qeydiyyatlı müəllim', value: stats ? formatNumber(stats.teacherCount) : '—' },
    { label: 'Aktiv təlim', value: stats ? formatNumber(stats.trainingCount) : '—' },
    // Bazadakı sertifikatlar hələ test sertifikatlarıdır — təmizlənəndən sonra «Verilmiş sertifikat» qayıdacaq.
    { label: 'Müəllim qovluğu', value: stats ? formatNumber(stats.folderCount ?? 0) : '—' },
  ];

  const statCards = (
    <dl
      className={`grid gap-2 lg:gap-4 ${items.length === 3 ? 'grid-cols-3' : 'grid-cols-2'} ${
        hasPosters ? `lg:col-span-2 ${items.length === 3 ? '' : 'lg:grid-cols-4'}` : ''
      }`}
    >
      {items.map((item) => (
        <div key={item.label} className="card flex flex-col justify-between !p-3 lg:!p-5">
          <dt className="text-xs font-medium text-brand-muted lg:text-[13px]">{item.label}</dt>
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
          hasPosters ? 'lg:py-12' : 'lg:py-20'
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
            <GooglePlayLink />
          </div>
        </div>

        {latest === null ? <PosterPlaceholder className={posterOrder} /> : (
          <PosterCarousel label="Yeni təlimlər" items={latest.map(trainingSlide)} className={posterOrder} />
        )}

        {statCards}
      </div>
    </section>
  );
}
