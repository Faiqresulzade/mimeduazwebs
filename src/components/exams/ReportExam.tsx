import { useState } from 'react';
import { Link } from 'react-router-dom';
import { examsApi } from '../../api';
import { apiErrorMessage } from '../../hooks/useApiError';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../ui/Button';
import { ErrorNote } from '../ui/ErrorNote';
import { Textarea } from '../ui/Textarea';

/** «Şikayət et»: suallar başqasınındırsa və ya səhvdirsə administratora yazır. */
export function ReportExam({ examId }: { examId: string }) {
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    if (text.trim().length < 10) return setError('Səbəbi bir cümlə ilə yazın.');
    setBusy(true);
    setError(null);
    try {
      await examsApi.report(examId, text.trim());
      setSent(true);
    } catch (err) {
      setError(apiErrorMessage(err, 'Şikayət göndərilmədi.'));
    } finally {
      setBusy(false);
    }
  }

  if (sent)
    return (
      <p className="rounded-xl bg-brand-chipBg px-4 py-3 text-sm text-brand-slate">
        Şikayətiniz göndərildi. Baxandan sonra sizə bildiriş gələcək.
      </p>
    );

  if (!open)
    return (
      <button
        type="button"
        className="min-h-[44px] text-sm font-semibold text-brand-muted underline hover:text-brand-blue"
        onClick={() => setOpen(true)}
      >
        Şikayət et
      </button>
    );

  return (
    <div className="card space-y-3">
      <h2 className="font-heading text-base font-bold text-brand-navy">Şikayət et</h2>
      {isAuthenticated ? (
        <>
          <Textarea
            name="reportText"
            label="Nə baş verib?"
            rows={4}
            maxLength={1000}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Məs. 5–20-ci suallar mənim kitabımdandır (adı, səhifəsi)."
            hint="Adınızı sınağın müəllifi görmür, yalnız administrator görür."
          />
          <ErrorNote message={error} />
        </>
      ) : (
        <p className="text-sm text-brand-slate">
          Şikayət üçün{' '}
          <Link to="/giris" className="font-semibold text-brand-blue underline">
            hesaba daxil olun
          </Link>
          , nəticəni sizə yaza bilək.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {isAuthenticated && (
          <Button size="sm" disabled={busy} onClick={send}>
            {busy ? 'Göndərilir…' : 'Göndər'}
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Bağla
        </Button>
      </div>
    </div>
  );
}
