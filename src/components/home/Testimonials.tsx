import { testimonials } from '../../data/testimonials';

export function Testimonials({ className = 'shell py-4 lg:py-12' }: { className?: string }) {
  return (
    <section className={className}>
      <h2 className="font-heading text-[22px] font-bold text-brand-navy lg:text-3xl">
        Müəllimlər nə deyir?
      </h2>
      <p className="mt-2 text-[13px] text-brand-muted lg:text-sm">
        Təlimlərimizdə iştirak etmiş müəllimlərin öz sözləri.
      </p>

      <div className="mt-4 grid gap-3 lg:mt-8 lg:grid-cols-3 lg:gap-4">
        {testimonials.map((item) => (
          <figure key={item.text} className="card flex flex-col">
            <span aria-hidden className="font-heading text-5xl font-bold leading-[.6] text-[#c9962f] [padding-top:.3em]">
              “
            </span>
            <blockquote className="flex-1 text-[15px] leading-relaxed text-brand-ink">{item.text}</blockquote>
            <figcaption className="mt-5 border-t border-brand-borderLight pt-4">
              <span className="block font-heading text-sm font-semibold text-brand-navy">{item.author}</span>
              <span className="block text-xs text-brand-muted">{item.note}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
