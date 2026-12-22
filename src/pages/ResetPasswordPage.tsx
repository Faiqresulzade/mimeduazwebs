import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authApi } from '../api';
import { apiErrorMessage } from '../hooks/useApiError';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { Button } from '../components/ui/Button';
import { ErrorNote } from '../components/ui/ErrorNote';
import { PasswordInput } from '../components/ui/PasswordInput';
import { NEW_PASSWORD_HINT, newPasswordProblem } from '../lib/password';

/** Bərpa linki: `/sifre-berpa#KOD`. Kod `#`-dən sonradır ki, server loglarına düşməsin. */
export default function ResetPasswordPage() {
  const token = useLocation().hash.slice(1);
  const { logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const problem = newPasswordProblem(next, confirm);
    setError(problem);
    if (problem) return;

    setSaving(true);
    try {
      await authApi.resetPassword(token, next);
      await logout();
      toast('Yeni şifrə saxlanıldı. İndi daxil olun.');
      navigate('/giris', { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err, 'Şifrə saxlanmadı. Yenidən cəhd edin.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page flex justify-center lg:py-16">
      <div className="w-full max-w-md">
        <div className="card">
          <h1 className="font-heading text-[22px] font-bold text-brand-navy lg:text-2xl">Yeni şifrə təyin edin</h1>
          {token ? (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
                {saving ? 'Saxlanılır…' : 'Şifrəni saxla'}
              </Button>
            </form>
          ) : (
            <p className="mt-3 text-sm text-brand-ink">Link natamamdır. Onu bütöv açın və ya yenisini istəyin.</p>
          )}
          <p className="mt-5 text-center text-sm">
            <Link to="/sifre-unutdum" className="font-heading font-semibold text-brand-blue hover:underline">
              Yeni link istə
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
