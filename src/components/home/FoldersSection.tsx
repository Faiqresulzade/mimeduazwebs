import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { foldersApi } from '../../api';
import { fileUrl } from '../../api/client';
import type { TeacherFolder } from '../../types';
import { isComingSoon } from '../../lib/folders';
import { FolderCover } from '../folders/FolderCover';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { PosterCarousel, PosterImage, type PosterSlide } from './PosterCarousel';

const CACHE_KEY = 'mimedu.home.folders';

const benefits = [
  'Materialları öz dərsinizə uyğun redaktə edirsiniz',
  'Hamısı bir qovluqda, istənilən cihazdan',
  'Kartdan avtomatik pul çıxılmır',
];

/** Əvvəlki girişdəki qovluqlar — təkrar girəndə bölmə sonradan peyda olub səhifəni tərpətmir. */
function readCached(): TeacherFolder[] {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '[]') as TeacherFolder[];
  } catch {
    return [];
  }
}

function folderSlide(folder: TeacherFolder): PosterSlide {
  const soon = isComingSoon(folder);
  return {
    id: folder.id,
    to: `/qovluqlar/${folder.id}`,
    name: folder.name,
    poster: folder.posterUrl ? (
      <PosterImage src={fileUrl(folder.posterUrl)} name={folder.name} />
    ) : (
      <FolderCover folder={folder} />
    ),
    meta: soon ? `${folder.subject} · hazırlanır` : `${folder.subject} · ${folder.durationDays} günlük giriş`,
    price: soon ? null : folder.price,
    cta: soon ? 'Bax' : folder.hasAccess ? 'Aç' : 'Qoşul',
  };
}

/** Ana səhifədə, təlim posterlərindən sonra: müəllim qovluqları. Satışda qovluq yoxdursa, görünmür. */
export function FoldersSection() {
  const [folders, setFolders] = useState<TeacherFolder[]>(readCached);

  useEffect(() => {
    let cancelled = false;
    foldersApi
      .list()
      .then((data) => {
        if (cancelled) return;
        setFolders(data);
        try {
          // Drive linki və Gmail cihazda saxlanılmır.
          const safe = data.map((f) => ({ ...f, driveUrl: null, contactPhone: null, driveEmail: null }));
          localStorage.setItem(CACHE_KEY, JSON.stringify(safe));
        } catch {
          // Yaddaş bağlıdırsa bölmə sadəcə yüklənəndən sonra görünür.
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (folders.length === 0) return null;

  return (
    <section className="shell grid gap-5 py-6 lg:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)] lg:items-center lg:gap-10 lg:pb-4 lg:pt-16">
      <div className="lg:order-last">
        <h2 className="font-heading text-[22px] font-bold text-brand-navy lg:text-3xl">Müəllim qovluqları</h2>
        <p className="mt-2 max-w-xl text-[15px] leading-[22px] text-brand-ink lg:mt-4 lg:text-base lg:leading-relaxed">
          Fənniniz üzrə dərsə hazır materiallar bir yerdə: plan, icmal, slayd və qiymətləndirmə nümunələri.
        </p>
        <ul className="mt-5 hidden space-y-3 text-sm text-brand-ink lg:block">
          {benefits.map((text) => (
            <li key={text} className="flex items-center gap-2.5">
              <Icon name="check-decagram" size={20} className="text-brand-blue" />
              {text}
            </li>
          ))}
        </ul>
        <Link to="/qovluqlar" className="mt-7 hidden lg:inline-block">
          <Button>Qovluqlara bax</Button>
        </Link>
      </div>
      <PosterCarousel label="Müəllim qovluqları" items={folders.map(folderSlide)} />
    </section>
  );
}
