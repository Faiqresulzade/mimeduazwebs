import { useState } from 'react';
import { trainingsApi } from '../../api';
import { apiErrorMessage } from '../../hooks/useApiError';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import type { TrainingLessons } from '../../types';
import { Button } from '../ui/Button';
import { ErrorNote } from '../ui/ErrorNote';
import { Input } from '../ui/Input';

/** Videolar Drive-dadır: müəllim Gmail-ini yazır, admin giriş verənə qədər gözləyir. */
export function DriveAccessCard({
  trainingId,
  drive,
  onChange,
}: {
  trainingId: string;
  drive: NonNullable<TrainingLessons['drive']>;
  onChange: (data: TrainingLessons) => void;
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [editing, setEditing] = useState(drive.email === null);
  const [email, setEmail] = useState(
    drive.email ?? (user?.email?.toLowerCase().endsWith('@gmail.com') ? user.email : ''),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Gmail ünvanınızı düzgün yazın.');
    setBusy(true);
    setError(null);
    try {
      onChange(await trainingsApi.setDriveEmail(trainingId, email.trim()));
      setEditing(false);
      toast('Göndərildi. Giriş veriləndə bildiriş alacaqsınız.');
    } catch (err) {
      setError(apiErrorMessage(err, 'Göndərilmədi. Yenidən cəhd edin.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card mt-6 space-y-3">
      <h2 className="font-heading text-lg font-semibold text-brand-navy">
        {editing ? 'Videolar üçün Gmail-inizi yazın' : drive.granted ? 'Videolar sizin üçün açıqdır' : 'Giriş gözlənilir'}
      </h2>
      {editing ? (
        <>
          <p className="text-sm text-brand-muted">
            Videolar Google Drive-dadır və yalnız təlimə yazılanlara açılır. Telefonunuzda işlətdiyiniz Gmail-i yazın.
            {drive.granted && ' Gmail-i dəyişsəniz, giriş yenidən verilməlidir.'}
          </p>
          <Input
            name="driveEmail"
            type="email"
            inputMode="email"
            label="Gmail"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="nigar@gmail.com"
          />
          <ErrorNote message={error} />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={busy} onClick={save}>
              {busy ? 'Göndərilir…' : 'Göndər'}
            </Button>
            {drive.email && (
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
                İmtina
              </Button>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-brand-slate">
            {drive.granted ? 'Google-a bu hesabla daxil olun: ' : 'Bu Gmail-ə giriş veriləcək: '}
            <strong className="break-all text-brand-navy">{drive.email}</strong>.{' '}
            {drive.granted
              ? 'Başqa hesabla girsəniz, Drive icazə istəyəcək.'
              : 'Giriş veriləndə saytda bildiriş alacaqsınız.'}
          </p>
          <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
            Gmail-i dəyiş
          </Button>
        </>
      )}
    </section>
  );
}
