import { useEffect, useState } from 'react';
import { foldersApi, trainingsApi } from '../../api';
import { fileUrl } from '../../api/client';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from '../../data/social';

const MIN_IN_ROW = 8;

/** Saytdakı real posterlər: əvvəl təlimlər, sonra qovluqlar. */
async function loadPosters(): Promise<string[]> {
  const [trainings, folders] = await Promise.allSettled([trainingsApi.list(), foldersApi.list()]);
  const urls = [
    ...(trainings.status === 'fulfilled' ? trainings.value.filter((item) => !item.isArchived) : []),
    ...(folders.status === 'fulfilled' ? folders.value : []),
  ].flatMap((item) => (item.posterUrl ? [fileUrl(item.posterUrl)] : []));
  return [...new Set(urls)].slice(0, MIN_IN_ROW);
}

export function InstagramBand({ className = 'shell py-4 lg:py-8' }: { className?: string }) {
  const [posters, setPosters] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    loadPosters().then((urls) => !cancelled && setPosters(urls));
    return () => {
      cancelled = true;
    };
  }, []);

  // Posterlər azdırsa təkrarlanır ki, geniş ekranda da zolaq boş qalmasın; ikinci yarı fasiləsiz dövr üçündür.
  const row = posters.length
    ? Array.from({ length: Math.ceil(MIN_IN_ROW / posters.length) }).flatMap(() => posters)
    : [];

  return (
    <section className={className}>
      <div className="overflow-hidden rounded-3xl border border-brand-goldBorder bg-brand-surface pt-6">
        <div className="flex items-center gap-4 px-5 lg:px-9">
          <span className="h-16 w-16 shrink-0 rounded-full bg-gradient-to-br from-brand-goldLight via-brand-gold to-[#8a6a22] p-[3px]">
            <span className="flex h-full w-full items-center justify-center rounded-full bg-white">
              <img src="/logo-mark.png" alt="" width={40} height={40} className="h-10 w-10 object-contain" />
            </span>
          </span>
          <div className="min-w-0">
            <h2 className="font-heading text-xl font-bold leading-tight lg:text-2xl">@{INSTAGRAM_HANDLE}</h2>
            <p className="mt-0.5 text-sm text-brand-muted">Müəllimlərin İnkişaf Mərkəzi</p>
          </div>
        </div>

        {row.length > 0 && (
          <div aria-hidden className="relative z-10 mt-5 overflow-hidden motion-reduce:overflow-x-auto">
            <div className="flex w-max animate-marquee motion-reduce:animate-none">
              {[...row, ...row].map((src, index) => (
                <img
                  key={index}
                  src={src}
                  alt=""
                  draggable={false}
                  decoding="async"
                  className="mr-3 aspect-[4/5] w-[150px] shrink-0 rounded-xl border border-brand-gold/60 bg-white object-cover lg:w-[190px]"
                />
              ))}
            </div>
          </div>
        )}

        <div className={`relative bg-brand-blue px-5 pb-6 lg:px-9 lg:pb-8 ${row.length ? '-mt-20 pt-[104px]' : 'mt-16 pt-3'}`}>
          <svg
            aria-hidden
            viewBox="0 0 400 46"
            preserveAspectRatio="none"
            className="absolute bottom-[calc(100%-1px)] left-0 h-[46px] w-full"
          >
            <path d="M0 22C90 -8 170 6 250 26S360 44 400 18V46H0Z" className="fill-brand-blue" />
            <path d="M0 22C90 -8 170 6 250 26S360 44 400 18" fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" className="stroke-brand-gold" />
          </svg>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[15px] leading-relaxed text-white/90">
              Yeni təlimlər, dərs materialları və müəllimlərin video rəyləri.
            </p>
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 shrink-0 items-center justify-center rounded-pill bg-brand-yellow px-8 text-[15px] font-semibold text-brand-navy transition hover:bg-brand-yellowDark"
            >
              Instagram-da izlə
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
