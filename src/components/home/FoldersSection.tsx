import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { foldersApi } from '../../api';
import { useAddToCart } from '../../hooks/useAddToCart';
import type { TeacherFolder } from '../../types';
import { FolderCard } from '../folders/FolderCard';

/** Ana səhifədə müəllim qovluqları — satışda qovluq yoxdursa, görünmür. */
export function FoldersSection() {
  const [folders, setFolders] = useState<TeacherFolder[]>([]);
  const { add, pendingId } = useAddToCart();

  useEffect(() => {
    let cancelled = false;
    foldersApi
      .list()
      .then((data) => !cancelled && setFolders(data.slice(0, 3)))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (folders.length === 0) return null;

  return (
    <section className="shell py-4 lg:pb-16 lg:pt-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-heading text-[22px] font-bold text-brand-navy lg:text-3xl">Müəllim qovluqları</h2>
        <Link to="/qovluqlar" className="font-heading text-sm font-semibold text-brand-blue">
          Hamısına bax →
        </Link>
      </div>
      <p className="mt-2 max-w-2xl text-[13px] text-brand-muted lg:text-sm">
        Fənn üzrə hazır, redaktə edilə bilən materiallar bir Google Drive qovluğunda.
      </p>
      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:mt-8 lg:grid-cols-3">
        {folders.map((folder) => (
          <FolderCard
            key={folder.id}
            folder={folder}
            adding={pendingId === folder.id}
            onAddToCart={() => add('Folder', folder.id)}
          />
        ))}
      </div>
    </section>
  );
}
