import { useMemo, useState, type FormEvent } from 'react';
import qrcode from 'qrcode-generator';
import { examsApi } from '../../../../api';
import { apiErrorMessage } from '../../../../hooks/useApiError';
import { useToast } from '../../../../hooks/useToast';
import type { ExamClass, SaveExamClassRequest } from '../../../../types';
import { Button } from '../../../ui/Button';
import { ErrorNote } from '../../../ui/ErrorNote';
import { Input } from '../../../ui/Input';

const classUrl = (code: string) => `${window.location.origin}/sinif/${code}`;

interface Props {
  examId: string;
  examName: string;
  classes: ExamClass[];
  /** Yeni sinif əlavə etmək olar. */
  canAdd: boolean;
  onChange: (classes: ExamClass[]) => void;
  /** Nəticələr də silindiyi üçün siyahı yenidən alınır. */
  onRemoved: () => void;
}

/** Sınağı sinfə vermək: kod, link, QR və açıq/bağlı vəziyyəti. */
export function ExamClasses({ examId, examName, classes, canAdd, onChange, onRemoved }: Props) {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [showAnswers, setShowAnswers] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [board, setBoard] = useState<ExamClass | null>(null);

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return setError('Sinfin adını yazın, məsələn: 7b.');
    setBusy(true);
    setError(null);
    try {
      const created = await examsApi.createClass(examId, { name: name.trim(), isOpen: true, showAnswers });
      onChange([...classes, created]);
      setName('');
    } catch (err) {
      setError(apiErrorMessage(err, 'Sinif əlavə olunmadı.'));
    } finally {
      setBusy(false);
    }
  }

  async function update(item: ExamClass, patch: Partial<SaveExamClassRequest>) {
    try {
      const saved = await examsApi.updateClass(item.id, {
        name: item.name,
        isOpen: item.isOpen,
        showAnswers: item.showAnswers,
        ...patch,
      });
      onChange(classes.map((current) => (current.id === item.id ? saved : current)));
    } catch (err) {
      toast(apiErrorMessage(err, 'Dəyişdirilmədi.'));
    }
  }

  async function remove(item: ExamClass) {
    const warning = item.attemptCount
      ? `«${item.name}» və ${item.attemptCount} şagirdin nəticəsi silinsin? Geri qaytarmaq olmur.`
      : `«${item.name}» silinsin?`;
    if (!window.confirm(warning)) return;
    try {
      await examsApi.removeClass(item.id);
      onRemoved();
    } catch (err) {
      toast(apiErrorMessage(err, 'Silinmədi.'));
    }
  }

  async function copy(item: ExamClass) {
    try {
      await navigator.clipboard.writeText(classUrl(item.code));
      toast('Link kopyalandı.');
    } catch {
      toast(classUrl(item.code));
    }
  }

  return (
    <div className="card">
      <h3 className="font-heading text-base font-bold text-brand-navy">Sinfə ver</h3>
      <p className="mt-1 text-sm text-brand-muted">
        Sinif əlavə edin, kodu və ya linki şagirdlərə göndərin. Şagird hesab açmır, yalnız adını yazır.
      </p>

      {classes.length > 0 && (
        <ul className="mt-4 space-y-3">
          {classes.map((item) => (
            <li key={item.id} className="rounded-xl border border-brand-border p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-heading text-[15px] font-semibold text-brand-navy">{item.name}</p>
                  <p className="text-[13px] text-brand-muted">
                    {item.attemptCount} şagird · {item.isOpen ? 'açıqdır' : 'bağlıdır'}
                  </p>
                </div>
                <p className="font-heading text-2xl font-bold tracking-[.15em] text-brand-blue">{item.code}</p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => setBoard(item)}>
                  Lövhədə göstər
                </Button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`${examName}\n${classUrl(item.code)}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button size="sm" variant="secondary">
                    WhatsApp-a göndər
                  </Button>
                </a>
                <Button size="sm" variant="secondary" onClick={() => copy(item)}>
                  Linki kopyala
                </Button>
                <Button size="sm" variant="ghost" onClick={() => update(item, { isOpen: !item.isOpen })}>
                  {item.isOpen ? 'Sınağı bağla' : 'Yenidən aç'}
                </Button>
                <Button size="sm" variant="danger" onClick={() => remove(item)}>
                  Sil
                </Button>
              </div>
              <label className="mt-3 flex min-h-[44px] items-center gap-3 text-sm text-brand-slate">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-brand-blue"
                  checked={item.showAnswers}
                  onChange={(event) => update(item, { showAnswers: event.target.checked })}
                />
                Bitirən şagird düzgün cavabları görsün
              </label>
            </li>
          ))}
        </ul>
      )}

      {canAdd && <form onSubmit={create} className="mt-4 space-y-3 border-t border-brand-borderLight pt-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1 basis-40">
            <Input
              name="className"
              label="Sinif və ya qrup"
              maxLength={60}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="7b"
            />
          </div>
          <Button type="submit" disabled={busy}>
            {busy ? 'Əlavə olunur…' : 'Kod al'}
          </Button>
        </div>
        <label className="flex min-h-[44px] items-center gap-3 text-sm text-brand-slate">
          <input
            type="checkbox"
            className="h-4 w-4 accent-brand-blue"
            checked={showAnswers}
            onChange={(event) => setShowAnswers(event.target.checked)}
          />
          Bitirən şagird düzgün cavabları görsün
        </label>
        <ErrorNote message={error} />
      </form>}

      {board && <Board item={board} examName={examName} onClose={() => setBoard(null)} />}
    </div>
  );
}

/** Lövhəyə (proyektora) çıxarmaq üçün: iri kod və QR. */
function Board({ item, examName, onClose }: { item: ExamClass; examName: string; onClose: () => void }) {
  const qr = useMemo(() => {
    const code = qrcode(0, 'M');
    code.addData(classUrl(item.code));
    code.make();
    return code.createDataURL(8, 2);
  }, [item.code]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sinif kodu"
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 overflow-y-auto bg-white p-6 text-center"
    >
      <p className="font-heading text-xl font-bold text-brand-navy lg:text-3xl">
        {examName} · {item.name}
      </p>
      <img src={qr} alt="Sınağın QR kodu" className="h-56 w-56 lg:h-80 lg:w-80" style={{ imageRendering: 'pixelated' }} />
      <p className="text-lg text-brand-slate lg:text-2xl">
        {window.location.host}/sinif
      </p>
      <p className="font-heading text-5xl font-bold tracking-[.15em] text-brand-blue lg:text-8xl">{item.code}</p>
      <Button variant="secondary" onClick={onClose}>
        Bağla
      </Button>
    </div>
  );
}
