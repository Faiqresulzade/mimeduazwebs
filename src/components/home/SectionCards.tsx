import { Link } from 'react-router-dom';
import { homeSections } from '../../data/static';
import { Icon } from '../ui/Icon';

export function SectionCards() {
  return (
    <section className="shell py-4 lg:py-16">
      <h2 className="font-heading text-[22px] font-bold text-brand-navy lg:text-3xl">Saytda nə var</h2>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:mt-8 lg:grid-cols-3 lg:gap-4">
        {homeSections.map((section) => (
          <Link key={section.to} to={section.to} className="card card-hover flex flex-col p-4 lg:p-6">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-hoverBg text-brand-blue">
              <Icon name={section.icon} size={24} />
            </span>
            <span className="mt-3 font-heading text-[15px] font-semibold leading-snug text-brand-navy lg:text-lg">
              {section.title}
            </span>
            <span className="mt-1 text-[13px] leading-[18px] text-brand-muted lg:mt-2 lg:text-sm lg:leading-relaxed">
              {section.text}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
