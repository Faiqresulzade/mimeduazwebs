import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { apiErrorMessage } from '../hooks/useApiError';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { PasswordInput } from '../components/ui/PasswordInput';
import { ErrorNote } from '../components/ui/ErrorNote';
import { GoogleSignInButton } from '../components/auth/GoogleSignInButton';
import type { AccountType, User } from '../types';
import { isValidPhone, PHONE_ERROR, PHONE_HINT } from '../lib/phone';
import { PASSWORD_MIN_LENGTH } from '../lib/constants';

type Mode = 'login' | 'register';

/** Heç biri əvvəlcədən seçilmir — müəllimlər bilmədən şagird kimi qeydiyyatdan keçirdi. */
const ACCOUNT_TYPES: { value: AccountType; title: string; hint: string }[] = [
  {
    value: 'Teacher',
    title: 'Müəlliməm',
    hint: 'Təlimlər və sertifikatlar, Test yoxlama, Resurs Bankı, öz materialını və sınağını yükləmək.',
  },
  {
    value: 'Student',
    title: 'Şagirdəm',
    hint: 'Müəllimlərin hazırladığı sınaqlar, video izahlar və oyunlar.',
  },
];

interface GooglePending {
  idToken: string;
  fullName: string | null;
  email: string | null;
}

