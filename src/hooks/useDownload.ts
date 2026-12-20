import { useCallback, useState } from 'react';
import { ApiError, fileUrl, resourcesApi } from '../api';
import { useToast } from './useToast';

/**
 * Sayğacı artırır və resursu açır.
 * Fayl resursu → endirmə linki; video/xarici link → yeni tabda açılır.
 */
export function useDownload() {
  const { toast } = useToast();
  const [pendingId, setPendingId] = useState<string | null>(null);

  const download = useCallback(
    async (resourceId: string) => {
      setPendingId(resourceId);

      // Tab klik anında açılır: sorğudan SONRA açılan tabı brauzerlər (xüsusən mobil)
      // popup kimi bloklayır — fayl açılmırdı. Ünvan cavab gələndə tabın özünə yazılır.
      const tab = window.open('', '_blank');
      if (tab) tab.opener = null;

      try {
        const result = await resourcesApi.download(resourceId);
        // Xarici link olduğu kimi açılır — API origin əlavə edilmir.
        const url = result.isExternal ? result.downloadUrl : fileUrl(encodeURI(result.downloadUrl));

        if (tab) {
          tab.location.href = url;
        } else {
          window.location.href = url;
        }
        toast(result.isExternal ? 'Link yeni tabda açıldı.' : 'Fayl açılır…');
        return result;
      } catch (error) {
        tab?.close();
        if (error instanceof ApiError && error.status === 403) {
          toast('Bu resursu endirmək üçün əvvəlcə satın alın.');
        } else if (error instanceof ApiError && error.status === 401) {
          toast('Bunun üçün hesaba daxil olun.');
        } else if (error instanceof ApiError && error.status === 404) {
          toast('Bu materialın faylı hazırda əlçatan deyil.');
        } else {
          toast('Endirmə alınmadı.');
        }
        return null;
      } finally {
        setPendingId(null);
      }
    },
    [toast],
  );

  return { download, pendingId };
}
