import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { apiErrorMessage } from '../hooks/useApiError';
import { Button } from '../components/ui/Button';
import { ErrorNote } from '../components/ui/ErrorNote';
import { PasswordInput } from '../components/ui/PasswordInput';
import { NEW_PASSWORD_HINT, newPasswordProblem } from '../lib/password';

function validate(current: string, next: string, confirm: string): string | null {
  if (!current) return 'Hazırkı şifrəni yazın.';
  if (next === current) return 'Yeni şifrə hazırkı şifrədən fərqli olmalıdır.';
  return newPasswordProblem(next, confirm);
}

export default function ChangePasswordPage() {
  const { user, changePassword } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const problem = validate(current, next, confirm);
    setError(problem);
    if (problem) return;

    setSaving(true);
    try {
      await changePassword({ currentPassword: current, newPassword: next });
      toast('Şifrəniz dəyişdirildi.');
      navigate('/profil', { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err, 'Şifrəni dəyişmək alınmadı. Yenidən cəhd edin.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page flex justify-center lg:py-16">
      <div className="w-full max-w-md">
        <div className="card">
          <h1 className="font-heading text-[22px] font-bold text-brand-navy lg:text-2xl">
            Şifrəni dəyiş
          </h1>
          <p className="mt-2 text-sm text-brand-muted">
            Hesab: <strong>{user?.email}</strong>. Digər cihazlardakı girişlər bağlanacaq, burada
            daxil olmuş qalacaqsınız.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {/* Şifrə menecerləri yeni şifrəni düzgün hesaba yazsın deyə. */}
            <input type="email" name="username" autoComplete="username" value={user?.email ?? ''} readOnly hidden />
            <PasswordInput
              name="currentPassword"
              label="Hazırkı şifrə"
              value={current}
              onChange={(event) => setCurrent(event.target.value)}
              autoComplete="current-password"
            />
            <PasswordInput
              name="newPassword"
              label="Yeni şifrə"
              value={next}
              onChange={(event) => setNext(event.target.value)}
              autoComplete="new-password"
              hint={NEW_PASSWORD_HINT}
            />
            <PasswordInput
              name="confirmPassword"
              label="Yeni şifrə (təkrar)"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              autoComplete="new-password"
            />
            <ErrorNote message={error} />
            <Button type="submit" fullWidth disabled={saving}>
              {saving ? 'Saxlanılır…' : 'Şifrəni dəyiş'}
            </Button>
          </form>

          <p className="mt-5 text-[13px] leading-relaxed text-brand-muted">
            Hazırkı şifrəni xatırlamırsınız?{' '}
            <Link to="/sifre-unutdum" className="text-brand-blue underline">
              Şifrəni bərpa edin
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