export default function AuthPage() {
  const [params] = useSearchParams();
  const { login, register, loginWithGoogle } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;

  const [mode, setMode] = useState<Mode>(
    params.get('mode') === 'register' ? 'register' : 'login',
  );
  const [accountType, setAccountType] = useState<AccountType | null>(
    params.get('type') === 'teacher' ? 'Teacher' : null,
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [subject, setSubject] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googlePending, setGooglePending] = useState<GooglePending | null>(null);
  const [googleType, setGoogleType] = useState<AccountType | null>(null);
  const [acceptTerms, setAcceptTerms] = useState(false);

  function switchAuth() {
    setMode((current) => (current === 'login' ? 'register' : 'login'));
    setConfirmPassword('');
    setError(null);
  }

  function finish(user: User) {
    toast(`Xoş gəldiniz, ${user.fullName.split(' ')[0]}!`);
    // Rol backend-in qaytardığı `roles` massivindən oxunur, e-poçtdan yox.
    navigate(from ?? (user.roles.includes('Admin') ? '/admin' : '/panel'), { replace: true });
  }

  async function handleGoogle(idToken: string) {
    setError(null);
    setSubmitting(true);
    try {
      const result = await loginWithGoogle(idToken);
      if (result.status === 'signedIn') finish(result.user);
      else setGooglePending({ idToken, fullName: result.fullName, email: result.email });
    } catch (err) {
      setError(apiErrorMessage(err, 'Google ilə giriş alınmadı.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmGoogleType() {
    if (!googlePending || !googleType) return;
    setError(null);
    if (googleType === 'Teacher' && !isValidPhone(phone)) {
      setError(PHONE_ERROR);
      return;
    }
    setSubmitting(true);
    try {
      const result = await loginWithGoogle(
        googlePending.idToken,
        googleType,
        true,
        googleType === 'Teacher' ? phone.trim() : undefined,
      );
      if (result.status === 'signedIn') finish(result.user);
    } catch (err) {
      // Google token-in ömrü 1 saatdır - bitibsə istifadəçi yenidən Google düyməsinə basır.
      setGooglePending(null);
      setError(apiErrorMessage(err, 'Google ilə giriş alınmadı. Yenidən cəhd edin.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    // Client-side validasiya (spec §7)
    if (mode === 'register' && !accountType) {
      setError('Müəllim və ya şagird olduğunuzu seçin.');
      return;
    }
    if (mode === 'register' && fullName.trim().length < 3) {
      setError('Ad və soyadınızı yazın.');
      return;
    }
    if (mode === 'register' && accountType === 'Teacher' && !isValidPhone(phone)) {
      setError(PHONE_ERROR);
      return;
    }
    if (!email.includes('@')) {
      setError('E-poçt düzgün deyil.');
      return;
    }

    if (mode === 'register') {
      // Backend Identity qaydaları ilə eyni (CHANGELOG §6) — serverə getmədən tutulur.
      if (password.length < PASSWORD_MIN_LENGTH) {
        setError(`Şifrə ən azı ${PASSWORD_MIN_LENGTH} simvol olmalıdır.`);
        return;
      }
      if (!/[0-9]/.test(password)) {
        setError('Şifrədə ən azı bir rəqəm olmalıdır.');
        return;
      }
      if (!/[a-zəçğıöşü]/.test(password)) {
        setError('Şifrədə ən azı bir kiçik hərf olmalıdır.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Şifrələr eyni deyil.');
        return;
      }
    } else if (password.length === 0) {
      setError('Şifrəni yazın.');
      return;
    }

    setSubmitting(true);
    try {
      const user =
        mode === 'login'
          ? await login({ email: email.trim(), password })
          : await register({
              fullName: fullName.trim(),
              email: email.trim(),
              password,
              // Fənn yalnız müəllif hesabında mənalıdır.
              subject:
                accountType === 'Teacher' ? subject.trim() || undefined : undefined,
              accountType: accountType ?? undefined,
              acceptTerms,
              phone: accountType === 'Teacher' ? phone.trim() : undefined,
            });

      finish(user);
    } catch (err) {
      setError(apiErrorMessage(err, 'Giriş alınmadı.'));
    } finally {
      setSubmitting(false);
    }
  }

  if (googlePending) {
    return (
      <div className="page flex justify-center lg:py-16">
        <div className="w-full max-w-md">
          <div className="card">
            <h1 className="font-heading text-[22px] font-bold text-brand-navy lg:text-2xl">
              Siz kimsiniz?
            </h1>
            <p className="mt-2 text-sm text-brand-muted">
              {googlePending.fullName ?? 'Xoş gəldiniz'}
              {googlePending.email ? ` (${googlePending.email})` : ''} — bu, bir dəfə soruşulur.
            </p>

            <div className="mt-6 space-y-2">
              {ACCOUNT_TYPES.map((option) => {
                const active = googleType === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setGoogleType(option.value)}
                    aria-pressed={active}
                    className={`flex w-full flex-col rounded-xl border px-4 py-3 text-left transition ${
                      active
                        ? 'border-brand-blue bg-brand-chipBg'
                        : 'border-brand-border bg-white hover:bg-brand-hoverBg'
                    }`}
                  >
                    <span className="font-heading text-sm font-semibold text-brand-navy">
                      {option.title}
                    </span>
                    <span className="mt-0.5 text-[13px] text-brand-muted">{option.hint}</span>
                  </button>
                );
              })}
            </div>

            {googleType === 'Teacher' && (
              <div className="mt-4">
                <Input
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  label="Əlaqə nömrəsi"
                  value={phone}
                  maxLength={25}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="050 123 45 67"
                  hint={PHONE_HINT}
                />
              </div>
            )}

            <div className="mt-4">
              <TermsCheckbox checked={acceptTerms} onChange={setAcceptTerms} />
            </div>

            <div className="mt-4">
              <ErrorNote message={error} />
            </div>

            <div className="mt-4 space-y-2">
              <Button fullWidth onClick={confirmGoogleType} disabled={submitting || !acceptTerms || !googleType}>
                {submitting ? 'Gözləyin…' : 'Davam et'}
              </Button>
              <Button
                fullWidth
                variant="ghost"
                onClick={() => setGooglePending(null)}
                disabled={submitting}
              >
                Geri
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page flex justify-center lg:py-16">
      <div className="w-full max-w-md">
        <div className="card">
          <h1 className="font-heading text-[22px] font-bold text-brand-navy lg:text-2xl">
            {mode === 'login' ? 'Hesaba daxil ol' : 'Yeni hesab aç'}
          </h1>
          <p className="mt-2 text-sm text-brand-muted">
            {mode === 'login'
              ? 'Təlimlərinizə, resurslarınıza və sertifikatlarınıza giriş.'
              : 'Əvvəlcə müəllim və ya şagird olduğunuzu seçin.'}
          </p>

          <div className="mt-6">
            <GoogleSignInButton
              onCredential={handleGoogle}
              note={
                <>
                  Google ilə davam etməklə{' '}
                  <Link to="/istifade-sertleri" target="_blank" className="text-brand-blue underline">
                    İstifadə şərtləri
                  </Link>{' '}
                  və{' '}
                  <Link to="/mexfilik" target="_blank" className="text-brand-blue underline">
                    Məxfilik siyasəti
                  </Link>{' '}
                  ilə razılaşırsınız.
                </>
              }
            />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <fieldset>
                  <legend className="text-[13px] font-semibold text-brand-slate">
                    Siz kimsiniz?
                  </legend>
                  <div className="mt-2 space-y-2">
                    {ACCOUNT_TYPES.map((option) => {
                      const active = accountType === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setAccountType(option.value)}
                          aria-pressed={active}
                          className={`flex w-full flex-col rounded-xl border px-4 py-3 text-left transition ${
                            active
                              ? 'border-brand-blue bg-brand-chipBg'
                              : 'border-brand-border bg-white hover:bg-brand-hoverBg'
                          }`}
                        >
                          <span className="font-heading text-sm font-semibold text-brand-navy">
                            {option.title}
                          </span>
                          <span className="mt-0.5 text-[13px] text-brand-muted">
                            {option.hint}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <Input
                  name="fullName"
                  label="Ad və soyad"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  autoComplete="name"
                  placeholder="Nigar Əliyeva"
                />

                {accountType === 'Teacher' && (
                  <Input
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    label="Əlaqə nömrəsi"
                    value={phone}
                    maxLength={25}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="050 123 45 67"
                    hint={PHONE_HINT}
                  />
                )}

                {accountType === 'Teacher' && (
                  <Input
                    name="subject"
                    label="Fənn (istəyə bağlı)"
                    value={subject}
                    onChange={(event) => setSubject(event.target.value)}
                    placeholder="Riyaziyyat"
                  />
                )}
              </>
            )}

            <Input
              name="email"
              type="email"
              label="E-poçt"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              placeholder="ad@mimedu.az"
            />

            <PasswordInput
              name="password"
              label="Şifrə"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="••••••••"
              hint={
                mode === 'register'
                  ? `Ən azı ${PASSWORD_MIN_LENGTH} simvol, bir rəqəm və bir kiçik hərf.`
                  : undefined
              }
            />

            {mode === 'login' && (
              <p className="-mt-1 text-right text-[13px]">
                <Link to="/sifre-unutdum" className="font-semibold text-brand-blue hover:underline">
                  Şifrəni unutmusunuz?
                </Link>
              </p>
            )}

            {mode === 'register' && (
              <PasswordInput
                name="confirmPassword"
                label="Şifrəni təsdiqlə"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
                placeholder="••••••••"
              />
            )}

            {mode === 'register' && <TermsCheckbox checked={acceptTerms} onChange={setAcceptTerms} />}

            <ErrorNote message={error} />

            <Button type="submit" fullWidth disabled={submitting || (mode === 'register' && !acceptTerms)}>
              {submitting
                ? 'Gözləyin…'
                : mode === 'login'
                  ? 'Daxil ol'
                  : 'Qeydiyyatdan keç'}
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-brand-muted">
            {mode === 'login' ? 'Hesabınız yoxdur?' : 'Artıq hesabınız var?'}{' '}
            <button
              type="button"
              onClick={switchAuth}
              className="font-heading font-semibold text-brand-blue hover:underline"
            >
              {mode === 'login' ? 'Qeydiyyatdan keçin' : 'Daxil olun'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

/** Qeydiyyat üçün məcburi razılıq — backend də yoxlayır (acceptTerms). */
function TermsCheckbox({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex items-start gap-2.5 text-[13px] leading-snug text-brand-ink">
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 shrink-0 accent-brand-blue"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        <Link to="/istifade-sertleri" target="_blank" className="text-brand-blue underline">
          İstifadə şərtləri
        </Link>{' '}
        və{' '}
        <Link to="/mexfilik" target="_blank" className="text-brand-blue underline">
          Məxfilik siyasəti
        </Link>{' '}
        ilə tanış oldum və razıyam.
      </span>
    </label>
  );
}
