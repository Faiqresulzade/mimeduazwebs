import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../api';
import { apiErrorMessage } from '../hooks/useApiError';
import { useAuth } from '../hooks/useAuth';
import { Button } from '../components/ui/Button';
import { ErrorNote } from '../components/ui/ErrorNote';
import { Input } from '../components/ui/Input';
import { SELLER_PHONE_HREF, SUPPORT_EMAIL } from '../data/legal';
import { whatsappLink } from '../data/social';

/** Unudulmuş şifrə: e-poçt qurulubsa link gedir, qurulmayıbsa istifadəçi dəstəyə yönləndirilir. */
export default function ForgotPasswordPage() {
  const { user } = useAuth();
  const [email, setEmail] = useState(user?.email ?? '');
  const [result, setResult] = useState<'sent' | 'support' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!email.includes('@')) {
      setError('E-poçt düzgün deyil.');
      return;
    }
    setSending(true);
    try {
      const { emailAvailable } = await authApi.forgotPassword(email.trim());
      setResult(emailAvailable ? 'sent' : 'support');
    } catch (err) {
      setError(apiErrorMessage(err, 'Sorğu göndərilmədi. Yenidən cəhd edin.'));
    } finally {
      setSending(false);
    }
  }

  const message = `Salam! mimedu.az şifrəmi unutmuşam. Hesabımın e-poçtu: ${email.trim()}`;

  return (
    <div className="page flex justify-center lg:py-16">
      <div className="w-full max-w-md">
        <div className="card">
          <h1 className="font-heading text-[22px] font-bold text-brand-navy lg:text-2xl">Şifrənin bərpası</h1>

          {result === null && (
            <>
              <p className="mt-2 text-sm text-brand-muted">Qeydiyyatdan keçdiyiniz e-poçtu yazın.</p>
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <Input
                  name="email"
                  type="email"
                  label="E-poçt"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  placeholder="ad@gmail.com"
                />
                <ErrorNote message={error} />
                <Button type="submit" fullWidth disabled={sending}>
                  {sending ? 'Gözləyin…' : 'Davam et'}
                </Button>
              </form>
            </>
          )}

          {result === 'sent' && (
            <p className="mt-3 text-sm leading-relaxed text-brand-ink">
              Bu e-poçtla hesab varsa, <strong>{email.trim()}</strong> ünvanına bərpa linki göndərildi. Link 1 saat
              işləyir. Məktub görünmürsə, «Spam» qovluğuna da baxın.
            </p>
          )}

          {result === 'support' && (
            <div className="mt-3 space-y-4">
              <p className="text-sm leading-relaxed text-brand-ink">
                Bizə yazın, hesabın sizə aid olduğunu yoxlayıb yeni şifrə təyin etmək üçün link göndərək. Mesaj
                hazırdır, sadəcə göndərin.
              </p>
              <a
                href={whatsappLink(SELLER_PHONE_HREF, message)}
                target="_blank"
                rel="noreferrer"
                className="block rounded-pill bg-brand-yellow px-5 py-3 text-center font-heading text-sm font-semibold text-brand-navy hover:bg-brand-yellowDark"
              >
                WhatsApp-da yaz
              </a>
              <p className="text-[13px] text-brand-muted">
                E-poçtla:{' '}
                <a
                  href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Şifrənin bərpası')}&body=${encodeURIComponent(message)}`}
                  className="text-brand-blue underline"
                >
                  {SUPPORT_EMAIL}
                </a>
              </p>
            </div>
          )}

          {!user && (
            <p className="mt-5 text-center text-sm">
              <Link to="/giris" className="font-heading font-semibold text-brand-blue hover:underline">
                Girişə qayıt
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
