import { useEffect, useState } from 'react';
import { foldersApi } from '../api';
import { FolderCard } from '../components/folders/FolderCard';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorNote } from '../components/ui/ErrorNote';
import { Spinner } from '../components/ui/Spinner';
import { useAddToCart } from '../hooks/useAddToCart';
import { apiErrorMessage } from '../hooks/useApiError';
import type { TeacherFolder } from '../types';

export default function FoldersPage() {
  const [folders, setFolders] = useState<TeacherFolder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { add, pendingId } = useAddToCart();

  useEffect(() => {
    let cancelled = false;
    foldersApi
      .list()
      .then((data) => !cancelled && setFolders(data))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Qovluqlar yüklənmədi.')));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="page">
      <header className="max-w-2xl">
        <h1 className="hidden font-heading text-3xl font-bold text-brand-navy lg:block">Müəllim qovluqları</h1>
        <p className="text-sm leading-relaxed text-brand-muted lg:mt-3">
          Fənn üzrə hazır, redaktə edilə bilən materiallar bir Google Drive qovluğunda. Ödəniş bir dəfəlikdir:
          kartdan avtomatik pul çıxılmır, müddət bitəndə istəsəniz yeniləyirsiniz.
        </p>
      </header>
      <div className="mt-5 lg:mt-8">
        {error ? (
          <ErrorNote message={error} />
        ) : folders === null ? (
          <Spinner />
        ) : folders.length === 0 ? (
          <EmptyState title="Qovluqlar tezliklə burada olacaq" />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {folders.map((folder) => (
              <FolderCard
                key={folder.id}
                folder={folder}
                adding={pendingId === folder.id}
                onAddToCart={() => add('Folder', folder.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
