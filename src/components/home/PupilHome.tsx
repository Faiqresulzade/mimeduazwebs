import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { Icon, type IconName } from '../ui/Icon';
import { BooksSection } from './BooksSection';

const sections: { to: string; icon: IconName; title: string; text: string }[] = [
  {
    to: '/sinaqlar',
    icon: 'clipboard-text-outline',
    title: 'Sınaqlar',
    text: 'Müəllimlərin hazırladığı vaxt limitli sınaqları işlə, nəticəni dərhal gör.',
  },
  {
    to: '/sinif',
    icon: 'account-group-outline',
    title: 'Sinif kodum var',
    text: 'Müəllimin kod veribsə, buradan aç.',
  },
  {
    to: '/resurslar',
    icon: 'bookshelf',
    title: 'Video və oyunlar',
    text: 'Müəllimlərin şagirdlərə açdığı video izahlar, oyunlar və faydalı linklər.',
  },
];

/** Şagird hesabının ana səhifəsi — sınaqlar, videolar və kitablar, müəllim bölmələri olmadan. */
export function PupilHome() {
  const { user } = useAuth();
  return (
    <>
    <section className="page">
      <h1 className="font-heading text-[28px] font-bold leading-[34px] text-brand-navy lg:text-4xl">
        Salam, {user?.fullName.split(' ')[0]}!
      </h1>
      <p className="mt-2 text-[15px] text-brand-ink">Bu gün nədən başlayaq?</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {sections.map((section) => (
          <Link key={section.to} to={section.to} className="card card-hover flex flex-col p-6">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-hoverBg text-brand-blue">
              <Icon name={section.icon} size={26} />
            </span>
            <span className="mt-4 font-heading text-lg font-semibold text-brand-navy">{section.title}</span>
            <span className="mt-1 text-sm text-brand-muted">{section.text}</span>
          </Link>
        ))}
      </div>
    </section>
    <BooksSection />
    </>
  );
}
