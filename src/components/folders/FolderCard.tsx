import { Link } from 'react-router-dom';
import { fileUrl } from '../../api/client';
import { formatDate, formatPrice } from '../../lib/format';
import type { TeacherFolder } from '../../types';
import { StatusBadge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface Props {
  folder: TeacherFolder;
  adding?: boolean;
  onAddToCart: () => void;
}

export function FolderCard({ folder, adding, onAddToCart }: Props) {
  return (
    <article className="card card-hover relative flex flex-col">
      {folder.posterUrl && (
        <img
          src={fileUrl(folder.posterUrl)}
          alt={`${folder.name} — poster`}
          loading="lazy"
          className="mb-4 block h-auto w-full rounded-xl"
        />
      )}
      <div className="flex items-center justify-between gap-3">
        <StatusBadge tone="info">{folder.subject}</StatusBadge>
        {folder.hasAccess && <StatusBadge tone="free">{formatDate(folder.myAccessUntil)}-dək açıqdır</StatusBadge>}
      </div>
      <h3 className="mt-3 font-heading text-lg font-semibold leading-snug text-brand-navy">
        <Link
          to={`/qovluqlar/${folder.id}`}
          className="after:absolute after:inset-0 after:rounded-2xl hover:text-brand-blue"
        >
          {folder.name}
        </Link>
      </h3>
      <p className="mt-2 line-clamp-3 flex-1 text-[13px] leading-relaxed text-brand-muted lg:text-sm">
        {folder.description}
      </p>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-brand-borderLight pt-4">
        <p>
          <span className="font-heading text-xl font-bold text-brand-navy">{formatPrice(folder.price)}</span>
          <span className="text-[13px] text-brand-muted"> / {folder.durationDays} gün</span>
        </p>
        <div className="relative z-10">
          {folder.hasAccess ? (
            <Link to={`/qovluqlar/${folder.id}`}>
              <Button size="sm">Qovluğu aç</Button>
            </Link>
          ) : (
            <Button size="sm" disabled={adding} onClick={onAddToCart}>
              Səbətə əlavə et
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
