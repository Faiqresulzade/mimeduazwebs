import { useEffect, useState, type FormEvent } from 'react';
import { foldersApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { formatPhone } from '../../../lib/format';
import type { FolderLibraryStatus, TraceResult } from '../../../types';
import { Button } from '../../ui/Button';

/**
 * Admin: qovluq sənədlərinin Drive bağlantısı və «Bu sənəd kimindir?» — yayılmış faylı yükləyib və ya
 * mətndən parça / səhifənin altındakı MM-XXXX-XXXX kodunu yapışdırıb sahibini tapmaq.
 */
export function FolderTracePanel() {
  const [status, setStatus] = useState<FolderLibraryStatus | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TraceResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [checking, setChecking] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);

  async function check() {
    setChecking(true);
    setStatusError(null);
    try {
      setStatus(await foldersApi.libraryStatus());
    } catch (err) {
      setStatus(null);
      setStatusError(apiErrorMessage(err, 'Drive bağlantısı yoxlanılmadı.'));
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    void check();
  }, []);

  async function run(action: () => Promise<TraceResult>) {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await action());
    } catch (err) {
      setError(apiErrorMessage(err, 'Yoxlanılmadı.'));
    } finally {
      setBusy(false);
    }
  }

  function submitText(event: FormEvent) {
    event.preventDefault();
    if (text.trim()) void run(() => foldersApi.traceText(text));
  }

  return (
    <div className="card space-y-4">
      <div>
        <h3 className="font-heading text-lg font-semibold text-brand-navy">Sənədlər saytda və «Bu sənəd kimindir?»</h3>
        {statusError ? (
          <p className="mt-1 text-sm text-danger-text">{statusError}</p>
        ) : !status ? (
          <p className="mt-1 text-[13px] text-brand-muted">Drive bağlantısı yoxlanılır…</p>
        ) : status.configured ? (
          <p className="mt-1 text-[13px] leading-relaxed text-brand-muted">
            Drive bağlıdır. Qovluğun sənədlərinin saytda görünməsi üçün Drive-da həmin qovluğu bu ünvanla
            «Baxan» kimi paylaşın:{' '}
            <strong className="break-all text-brand-navy">{status.serviceAccountEmail}</strong>
          </p>
        ) : (
          <p className="mt-1 text-[13px] leading-relaxed text-brand-muted">
            Drive hələ sayta bağlanmayıb — sənədlər bölməsi müəllimlərə görünmür. Yoxlama aşağıda yenə işləyir.
            {status.problem && <span className="mt-1 block text-danger-text">{status.problem}</span>}
          </p>
        )}
        {status?.configured && (status.folders?.length ?? 0) > 0 && (
          <ul className="mt-3 space-y-1 text-[13px]">
            {status.folders!.map((folder) => (
              <li key={folder.folderId} className="text-brand-ink">
                <strong className="text-brand-navy">{folder.name}</strong> —{' '}
                <span className={folder.ok ? 'text-brand-muted' : 'text-danger-text'}>{folder.message}</span>
              </li>
            ))}
          </ul>
        )}
        <Button className="mt-3" size="sm" variant="secondary" disabled={checking} onClick={() => void check()}>
          {checking ? 'Yoxlanılır…' : 'Drive bağlantısını yoxla'}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label
          className={`inline-flex min-h-[40px] cursor-pointer items-center rounded-pill bg-brand-yellow px-4 text-sm font-semibold text-brand-navy ${
            busy ? 'pointer-events-none opacity-60' : ''
          }`}
        >
          {busy ? 'Yoxlanılır…' : 'Yayılmış faylı yüklə'}
          <input
            type="file"
            accept=".pdf,.docx,.xlsx,.pptx,.txt"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void run(() => foldersApi.trace(file));
            }}
          />
        </label>
        <span className="text-xs text-brand-faint">PDF, Word, Excel, PowerPoint</span>
      </div>

      <form onSubmit={submitText} className="space-y-2">
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={3}
          placeholder="Və ya: səhifənin altındakı kodu (MM-XXXX-XXXX) yazın, ya da Word sənədindən kopyalanmış mətni bura yapışdırın"
          className="w-full rounded-xl border border-brand-border p-3 text-sm"
        />
        <Button type="submit" size="sm" variant="secondary" disabled={busy || !text.trim()}>
          Mətnə görə yoxla
        </Button>
      </form>

      {error && <p className="text-sm text-danger-text">{error}</p>}
      {result && (
        <div className={`rounded-xl p-4 text-sm ${result.found ? 'bg-brand-chipBg' : 'bg-brand-hoverBg'}`}>
          <p className="font-semibold text-brand-navy">{result.message}</p>
          {result.found && (
            <ul className="mt-2 space-y-1 text-brand-ink">
              {result.email && <li>E-poçt: {result.email}</li>}
              {result.phone && <li>Telefon: {formatPhone(result.phone)}</li>}
              {result.folders.length > 0 && <li>Qovluqları: {result.folders.join(', ')}</li>}
            </ul>
          )}
          {result.code && (
            <p className="mt-2 text-[12px] text-brand-muted">
              Kod: {result.code} · tapıldığı yer: {result.where}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
