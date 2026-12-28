import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from '../../data/social';
import { CameraIcon } from '../ui/SocialIcons';

export function InstagramBand({ className = 'shell py-4 lg:py-8' }: { className?: string }) {
  return (
    <section className={className}>
      <div className="flex flex-col gap-5 rounded-2xl bg-brand-blue p-6 text-white sm:flex-row sm:items-center sm:justify-between lg:p-9">
        <div className="flex items-start gap-4">
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
            <CameraIcon size={26} />
          </span>
          <div>
            <h2 className="font-heading text-xl font-bold !text-white lg:text-2xl">Bizi Instagram-da izləyin</h2>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-white/85">
              Təlimlərdən görüntülər, müəllimlərin video rəyləri və yeni elanlar ən tez orada paylaşılır.
            </p>
          </div>
        </div>
        <a
          href={INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-pill bg-brand-yellow px-6 text-sm font-semibold text-brand-navy transition hover:bg-brand-yellowDark"
        >
          @{INSTAGRAM_HANDLE}
        </a>
      </div>
    </section>
  );
}
