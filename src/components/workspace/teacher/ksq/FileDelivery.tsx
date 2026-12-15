import { useState } from 'react';
import { deliverFile, deliverFileNow, isInAppBrowser } from '../../../../lib/ksqExport';
import { Button } from '../../../ui/Button';

/**
 * Word/Excel faylını verir. iPhone-da fayl hazırlanana qədər Safari toxunuşu "unudur" və
 * yükləməni bloklayır — onda "Fayl hazırdır" düyməsi göstərilir və fayl ikinci toxunuşda açılır.
 */
export function useFileDelivery(toast: (message: string) => void) {
  const [ready, setReady] = useState<{ blob: Blob; name: string } | null>(null);

  async function deliver(blob: Blob, name: string, doneMessage: string) {
    const result = await deliverFile(blob, name);
    if (result === 'done') toast(doneMessage);
    else if (result === 'needs-tap') setReady({ blob, name });
  }

  const inApp = isInAppBrowser();
  const panel =
    ready || inApp ? (
      <div className="space-y-2 rounded-xl border border-brand-borderLight bg-brand-chipBg/60 px-4 py-3 text-sm text-brand-slate">
        {ready && (
          <>
            <p>Fayl hazırdır. Açmaq və ya yadda saxlamaq üçün toxunun.</p>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => {
                  const f = ready;
                  setReady(null);
                  void deliverFileNow(f.blob, f.name);
                }}
              >
                Faylı aç / yadda saxla
              </Button>
              <Button variant="secondary" onClick={() => setReady(null)}>
                Bağla
              </Button>
            </div>
          </>
        )}
        {inApp && (
          <p className="text-[13px] text-brand-muted">
            Instagram, WhatsApp və ya Facebook içindən açılan səhifədə fayl yüklənməyə bilər. Belə olsa, səhifəni Safari
            və ya Chrome-da açın.
          </p>
        )}
      </div>
    ) : null;

  return { deliver, panel };
}
