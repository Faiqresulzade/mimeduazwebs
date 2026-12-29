import { useEffect, useState } from 'react';
import { foldersApi } from '../../api';
import { apiErrorMessage } from '../../hooks/useApiError';
import { useToast } from '../../hooks/useToast';
import { formatDate } from '../../lib/format';
import type { FolderLibrary as Library, FolderLibraryItem } from '../../types';
import { Icon } from '../ui/Icon';
import { Spinner } from '../ui/Spinner';

const formatLabels: Record<string, string> = { pdf: 'PDF', docx: 'Word', xlsx: 'Excel', pptx: 'PowerPoint' };

function formatSize(size: number | null) {
  if (!size) return null;
  return size < 1024 * 1024 ? `${Math.max(1, Math.round(size / 1024))} KB` : `${(size / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * Qovluğun sənədləri saytda: Drive-dakı qovluqlar eyni sıra ilə görünür. Hər endirilən nüsxədə
 * müəllimin gizli izi olur — orijinal fayl verilmir.
 */
export function FolderLibrary({ folderId }: { folderId: string }) {
  const { toast } = useToast();
  const [parent, setParent] = useState<string | undefined>(undefined);
  const [library, setLibrary] = useState<Library | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [ready, setReady] = useState<{ id: string; url: string; fileName: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLibrary(null);
    setError(null);
    foldersApi
      .library(folderId, parent)
      .then((data) => !cancelled && setLibrary(data))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Sənədlər yüklənmədi.')));
    return () => {
      cancelled = true;
    };
  }, [folderId, parent]);

  async function download(item: FolderLibraryItem, format: string) {
    const key = `${item.id}:${format}`;
    setBusy(key);
    setReady(null);
    try {
      const file = await foldersApi.prepareFile(folderId, item.id, format);
      setReady({ id: item.id, ...file });
      // Adi link: iPhone-da Chrome və Google brauzeri yaddaşdakı (blob) faylı saxlamır.
      window.location.assign(file.url);
    } catch (err) {
      toast(apiErrorMessage(err, 'Fayl endirilmədi.'));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="card">
      <h2 className="font-heading text-lg font-bold text-brand-navy">Sənədlər</h2>
      <p className="mt-1 text-[13px] leading-relaxed text-brand-muted">
        Hər fayl sizin adınıza hazırlanır və içində sizə aid görünməz nişan olur. Sənədləri başqalarına göndərməyin.
      </p>

      {library && library.path.length > 1 && (
        <nav className="mt-4 flex flex-wrap items-center gap-1 text-[13px]">
          {library.path.map((crumb, index) => {
            const last = index === library.path.length - 1;
            return (
              <span key={crumb.id} className="flex items-center gap-1">
                {index > 0 && <Icon name="chevron-right" size={16} className="text-brand-muted" />}
                {last ? (
                  <span className="font-semibold text-brand-navy">{index === 0 ? 'Əsas' : crumb.name}</span>
                ) : (
                  <button
                    type="button"
                    className="font-semibold text-brand-blue"
                    onClick={() => setParent(index === 0 ? undefined : crumb.id)}
                  >
                    {index === 0 ? 'Əsas' : crumb.name}
                  </button>
                )}
              </span>
            );
          })}
        </nav>
      )}

      <div className="mt-4">
        {error && <p className="text-sm text-danger-text">{error}</p>}
        {!error && !library && <Spinner />}
        {library && !library.available && library.message && (
          <p className="text-sm text-brand-muted">{library.message}</p>
        )}
        {library?.available && library.items.length === 0 && (
          <p className="text-sm text-brand-muted">Bu qovluq hələ boşdur.</p>
        )}
        {library?.available && library.items.length > 0 && (
          <ul className="divide-y divide-brand-chipBg">
            {library.items.map((item) =>
              item.isFolder ? (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setParent(item.id)}
                    className="flex w-full items-center gap-3 py-3 text-left"
                  >
                    <Icon name="folder-outline" size={22} className="shrink-0 text-brand-blue" />
                    <span className="min-w-0 flex-1 text-sm font-semibold text-brand-navy">{item.name}</span>
                    <Icon name="chevron-right" size={20} className="shrink-0 text-brand-muted" />
                  </button>
                </li>
              ) : (
                <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
                  <Icon name="clipboard-text-outline" size={22} className="shrink-0 text-brand-muted" />
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm text-brand-ink">{item.name}</p>
                    <p className="text-[12px] text-brand-muted">
                      {[formatSize(item.size), item.modifiedAt ? formatDate(item.modifiedAt) : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {item.formats.length === 0 && (
                      <span className="text-[12px] text-brand-muted">Saytdan verilmir</span>
                    )}
                    {item.formats.map((format) => (
                      <button
                        key={format}
                        type="button"
                        disabled={busy !== null}
                        onClick={() => void download(item, format)}
                        className="rounded-lg bg-brand-chipBg px-3 py-1.5 text-[13px] font-semibold text-brand-blue disabled:opacity-50"
                      >
                        {busy === `${item.id}:${format}` ? 'Hazırlanır…' : formatLabels[format] ?? format}
                      </button>
                    ))}
                  </div>
                  {ready?.id === item.id && (
                    <p className="basis-full text-[13px] text-brand-muted">
                      Fayl hazırdır. Yükləmə başlamadısa,{' '}
                      <a href={ready.url} className="font-semibold text-brand-blue underline">
                        buraya basın
                      </a>
                      .
                    </p>
                  )}
                </li>
              ),
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
