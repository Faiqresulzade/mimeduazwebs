import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { WHATSAPP_URL } from '../data/social';
import { Button } from './ui/Button';
import { EmptyState } from './ui/EmptyState';

/** Səhvən "Şagirdəm" seçən müəllim üçün — hesab növünü yalnız admin dəyişir. */
export function PupilNote() {
  return (
    <p className="text-[13px] text-brand-muted">
      Müəllimsiniz və səhvən şagird seçmisiniz?{' '}
      <a
        href={WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold text-brand-blue underline"
      >
        WhatsApp-da bizə yazın
      </a>
      , hesabınızı müəllim hesabına çevirək.
    </p>
  );
}

export function PupilBlocked() {
  return (
    <EmptyState
      title="Bu bölmə müəllimlər üçündür"
      text="Şagird hesabı ilə sınaqları işləyə, video izahlara və oyunlara baxa, kitab ala bilərsiniz."
      action={
        <>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/sinaqlar">
              <Button>Sınaqlar</Button>
            </Link>
            <Link to="/resurslar">
              <Button variant="secondary">Video və oyunlar</Button>
            </Link>
          </div>
          <PupilNote />
        </>
      }
    />
  );
}

/** Şagird hesabına bağlı səhifələr; qonaq və müəllim üçün heç nə dəyişmir. */
export function TeacherOnlyRoute() {
  const { isPupil } = useAuth();
  if (!isPupil) return <Outlet />;
  return (
    <div className="page">
      <PupilBlocked />
    </div>
  );
}
