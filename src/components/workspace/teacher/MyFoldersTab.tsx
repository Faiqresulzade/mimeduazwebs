import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { foldersApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { formatDate } from '../../../lib/format';
import type { TeacherFolder } from '../../../types';
import { StatusBadge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorNote } from '../../ui/ErrorNote';
import { Spinner } from '../../ui/Spinner';

/** Aldığım müəllim qovluqları: müddət və keçid. */
export default function MyFoldersTab() {
  const [folders, setFolders] = useState<TeacherFolder[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    foldersApi
      .mine()
      .then((data) => !cancelled && setFolders(data))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Qovluqlar yüklənmədi.')));
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <ErrorNote message={error} />;
  if (!folders) return <Spinner />;
  if (folders.length === 0) {
    return (
      <EmptyState
        title="Hələ qovluğunuz yoxdur"
        action={
          <Link to="/qovluqlar" className="mt-2">
            <Button size="sm">Müəllim qovluqlarına bax</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      {folders.map((folder) => (
        <article key={folder.id} className="card flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-heading text-lg font-semibold text-brand-navy">{folder.name}</h3>
            <div className="mt-2">
              <StatusBadge tone={folder.hasAccess ? 'free' : 'neutral'}>
                {folder.hasAccess ? 'Aktivdir' : 'Bitib'}: {formatDate(folder.myAccessUntil)}
              </StatusBadge>
            </div>
          </div>
          <Link to={`/qovluqlar/${folder.id}`}>
            <Button size="sm">{folder.hasAccess ? 'Qovluğu aç' : 'Ətraflı'}</Button>
          </Link>
        </article>
      ))}
    </div>
  );
}
